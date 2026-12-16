# Kababji Billing System

A full-stack web billing and restaurant management application built for **Kababji Grill & Hotel** using **Python**, **Flask**, and **MySQL**. It streamlines daily counter operations, itemized billing, GST calculations, payment tracking, and activity auditing.

## Features

- **Itemized Billing & Invoicing:** Create, calculate, and generate itemized customer bills with automatic subtotal and GST computation.
- **Menu Management:** Add, update, categorize, and manage food items and pricing.
- **Shop Settings:** Configure restaurant profile details, tax rates (GST), and receipt preferences.
- **Payment Tracking:** Record payment modes and track settled vs. pending bills.
- **Activity History Logs:** Maintain an audit trail of billing actions, edits, and system updates.
- **REST API & Database Persistence:** Structured JSON endpoints backed by a relational MySQL database (`pymysql`).

## Tech Stack

- **Backend:** Python, Flask
- **Database:** MySQL (`PyMySQL`)
- **Frontend:** HTML5, CSS3, JavaScript

## Project Structure

```text
Kabab-ji/
├── app.py                 # Main Flask application & API routes
├── requirements.txt       # Python dependencies
├── database/
│   └── schema.sql         # MySQL table definitions (adjust path if needed)
├── static/                # CSS, JavaScript, and image assets
├── templates/             # HTML templates for billing UI
└── README.md
