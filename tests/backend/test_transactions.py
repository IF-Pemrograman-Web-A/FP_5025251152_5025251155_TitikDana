import json, os, struct, zlib, threading, urllib.request, urllib.error, http.cookiejar, uuid, glob, subprocess

B = os.environ.get('API_BASE', 'http://127.0.0.1:8099')
STORE = os.environ.get('RECEIPT_DIR', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'backend', 'storage', 'receipts'))
passed = failed = 0

def make_png(w=8, h=8, extra=0, color=0):
    raw = b''.join(b'\x00' + bytes([color, 100, 200]) * w for _ in range(h))
    def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw)) + chunk(b'IEND', b'')
    return png + b'\x00' * extra   # data setelah IEND tetap PNG valid, dipakai untuk membesarkan ukuran

class Client:
    def __init__(self):
        self.jar = http.cookiejar.CookieJar()
        self.op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.jar))
    def call(self, method, path, body=None, files=None, raw=False):
        headers, data = {}, None
        if files is not None:
            bd = uuid.uuid4().hex; parts = []
            for k, v in (body or {}).items():
                parts.append(f'--{bd}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode())
            for k, (fn, ct, content) in files.items():
                parts.append(f'--{bd}\r\nContent-Disposition: form-data; name="{k}"; filename="{fn}"\r\nContent-Type: {ct}\r\n\r\n'.encode() + content + b'\r\n')
            data = b''.join(parts) + f'--{bd}--\r\n'.encode()
            headers['Content-Type'] = f'multipart/form-data; boundary={bd}'
            if method != 'POST':   # PUT multipart dikirim sebagai POST + _method
                data = data.replace(b'--' + bd.encode() + b'--\r\n', f'--{bd}\r\nContent-Disposition: form-data; name="_method"\r\n\r\n{method}\r\n--{bd}--\r\n'.encode())
                method = 'POST'
        elif body is not None:
            data = json.dumps(body).encode(); headers['Content-Type'] = 'application/json'
        req = urllib.request.Request(B + path, data=data, method=method, headers=headers)
        try:
            r = self.op.open(req); status, content, ctype = r.status, r.read(), r.headers.get('Content-Type', '')
        except urllib.error.HTTPError as e:
            status, content, ctype = e.code, e.read(), e.headers.get('Content-Type', '')
        if raw: return status, content, ctype
        return status, json.loads(content)
    def login(self, tok): return self.call('POST', '/api/auth/google', {'credential': tok})

def check(name, cond, detail=''):
    global passed, failed
    if cond: passed += 1; print(f'  PASS  {name}')
    else: failed += 1; print(f'  FAIL  {name}  {detail}')

def files_count(): return len(glob.glob(STORE + '/*.png')) + len(glob.glob(STORE + '/*.jpg'))
def bal(c):
    s, j = c.call('GET', '/api/wallets'); return {w['id']: float(w['current_balance']) for w in j['data']}
def tx(**kw):
    d = {'type': 'expense', 'wallet_id': 1, 'category_id': 6, 'amount': '1000', 'transaction_date': '2026-12-08'}; d.update(kw); return d

A, Bc = Client(), Client()
A.login('good-demo'); Bc.login('good-new')
s, j = Bc.call('POST', '/api/wallets', {'name': 'B Tunai', 'initial_balance': 100000}); bw = j['data']['id']
s, j = Bc.call('GET', '/api/categories?type=expense'); bcat = j['data'][0]['id']
s, j = Bc.call('POST', '/api/transactions', {'type': 'expense', 'wallet_id': bw, 'category_id': bcat, 'amount': 5000, 'transaction_date': '2026-12-08'}); btx = j['data']['id']
png = make_png()

print('== BUAT'); b0 = bal(A)
s, j = A.call('POST', '/api/transactions', tx(type='income', category_id=1, amount='100000'))
check('income 201', s == 201, j); check('saldo +100000', bal(A)[1] == b0[1] + 100000)
s, j = A.call('POST', '/api/transactions', tx(amount='25000', note='  makan  '), files={'receipt': ('s.png', 'image/png', png)})
check('expense + struk 201', s == 201 and j['data']['has_receipt'] is True and j['data']['note'] == 'makan', j); rid = j['data']['id']
check('file struk tersimpan (1)', files_count() == 1)
name = os.path.basename(glob.glob(STORE + '/*.png')[0]); check('nama file acak 32 hex', len(name) == 36)
s, c, ct = A.call('GET', f'/api/transactions/{rid}/receipt', raw=True)
check('GET struk 200 + isi sama + image/png', s == 200 and c == png and ct.startswith('image/png'), (s, ct))
s, c, ct = Bc.call('GET', f'/api/transactions/{rid}/receipt', raw=True); check('struk milik orang lain 404', s == 404, s)
s, c, ct = Client().call('GET', f'/api/transactions/{rid}/receipt', raw=True); check('struk tanpa login 401', s == 401, s)
s, c, ct = A.call('GET', f'/api/transactions/{btx}/receipt', raw=True); check('transaksi tanpa struk 404', s == 404, s)

b1 = bal(A); n = files_count()
s, j = A.call('POST', '/api/transactions', tx(amount='99999999'), files={'receipt': ('s.png', 'image/png', png)})
check('saldo kurang 422 + pesan', s == 422 and 'tidak mencukupi' in j['errors']['amount'], j)
check('saldo tidak berubah', bal(A) == b1); check('file struk dibersihkan saat gagal', files_count() == n)

print('== TRANSFER'); tot = sum(bal(A).values()); b = bal(A)
s, j = A.call('POST', '/api/transactions', {'type': 'transfer', 'wallet_id': 1, 'to_wallet_id': 3, 'amount': 50000, 'transaction_date': '2026-12-08'})
check('transfer 201, kategori null', s == 201 and j['data']['category_id'] is None and j['data']['to_wallet_name'] == 'E-wallet', j)
b2 = bal(A); check('asal -50000, tujuan +50000', b2[1] == b[1] - 50000 and b2[3] == b[3] + 50000)
check('total saldo tidak berubah', abs(sum(b2.values()) - tot) < 0.01)
s, j = A.call('POST', '/api/transactions', {'type': 'transfer', 'wallet_id': 1, 'to_wallet_id': 1, 'amount': 10, 'transaction_date': '2026-12-08'}); check('transfer ke kantong sama 422', s == 422 and 'to_wallet_id' in j['errors'], j)
s, j = A.call('POST', '/api/transactions', {'type': 'transfer', 'wallet_id': 3, 'to_wallet_id': 1, 'amount': 99999999, 'transaction_date': '2026-12-08'}); check('transfer saldo kurang 422', s == 422 and 'amount' in j['errors'], j)
s, j = A.call('POST', '/api/transactions', {'type': 'transfer', 'wallet_id': 1, 'to_wallet_id': 3, 'amount': 10, 'transaction_date': '2026-12-08'}, files={'receipt': ('s.png', 'image/png', png)}); check('transfer + struk 422', s == 422 and 'receipt' in j['errors'], j)
s, j = A.call('POST', '/api/transactions', {'type': 'transfer', 'wallet_id': 1, 'to_wallet_id': 3, 'category_id': 6, 'amount': 1000, 'transaction_date': '2026-12-08'}); check('category_id diabaikan pada transfer', s == 201 and j['data']['category_id'] is None, j)

print('== VALIDASI'); 
s, j = A.call('POST', '/api/transactions', tx(category_id=1)); check('kategori income dipakai expense 422', s == 422 and 'bukan kategori pengeluaran' in j['errors']['category_id'], j)
s, j = A.call('POST', '/api/transactions', tx(category_id=bcat)); check('kategori orang lain 422', s == 422 and 'category_id' in j['errors'], j)
s, j = A.call('POST', '/api/transactions', tx(wallet_id=bw)); check('kantong orang lain 422', s == 422 and j['errors'].get('wallet_id') == 'Kantong tidak ditemukan', j)
for bad in ['0', '-5', 'abc', '10.999', '']:
    s, j = A.call('POST', '/api/transactions', tx(amount=bad)); check(f'nominal "{bad}" 422', s == 422 and 'amount' in j['errors'], j)
s, j = A.call('POST', '/api/transactions', tx(transaction_date='2026-02-30')); check('tanggal 30 Feb 422', s == 422 and 'transaction_date' in j['errors'], j)
s, j = A.call('POST', '/api/transactions', {}); check('body kosong -> banyak error', s == 422 and {'type', 'amount', 'transaction_date', 'wallet_id'} <= set(j['errors']), j)
s, j = A.call('POST', '/api/transactions', tx(note='x' * 256)); check('catatan >255 422', s == 422 and 'note' in j['errors'], j)
n = files_count()
s, j = A.call('POST', '/api/transactions', tx(), files={'receipt': ('x.png', 'image/png', b'ini bukan gambar sama sekali')}); check('file palsu (teks) 422', s == 422 and 'receipt' in j['errors'], j)
s, j = A.call('POST', '/api/transactions', tx(), files={'receipt': ('x.png', 'image/png', b'<?php echo 1;')}); check('skrip php menyamar 422', s == 422, j)
s, j = A.call('POST', '/api/transactions', tx(), files={'receipt': ('big.png', 'image/png', make_png(extra=3 * 1024 * 1024))}); check('file 3MB 422', s == 422 and 'receipt' in j['errors'] and 'MB' in j['errors']['receipt'], j)
check('tidak ada file nyasar', files_count() == n)

print('== DAFTAR')
s, j = A.call('GET', '/api/transactions'); d = j['data']
check('daftar: total & urutan terbaru dulu', s == 200 and d['total'] >= 20 and [(i['transaction_date'], i['id']) for i in d['items']] == sorted([(i['transaction_date'], i['id']) for i in d['items']], reverse=True), d['total'])
s, j = A.call('GET', '/api/transactions?limit=5'); check('limit=5 (Beranda)', len(j['data']['items']) == 5 and j['data']['limit'] == 5)
s, j2 = A.call('GET', '/api/transactions?limit=5&page=2'); check('page 2 berbeda dari page 1', not ({i['id'] for i in j['data']['items']} & {i['id'] for i in j2['data']['items']}))
s, j = A.call('GET', '/api/transactions?type=transfer'); check('filter type=transfer', all(i['type'] == 'transfer' for i in j['data']['items']) and j['data']['total'] >= 4)
s, j = A.call('GET', '/api/transactions?wallet_id=3&limit=200'); check('filter wallet menyertakan transfer masuk', any(i['type'] == 'transfer' and i['to_wallet_id'] == 3 for i in j['data']['items']) and all(i['wallet_id'] == 3 or i['to_wallet_id'] == 3 for i in j['data']['items']))
s, j = A.call('GET', '/api/transactions?date_from=2026-11-05&date_to=2026-11-10&limit=200'); check('filter rentang tanggal', all('2026-11-05' <= i['transaction_date'] <= '2026-11-10' for i in j['data']['items']) and j['data']['total'] == 4, j['data']['total'])
for q in ['limit=0', 'limit=999', 'date_from=2026-12-31&date_to=2026-12-01', 'date_from=kemarin', 'wallet_id=abc', 'type=lain']:
    s, j = A.call('GET', '/api/transactions?' + q); check(f'filter ngawur {q} 422', s == 422, (s, j))
s, j = Bc.call('GET', '/api/transactions'); check('B hanya melihat transaksinya (1)', j['data']['total'] == 1 and j['data']['items'][0]['id'] == btx, j['data']['total'])

print('== UBAH')
b = bal(A)
s, j = A.call('PUT', f'/api/transactions/{rid}', {'amount': 30000}); check('ubah nominal 200', s == 200 and j['data']['amount'] == '30000.00' and j['data']['has_receipt'] is True, j)
check('saldo ikut berubah -5000', bal(A)[1] == b[1] - 5000)
b = bal(A)
s, j = A.call('PUT', f'/api/transactions/{rid}', {'amount': 99999999}); check('ubah jadi melebihi saldo 422', s == 422 and 'menjadi negatif' in j['errors']['amount'], j); check('saldo tak berubah', bal(A) == b)
s, j = A.call('PUT', f'/api/transactions/{rid}', {'type': 'income'}); check('ubah jenis 422', s == 422 and 'type' in j['errors'], j)
s, j = A.call('PUT', f'/api/transactions/{rid}', {'category_id': 1}); check('ubah ke kategori income 422', s == 422, j)
s, j = A.call('PUT', f'/api/transactions/{rid}', {'wallet_id': bw}); check('pindah ke kantong orang lain 422', s == 422, j)
s, j = A.call('PUT', f'/api/transactions/{btx}', {'amount': 1}); check('ubah transaksi orang lain 404', s == 404, j)
s, j = A.call('PUT', '/api/transactions/999999', {'amount': 1}); check('ubah id tak ada 404', s == 404, j)
s, j = A.call('PUT', f'/api/transactions/{rid}', {'note': ''}); check('catatan dikosongkan -> null', s == 200 and j['data']['note'] is None, j)
old = set(glob.glob(STORE + '/*'))
png2 = make_png(color=200)
s, j = A.call('PUT', f'/api/transactions/{rid}', {'note': 'ganti struk'}, files={'receipt': ('b.png', 'image/png', png2)})
new = set(glob.glob(STORE + '/*')); check('ganti struk: file lama dihapus, baru ada', s == 200 and len(new) == 1 and new != old, (s, j))
s, c, ct = A.call('GET', f'/api/transactions/{rid}/receipt', raw=True); check('struk baru tersaji', c == png2)
b = bal(A)
s, j = A.call('PUT', f'/api/transactions/{rid}', {'wallet_id': 3}); check('pindah ke kantong 3 -> saldo berpindah', s == 200 and bal(A)[3] == b[3] - 30000 and bal(A)[1] == b[1] + 30000, j)
s, j = A.call('PUT', f'/api/transactions/{rid}', {'remove_receipt': True}); check('hapus struk', s == 200 and j['data']['has_receipt'] is False and files_count() == 0, (s, j, files_count()))
s, c, ct = A.call('GET', f'/api/transactions/{rid}/receipt', raw=True); check('struk terhapus -> 404', s == 404)

print('== HAPUS')
s, j = A.call('POST', '/api/wallets', {'name': 'Uji'}); w = j['data']['id']
s, j = A.call('POST', '/api/transactions', tx(type='income', wallet_id=w, category_id=2, amount='100000')); inc = j['data']['id']
s, j = A.call('POST', '/api/transactions', tx(wallet_id=w, amount='80000'), files={'receipt': ('s.png', 'image/png', png)}); exp = j['data']['id']
check('struk ada sebelum hapus', files_count() == 1)
s, j = A.call('DELETE', f'/api/transactions/{inc}'); check('hapus income yang sudah terpakai belanja 409', s == 409 and 'negatif' in j['message'], j)
check('income masih ada', bal(A)[w] == 20000)
s, j = A.call('DELETE', f'/api/transactions/{exp}'); check('hapus expense 200, saldo kembali', s == 200 and bal(A)[w] == 100000, j); check('file struk ikut terhapus', files_count() == 0)
s, j = A.call('DELETE', f'/api/transactions/{exp}'); check('hapus lagi 404', s == 404)
s, j = A.call('DELETE', f'/api/transactions/{btx}'); check('hapus transaksi orang lain 404', s == 404)
s, j = A.call('DELETE', f'/api/transactions/{inc}'); check('hapus income kosong 200', s == 200 and bal(A)[w] == 0, j)
s, j = A.call('POST', '/api/wallets', {'name': 'Uji2'}); w2 = j['data']['id']
s, j = A.call('POST', '/api/transactions', {'type': 'transfer', 'wallet_id': 1, 'to_wallet_id': w2, 'amount': 50000, 'transaction_date': '2026-12-08'}); trf = j['data']['id']
A.call('POST', '/api/transactions', tx(wallet_id=w2, amount='40000'))
s, j = A.call('DELETE', f'/api/transactions/{trf}'); check('hapus transfer yang dananya sudah dipakai 409', s == 409, j)
s, j = A.call('DELETE', f'/api/wallets/{w}'); check('kantong yang pernah bertransaksi (sudah dihapus semua) boleh dihapus', s == 200, j)

print('== BERSAMAAN (4 request paralel, saldo 100000, masing-masing 60000)')
s, j = A.call('POST', '/api/wallets', {'name': 'Race', 'initial_balance': 100000}); rw = j['data']['id']
results = []
def fire():
    c = Client(); c.jar = A.jar; c.op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(A.jar))
    results.append(c.call('POST', '/api/transactions', tx(wallet_id=rw, amount='60000'))[0])
ts = [threading.Thread(target=fire) for _ in range(4)]; [t.start() for t in ts]; [t.join() for t in ts]
check(f'tepat 1 berhasil, 3 ditolak (hasil: {sorted(results)})', sorted(results) == [201, 422, 422, 422])
check('saldo akhir 40000 (tidak pernah negatif)', bal(A)[rw] == 40000, bal(A)[rw])

print(f'\nTOTAL: {passed} lulus, {failed} gagal'); raise SystemExit(1 if failed else 0)