from datetime import datetime
from decimal import Decimal
from flask import Flask, jsonify, request, send_from_directory
import pymysql
import pymysql.cursors

app = Flask(__name__, static_folder=".", static_url_path="")

DB_CONFIG = {
    "host": "localhost",
    "user": "root",
    "password": "root",
    "database": "kababji_billing",
    "charset": "utf8",
    "cursorclass": pymysql.cursors.DictCursor,
    "autocommit": False,
}


def get_conn():
    return pymysql.connect(**DB_CONFIG)


def to_sql_datetime(iso_str):
    if not iso_str:
        return datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")
    cleaned = iso_str.replace("Z", "+00:00")
    dt = datetime.fromisoformat(cleaned)
    return dt.strftime("%Y-%m-%d %H:%M:%S")


def to_iso_string(val):
    if isinstance(val, datetime):
        return val.isoformat() + "Z"
    return str(val)


def num(val, default=0.0):
    if val is None:
        return default
    if isinstance(val, Decimal):
        return float(val)
    return float(val)


@app.route("/")
def home():
    return send_from_directory(".", "index.html")


@app.get("/api/state")
def get_state():
    conn = get_conn()
    cur = conn.cursor()
    try:
        cur.execute("SELECT * FROM shop_settings WHERE id = 1")
        set_row = cur.fetchone()

        cur.execute("SELECT * FROM menu_items ORDER BY ord_index ASC")
        menu_rows = cur.fetchall()

        cur.execute("SELECT * FROM bills ORDER BY created_at DESC")
        bill_rows = cur.fetchall()

        cur.execute("SELECT * FROM bill_items")
        bill_item_rows = cur.fetchall()

        cur.execute("SELECT * FROM history_logs ORDER BY created_at DESC LIMIT 3000")
        hist_rows = cur.fetchall()

        items_by_bill = {}
        for bi in bill_item_rows:
            items_by_bill.setdefault(bi["bill_id"], []).append(
                {
                    "id": bi["menu_item_id"] or "",
                    "name": bi["item_name"],
                    "price": num(bi["unit_price"]),
                    "qty": int(bi["qty"]),
                }
            )

        state = {
            "menuVersion": 2,
            "nextBill": int(set_row["next_bill"]) if set_row else 1001,
            "settings": {
                "name": set_row["name"] if set_row else "Kababji",
                "tagline": set_row["tagline"] if set_row else "Grill & Hotel",
                "address": set_row["address"] if set_row else "",
                "phone": set_row["phone"] if set_row else "",
                "gstin": set_row["gstin"] if set_row else "",
                "gstRate": num(set_row["gst_rate"], 5.0) if set_row else 5.0,
            },
            "menu": [
                {
                    "id": m["id"],
                    "name": m["name"],
                    "cat": m["category"],
                    "price": num(m["price"]),
                    "veg": bool(m["veg"]),
                    "ord": int(m["ord_index"]),
                }
                for m in menu_rows
            ],
            "bills": [
                {
                    "id": b["id"],
                    "no": int(b["bill_no"]),
                    "date": to_iso_string(b["created_at"]),
                    "customer": {
                        "name": b["customer_name"] or "",
                        "phone": b["customer_phone"] or "",
                    },
                    "type": b["order_type"] or "dine",
                    "table": b["table_no"] or "",
                    "items": items_by_bill.get(b["id"], []),
                    "subtotal": num(b["subtotal"]),
                    "discount": num(b["discount"]),
                    "discountNote": b["discount_note"] or "",
                    "gstRate": num(b["gst_rate"]),
                    "gst": num(b["gst_amount"]),
                    "total": num(b["total"]),
                    "mode": b["payment_mode"] or "cash",
                    "received": num(b["received"]),
                    "due": num(b["due_amount"]),
                }
                for b in bill_rows
            ],
            "history": [
                {
                    "id": h["id"],
                    "date": to_iso_string(h["created_at"]),
                    "kind": h["kind"],
                    "text": h["details"],
                    "amount": None if h["amount"] is None else num(h["amount"]),
                    "ref": h["ref_id"] or "",
                }
                for h in hist_rows
            ],
        }
        return jsonify(state)
    except Exception as exc:
        conn.rollback()
        return jsonify({"error": str(exc)}), 500
    finally:
        cur.close()
        conn.close()


