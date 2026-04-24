import csv, re, sys, os
from datetime import datetime

# ── Config ──────────────────────────────────────────────
CAPTAIN_CSV  = '/home/captainc/app.codshipx.com/Captain Ceylon (Pvt) Ltd.csv'
POWER_CSV    = '/home/captainc/app.codshipx.com/Order_details_updated (2).csv'
CAPTAIN_ID   = 300015
POWER_ID     = None  # will be fetched below
OUT_SQL      = '/home/captainc/app.codshipx.com/seed_orders.sql'

STATUS_MAP = {
    'delivered': 'delivered',
    'return received': 'returned',
    'return': 'returned',
    'dispatch to deliver': 'dispatched',
    'dispatch to destination': 'dispatched',
    'reschedule': 'in_transit',
    'failed to deliver': 'failed',
    'new': 'pending',
    'pending': 'pending',
}

def map_status(s):
    s = s.strip().lower()
    for k, v in STATUS_MAP.items():
        if k in s:
            return v
    return 'pending'

def norm_phone(p):
    d = re.sub(r'\D', '', p.strip())
    if len(d) == 9: return '0' + d
    if len(d) == 10 and d.startswith('0'): return d
    if len(d) == 11 and d.startswith('94'): return '0' + d[2:]
    if len(d) == 12 and d.startswith('094'): return '0' + d[3:]
    return ''

def parse_date(s):
    for fmt in ('%Y-%m-%d', '%m/%d/%Y', '%d/%m/%Y', '%Y-%m-%d %H:%M:%S'):
        try:
            return datetime.strptime(s.strip(), fmt).strftime('%Y-%m-%d %H:%M:%S')
        except:
            pass
    return datetime.now().strftime('%Y-%m-%d %H:%M:%S')

_counter = [0]
def gen_num():
    import random, string
    _counter[0] += 1
    suffix = str(_counter[0]).zfill(6)
    rand = ''.join(random.choices('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', k=4))
    return 'ORD-' + rand + suffix

def esc(s):
    return str(s).replace('\\', '\\\\').replace("'", "\\'")

def make_row(order_number, seller_id, cname, phone, alt_phone, addr, city, district,
             product, qty, amount, status, lead, created_at):
    disp_at  = created_at if status in ('dispatched','in_transit','delivered','returned') else 'NULL'
    deliv_at = created_at if status == 'delivered' else 'NULL'
    ret_at   = created_at if status == 'returned'  else 'NULL'
    lead_val = "'" + esc(lead) + "'" if lead else 'NULL'
    disp_val  = "'" + disp_at  + "'" if disp_at  != 'NULL' else 'NULL'
    deliv_val = "'" + deliv_at + "'" if deliv_at != 'NULL' else 'NULL'
    ret_val   = "'" + ret_at   + "'" if ret_at   != 'NULL' else 'NULL'

    return ("('" + esc(order_number) + "'," + str(seller_id) + ",'" + esc(cname) + "','" +
            esc(phone) + "','" + esc(alt_phone) + "','" + esc(addr) + "','" +
            esc(city) + "','" + esc(district) + "','" + esc(product) + "'," +
            str(qty) + "," + str(amount) + ",0,'cod','" + status + "',0,0,0," +
            lead_val + "," + disp_val + "," + deliv_val + "," + ret_val + ",'" +
            created_at + "','" + created_at + "')")

rows = []

# ── Captain Ceylon CSV ───────────────────────────────────
print('Parsing Captain Ceylon CSV...')
try:
    with open(CAPTAIN_CSV, 'r', encoding='utf-8-sig', errors='replace') as f:
        reader = csv.reader(f)
        next(reader)
        for row in reader:
            if len(row) < 11:
                continue
            store_id, created_date, cname, addr, district, city, ph1, ph2, lead, status_raw, total_col = row[:11]
            phone = norm_phone(ph1)
            if not phone:
                continue
            status     = map_status(status_raw)
            created_at = parse_date(created_date)
            product    = 'Product'
            amount     = 1590.0
            qty        = 1
            m = re.search(r'Item:\s*([^|]+)', total_col, re.I)
            if m: product = m.group(1).strip()[:200]
            m = re.search(r'Total:\s*([\d.]+)', total_col, re.I)
            if m: amount = float(m.group(1))
            m = re.search(r'Qty:\s*(\d+)', total_col, re.I)
            if m: qty = int(m.group(1))
            alt = norm_phone(ph2) if ph2 else ''
            rows.append(make_row(gen_num(), CAPTAIN_ID, cname or 'Unknown', phone, alt,
                                 addr or 'N/A', city or district, district or 'Colombo',
                                 product, qty, amount, status, lead.strip(), created_at))
    print(f'  Captain Ceylon: {len(rows)} rows')
except Exception as e:
    print(f'  Captain Ceylon CSV error: {e}')

# ── Power Lanka CSV ──────────────────────────────────────
print('Parsing Power Lanka CSV...')
power_rows = 0
seen = set()
try:
    with open(POWER_CSV, 'r', encoding='utf-8-sig', errors='replace') as f:
        reader = csv.reader(f)
        next(reader)
        for row in reader:
            if len(row) < 12:
                continue
            order_code, company_id, store_name, created_date, cname, addr, district, city, ph1, ph2, lead, status_raw = row[:12]
            if order_code in seen:
                continue
            seen.add(order_code)
            phone = norm_phone(ph1)
            if not phone:
                continue
            status     = map_status(status_raw)
            created_at = parse_date(created_date)
            alt        = norm_phone(ph2) if ph2 else ''
            # POWER_ID will be replaced in SQL
            rows.append(make_row(gen_num(), '__POWER_ID__', cname or 'Unknown', phone, alt,
                                 addr or 'N/A', city or district, district or 'Colombo',
                                 'Power Product', 1, 1590.0, status, lead.strip(), created_at))
            power_rows += 1
    print(f'  Power Lanka: {power_rows} rows')
except Exception as e:
    print(f'  Power Lanka CSV error: {e}')

# ── Write SQL file ───────────────────────────────────────
print(f'Writing SQL file to {OUT_SQL}...')
INSERT_COLS = ("INSERT IGNORE INTO orders "
               "(order_number,seller_id,customer_name,customer_phone,customer_alt_phone,"
               "customer_address,customer_city,customer_district,product_name,quantity,"
               "cod_amount,delivery_charge,payment_type,status,is_draft,is_bulk,is_fake,"
               "lead_source,dispatched_at,delivered_at,returned_at,created_at,updated_at) VALUES ")

BATCH = 500
with open(OUT_SQL, 'w', encoding='utf-8') as f:
    f.write("SET FOREIGN_KEY_CHECKS=0;\n")
    f.write("SET SESSION sql_mode='';\n")
    for i in range(0, len(rows), BATCH):
        batch = rows[i:i+BATCH]
        f.write(INSERT_COLS + ',\n'.join(batch) + ';\n')

print(f'Done! {len(rows)} total rows written to {OUT_SQL}')
print('Now run:  php artisan tinker --execute="\\$id=\\DB::table(\'users\')->where(\'mobile\',\'0777000281\')->value(\'id\');echo \'Power ID:\'.\$id;"')
