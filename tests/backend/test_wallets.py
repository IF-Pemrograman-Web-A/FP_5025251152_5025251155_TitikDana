import json, os, uuid, datetime, threading, urllib.request, urllib.error, http.cookiejar

B = os.environ.get('API_BASE', 'http://127.0.0.1:8099')
passed = failed = 0


class Client:
    def __init__(self):
        self.jar = http.cookiejar.CookieJar()
        self.op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.jar))

    def call(self, method, path, body=None):
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(B + path, data=data, method=method,
                                     headers={'Content-Type': 'application/json'} if data else {})
        try:
            r = self.op.open(req); return r.status, json.loads(r.read())
        except urllib.error.HTTPError as e:
            return e.code, json.loads(e.read())


def check(name, cond, detail=''):
    global passed, failed
    if cond: passed += 1; print(f'  PASS  {name}')
    else: failed += 1; print(f'  FAIL  {name}  {detail}')


A, Bc = Client(), Client()
A.call('POST', '/api/auth/google', {'credential': 'good-demo'})
Bc.call('POST', '/api/auth/google', {'credential': 'good-new'})
sfx = uuid.uuid4().hex[:6]


def wallets(c): return c.call('GET', '/api/wallets')[1]['data']
def by_name(c, n): return next((w for w in wallets(c) if w['name'] == n), None)
def main_of(c): return next(w for w in wallets(c) if w['is_main'])
def bal(c): return {w['id']: float(w['current_balance']) for w in wallets(c)}
def txs(c): return c.call('GET', '/api/transactions?limit=200')[1]['data']
def total(c): return c.call('GET', '/api/summary')[1]['data']['total_balance']
def near_today(d):
    return abs((datetime.date.fromisoformat(d) - datetime.date.today()).days) <= 1


print('== DAFTAR (data seed pengguna demo)')
ws = wallets(A)
check('4 kantong, Kantong Utama pertama', [w['name'] for w in ws] == ['Kantong Utama', 'Tunai', 'Bank', 'E-wallet'] and ws[0]['is_main'] is True and not any(w['is_main'] for w in ws[1:]), ws)
check('bentuk objek: id, name, type, is_main, current_balance (tanpa initial_balance)', set(ws[0]) == {'id', 'name', 'type', 'is_main', 'current_balance'}, set(ws[0]))
check('saldo 3.800.000 / 465.000 / 580.000 / 385.000', [w['current_balance'] for w in ws] == ['3800000.00', '465000.00', '580000.00', '385000.00'], [w['current_balance'] for w in ws])
wb = wallets(Bc)
check('pengguna baru otomatis punya 1 Kantong Utama bersaldo 0', len(wb) == 1 and wb[0]['is_main'] and wb[0]['name'] == 'Kantong Utama' and wb[0]['type'] == 'other' and wb[0]['current_balance'] == '0.00', wb)

print('== BUAT')
tx0 = txs(A)['total']; t0 = total(A); n0 = len(wallets(A))
lo, hi = datetime.date.today() - datetime.timedelta(days=40), datetime.date.today() + datetime.timedelta(days=2)
def flow(): return A.call('GET', f'/api/summary?date_from={lo}&date_to={hi}')[1]['data']
flow0 = flow()
name0 = f'Kosong {sfx}'
s, j = A.call('POST', '/api/wallets', {'name': f'  {name0}  ', 'type': 'bank'})
check('tanpa saldo awal: 201, saldo 0.00, bukan utama, nama di-trim', s == 201 and j['data']['name'] == name0 and j['data']['current_balance'] == '0.00' and j['data']['is_main'] is False and j['data']['type'] == 'bank', j)
check('  ...tidak membuat transaksi apa pun', txs(A)['total'] == tx0)

name1 = f'Liburan {sfx}'; main_before = float(main_of(A)['current_balance'])
s, j = A.call('POST', '/api/wallets', {'name': name1, 'type': 'other', 'initial_balance': 100000})
check('saldo awal 100.000: 201, saldo kantong baru 100.000', s == 201 and j['data']['current_balance'] == '100000.00', j)
w1 = j['data']['id']
check('  ...Kantong Utama berkurang 100.000', float(main_of(A)['current_balance']) == main_before - 100000)
check('  ...total saldo tidak berubah', total(A) == t0, (total(A), t0))
auto = next((t for t in txs(A)['items'] if t['note'] == f'Saldo awal {name1}'), None)
check('  ...tercatat transfer otomatis Utama -> kantong baru', auto is not None and auto['type'] == 'transfer' and auto['wallet_id'] == main_of(A)['id'] and auto['to_wallet_id'] == w1 and auto['amount'] == '100000.00' and auto['category_id'] is None and near_today(auto['transaction_date']), auto)
flow1 = flow()
check('  ...tidak dihitung sebagai pemasukan atau pengeluaran', flow1['total_income'] == flow0['total_income'] and flow1['total_expense'] == flow0['total_expense'], (flow0, flow1))

