(function () {
  'use strict';

  /* =========================================================
     Helpers
     ========================================================= */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
  const round2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
  const num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; };
  const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const keyOf = n => String(n || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  function stable(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v);
    if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
    return '{' + Object.keys(v).filter(k => v[k] !== undefined).sort()
      .map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
  }

  const nf0 = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
  const nf2 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const money = n => (n < 0 ? '-' : '') + '₹' + nf0.format(Math.abs(round2(n)));
  const money2 = n => (n < 0 ? '-' : '') + '₹' + nf2.format(Math.abs(round2(n)));

  const fmtDate = iso => new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const fmtTime = iso => new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
  const fmtStamp = iso => fmtDate(iso) + ', ' + fmtTime(iso);
  const toLocalInput = d => {
    const p = n => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
  };

  function toast(msg, kind) {
    const box = $('#toasts');
    while (box.children.length >= 2) box.firstChild.remove();
    const el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 260); }, kind === 'err' ? 4200 : 2600);
  }

  /* =========================================================
     Data & MySQL Sync
     ========================================================= */
  const STORE_KEY = 'kababji.billing.v1';

  const DEFAULT_MENU = [
    ['Kebabs', 'Chicken Seekh Kebab', 220, 0],
    ['Kebabs', 'Mutton Seekh Kebab', 300, 0],
    ['Kebabs', 'Mutton Galouti Kebab', 320, 0],
    ['Kebabs', 'Chicken Tikka', 260, 0],
    ['Kebabs', 'Malai Tikka', 280, 0],
    ['Kebabs', 'Reshmi Kebab', 270, 0],
    ['Kebabs', 'Afghani Chicken', 290, 0],
    ['Kebabs', 'Hariyali Kebab', 270, 0],
    ['Kebabs', 'Chicken Boti Kebab', 280, 0],
    ['Kebabs', 'Kakori Kebab', 310, 0],
    ['Kebabs', 'Tangdi Kebab', 300, 0],
    ['Kebabs', 'Fish Tikka', 340, 0],
    ['Kebabs', 'Tandoori Prawns', 420, 0],
    ['Kebabs', 'Tandoori Chicken (Half)', 290, 0],
    ['Kebabs', 'Tandoori Chicken (Full)', 540, 0],
    ['Veg Starters', 'Paneer Tikka', 240, 1],
    ['Veg Starters', 'Hara Bhara Kebab', 200, 1],
    ['Veg Starters', 'Dahi Kebab', 210, 1],
    ['Veg Starters', 'Mushroom Tikka', 230, 1],
    ['Veg Starters', 'Soya Chaap Tikka', 220, 1],
    ['Rolls', 'Seekh Roll', 120, 0],
    ['Rolls', 'Chicken Tikka Roll', 130, 0],
    ['Rolls', 'Mutton Roll', 160, 0],
    ['Rolls', 'Egg Roll', 70, 0],
    ['Rolls', 'Double Egg Chicken Roll', 150, 0],
    ['Rolls', 'Paneer Roll', 110, 1],
    ['Biryani & Rice', 'Chicken Biryani', 250, 0],
    ['Biryani & Rice', 'Mutton Biryani', 340, 0],
    ['Biryani & Rice', 'Egg Biryani', 190, 0],
    ['Biryani & Rice', 'Veg Biryani', 190, 1],
    ['Biryani & Rice', 'Paneer Biryani', 220, 1],
    ['Biryani & Rice', 'Jeera Rice', 120, 1],
    ['Biryani & Rice', 'Steamed Rice', 90, 1],
    ['Curries', 'Butter Chicken', 300, 0],
    ['Curries', 'Chicken Handi', 280, 0],
    ['Curries', 'Kadai Chicken', 290, 0],
    ['Curries', 'Chicken Korma', 290, 0],
    ['Curries', 'Mutton Rogan Josh', 380, 0],
    ['Curries', 'Mutton Keema', 340, 0],
    ['Curries', 'Nihari', 360, 0],
    ['Curries', 'Paneer Butter Masala', 260, 1],
    ['Curries', 'Palak Paneer', 250, 1],
    ['Curries', 'Dal Makhani', 210, 1],
    ['Curries', 'Dal Tadka', 170, 1],
    ['Breads', 'Tandoori Roti', 20, 1],
    ['Breads', 'Butter Roti', 25, 1],
    ['Breads', 'Butter Naan', 45, 1],
    ['Breads', 'Garlic Naan', 55, 1],
    ['Breads', 'Rumali Roti', 30, 1],
    ['Breads', 'Lachha Paratha', 50, 1],
    ['Breads', 'Kulcha', 50, 1],
    ['Breads', 'Sheermal', 50, 1],
    ['Sides', 'Green Salad', 60, 1],
    ['Sides', 'Onion Salad', 40, 1],
    ['Sides', 'Mint Raita', 60, 1],
    ['Sides', 'Boondi Raita', 70, 1],
    ['Sides', 'Roasted Papad', 20, 1],
    ['Sides', 'Masala Papad', 40, 1],
    ['Drinks', 'Sweet Lassi', 70, 1],
    ['Drinks', 'Mango Lassi', 90, 1],
    ['Drinks', 'Buttermilk', 40, 1],
    ['Drinks', 'Jaljeera', 40, 1],
    ['Drinks', 'Fresh Lime Soda', 60, 1],
    ['Drinks', 'Cold Coffee', 90, 1],
    ['Drinks', 'Masala Chai', 25, 1],
    ['Drinks', 'Cold Drink', 40, 1],
    ['Drinks', 'Mineral Water', 20, 1],
    ['Desserts', 'Gulab Jamun (2 pcs)', 70, 1],
    ['Desserts', 'Phirni', 80, 1],
    ['Desserts', 'Sheer Khurma', 90, 1],
    ['Desserts', 'Shahi Tukda', 100, 1],
    ['Desserts', 'Kulfi', 80, 1],
    ['Desserts', 'Ice Cream Scoop', 60, 1]
  ];
  const MENU_VERSION = 2;

  const defaultDishes = () => DEFAULT_MENU.map((m, i) => ({
    id: 'd-' + slug(m[1]), cat: m[0], name: m[1], price: m[2], veg: !!m[3], ord: i
  }));

  function freshDb() {
    return {
      menu: defaultDishes(),
      bills: [],
      history: [],
      nextBill: 1001,
      menuVersion: MENU_VERSION,
      settings: {
        name: 'Kababji',
        tagline: 'Grill & Hotel',
        address: 'Main Road, Mumbai, Maharashtra',
        phone: '',
        gstin: '',
        gstRate: 5
      }
    };
  }

  function mergeDb(d) {
    const base = freshDb();
    const out = Object.assign(base, d, { settings: Object.assign(base.settings, (d && d.settings) || {}) });
    out.menuVersion = (d && d.menuVersion) || 1;
    ['menu', 'bills', 'history'].forEach(k => { if (!Array.isArray(out[k])) out[k] = []; });
    return out;
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) return mergeDb(JSON.parse(raw));
    } catch (e) { /* fall through */ }
    return freshDb();
  }

  let db = load();

  const NON_VEG = /chicken|mutton|egg|fish|prawn|seekh|galouti|keema|nihari|tangdi|boti|kakori|reshmi|afghani/i;
  function normalize() {
    db.menu.forEach((m, i) => {
      if (typeof m.ord !== 'number') m.ord = i;
      if (typeof m.veg !== 'boolean') m.veg = !NON_VEG.test(m.name) || /paneer|veg/i.test(m.name);
    });
    db.menu.sort((a, b) => a.ord - b.ord);
    db.bills.sort((a, b) => b.date.localeCompare(a.date));
    db.history.sort((a, b) => b.date.localeCompare(a.date));
  }

  function migrateMenu() {
    if (db.menuVersion >= MENU_VERSION) return;
    const have = new Set(db.menu.map(m => m.name.toLowerCase()));
    let ord = db.menu.reduce((s, m) => Math.max(s, m.ord), 0) + 1;
    defaultDishes().forEach(d => {
      if (!have.has(d.name.toLowerCase())) { d.ord = ord++; db.menu.push(d); }
    });
    db.menuVersion = MENU_VERSION;
  }

  function saveLocal() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(db)); }
    catch (e) { toast('Could not save. Browser storage is full or blocked.', 'err'); }
  }

  async function syncToMySql() {
    try {
      const res = await fetch('/api/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(db)
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
    } catch (err) {
      toast('Saved locally, but could not reach Flask/MySQL server.', 'err');
    }
  }

  function save() {
    saveLocal();
    syncToMySql();
    cloud.schedule();
  }

  async function initFromMySql() {
    try {
      const res = await fetch('/api/state');
      if (!res.ok) return;
      const remoteDb = await res.json();
      if (remoteDb && Array.isArray(remoteDb.menu) && remoteDb.menu.length) {
        db = mergeDb(remoteDb);
        normalize();
        migrateMenu();
        saveLocal();
        applyBrand();
        updateCustList();
        refreshSide();
        renderView(currentView);
        if (currentView === 'menu') fillSettings(true);
      } else {
        await syncToMySql();
      }
    } catch (err) {
      // Fallback to localStorage if Flask server is offline
    }
  }

  normalize();
  migrateMenu();
  saveLocal();

  function logEvent(kind, text, amount, ref, whenISO) {
    db.history.push({
      id: uid('h'), date: whenISO || new Date().toISOString(), kind: kind, text: text,
      amount: amount == null ? null : round2(amount), ref: ref || ''
    });
    if (db.history.length > 3000) {
      db.history.sort((a, b) => b.date.localeCompare(a.date));
      db.history.length = 3000;
    }
  }

  /* =========================================================
     Customers autocomplete (from past bills)
     ========================================================= */
  function knownCustomers() {
    const map = new Map();
    db.bills.forEach(b => {
      const name = (b.customer && b.customer.name || '').trim();
      const k = keyOf(name);
      if (!k) return;
      if (!map.has(k)) {
        map.set(k, { key: k, name: name, phone: (b.customer && b.customer.phone) || '' });
      } else if (b.customer && b.customer.phone && !map.get(k).phone) {
        map.get(k).phone = b.customer.phone;
      }
    });
    return map;
  }

  function updateCustList() {
    $('#custList').innerHTML = Array.from(knownCustomers().values())
      .map(c => '<option value="' + esc(c.name) + '"></option>').join('');
  }

  /* =========================================================
     Billing calculation
     ========================================================= */
  function calc(d) {
    const subtotal = round2(d.items.reduce((s, i) => s + i.price * i.qty, 0));
    const dv = Math.max(0, d.discVal);
    const disc = round2(d.discType === 'pct' ? subtotal * Math.min(dv, 100) / 100 : Math.min(dv, subtotal));
    const taxable = round2(subtotal - disc);
    const gstRate = num(db.settings.gstRate);
    const gst = round2(taxable * gstRate / 100);
    const raw = taxable + gst;
    const total = Math.round(raw);
    const tendered = d.received === null ? total : Math.max(0, d.received);
    const received = Math.min(tendered, total);
    const balanceDue = round2(Math.max(0, total - received));
    return {
      subtotal, disc, taxable, gstRate, gst, total,
      tendered, received, change: round2(tendered - received),
      balanceDue
    };
  }

  const TYPE_LABEL = { dine: 'Dine-in', take: 'Takeaway', deliv: 'Delivery' };
  const MODE_LABEL = { cash: 'Cash', upi: 'UPI', card: 'Card', credit: 'Other' };

  function commitBill(d, whenISO) {
    const t = calc(d);
    const name = d.name.trim();
    const when = whenISO || new Date().toISOString();
    const no = Math.max(db.nextBill, db.bills.reduce((s, b) => Math.max(s, b.no), 0) + 1);
    db.nextBill = no + 1;
    const bill = {
      id: uid('b'),
      no: no,
      date: when,
      customer: { name: name, phone: d.phone.trim() },
      type: d.type,
      table: d.type === 'dine' ? d.table.trim() : '',
      items: d.items.map(i => ({ id: i.id, name: i.name, price: i.price, qty: i.qty })),
      subtotal: t.subtotal,
      discount: t.disc,
      discountNote: d.discType === 'pct' && d.discVal > 0 ? d.discVal + '%' : '',
      gstRate: t.gstRate,
      gst: t.gst,
      total: t.total,
      mode: d.mode,
      received: t.received,
      due: t.balanceDue
    };
    db.bills.unshift(bill);
    logEvent('bill',
      'Bill #' + bill.no + (name ? ' for ' + name : '') + ' (' + (MODE_LABEL[bill.mode] || bill.mode) + ')',
      t.total, bill.id, when);
    return bill;
  }

  /* =========================================================
     Printing and dialogs
     ========================================================= */
  function printHtml(html, cls) {
    const area = $('#print-area');
    area.className = cls;
    area.innerHTML = html;
    document.body.classList.add('is-printing');
    const done = () => {
      document.body.classList.remove('is-printing');
      window.removeEventListener('afterprint', done);
      window.removeEventListener('pointerdown', done);
      window.removeEventListener('keydown', done);
    };
    window.addEventListener('afterprint', done);
    setTimeout(() => {
      window.addEventListener('pointerdown', done, { once: true });
      window.addEventListener('keydown', done, { once: true });
    }, 500);
    setTimeout(() => {
      try { window.print(); }
      catch (e) { done(); toast('Printing is blocked in this window. Open the site in Chrome or Edge.', 'err'); }
    }, 60);
  }

  const dlg = $('#dlg');
  function openDlg(html, cls) {
    dlg.className = cls || '';
    dlg.returnValue = '';
    dlg.innerHTML = html;
    if (!dlg.open) dlg.showModal();
  }
  function closeDlg() { if (dlg.open) dlg.close(); }
  dlg.addEventListener('click', e => {
    if (e.target === dlg || e.target.closest('[data-close]')) closeDlg();
  });

  function chooseDlg(title, text, options) {
    return new Promise(resolve => {
      openDlg(
        '<form method="dialog" class="dlg-box">' +
        '<div class="dlg-head"><h2>' + esc(title) + '</h2></div>' +
        '<div class="dlg-body"><p>' + esc(text) + '</p></div>' +
        '<div class="dlg-foot">' + options.map(o =>
          '<button class="btn ' + (o.cls || '') + '" value="' + esc(o.v) + '" type="submit">' + esc(o.label) + '</button>'
        ).join('') + '</div></form>', 'wide-dlg');
      dlg.addEventListener('close', () => resolve(dlg.returnValue || 'cancel'), { once: true });
    });
  }
  const confirmDlg = (title, text, okLabel) => chooseDlg(title, text, [
    { v: 'no', label: 'Cancel' },
    { v: 'yes', label: okLabel || 'Delete', cls: 'danger' }
  ]).then(v => v === 'yes');

  /* ----- Receipt ----- */
  function receiptHtml(b) {
    const s = db.settings;
    const r = (l, v, cls) => '<div class="r ' + (cls || '') + '"><span>' + l + '</span><span>' + v + '</span></div>';
    const lines = b.items.map(i =>
      '<tr><td>' + esc(i.name) + '<br><small>' + money2(i.price) + ' each</small></td>' +
      '<td class="q">' + i.qty + '</td><td class="a">' + nf2.format(round2(i.price * i.qty)) + '</td></tr>'
    ).join('');
    const who = b.customer.name ? esc(b.customer.name) + (b.customer.phone ? ' (' + esc(b.customer.phone) + ')' : '') : 'Walk-in';
    const where = TYPE_LABEL[b.type] + (b.type === 'dine' && b.table ? ' / Table ' + esc(b.table) : '');
    let out = '<div class="receipt">' +
      '<div class="c"><h3>' + esc(s.name) + '</h3>' +
      (s.tagline ? '<div>' + esc(s.tagline) + '</div>' : '') +
      (s.address ? '<small>' + esc(s.address) + '</small><br>' : '') +
      (s.phone ? '<small>Ph: ' + esc(s.phone) + '</small><br>' : '') +
      (s.gstin ? '<small>GSTIN: ' + esc(s.gstin) + '</small>' : '') + '</div><hr>' +
      r('Bill #' + b.no, fmtDate(b.date)) +
      r(where, fmtTime(b.date)) +
      '<div>Customer: ' + who + '</div><hr>' +
      '<table><thead><tr><th style="text-align:left">Item</th><th class="q">Qty</th><th class="a">Amt</th></tr></thead><tbody>' + lines + '</tbody></table><hr>' +
      r('Subtotal', nf2.format(b.subtotal));
    if (b.discount > 0) out += r('Discount' + (b.discountNote ? ' (' + b.discountNote + ')' : ''), '-' + nf2.format(b.discount));
    if (b.gstRate > 0) out += r('GST (' + b.gstRate + '%)', nf2.format(b.gst));
    out += '<hr>' + r('TOTAL', money2(b.total), 'big') + '<hr>' +
      r('Paid (' + (MODE_LABEL[b.mode] || b.mode) + ')', money2(b.received));
    if (b.due > 0) out += r('Balance unpaid', money2(b.due));
    out += '<hr><div class="thanks">Thank you. Visit again!</div></div>';
    return out;
  }

  function viewBill(bill) {
    openDlg('<div class="dlg-box"><div class="dlg-head"><h2>Bill #' + bill.no + '</h2><button class="icon-x" data-close type="button" aria-label="Close">&times;</button></div>' +
      '<div class="dlg-body">' + receiptHtml(bill) + '</div>' +
      '<div class="dlg-foot"><button class="btn" data-close type="button">Close</button>' +
      '<button class="btn" id="dlgReorder" type="button">Reorder</button>' +
      '<button class="btn primary" id="dlgPrint" type="button">Print bill</button></div></div>', 'wide-dlg');
    $('#dlgPrint').addEventListener('click', () => { closeDlg(); printHtml(receiptHtml(bill), 'receipt-sheet'); });
    $('#dlgReorder').addEventListener('click', () => { closeDlg(); reorder(bill); });
  }

  /* =========================================================
     Navigation
     ========================================================= */
  const VIEWS = ['billing', 'bills', 'history', 'menu'];
  let currentView = 'billing';

  function show(v) {
    if (VIEWS.indexOf(v) < 0) v = 'billing';
    currentView = v;
    VIEWS.forEach(x => { $('#view-' + x).hidden = x !== v; });
    $$('.nav-btn').forEach(b => b.setAttribute('aria-current', b.dataset.view === v ? 'page' : 'false'));
    updateCustList();
    renderView(v);
    if (v === 'menu') fillSettings(true);
    try { history.replaceState(null, '', '#' + v); } catch (e) { /* ignore */ }
    window.scrollTo(0, 0);
    refreshSide();
  }

  function renderView(v) {
    if (v === 'billing') { renderCats(); renderDishes(); renderCart(); }
    if (v === 'bills') renderBills();
    if (v === 'history') renderHistory();
    if (v === 'menu') renderMenuAdmin();
  }

  function refreshSide() {
    const todayBills = db.bills.filter(b => inRange(b.date, 'today'));
    const todaySales = todayBills.reduce((s, b) => s + b.total, 0);
    $('#footToday').textContent = money(todaySales);
    $('#footBills').textContent = String(todayBills.length);
  }

  const THEME_KEY = 'kababji.theme';
  function applyTheme(theme) {
    const dark = theme === 'dark';
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    const toggle = $('#themeToggle');
    if (toggle) {
      toggle.innerHTML = '<span class="theme-icon" aria-hidden="true">' + (dark ? '☀' : '☾') + '</span><span class="theme-label">' + (dark ? 'Light mode' : 'Dark mode') + '</span>';
      toggle.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
    }
  }
  applyTheme(localStorage.getItem(THEME_KEY) || 'light');
  $('#themeToggle').addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
  });

  function applyBrand() {
    $('#brandName').textContent = db.settings.name || 'Kababji';
    $('#brandTag').textContent = db.settings.tagline || '';
    document.title = (db.settings.name || 'Kababji') + ' | Billing';
  }

  function inRange(iso, range) {
    const d = new Date(iso);
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (range === 'today') return d >= start;
    if (range === 'week') { const w = new Date(start); w.setDate(w.getDate() - 6); return d >= w; }
    if (range === 'month') return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    return true;
  }

  /* =========================================================
     NEW BILL view
     ========================================================= */
  const cart = {
    items: [], type: 'dine', table: '', name: '', phone: '',
    discVal: 0, discType: 'flat', mode: 'cash', received: null
  };
  let activeCat = 'All';
  let menuQ = '';

  const vmark = veg => '<i class="vm' + (veg ? '' : ' non') + '" title="' + (veg ? 'Veg' : 'Non-veg') + '"></i>';

  function renderCats() {
    const cats = ['All'].concat(Array.from(new Set(db.menu.map(m => m.cat))));
    if (cats.indexOf(activeCat) < 0) activeCat = 'All';
    $('#catChips').innerHTML = cats.map(c =>
      '<button type="button" class="chip" data-cat="' + esc(c) + '" aria-pressed="' + (c === activeCat) + '">' + esc(c) + '</button>'
    ).join('');
  }

  function renderDishes() {
    const q = menuQ.trim().toLowerCase();
    const list = db.menu.filter(m =>
      (activeCat === 'All' || m.cat === activeCat) &&
      (!q || m.name.toLowerCase().indexOf(q) >= 0 || m.cat.toLowerCase().indexOf(q) >= 0));
    const grid = $('#dishGrid');
    if (!list.length) {
      grid.innerHTML = '<div class="empty" style="grid-column:1/-1"><b>No dishes found</b>Try another word, or add dishes in Menu &amp; Setup.</div>';
      return;
    }
    grid.innerHTML = list.map(m => {
      const inCart = cart.items.find(i => i.id === m.id);
      return '<button type="button" class="dish' + (inCart ? ' in-cart' : '') + '" data-id="' + esc(m.id) + '">' +
        '<span class="dish-top">' + vmark(m.veg) + '<span class="dish-cat">' + esc(m.cat) + '</span></span>' +
        '<span class="dish-name">' + esc(m.name) + '</span>' +
        '<span class="dish-foot"><span class="dish-price">' + money(m.price) + '</span><span class="dish-add" aria-hidden="true">+</span></span>' +
        (inCart ? '<span class="dish-qty">' + inCart.qty + '</span>' : '') + '</button>';
    }).join('');
  }

  function addItem(id) {
    const m = db.menu.find(x => x.id === id);
    if (!m) return;
    const ex = cart.items.find(i => i.id === id);
    if (ex) ex.qty++;
    else cart.items.push({ id: m.id, name: m.name, price: m.price, qty: 1 });
    renderCart();
    renderDishes();
  }

  function renderCart() {
    const list = $('#cartList');
    if (!cart.items.length) {
      list.innerHTML = '<div class="empty"><b>No items yet</b>Tap a dish to add it to this bill.</div>';
    } else {
      list.innerHTML = cart.items.map(i =>
        '<div class="line" data-id="' + esc(i.id) + '">' +
        '<div><span class="line-name">' + esc(i.name) + '</span><span class="line-rate">' + money(i.price) + ' each</span></div>' +
        '<div class="step"><button type="button" data-act="dec" aria-label="Decrease quantity">&minus;</button><span>' + i.qty + '</span><button type="button" data-act="inc" aria-label="Increase quantity">+</button></div>' +
        '<span class="line-amt">' + nf2.format(round2(i.price * i.qty)) + '</span>' +
        '<button type="button" class="icon-x" data-act="del" aria-label="Remove ' + esc(i.name) + '">&times;</button></div>'
      ).join('');
    }
    $('#billNo').textContent = '#' + Math.max(db.nextBill, db.bills.reduce((s, b) => Math.max(s, b.no), 0) + 1);
    updateTotals();
  }

  function updateTotals() {
    const t = calc(cart);
    const row = (l, v, cls) => '<div class="row ' + (cls || '') + '"><span>' + l + '</span><span>' + v + '</span></div>';
    let h = row('Subtotal', money2(t.subtotal));
    if (t.disc > 0) h += row('Discount', '-' + money2(t.disc));
    if (t.gstRate > 0) h += row('GST (' + t.gstRate + '%)', money2(t.gst));
    h += row('Total', money(t.total), 'total');
    $('#totals').innerHTML = h;

    const rec = $('#received');
    if (cart.received === null && document.activeElement !== rec) rec.value = t.received;

    const note = $('#dueNote');
    if (!cart.items.length || t.total === 0) {
      note.hidden = true;
    } else if (t.balanceDue > 0) {
      note.hidden = false;
      note.className = 'note warn';
      note.textContent = 'Short by ' + money(t.balanceDue) + ' (full amount is ' + money(t.total) + ').';
    } else {
      note.hidden = false;
      note.className = 'note ok';
      note.textContent = t.change > 0 ? 'Paid in full. Return ' + money(t.change) + ' change.' : 'Paid in full.';
    }

    const empty = !cart.items.length;
    $('#btnSave').disabled = $('#btnSavePrint').disabled = empty;
    $('#btnSave').title = $('#btnSavePrint').title = empty ? 'Add a dish first' : '';
    refreshFab(t);
  }

  function syncTypeUi() {
    $$('#typeSeg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.type === cart.type));
    $('#tableField').hidden = cart.type !== 'dine';
    $('#phoneField').classList.toggle('wide', cart.type !== 'dine');
  }
  function syncModeUi() {
    $$('#modeSeg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === cart.mode));
  }
  function syncCartInputs() {
    $('#custName').value = cart.name;
    $('#custPhone').value = cart.phone;
    $('#tableNo').value = cart.table;
    $('#discVal').value = cart.discVal || '';
    $('#discType').value = cart.discType;
    $('#received').value = '';
    syncTypeUi();
    syncModeUi();
  }

  function resetCart() {
    Object.assign(cart, {
      items: [], table: '', name: '', phone: '',
      discVal: 0, discType: 'flat', mode: 'cash', received: null
    });
    syncCartInputs();
    renderCart();
    renderDishes();
  }

  function reorder(bill) {
    Object.assign(cart, {
      items: bill.items.map(i => {
        const m = db.menu.find(x => x.id === i.id);
        return { id: i.id, name: m ? m.name : i.name, price: m ? m.price : i.price, qty: i.qty };
      }),
      type: bill.type, table: bill.table || '', name: bill.customer.name, phone: bill.customer.phone || '',
      discVal: 0, discType: 'flat', mode: 'cash', received: null
    });
    syncCartInputs();
    show('billing');
    toast('Dishes from bill #' + bill.no + ' added at today’s prices.');
  }

  function saveCurrentBill(print) {
    if (!cart.items.length) { toast('Add at least one dish first.', 'err'); return; }
    const bill = commitBill(cart);
    save();
    resetCart();
    refreshSide();
    updateCustList();
    toast('Bill #' + bill.no + ' saved.');
    if (print) printHtml(receiptHtml(bill), 'receipt-sheet');
  }

  let panelVisible = false;
  function refreshFab(t) {
    const fab = $('#cartFab');
    const count = cart.items.reduce((s, i) => s + i.qty, 0);
    fab.hidden = !(currentView === 'billing' && count > 0 && !panelVisible && window.innerWidth <= 1180);
    t = t || calc(cart);
    fab.textContent = 'View bill · ' + count + (count === 1 ? ' item' : ' items') + ' · ' + money(t.total);
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(es => { panelVisible = es[0].isIntersecting; refreshFab(); }, { threshold: 0.15 })
      .observe($('#billPanel'));
  }
  window.addEventListener('resize', () => refreshFab());
  $('#cartFab').addEventListener('click', () => $('#billPanel').scrollIntoView({ behavior: 'smooth', block: 'start' }));

  $('#menuSearch').addEventListener('input', e => { menuQ = e.target.value; renderDishes(); });
  $('#catChips').addEventListener('click', e => {
    const b = e.target.closest('.chip');
    if (!b) return;
    activeCat = b.dataset.cat;
    renderCats();
    renderDishes();
  });
  $('#dishGrid').addEventListener('click', e => {
    const b = e.target.closest('.dish');
    if (b) addItem(b.dataset.id);
  });
  $('#cartList').addEventListener('click', e => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const id = btn.closest('.line').dataset.id;
    const i = cart.items.findIndex(x => x.id === id);
    if (i < 0) return;
    if (btn.dataset.act === 'inc') cart.items[i].qty++;
    if (btn.dataset.act === 'dec') cart.items[i].qty--;
    if (btn.dataset.act === 'del' || cart.items[i].qty <= 0) cart.items.splice(i, 1);
    renderCart();
    renderDishes();
  });
  $('#typeSeg').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    cart.type = b.dataset.type;
    syncTypeUi();
  });
  $('#modeSeg').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    cart.mode = b.dataset.mode;
    cart.received = null;
    syncModeUi();
    updateTotals();
  });
  $('#custName').addEventListener('input', e => {
    cart.name = e.target.value;
    const c = knownCustomers().get(keyOf(cart.name));
    if (c && c.phone && !$('#custPhone').value) { $('#custPhone').value = c.phone; cart.phone = c.phone; }
  });
  $('#custPhone').addEventListener('input', e => { cart.phone = e.target.value; });
  $('#tableNo').addEventListener('input', e => { cart.table = e.target.value; });
  $('#discVal').addEventListener('input', e => { cart.discVal = num(e.target.value); updateTotals(); });
  $('#discType').addEventListener('change', e => { cart.discType = e.target.value; updateTotals(); });
  $('#received').addEventListener('input', e => {
    cart.received = e.target.value === '' ? null : num(e.target.value);
    updateTotals();
  });
  $('#btnClear').addEventListener('click', () => { resetCart(); });
  $('#btnSave').addEventListener('click', () => saveCurrentBill(false));
  $('#btnSavePrint').addEventListener('click', () => saveCurrentBill(true));

  /* =========================================================
     BILLS view
     ========================================================= */
  let billRange = 'today';
  let billQ = '';

  function renderBills() {
    const q = billQ.trim().toLowerCase();
    const list = db.bills.filter(b =>
      inRange(b.date, billRange) &&
      (!q || String(b.no).indexOf(q) >= 0 || b.customer.name.toLowerCase().indexOf(q) >= 0 || (b.customer.phone || '').indexOf(q) >= 0));
    const sum = f => round2(list.reduce((s, b) => s + f(b), 0));
    const by = m => sum(b => b.mode === m ? b.received : 0);
    const label = { today: 'today', week: 'last 7 days', month: 'this month', all: 'all time' }[billRange];

    $('#billBand').innerHTML =
      '<div class="stat"><span class="eyebrow">Sales</span><b>' + money(sum(b => b.total)) + '</b><small>' + label + '</small></div>' +
      '<div class="stat"><span class="eyebrow">Bills</span><b>' + list.length + '</b><small>' + label + '</small></div>' +
      '<div class="stat"><span class="eyebrow">Received</span><b>' + money(sum(b => b.received)) + '</b><small>' + label + '</small></div>' +
      '<div class="stat"><span class="eyebrow">By mode</span><b>' + money(by('cash')) + '</b><small>Cash · UPI ' + money(by('upi')) + '</small></div>';

    $('#billRows').innerHTML = list.map(b => {
      const unpaid = round2(b.due || 0);
      const status = unpaid <= 0 ? '<span class="badge paid">Paid</span>'
        : b.received > 0 ? '<span class="badge part">Part paid</span>'
        : '<span class="badge part">Unpaid</span>';
      const count = b.items.reduce((s, i) => s + i.qty, 0);
      return '<tr data-id="' + esc(b.id) + '">' +
        '<td class="mono">#' + b.no + '</td>' +
        '<td>' + fmtStamp(b.date) + '</td>' +
        '<td>' + (b.customer.name ? esc(b.customer.name) : '<span class="muted">Walk-in</span>') + '</td>' +
        '<td class="num">' + count + '</td>' +
        '<td class="num"><b>' + money(b.total) + '</b></td>' +
        '<td>' + status + '</td>' +
        '<td>' + (MODE_LABEL[b.mode] || b.mode) + '</td>' +
        '<td class="num"><span class="actions">' +
        '<button class="btn sm" data-act="view" type="button">View</button>' +
        '<button class="btn sm" data-act="print" type="button">Print</button>' +
        '<button class="btn sm" data-act="reorder" type="button">Reorder</button>' +
        '<button class="btn sm danger-ghost" data-act="del" type="button">Delete</button></span></td></tr>';
    }).join('');

    const empty = $('#billEmpty');
    empty.hidden = list.length > 0;
    if (!list.length) {
      empty.innerHTML = db.bills.length
        ? '<b>No bills match</b>Try another date range or search.'
        : '<b>No bills yet</b>Create your first bill from New bill, or load sample data in Menu &amp; Setup.';
    }
  }

  async function deleteBill(bill) {
    if (!(await confirmDlg('Delete bill #' + bill.no + '?', 'This cannot be undone.', 'Delete bill'))) return false;
    db.bills = db.bills.filter(b => b.id !== bill.id);
    logEvent('bill-del', 'Bill #' + bill.no + (bill.customer.name ? ' for ' + bill.customer.name : '') + ' deleted', bill.total);
    save();
    refreshSide();
    updateCustList();
    toast('Bill #' + bill.no + ' deleted.');
    return true;
  }

  $('#billSearch').addEventListener('input', e => { billQ = e.target.value; renderBills(); });
  $('#billRange').addEventListener('change', e => { billRange = e.target.value; renderBills(); });
  $('#billRows').addEventListener('click', async e => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const bill = db.bills.find(b => b.id === btn.closest('tr').dataset.id);
    if (!bill) return;
    const act = btn.dataset.act;
    if (act === 'print') printHtml(receiptHtml(bill), 'receipt-sheet');
    if (act === 'view') viewBill(bill);
    if (act === 'reorder') reorder(bill);
    if (act === 'del' && await deleteBill(bill)) renderBills();
  });

  /* =========================================================
     HISTORY view
     ========================================================= */
  let histKind = 'all';
  let histRange = 'week';
  let histQ = '';
  const KIND = {
    bill: { label: 'Bill saved', cls: 'paid' },
    'bill-del': { label: 'Bill deleted', cls: 'del' },
    menu: { label: 'Menu', cls: 'part' },
    setup: { label: 'Setup', cls: 'part' },
    data: { label: 'Data', cls: 'part' }
  };
  const GROUP = {
    all: ['bill', 'bill-del', 'menu', 'setup', 'data'],
    bills: ['bill', 'bill-del'],
    changes: ['menu', 'setup', 'data']
  };

  function renderHistory() {
    const q = histQ.trim().toLowerCase();
    const kinds = GROUP[histKind] || GROUP.all;
    const list = db.history.filter(h =>
      inRange(h.date, histRange) && kinds.indexOf(h.kind) >= 0 && (!q || h.text.toLowerCase().indexOf(q) >= 0));
    const sumKind = k => round2(list.filter(h => h.kind === k).reduce((s, h) => s + (h.amount || 0), 0));
    const bills = list.filter(h => h.kind === 'bill');
    const changes = list.filter(h => ['menu', 'setup', 'data'].indexOf(h.kind) >= 0);

    $('#histBand').innerHTML =
      '<div class="stat"><span class="eyebrow">Events</span><b>' + list.length + '</b><small>in this view</small></div>' +
      '<div class="stat"><span class="eyebrow">Bills saved</span><b>' + bills.length + '</b><small>' + money(sumKind('bill')) + ' billed</small></div>' +
      '<div class="stat"><span class="eyebrow">Changes</span><b>' + changes.length + '</b><small>menu, setup &amp; data</small></div>';

    $('#histRows').innerHTML = list.slice(0, 400).map(h => {
      const k = KIND[h.kind] || { label: h.kind, cls: 'part' };
      const bill = h.kind === 'bill' ? db.bills.find(b => b.id === h.ref) : null;
      return '<tr data-id="' + esc(h.id) + '"' + (bill ? ' data-bill="' + esc(bill.id) + '"' : '') + '>' +
        '<td>' + fmtStamp(h.date) + '</td>' +
        '<td><span class="badge ' + k.cls + '">' + k.label + '</span></td>' +
        '<td>' + esc(h.text) + '</td>' +
        '<td class="num">' + (h.amount == null ? '' : '<b>' + money(h.amount) + '</b>') + '</td>' +
        '<td class="num">' + (bill ? '<button class="btn sm" data-act="view" type="button">View</button>' : '') + '</td></tr>';
    }).join('');

    const empty = $('#histEmpty');
    empty.hidden = list.length > 0;
    if (!list.length) {
      empty.innerHTML = db.history.length
        ? '<b>Nothing matches</b>Try another type, date range or search.'
        : '<b>No history yet</b>Bills and menu changes will be listed here as you work.';
    }
  }

  $('#histSearch').addEventListener('input', e => { histQ = e.target.value; renderHistory(); });
  $('#histKind').addEventListener('change', e => { histKind = e.target.value; renderHistory(); });
  $('#histRange').addEventListener('change', e => { histRange = e.target.value; renderHistory(); });
  $('#histRows').addEventListener('click', e => {
    const btn = e.target.closest('button[data-act="view"]');
    if (!btn) return;
    const bill = db.bills.find(b => b.id === btn.closest('tr').dataset.bill);
    if (bill) viewBill(bill);
  });

  /* =========================================================
     MENU & SETUP view
     ========================================================= */
  let editingId = null;

  function fillSettings(force) {
    const form = $('#settingsForm');
    if (!force && form.contains(document.activeElement)) return;
    const s = db.settings;
    $('#setName').value = s.name;
    $('#setTag').value = s.tagline;
    $('#setAddr').value = s.address;
    $('#setPhone').value = s.phone;
    $('#setGst').value = s.gstRate;
    $('#setGstin').value = s.gstin;
  }

  function renderMenuAdmin() {
    $('#catList').innerHTML = Array.from(new Set(db.menu.map(m => m.cat)))
      .map(c => '<option value="' + esc(c) + '"></option>').join('');
    const q = $('#adminSearch').value.trim().toLowerCase();
    const list = db.menu.filter(m => !q || m.name.toLowerCase().indexOf(q) >= 0 || m.cat.toLowerCase().indexOf(q) >= 0);
    $('#adminRows').innerHTML = list.length ? list.map(m =>
      '<tr data-id="' + esc(m.id) + '"><td>' + vmark(m.veg) + esc(m.name) + '</td><td>' + esc(m.cat) + '</td>' +
      '<td class="num">' + money(m.price) + '</td>' +
      '<td class="num"><span class="actions"><button class="btn sm" data-act="edit" type="button">Edit</button>' +
      '<button class="btn sm danger-ghost" data-act="del" type="button">Delete</button></span></td></tr>'
    ).join('') : '<tr><td colspan="4"><div class="empty"><b>No dishes</b>Add your first dish above.</div></td></tr>';
  }

  function endEdit() {
    editingId = null;
    $('#itemForm').reset();
    $('#itemSubmit').textContent = 'Add dish';
    $('#itemCancel').hidden = true;
  }

  $('#adminSearch').addEventListener('input', renderMenuAdmin);
  $('#itemCancel').addEventListener('click', endEdit);
  $('#itemForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('#itemName').value.trim();
    const cat = $('#itemCat').value.trim() || 'Other';
    const priceRaw = $('#itemPrice').value;
    const veg = $('#itemVeg').value === '1';
    if (!name) { toast('Enter the dish name.', 'err'); $('#itemName').focus(); return; }
    if (priceRaw === '' || num(priceRaw) < 0) { toast('Enter a price.', 'err'); $('#itemPrice').focus(); return; }
    const price = round2(num(priceRaw));
    if (editingId) {
      const m = db.menu.find(x => x.id === editingId);
      if (m) { m.name = name; m.cat = cat; m.price = price; m.veg = veg; }
      logEvent('menu', 'Edited dish: ' + name + ' (' + money(price) + ')');
      toast('Dish updated.');
    } else {
      db.menu.push({ id: uid('m'), name: name, cat: cat, price: price, veg: veg, ord: db.menu.reduce((s, m) => Math.max(s, m.ord), 0) + 1 });
      logEvent('menu', 'Added dish: ' + name + ' (' + money(price) + ')');
      toast(name + ' added to the menu.');
    }
    save();
    endEdit();
    renderMenuAdmin();
  });
  $('#adminRows').addEventListener('click', async e => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const m = db.menu.find(x => x.id === btn.closest('tr').dataset.id);
    if (!m) return;
    if (btn.dataset.act === 'edit') {
      editingId = m.id;
      $('#itemName').value = m.name;
      $('#itemCat').value = m.cat;
      $('#itemPrice').value = m.price;
      $('#itemVeg').value = m.veg ? '1' : '0';
      $('#itemSubmit').textContent = 'Save changes';
      $('#itemCancel').hidden = false;
      $('#itemName').focus();
      $('#itemForm').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    if (btn.dataset.act === 'del') {
      if (await confirmDlg('Delete ' + m.name + '?', 'Old bills keep their record of this dish.', 'Delete dish')) {
        db.menu = db.menu.filter(x => x.id !== m.id);
        cart.items = cart.items.filter(i => i.id !== m.id);
        if (editingId === m.id) endEdit();
        logEvent('menu', 'Deleted dish: ' + m.name);
        save();
        renderMenuAdmin();
        toast('Dish deleted.');
      }
    }
  });

  $('#settingsForm').addEventListener('submit', e => {
    e.preventDefault();
    const gst = num($('#setGst').value);
    if (gst < 0 || gst > 28) { toast('GST must be between 0 and 28.', 'err'); return; }
    db.settings = {
      name: $('#setName').value.trim() || 'Kababji',
      tagline: $('#setTag').value.trim(),
      address: $('#setAddr').value.trim(),
      phone: $('#setPhone').value.trim(),
      gstin: $('#setGstin').value.trim(),
      gstRate: gst
    };
    logEvent('setup', 'Shop details updated (GST ' + gst + '%)');
    save();
    applyBrand();
    toast('Shop details saved.');
  });

  /* ----- Backup, sample data, reset ----- */
  $('#btnExport').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'kababji-backup-' + toLocalInput(new Date()).slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('Backup downloaded.');
  });
  $('#btnImport').addEventListener('click', () => $('#fileImport').click());
  $('#fileImport').addEventListener('change', e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      let d;
      try {
        d = JSON.parse(reader.result);
        if (!Array.isArray(d.menu) || !Array.isArray(d.bills)) throw new Error('bad file');
      } catch (err) {
        toast('That file is not a Kababji backup.', 'err');
        return;
      }
      const cloudNote = cloud.user ? ' The cloud copy is replaced too.' : '';
      if (!(await confirmDlg('Restore this backup?', 'It replaces everything currently saved.' + cloudNote, 'Restore'))) return;
      db = mergeDb(d);
      normalize();
      migrateMenu();
      logEvent('data', 'Backup restored');
      save();
      applyBrand();
      resetCart();
      show(currentView);
      toast('Backup restored.');
    };
    reader.readAsText(file);
  });

  function loadSample() {
    const pick = (name, qty) => {
      const m = db.menu.find(x => x.name === name);
      return m ? { id: m.id, name: m.name, price: m.price, qty: qty } : null;
    };
    const at = (daysAgo, h, mi) => { const d = new Date(); d.setDate(d.getDate() - daysAgo); d.setHours(h, mi, 0, 0); return d; };
    const base = { type: 'dine', table: '', name: '', phone: '', discVal: 0, discType: 'flat', mode: 'cash', received: null };
    const samples = [
      { when: at(4, 20, 15), name: 'Rahul Sharma', phone: '9820011122', mode: 'upi', items: [['Chicken Biryani', 3], ['Sweet Lassi', 3]] },
      { when: at(3, 21, 5), name: 'Mohammed Irfan', phone: '9892233445', mode: 'cash', type: 'take', items: [['Mutton Galouti Kebab', 2], ['Rumali Roti', 6]] },
      { when: at(2, 13, 40), name: 'Sunita Patil', phone: '9769988776', mode: 'cash', items: [['Chicken Tikka', 2], ['Butter Naan', 4], ['Fresh Lime Soda', 2]] },
      { when: at(1, 19, 30), mode: 'upi', table: '5', items: [['Chicken Seekh Kebab', 2], ['Tandoori Roti', 4], ['Cold Drink', 2]] },
      { when: at(0, 12, 50), mode: 'cash', table: '2', discVal: 10, discType: 'pct', items: [['Afghani Chicken', 1], ['Garlic Naan', 2], ['Masala Chai', 2]] },
      { when: at(0, 14, 5), mode: 'upi', type: 'deliv', name: 'Neha Kulkarni', phone: '9833377001', items: [['Chicken Tikka Roll', 2], ['Seekh Roll', 2], ['Gulab Jamun (2 pcs)', 2]] },
      { when: at(0, 15, 20), name: 'Rahul Sharma', phone: '9820011122', mode: 'cash', items: [['Mutton Biryani', 2], ['Phirni', 2]] }
    ];
    samples.sort((a, b) => a.when - b.when).forEach(s => {
      const items = s.items.map(i => pick(i[0], i[1])).filter(Boolean);
      if (!items.length) return;
      commitBill(Object.assign({}, base, s, { items: items }), s.when.toISOString());
    });
    logEvent('data', 'Sample bills loaded');
    normalize();
  }

  $('#btnSample').addEventListener('click', async () => {
    if (!(await confirmDlg('Load sample bills?', 'This adds a few example bills to what you already have. You can erase them later.', 'Load samples'))) return;
    loadSample();
    save();
    refreshSide();
    updateCustList();
    toast('Sample bills added. Check Bills and History.');
  });
  $('#btnReset').addEventListener('click', async () => {
    const cloudNote = cloud.user ? ' Because you are signed in to the cloud, the cloud copy is erased too.' : '';
    if (!(await confirmDlg('Erase everything?', 'All bills, history and your menu changes are deleted.' + cloudNote + ' Download a backup first if you need one.', 'Erase everything'))) return;
    db = freshDb();
    save();
    applyBrand();
    resetCart();
    show('billing');
    toast('All data erased.');
  });

  /* =========================================================
     CLOUD DATABASE (Firebase: Authentication + Firestore)
     ========================================================= */
  const CFG_KEY = 'kababji.cloud.cfg';
  const SYNC_KEY = 'kababji.cloud.synced';
  const FB_VERSION = '10.12.2';
  const COLS = ['menu', 'bills', 'history'];

  const STATES = {
    off: ['Cloud off', ''],
    connecting: ['Connecting…', 'busy'],
    syncing: ['Saving…', 'busy'],
    synced: ['Saved to cloud', 'ok'],
    offline: ['Offline', 'warn'],
    error: ['Sync problem', 'bad'],
    signedout: ['Signed out', 'warn']
  };
  const STATE_MSG = {
    off: 'Keep your bills safe online and use them on your phone and computer. Follow the steps below once.',
    connecting: 'Connecting to your cloud database…',
    syncing: 'Saving your latest changes to the cloud…',
    synced: 'Everything is saved to your cloud database.',
    offline: 'No connection. Your data is safe on this device and will upload when you are back online.',
    error: 'Something went wrong. Your data is still safe on this device.',
    signedout: 'Sign in to start saving to the cloud again.'
  };

  const cloud = {
    state: 'off', user: null, auth: null, fs: null, ref: null,
    unsubs: [], busy: false, again: false, timer: null, retry: null,
    schedule() {
      if (!cloud.ref) return;
      clearTimeout(cloud.timer);
      cloud.timer = setTimeout(syncUp, 700);
    }
  };

  let synced = loadSynced();
  function loadSynced() {
    try {
      const s = JSON.parse(localStorage.getItem(SYNC_KEY));
      if (s && typeof s === 'object' && s.menu) return s;
    } catch (e) { /* start clean */ }
    return emptySynced(null);
  }
  function emptySynced(uidValue) { return { uid: uidValue, menu: {}, bills: {}, history: {}, meta: {} }; }
  function saveSynced() { try { localStorage.setItem(SYNC_KEY, JSON.stringify(synced)); } catch (e) { /* ignore */ } }

  function setCloud(state, msg) {
    cloud.state = state;
    const st = STATES[state] || STATES.off;
    $('#cloudText').textContent = st[0];
    $('#cloudDot').className = 'dot ' + st[1];
    const badge = $('#cloudBadge');
    badge.textContent = st[0];
    badge.className = 'badge cloud-badge ' + st[1];
    $('#cloudMsg').textContent = msg || STATE_MSG[state] || '';
    $('#cloudForm').hidden = !!cloud.user;
    $('#cloudConnected').hidden = !cloud.user;
    $('#cloudWho').textContent = cloud.user ? (cloud.user.email || '') : '';
  }

  function friendly(e) {
    const c = (e && e.code) || '';
    const map = {
      'auth/invalid-credential': 'Wrong email or password.',
      'auth/wrong-password': 'Wrong email or password.',
      'auth/user-not-found': 'No account with this email. Use Create account first.',
      'auth/invalid-email': 'That email address does not look right.',
      'auth/email-already-in-use': 'This email already has an account. Use Sign in.',
      'auth/weak-password': 'The password needs at least 6 characters.',
      'auth/operation-not-allowed': 'Email/Password sign-in is not turned on in Firebase (Authentication, Sign-in method).',
      'auth/network-request-failed': 'No internet connection.',
      'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
      'auth/invalid-api-key': 'The API key in your Firebase config is not valid.',
      'auth/operation-not-supported-in-this-environment': 'Cloud sign-in does not work when this page is opened as a file. Open it from a web address instead (see the setup steps).',
      'permission-denied': 'The cloud refused access. Check that you pasted the Firestore rules from the steps above and pressed Publish.',
      'unavailable': 'Cannot reach the cloud right now.',
      'failed-precondition': 'The Firestore database has not been created yet in your Firebase project.'
    };
    if (map[c]) return map[c];
    if (e && e.message === 'script') return 'Could not load the cloud library. Check your internet connection.';
    return (e && e.message) ? e.message : 'Unknown error.';
  }

  function loadCfg() { try { return JSON.parse(localStorage.getItem(CFG_KEY)); } catch (e) { return null; } }
  function saveCfg(v) { try { localStorage.setItem(CFG_KEY, JSON.stringify(v)); } catch (e) { /* ignore */ } }

  function parseCfg(text) {
    const t = String(text || '').trim();
    if (!t) return null;
    let o = null;
    try { o = JSON.parse(t); } catch (e) { /* fall back */ }
    if (!o || typeof o !== 'object') {
      o = {};
      const re = /([A-Za-z_]+)\s*:\s*["']([^"']*)["']/g;
      let m;
      while ((m = re.exec(t))) o[m[1]] = m[2];
    }
    return o.apiKey && o.projectId && o.appId ? o : null;
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = () => reject(new Error('script'));
      document.head.appendChild(s);
    });
  }
  async function loadFirebase() {
    if (window.firebase && window.firebase.firestore && window.firebase.auth) return;
    const base = 'https://www.gstatic.com/firebasejs/' + FB_VERSION + '/';
    await loadScript(base + 'firebase-app-compat.js');
    await Promise.all([loadScript(base + 'firebase-auth-compat.js'), loadScript(base + 'firebase-firestore-compat.js')]);
  }

  async function cloudInit(cfg) {
    await loadFirebase();
    const fb = window.firebase;
    if (fb.apps.length && fb.app().options.projectId !== cfg.projectId) {
      throw new Error('Reload the page to switch to a different Firebase project.');
    }
    if (!fb.apps.length) fb.initializeApp(cfg);
    if (!cloud.auth) {
      cloud.auth = fb.auth();
      cloud.fs = fb.firestore();
      cloud.auth.onAuthStateChanged(onAuth, e => setCloud('error', friendly(e)));
    }
  }

  async function onAuth(user) {
    if (user) {
      if (cloud.user && cloud.user.uid === user.uid) { cloud.user = user; return; }
      cloud.user = user;
      setCloud('connecting');
      try { await startSync(user); }
      catch (e) { setCloud(navigator.onLine ? 'error' : 'offline', friendly(e)); }
    } else {
      stopSync();
      cloud.user = null;
      setCloud(loadCfg() ? 'signedout' : 'off');
    }
  }

  function stopSync() {
    cloud.unsubs.forEach(u => { try { u(); } catch (e) { /* ignore */ } });
    cloud.unsubs = [];
    cloud.ref = null;
    clearTimeout(cloud.timer);
    clearTimeout(cloud.retry);
  }

  async function startSync(user) {
    stopSync();
    const ref = cloud.fs.collection('shops').doc(user.uid);

    if (synced.uid !== user.uid) {
      synced = emptySynced(user.uid);
      saveSynced();
      const meta = await ref.collection('meta').doc('main').get();
      if (meta.exists) {
        const hasLocal = db.bills.length || db.history.length;
        const choice = await chooseDlg(
          'The cloud already has data',
          hasLocal
            ? 'This device has its own bills, and your cloud account has data too. Combine keeps everything from both. Use cloud data replaces what is on this device.'
            : 'Your cloud account already has your shop data. Load it onto this device?',
          [
            { v: 'cancel', label: 'Cancel' },
            { v: 'merge', label: 'Combine both', cls: hasLocal ? 'primary' : '' },
            { v: 'cloud', label: 'Use cloud data', cls: hasLocal ? '' : 'primary' }
          ]);
        if (choice === 'cancel') { await cloud.auth.signOut(); return; }
        if (choice === 'cloud') {
          db.menu = []; db.bills = []; db.history = [];
          saveLocal();
        }
      }
    }

    cloud.ref = ref;
    COLS.forEach(col => {
      cloud.unsubs.push(ref.collection(col).onSnapshot(
        snap => applyRemote(col, snap),
        err => setCloud('error', friendly(err))));
    });
    cloud.unsubs.push(ref.collection('meta').doc('main').onSnapshot(
      snap => applyMeta(snap),
      err => setCloud('error', friendly(err))));
    syncUp();
  }

  const metaDoc = () => ({ settings: db.settings, nextBill: db.nextBill });

  async function syncUp() {
    if (!cloud.ref) return;
    if (cloud.busy) { cloud.again = true; return; }
    cloud.busy = true;
    try {
      const ops = [];
      COLS.forEach(col => {
        const local = {};
        db[col].forEach(x => { local[x.id] = x; });
        Object.keys(local).forEach(id => {
          const j = stable(local[id]);
          if (synced[col][id] !== j) ops.push({ t: 'set', col: col, id: id, data: JSON.parse(JSON.stringify(local[id])), j: j });
        });
        Object.keys(synced[col]).forEach(id => { if (!local[id]) ops.push({ t: 'del', col: col, id: id }); });
      });
      const mj = stable(metaDoc());
      if (synced.meta.main !== mj) ops.push({ t: 'set', col: 'meta', id: 'main', data: JSON.parse(JSON.stringify(metaDoc())), j: mj });

      if (!ops.length) { setCloud('synced'); return; }
      setCloud(navigator.onLine ? 'syncing' : 'offline');
      for (let i = 0; i < ops.length; i += 400) {
        const chunk = ops.slice(i, i + 400);
        const batch = cloud.fs.batch();
        chunk.forEach(o => {
          const d = cloud.ref.collection(o.col).doc(o.id);
          if (o.t === 'set') batch.set(d, o.data); else batch.delete(d);
        });
        await batch.commit();
        chunk.forEach(o => { if (o.t === 'set') synced[o.col][o.id] = o.j; else delete synced[o.col][o.id]; });
        saveSynced();
      }
      setCloud('synced');
    } catch (e) {
      setCloud(navigator.onLine ? 'error' : 'offline', friendly(e));
      clearTimeout(cloud.retry);
      cloud.retry = setTimeout(syncUp, 15000);
    } finally {
      cloud.busy = false;
      if (cloud.again) { cloud.again = false; syncUp(); }
    }
  }

  function applyRemote(col, snap) {
    let changed = false;
    snap.docChanges().forEach(ch => {
      if (ch.doc.metadata.hasPendingWrites) return;
      const id = ch.doc.id;
      const arr = db[col];
      const idx = arr.findIndex(x => x.id === id);
      if (ch.type === 'removed') {
        if (idx >= 0) { arr.splice(idx, 1); changed = true; }
        delete synced[col][id];
        return;
      }
      const remote = ch.doc.data();
      remote.id = id;
      const sj = synced[col][id];
      if (idx < 0 && sj !== undefined) return;
      if (idx >= 0 && sj !== undefined && stable(arr[idx]) !== sj) return;
      const rj = stable(remote);
      if (idx >= 0) { if (stable(arr[idx]) !== rj) { arr[idx] = remote; changed = true; } }
      else { arr.push(remote); changed = true; }
      synced[col][id] = rj;
    });
    saveSynced();
    if (changed) { normalize(); saveLocal(); queueRefresh(); }
    if (!cloud.busy && cloud.state !== 'error') setCloud('synced');
  }

  function applyMeta(snap) {
    if (!snap.exists || snap.metadata.hasPendingWrites) return;
    const r = snap.data();
    let changed = false;
    if (typeof r.nextBill === 'number' && r.nextBill > db.nextBill) { db.nextBill = r.nextBill; changed = true; }
    const sj = synced.meta.main;
    let settingsDirty = false;
    if (sj !== undefined) {
      try { settingsDirty = stable(db.settings) !== stable(JSON.parse(sj).settings); } catch (e) { /* treat as clean */ }
    }
    if (r.settings && !settingsDirty && stable(r.settings) !== stable(db.settings)) {
      db.settings = Object.assign(freshDb().settings, r.settings);
      changed = true;
    }
    synced.meta.main = stable({ settings: r.settings, nextBill: r.nextBill });
    saveSynced();
    if (changed) { saveLocal(); queueRefresh(); }
  }

  let refreshTimer = null;
  function queueRefresh() {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => {
      applyBrand();
      updateCustList();
      refreshSide();
      renderView(currentView);
      if (currentView === 'menu') fillSettings(false);
    }, 200);
  }

  async function cloudAuth(mode) {
    const cfg = parseCfg($('#cloudCfg').value);
    const email = $('#cloudEmail').value.trim();
    const pw = $('#cloudPass').value;
    if (!cfg) { toast('Paste the firebaseConfig block from Firebase first.', 'err'); $('#cloudCfg').focus(); return; }
    if (!email || !pw) { toast('Enter your email and password.', 'err'); return; }
    setCloud('connecting');
    try {
      saveCfg({ config: cfg, email: email });
      await cloudInit(cfg);
      if (mode === 'signup') await cloud.auth.createUserWithEmailAndPassword(email, pw);
      else await cloud.auth.signInWithEmailAndPassword(email, pw);
      $('#cloudPass').value = '';
    } catch (e) {
      setCloud(cloud.user ? 'error' : 'signedout', friendly(e));
      toast(friendly(e), 'err');
    }
  }
  $('#cloudSignIn').addEventListener('click', () => cloudAuth('signin'));
  $('#cloudSignUp').addEventListener('click', () => cloudAuth('signup'));
  $('#cloudForm').addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') { e.preventDefault(); cloudAuth('signin'); }
  });
  $('#cloudSyncNow').addEventListener('click', async () => {
    await syncUp();
    toast(cloud.state === 'synced' ? 'Everything is saved to the cloud.' : 'Sync started.');
  });
  $('#cloudSignOut').addEventListener('click', async () => {
    try { await cloud.auth.signOut(); toast('Signed out. Your data stays on this device.'); }
    catch (e) { toast(friendly(e), 'err'); }
  });
  $('#cloudStatus').addEventListener('click', () => { show('menu'); $('#cloudPanel').scrollIntoView({ block: 'start' }); });
  $('#btnCopyRules').addEventListener('click', () => {
    const text = $('#rulesText').textContent;
    const ok = () => toast('Rules copied.');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, () => toast('Select the rules and copy them by hand.', 'err'));
    else toast('Select the rules and copy them by hand.', 'err');
  });
  window.addEventListener('online', () => { if (cloud.ref) syncUp(); });
  window.addEventListener('offline', () => { if (cloud.ref) setCloud('offline'); });

  function startCloudFromSaved() {
    const saved = loadCfg();
    setCloud('off');
    if (!saved || !saved.config) return;
    $('#cloudCfg').value = JSON.stringify(saved.config, null, 2);
    $('#cloudEmail').value = saved.email || '';
    setCloud('connecting');
    cloudInit(saved.config).then(() => {
    }).catch(e => setCloud(navigator.onLine ? 'error' : 'offline', friendly(e)));
  }

  /* =========================================================
     Start
     ========================================================= */
  $('#nav').addEventListener('click', e => {
    const b = e.target.closest('.nav-btn');
    if (b) show(b.dataset.view);
  });
  window.addEventListener('hashchange', () => {
    const v = location.hash.replace('#', '');
    if (VIEWS.indexOf(v) >= 0 && v !== currentView) show(v);
  });

  applyBrand();
  syncTypeUi();
  syncModeUi();
  show(VIEWS.indexOf(location.hash.replace('#', '')) >= 0 ? location.hash.replace('#', '') : 'billing');
  startCloudFromSaved();
  initFromMySql();
})();s