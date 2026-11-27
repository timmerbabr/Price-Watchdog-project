from pathlib import Path
import sqlite3

DB_PATH = Path(__file__).resolve().parent.parent / "price_watchdog.db"

def connect():
    conn = sqlite3.connect(DB_PATH, timeout=15)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys=ON")
    return conn

def init_db():
    with connect() as db:
        db.executescript('''
        CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            url TEXT NOT NULL UNIQUE,
            name TEXT NOT NULL DEFAULT 'Product',
            variant TEXT,
            target_price REAL NOT NULL,
            currency TEXT NOT NULL DEFAULT 'PKR',
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS price_checks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
            checked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            price REAL,
            currency TEXT,
            status TEXT NOT NULL,
            alert_sent INTEGER NOT NULL DEFAULT 0,
            reasoning TEXT
        );
        ''')

def list_products():
    with connect() as db:
        rows = db.execute('''SELECT p.*, (SELECT price FROM price_checks c WHERE c.product_id=p.id AND c.price IS NOT NULL ORDER BY c.id DESC LIMIT 1) current_price,
        (SELECT status FROM price_checks c WHERE c.product_id=p.id ORDER BY c.id DESC LIMIT 1) current_status,
        (SELECT checked_at FROM price_checks c WHERE c.product_id=p.id ORDER BY c.id DESC LIMIT 1) last_checked
        FROM products p ORDER BY p.id DESC''').fetchall()
        return [dict(r) for r in rows]

def get_product(product_id):
    with connect() as db:
        row = db.execute('SELECT * FROM products WHERE id=?', (product_id,)).fetchone()
        return dict(row) if row else None

def upsert_product(url, name, variant, target_price, currency='PKR'):
    with connect() as db:
        db.execute('''INSERT INTO products(url,name,variant,target_price,currency) VALUES(?,?,?,?,?)
        ON CONFLICT(url) DO UPDATE SET name=excluded.name, variant=excluded.variant, target_price=excluded.target_price, currency=excluded.currency''',
        (url, name or 'Product', variant, target_price, currency))
        row = db.execute('SELECT * FROM products WHERE url=?', (url,)).fetchone()
        return dict(row)

def save_check(product_id, price, currency, status, alert_sent, reasoning):
    with connect() as db:
        db.execute('INSERT INTO price_checks(product_id,price,currency,status,alert_sent,reasoning) VALUES(?,?,?,?,?,?)',
                  (product_id, price, currency, status, int(alert_sent), reasoning))

def history(product_id, limit=100):
    with connect() as db:
        return [dict(r) for r in db.execute('SELECT * FROM price_checks WHERE product_id=? ORDER BY checked_at DESC LIMIT ?', (product_id, limit)).fetchall()]

def delete_product(product_id):
    with connect() as db:
        db.execute('DELETE FROM products WHERE id=?', (product_id,))