wcount = len(wallets(A)); tx1 = txs(A)['total']
s, j = A.call('POST', '/api/wallets', {'name': f'Terlalu Besar {sfx}', 'initial_balance': 99999999})
check('saldo awal melebihi saldo Kantong Utama: 422', s == 422 and 'initial_balance' in j['errors'] and 'tidak mencukupi' in j['errors']['initial_balance'], j)
check('  ...kantong dan transaksi tidak ikut tersimpan (rollback)', len(wallets(A)) == wcount and txs(A)['total'] == tx1)
for bad, label in [({'name': name1}, 'nama kembar'), ({'name': name1.upper()}, 'nama kembar beda huruf'), ({'name': 'kantong utama'}, 'nama sama dengan Kantong Utama')]:
    s, j = A.call('POST', '/api/wallets', bad); check(f'{label} 409', s == 409 and 'name' in j['errors'], j)
for body, label in [({'name': ''}, 'nama kosong'), ({}, 'tanpa nama'), ({'name': 'x' * 101}, 'nama 101 karakter'),
                    ({'name': 'Z', 'type': 'kripto'}, 'jenis salah'), ({'name': 'Z', 'initial_balance': -1}, 'saldo negatif'),
                    ({'name': 'Z', 'initial_balance': '10.123'}, 'saldo 3 desimal'), ({'name': 'Z', 'initial_balance': 'abc'}, 'saldo bukan angka')]:
    s, j = A.call('POST', '/api/wallets', body); check(f'{label} 422', s == 422, (s, j))

print('== UBAH')
bal_before = bal(A)[w1]
s, j = A.call('PUT', f'/api/wallets/{w1}', {'name': f'Liburan Bali {sfx}', 'type': 'cash'})
check('ganti nama dan jenis 200, saldo tetap', s == 200 and j['data']['name'] == f'Liburan Bali {sfx}' and j['data']['type'] == 'cash' and float(j['data']['current_balance']) == bal_before, j)
name1 = f'Liburan Bali {sfx}'
s, j = A.call('PUT', f'/api/wallets/{w1}', {}); check('body kosong 422', s == 422 and '_' in j['errors'], j)
s, j = A.call('PUT', f'/api/wallets/{w1}', {'initial_balance': 5}); check('hanya initial_balance 422 (saldo tidak bisa diubah lewat PUT)', s == 422, j)
s, j = A.call('PUT', f'/api/wallets/{w1}', {'name': name1, 'initial_balance': 999999999}); check('initial_balance diabaikan, saldo tetap', s == 200 and float(j['data']['current_balance']) == bal_before, j)
s, j = A.call('PUT', f'/api/wallets/{w1}', {'name': 'Tunai'}); check('ganti ke nama kantong lain 409', s == 409, j)
s, j = A.call('PUT', f'/api/wallets/{w1}', {'type': 'kripto'}); check('jenis salah 422', s == 422, j)
mid = main_of(A)['id']
s, j = A.call('PUT', f'/api/wallets/{mid}', {'name': f'Dompet Pusat {sfx}'}); check('Kantong Utama boleh diganti nama, tetap utama', s == 200 and j['data']['is_main'] is True, j)
A.call('PUT', f'/api/wallets/{mid}', {'name': 'Kantong Utama'})
s, j = Bc.call('PUT', f'/api/wallets/{w1}', {'name': 'retas'}); check('pengguna lain mengubah kantong ini 404', s == 404, j)
s, j = A.call('PUT', '/api/wallets/999999', {'name': 'x'}); check('id tidak ada 404', s == 404, j)