@app.post("/api/state")
def save_state():
    d = request.get_json(silent=True) or {}
    s = d.get("settings") or {}
    conn = get_conn()
    cur = conn.cursor()
    try:
        conn.begin()

        cur.execute(
            """
            INSERT INTO shop_settings (id, name, tagline, address, phone, gstin, gst_rate, next_bill)
            VALUES (1, %s, %s, %s, %s, %s, %s, %s)
            ON DUPLICATE KEY UPDATE
                name = VALUES(name),
                tagline = VALUES(tagline),
                address = VALUES(address),
                phone = VALUES(phone),
                gstin = VALUES(gstin),
                gst_rate = VALUES(gst_rate),
                next_bill = VALUES(next_bill)
            """,
            (
                s.get("name") or "Kababji",
                s.get("tagline") or "",
                s.get("address") or "",
                s.get("phone") or "",
                s.get("gstin") or "",
                num(s.get("gstRate"), 0),
                int(d.get("nextBill") or 1001),
            ),
        )

        cur.execute("DELETE FROM menu_items")
        for idx, m in enumerate(d.get("menu") or []):
            cur.execute(
                """
                INSERT INTO menu_items (id, name, category, price, veg, ord_index)
                VALUES (%s, %s, %s, %s, %s, %s)
                """,
                (
                    m["id"],
                    m["name"],
                    m.get("cat") or "Other",
                    num(m.get("price"), 0),
                    1 if m.get("veg") else 0,
                    int(m["ord"]) if isinstance(m.get("ord"), (int, float)) else idx,
                ),
            )

        cur.execute("DELETE FROM bill_items")
        cur.execute("DELETE FROM bills")
        for b in d.get("bills") or []:
            cust = b.get("customer") or {}
            cur.execute(
                """
                INSERT INTO bills
                (id, bill_no, created_at, customer_name, customer_phone, order_type, table_no,
                 subtotal, discount, discount_note, gst_rate, gst_amount, total, payment_mode, received, due_amount)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    b["id"],
                    int(b["no"]),
                    to_sql_datetime(b.get("date")),
                    cust.get("name") or "",
                    cust.get("phone") or "",
                    b.get("type") or "dine",
                    b.get("table") or "",
                    num(b.get("subtotal"), 0),
                    num(b.get("discount"), 0),
                    b.get("discountNote") or "",
                    num(b.get("gstRate"), 0),
                    num(b.get("gst"), 0),
                    num(b.get("total"), 0),
                    b.get("mode") or "cash",
                    num(b.get("received"), 0),
                    num(b.get("due"), 0),
                ),
            )
            for item in b.get("items") or []:
                cur.execute(
                    """
                    INSERT INTO bill_items (bill_id, menu_item_id, item_name, unit_price, qty)
                    VALUES (%s, %s, %s, %s, %s)
                    """,
                    (
                        b["id"],
                        item.get("id") or None,
                        item["name"],
                        num(item.get("price"), 0),
                        int(item.get("qty") or 1),
                    ),
                )

        cur.execute("DELETE FROM history_logs")
        for h in d.get("history") or []:
            amt = h.get("amount")
            cur.execute(
                """
                INSERT INTO history_logs (id, created_at, kind, details, amount, ref_id)
                VALUES (%s, %s, %s, %s, %s, %s)
                """,
                (
                    h["id"],
                    to_sql_datetime(h.get("date")),
                    h["kind"],
                    h["text"],
                    None if amt is None else num(amt),
                    h.get("ref") or "",
                ),
            )

        conn.commit()
        return jsonify({"ok": True})
    except Exception as exc:
        conn.rollback()
        return jsonify({"error": str(exc)}), 500
    finally:
        cur.close()
        conn.close()


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)