import json, os, struct, zlib, threading, urllib.request, urllib.error, http.cookiejar, uuid, glob

B = os.environ.get('API_BASE', 'http://127.0.0.1:8099')
STORE = os.environ.get('RECEIPT_DIR', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'backend', 'storage', 'receipts'))
passed = failed = 0
sfx = uuid.uuid4().hex[:6]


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
            fields = dict(body or {})
            if method != 'POST':      # PUT multipart dikirim sebagai POST + _method
                fields['_method'] = method; method = 'POST'
            for k, v in fields.items():
                parts.append(f'--{bd}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode())
            for k, (fn, ct, content) in files.items():
                parts.append(f'--{bd}\r\nContent-Disposition: form-data; name="{k}"; filename="{fn}"\r\nContent-Type: {ct}\r\n\r\n'.encode() + content + b'\r\n')
            data = b''.join(parts) + f'--{bd}--\r\n'.encode()
            headers['Content-Type'] = f'multipart/form-data; boundary={bd}'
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
def exp(**kw):   # pengeluaran dari Tunai (2), kategori Makanan (6)
    d = {'type': 'expense', 'wallet_id': 2, 'category_id': 6, 'amount': '1000', 'transaction_date': '2026-12-08'}; d.update(kw); return d
def inc(**kw):   # pemasukan: tanpa wallet_id, kategori Uang Jajan (1)
    d = {'type': 'income', 'category_id': 1, 'amount': '1000', 'transaction_date': '2026-12-08'}; d.update(kw); return d
def trf(frm, to, amount, **kw):
    d = {'type': 'transfer', 'wallet_id': frm, 'to_wallet_id': to, 'amount': amount, 'transaction_date': '2026-12-08'}; d.update(kw); return d


A, Bc = Client(), Client()
A.login('good-demo'); Bc.login('good-new')
MAIN, TUNAI, BANK, EWALLET = 1, 2, 3, 4

# Pengguna B: pemasukan 200.000 ke Kantong Utama, kantong "B Tunai" didanai 100.000, lalu pengeluaran 5.000
s, j = Bc.call('GET', '/api/wallets'); bmain = j['data'][0]['id']
s, j = Bc.call('GET', '/api/categories?type=income'); bcat_inc = j['data'][0]['id']
s, j = Bc.call('GET', '/api/categories?type=expense'); bcat = j['data'][0]['id']
s, j = Bc.call('POST', '/api/transactions', inc(category_id=bcat_inc, amount=200000)); binc = j['data']['id']
s, j = Bc.call('POST', '/api/wallets', {'name': f'B Tunai {sfx}', 'initial_balance': 100000}); bw = j['data']['id']
s, j = Bc.call('POST', '/api/transactions', {'type': 'expense', 'wallet_id': bw, 'category_id': bcat, 'amount': 5000, 'transaction_date': '2026-12-08'}); btx = j['data']['id']
png = make_png()

print('== PEMASUKAN (selalu ke Kantong Utama)'); b0 = bal(A)
s, j = A.call('POST', '/api/transactions', inc(amount='100000'))
check('income tanpa wallet_id 201, masuk ke Kantong Utama', s == 201 and j['data']['wallet_id'] == MAIN and j['data']['wallet_name'] == 'Kantong Utama', j)
check('  ...saldo Kantong Utama +100000', bal(A)[MAIN] == b0[MAIN] + 100000); inc1 = j['data']['id']
b1 = bal(A)
s, j = A.call('POST', '/api/transactions', inc(amount='5000', wallet_id=BANK))
check('income dengan wallet_id=Bank tetap masuk ke Kantong Utama', s == 201 and j['data']['wallet_id'] == MAIN, j)
check('  ...saldo Bank tidak berubah', bal(A)[BANK] == b1[BANK] and bal(A)[MAIN] == b1[MAIN] + 5000)
s, j = A.call('POST', '/api/transactions', inc(amount='2000', note='dengan struk'), files={'receipt': ('s.png', 'image/png', png)})
check('income boleh membawa foto struk', s == 201 and j['data']['has_receipt'] is True, j); inc_r = j['data']['id']
check('  ...file tersimpan', files_count() == 1)
s, j = A.call('DELETE', f'/api/transactions/{inc_r}'); check('  ...hapus income itu: file ikut terhapus', s == 200 and files_count() == 0, (s, files_count()))
s, j = A.call('POST', '/api/transactions', inc(category_id=6)); check('income dengan kategori expense 422', s == 422 and 'category_id' in j['errors'], j)

print('== PENGELUARAN & STRUK'); b0 = bal(A)
s, j = A.call('POST', '/api/transactions', exp(amount='25000', note='  makan  '), files={'receipt': ('s.png', 'image/png', png)})
check('expense + struk 201', s == 201 and j['data']['has_receipt'] is True and j['data']['note'] == 'makan' and j['data']['wallet_name'] == 'Tunai', j); rid = j['data']['id']
check('saldo Tunai -25000', bal(A)[TUNAI] == b0[TUNAI] - 25000)
check('file struk tersimpan (1)', files_count() == 1)
name = os.path.basename(glob.glob(STORE + '/*.png')[0]); check('nama file acak 32 hex', len(name) == 36)
s, c, ct = A.call('GET', f'/api/transactions/{rid}/receipt', raw=True)
check('GET struk 200 + isi sama + image/png', s == 200 and c == png and ct.startswith('image/png'), (s, ct))
s, c, ct = Bc.call('GET', f'/api/transactions/{rid}/receipt', raw=True); check('struk milik orang lain 404', s == 404, s)
s, c, ct = Client().call('GET', f'/api/transactions/{rid}/receipt', raw=True); check('struk tanpa login 401', s == 401, s)
s, c, ct = A.call('GET', f'/api/transactions/{btx}/receipt', raw=True); check('transaksi tanpa struk 404', s == 404, s)
b1 = bal(A); n = files_count()
s, j = A.call('POST', '/api/transactions', exp(amount='99999999'), files={'receipt': ('s.png', 'image/png', png)})
check('saldo kurang 422 + pesan', s == 422 and 'tidak mencukupi' in j['errors']['amount'], j)
check('saldo tidak berubah', bal(A) == b1); check('file struk dibersihkan saat gagal', files_count() == n)
s, j = A.call('POST', '/api/transactions', {k: v for k, v in exp().items() if k != 'wallet_id'}); check('expense tanpa wallet_id 422', s == 422 and 'wallet_id' in j['errors'], j)
s, j = A.call('POST', '/api/transactions', exp(wallet_id=MAIN, amount='3000')); check('expense boleh langsung dari Kantong Utama', s == 201 and j['data']['wallet_id'] == MAIN, j)

print('== TRANSFER'); tot = sum(bal(A).values()); b = bal(A)
s, j = A.call('POST', '/api/transactions', trf(MAIN, TUNAI, 50000))
check('transfer 201, kategori null', s == 201 and j['data']['category_id'] is None and j['data']['to_wallet_name'] == 'Tunai', j)
b2 = bal(A); check('asal -50000, tujuan +50000', b2[MAIN] == b[MAIN] - 50000 and b2[TUNAI] == b[TUNAI] + 50000)
check('total saldo tidak berubah', abs(sum(b2.values()) - tot) < 0.01)
s, j = A.call('POST', '/api/transactions', trf(TUNAI, TUNAI, 10)); check('transfer ke kantong sama 422', s == 422 and 'to_wallet_id' in j['errors'], j)
s, j = A.call('POST', '/api/transactions', trf(EWALLET, MAIN, 99999999)); check('transfer saldo kurang 422', s == 422 and 'amount' in j['errors'], j)
s, j = A.call('POST', '/api/transactions', trf(MAIN, TUNAI, 10), files={'receipt': ('s.png', 'image/png', png)}); check('transfer + struk 422', s == 422 and 'receipt' in j['errors'], j)
s, j = A.call('POST', '/api/transactions', trf(MAIN, TUNAI, 1000, category_id=6)); check('category_id diabaikan pada transfer', s == 201 and j['data']['category_id'] is None, j)
s, j = A.call('POST', '/api/transactions', trf(BANK, EWALLET, 1000)); check('transfer antar kantong non-utama boleh', s == 201, j)

print('== VALIDASI')
s, j = A.call('POST', '/api/transactions', exp(category_id=1)); check('kategori income dipakai expense 422', s == 422 and 'bukan kategori pengeluaran' in j['errors']['category_id'], j)
s, j = A.call('POST', '/api/transactions', exp(category_id=bcat)); check('kategori orang lain 422', s == 422 and 'category_id' in j['errors'], j)
s, j = A.call('POST', '/api/transactions', exp(wallet_id=bw)); check('kantong orang lain 422', s == 422 and j['errors'].get('wallet_id') == 'Kantong tidak ditemukan', j)
for bad in ['0', '-5', 'abc', '10.999', '']:
    s, j = A.call('POST', '/api/transactions', exp(amount=bad)); check(f'nominal "{bad}" 422', s == 422 and 'amount' in j['errors'], j)
s, j = A.call('POST', '/api/transactions', exp(transaction_date='2026-02-30')); check('tanggal 30 Feb 422', s == 422 and 'transaction_date' in j['errors'], j)
s, j = A.call('POST', '/api/transactions', {}); check('body kosong -> banyak error', s == 422 and {'type', 'amount', 'transaction_date', 'wallet_id'} <= set(j['errors']), j)
s, j = A.call('POST', '/api/transactions', exp(note='x' * 256)); check('catatan >255 422', s == 422 and 'note' in j['errors'], j)
n = files_count()
s, j = A.call('POST', '/api/transactions', exp(), files={'receipt': ('x.png', 'image/png', b'ini bukan gambar sama sekali')}); check('file palsu (teks) 422', s == 422 and 'receipt' in j['errors'], j)
s, j = A.call('POST', '/api/transactions', exp(), files={'receipt': ('x.png', 'image/png', b'<?php echo 1;')}); check('skrip php menyamar 422', s == 422, j)
s, j = A.call('POST', '/api/transactions', exp(), files={'receipt': ('big.png', 'image/png', make_png(extra=3 * 1024 * 1024))}); check('file 3MB 422', s == 422 and 'receipt' in j['errors'] and 'MB' in j['errors']['receipt'], j)
check('tidak ada file nyasar', files_count() == n)

print('== DAFTAR')
s, j = A.call('GET', '/api/transactions'); d = j['data']
check('daftar: total & urutan terbaru dulu', s == 200 and d['total'] >= 25 and [(i['transaction_date'], i['id']) for i in d['items']] == sorted([(i['transaction_date'], i['id']) for i in d['items']], reverse=True), d['total'])
s, j = A.call('GET', '/api/transactions?limit=5'); check('limit=5 (Beranda)', len(j['data']['items']) == 5 and j['data']['limit'] == 5)
s, j2 = A.call('GET', '/api/transactions?limit=5&page=2'); check('page 2 berbeda dari page 1', not ({i['id'] for i in j['data']['items']} & {i['id'] for i in j2['data']['items']}))
s, j = A.call('GET', '/api/transactions?type=transfer'); check('filter type=transfer', all(i['type'] == 'transfer' for i in j['data']['items']) and j['data']['total'] >= 8)
s, j = A.call('GET', '/api/transactions?wallet_id=4&limit=200'); check('filter wallet menyertakan transfer masuk', any(i['type'] == 'transfer' and i['to_wallet_id'] == 4 for i in j['data']['items']) and all(i['wallet_id'] == 4 or i['to_wallet_id'] == 4 for i in j['data']['items']))
s, j = A.call('GET', '/api/transactions?date_from=2026-11-05&date_to=2026-11-10&limit=200'); check('filter rentang tanggal', all('2026-11-05' <= i['transaction_date'] <= '2026-11-10' for i in j['data']['items']) and j['data']['total'] == 4, j['data']['total'])
for q in ['limit=0', 'limit=999', 'date_from=2026-12-31&date_to=2026-12-01', 'date_from=kemarin', 'wallet_id=abc', 'type=lain']:
    s, j = A.call('GET', '/api/transactions?' + q); check(f'filter ngawur {q} 422', s == 422, (s, j))
s, j = Bc.call('GET', '/api/transactions?limit=200'); ids = {i['id'] for i in j['data']['items']}
check('B hanya melihat transaksinya sendiri', btx in ids and binc in ids and rid not in ids, ids)

print('== UBAH'); b = bal(A)
s, j = A.call('PUT', f'/api/transactions/{rid}', {'amount': 30000}); check('ubah nominal 200', s == 200 and j['data']['amount'] == '30000.00' and j['data']['has_receipt'] is True, j)
check('saldo ikut berubah -5000', bal(A)[TUNAI] == b[TUNAI] - 5000)
b = bal(A)
s, j = A.call('PUT', f'/api/transactions/{rid}', {'amount': 99999999}); check('ubah jadi melebihi saldo 422', s == 422 and 'menjadi negatif' in j['errors']['amount'], j); check('saldo tak berubah', bal(A) == b)
s, j = A.call('PUT', f'/api/transactions/{rid}', {'type': 'income'}); check('ubah jenis 422', s == 422 and 'type' in j['errors'], j)
s, j = A.call('PUT', f'/api/transactions/{rid}', {'category_id': 1}); check('ubah ke kategori income 422', s == 422, j)
s, j = A.call('PUT', f'/api/transactions/{rid}', {'wallet_id': bw}); check('pindah ke kantong orang lain 422', s == 422, j)
s, j = A.call('PUT', f'/api/transactions/{btx}', {'amount': 1}); check('ubah transaksi orang lain 404', s == 404, j)
s, j = A.call('PUT', '/api/transactions/999999', {'amount': 1}); check('ubah id tak ada 404', s == 404, j)
s, j = A.call('PUT', f'/api/transactions/{rid}', {'note': ''}); check('catatan dikosongkan -> null', s == 200 and j['data']['note'] is None, j)
b = bal(A)
s, j = A.call('PUT', f'/api/transactions/{inc1}', {'wallet_id': BANK, 'amount': 90000})
check('pemasukan: wallet_id diabaikan (tetap Kantong Utama), nominal boleh berubah', s == 200 and j['data']['wallet_id'] == MAIN and j['data']['amount'] == '90000.00' and bal(A)[MAIN] == b[MAIN] - 10000 and bal(A)[BANK] == b[BANK], j)
old = set(glob.glob(STORE + '/*')); png2 = make_png(color=200)
s, j = A.call('PUT', f'/api/transactions/{rid}', {'note': 'ganti struk'}, files={'receipt': ('b.png', 'image/png', png2)})
new = set(glob.glob(STORE + '/*')); check('ganti struk: file lama dihapus, baru ada', s == 200 and len(new) == 1 and new != old, (s, j))
s, c, ct = A.call('GET', f'/api/transactions/{rid}/receipt', raw=True); check('struk baru tersaji', c == png2)
b = bal(A)
s, j = A.call('PUT', f'/api/transactions/{rid}', {'wallet_id': EWALLET}); check('pindah pengeluaran ke E-wallet -> saldo berpindah', s == 200 and bal(A)[EWALLET] == b[EWALLET] - 30000 and bal(A)[TUNAI] == b[TUNAI] + 30000, j)
s, j = A.call('PUT', f'/api/transactions/{rid}', {'remove_receipt': True}); check('hapus struk', s == 200 and j['data']['has_receipt'] is False and files_count() == 0, (s, j, files_count()))
s, c, ct = A.call('GET', f'/api/transactions/{rid}/receipt', raw=True); check('struk terhapus -> 404', s == 404)

print('== HAPUS (skenario pengguna B)')
s, j = Bc.call('DELETE', f'/api/transactions/{binc}'); check('hapus pemasukan yang dananya sudah dipakai mendanai kantong 409', s == 409 and 'negatif' in j['message'], j)
s, j = Bc.call('GET', '/api/transactions?limit=200'); fund = next(i for i in j['data']['items'] if i['note'] == f'Saldo awal B Tunai {sfx}')
s, j = Bc.call('DELETE', f'/api/transactions/{fund["id"]}'); check('hapus transfer pendanaan yang dananya sudah dipakai 409', s == 409, j)
s, j = Bc.call('DELETE', f'/api/transactions/{btx}'); check('hapus pengeluaran 200', s == 200, j)
s, j = Bc.call('DELETE', f'/api/transactions/{fund["id"]}'); check('lalu transfer pendanaan boleh dihapus 200', s == 200, j)
s, j = Bc.call('DELETE', f'/api/transactions/{binc}'); check('lalu pemasukan boleh dihapus 200', s == 200, j)
check('saldo B kembali nol di semua kantong', all(v == 0 for v in bal(Bc).values()), bal(Bc))
s, j = Bc.call('DELETE', f'/api/transactions/{binc}'); check('hapus lagi 404', s == 404)
s, j = A.call('DELETE', f'/api/transactions/{fund["id"]}'); check('hapus transaksi orang lain 404', s == 404)
s, j = A.call('POST', '/api/transactions', exp(amount='4000'), files={'receipt': ('s.png', 'image/png', png)}); er = j['data']['id']
check('struk ada sebelum hapus', files_count() == 1)
s, j = A.call('DELETE', f'/api/transactions/{er}'); check('hapus transaksi bersruk 200 -> file terhapus', s == 200 and files_count() == 0)

print('== KANTONG YANG SUDAH DIHAPUS (arsip)')
s, j = A.call('POST', '/api/wallets', {'name': f'Arsip {sfx}', 'initial_balance': 10000}); aw = j['data']['id']
s, j = A.call('POST', '/api/transactions', exp(wallet_id=aw, amount='2000')); ex = j['data']['id']
s, j = A.call('DELETE', f'/api/wallets/{aw}'); check('hapus kantong: sisa 8.000 pindah ke Kantong Utama', s == 200 and j['data']['moved_amount'] == '8000.00', j)
s, j = A.call('POST', '/api/transactions', exp(wallet_id=aw)); check('pengeluaran ke kantong terhapus 422', s == 422 and j['errors'].get('wallet_id') == 'Kantong tidak ditemukan', j)
s, j = A.call('POST', '/api/transactions', trf(MAIN, aw, 100)); check('transfer ke kantong terhapus 422', s == 422 and 'to_wallet_id' in j['errors'], j)
s, j = A.call('POST', '/api/transactions', trf(aw, MAIN, 100)); check('transfer dari kantong terhapus 422', s == 422 and 'wallet_id' in j['errors'], j)
s, j = A.call('PUT', f'/api/transactions/{ex}', {'amount': 1500}); check('ubah transaksi kantong terhapus 409', s == 409 and 'sudah dihapus' in j['message'], j)
s, j = A.call('DELETE', f'/api/transactions/{ex}'); check('hapus transaksi kantong terhapus 409', s == 409, j)
s, j = A.call('GET', '/api/transactions?limit=200'); close = next(i for i in j['data']['items'] if i['note'] == f'Penutupan kantong Arsip {sfx}')
check('riwayat tetap tampil dengan nama kantong terhapus', any(i['id'] == ex and i['wallet_name'] == f'Arsip {sfx}' for i in j['data']['items']))
s, j = A.call('DELETE', f'/api/transactions/{close["id"]}'); check('transfer penutupan tidak dapat dihapus 409', s == 409, j)

print('== BERSAMAAN (4 pengeluaran paralel dari kantong bersaldo 100000, masing-masing 60000)')
s, j = A.call('POST', '/api/wallets', {'name': f'Race {sfx}', 'initial_balance': 100000}); rw = j['data']['id']
results = []
def fire():
    c = Client(); c.jar = A.jar; c.op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(A.jar))
    results.append(c.call('POST', '/api/transactions', exp(wallet_id=rw, amount='60000'))[0])
ts = [threading.Thread(target=fire) for _ in range(4)]; [t.start() for t in ts]; [t.join() for t in ts]
check(f'tepat 1 berhasil, 3 ditolak (hasil: {sorted(results)})', sorted(results) == [201, 422, 422, 422])
check('saldo akhir 40000 (tidak pernah negatif)', bal(A)[rw] == 40000, bal(A)[rw])

print(f'\nTOTAL: {passed} lulus, {failed} gagal'); raise SystemExit(1 if failed else 0)