print('== HAPUS')
s, j = A.call('DELETE', f'/api/wallets/{mid}'); check('Kantong Utama tidak bisa dihapus 409', s == 409 and 'Utama' in j['message'], j)
check('  ...Kantong Utama masih ada', main_of(A)['id'] == mid)
t0 = total(A); main_before = float(main_of(A)['current_balance'])
s, j = A.call('DELETE', f'/api/wallets/{w1}')
check('hapus kantong bersaldo 100.000: 200, moved_amount 100000.00', s == 200 and j['data'] == {'moved_amount': '100000.00'}, j)
check('  ...saldo kembali ke Kantong Utama', float(main_of(A)['current_balance']) == main_before + 100000)
check('  ...total saldo tidak berubah', total(A) == t0, (total(A), t0))
check('  ...kantong tidak tampil lagi di daftar', by_name(A, name1) is None)
close = next((t for t in txs(A)['items'] if t['note'] == f'Penutupan kantong {name1}'), None)
check('  ...tercatat transfer penutupan ke Kantong Utama', close is not None and close['type'] == 'transfer' and close['wallet_id'] == w1 and close['to_wallet_id'] == mid and close['amount'] == '100000.00', close)
check('  ...riwayat lama tetap ada; catatan memuat nama saat dibuat, kolom nama mengikuti nama terbaru', any(t['note'] == f'Saldo awal Liburan {sfx}' and t['to_wallet_name'] == name1 for t in txs(A)['items']))
s, j = A.call('GET', '/api/summary'); check('  ...ringkasan total saldo = jumlah kantong aktif', float(j['data']['total_balance']) == sum(bal(A).values()), j['data']['total_balance'])
s, j = A.call('GET', f'/api/summary?wallet_id={w1}'); check('  ...ringkasan dengan wallet_id kantong terhapus 404', s == 404, j)
s, j = A.call('DELETE', f'/api/wallets/{w1}'); check('hapus lagi 404', s == 404, j)
s, j = A.call('PUT', f'/api/wallets/{w1}', {'name': 'x'}); check('ubah kantong terhapus 404', s == 404, j)

empty = by_name(A, name0); n_before = txs(A)['total']
s, j = A.call('DELETE', f'/api/wallets/{empty["id"]}')
check('hapus kantong saldo 0: moved_amount 0.00', s == 200 and j['data'] == {'moved_amount': '0.00'}, j)
check('  ...tanpa transfer penutupan', txs(A)['total'] == n_before and not any(t['note'] == f'Penutupan kantong {name0}' for t in txs(A)['items']))
s, j = A.call('POST', '/api/wallets', {'name': name1}); check('nama kantong yang sudah dihapus boleh dipakai lagi', s == 201, j)
s, j = A.call('DELETE', f'/api/wallets/{j["data"]["id"]}'); check('  ...dan bisa dihapus lagi (dua arsip bernama sama)', s == 200, j)
s, j = Bc.call('DELETE', f'/api/wallets/{by_name(A, "Bank")["id"]}'); check('pengguna lain menghapus kantong ini 404', s == 404, j)
check('daftar pengguna lain tidak memuat kantong pengguna demo', not any(w['name'] in ('Tunai', 'Bank', 'E-wallet') for w in wallets(Bc)))
check('Kantong Utama pengguna lain tidak tersentuh', len(wallets(Bc)) >= 1 and wallets(Bc)[0]['is_main'])

print('== BERSAMAAN (4 pembuatan kantong paralel, masing-masing menghabiskan > 50% saldo utama)')
m0 = float(main_of(A)['current_balance']); amount = int(m0 * 0.6)
results = []
def fire(i):
    c = Client(); c.jar = A.jar; c.op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(A.jar))
    results.append(c.call('POST', '/api/wallets', {'name': f'Race {i} {sfx}', 'initial_balance': amount})[0])
ts = [threading.Thread(target=fire, args=(i,)) for i in range(4)]; [t.start() for t in ts]; [t.join() for t in ts]
check(f'tepat 1 berhasil, 3 ditolak (hasil: {sorted(results)})', sorted(results) == [201, 422, 422, 422])
m1 = float(main_of(A)['current_balance'])
check('saldo Kantong Utama tidak pernah negatif dan berkurang tepat sekali', m1 == m0 - amount and m1 >= 0, (m0, m1))
won = next(w for w in wallets(A) if w['name'].startswith('Race '))
s, j = A.call('DELETE', f'/api/wallets/{won["id"]}'); check('  ...pembersihan: hapus kantong, saldo kembali', s == 200 and float(main_of(A)['current_balance']) == m0, j)

print(f'\nTOTAL: {passed} lulus, {failed} gagal'); raise SystemExit(1 if failed else 0)