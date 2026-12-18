import json, os, datetime, calendar, urllib.request, urllib.error, http.cookiejar

B = os.environ.get('API_BASE', 'http://127.0.0.1:8099')
passed = failed = 0


class Client:
    def __init__(self):
        self.op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))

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
q = '/api/summary'

print('== ANGKA DASAR (data seed pengguna demo)')
s, j = A.call('GET', f'{q}?date_from=2026-11-01&date_to=2026-11-30'); d = j['data']
check('200 tanpa grafik secara default', s == 200 and 'charts' not in d, j)
check('total saldo terkini semua kantong = 5.230.000', d['total_balance'] == '5230000.00', d['total_balance'])
check('pemasukan November = 3.150.000', d['total_income'] == '3150000.00', d['total_income'])
check('pengeluaran November = 882.000 (transfer tidak dihitung)', d['total_expense'] == '882000.00', d['total_expense'])
check('periode dikembalikan', d['period'] == {'date_from': '2026-11-01', 'date_to': '2026-11-30'})
s, j = A.call('GET', f'{q}?date_from=2026-12-01&date_to=2026-12-31'); d = j['data']
check('Desember: 3.100.000 masuk, 138.000 keluar', d['total_income'] == '3100000.00' and d['total_expense'] == '138000.00', d)
check('total saldo tidak ikut periode (tetap 5.230.000)', d['total_balance'] == '5230000.00')
s, j = A.call('GET', f'{q}?date_from=2026-01-01&date_to=2026-01-31'); d = j['data']
check('periode kosong -> 0.00 semua', d['total_income'] == '0.00' and d['total_expense'] == '0.00', d)

print('== PERIODE DEFAULT (bulan berjalan)')
today = datetime.date.today(); first = today.replace(day=1); last = today.replace(day=calendar.monthrange(today.year, today.month)[1])
s, j = A.call('GET', q); check('tanpa tanggal -> bulan ini', j['data']['period'] == {'date_from': str(first), 'date_to': str(last)}, j['data']['period'])
s, j = A.call('GET', f'{q}?date_from=2026-12-01'); check('hanya date_from -> date_to terbuka (null)', s == 200 and j['data']['period']['date_to'] is None, j)
check('  ...dan total mencakup semua sesudahnya', j['data']['total_income'] == '3100000.00', j['data'])

print('== FILTER KANTONG')
s, j = A.call('GET', f'{q}?wallet_id=3&date_from=2026-11-01&date_to=2026-11-30'); d = j['data']
check('Bank: saldo 580.000', d['total_balance'] == '580000.00', d['total_balance'])
check('Bank: masuk 0 (pemasukan hanya ke Kantong Utama), keluar 710.000 (transfer keluar tidak dihitung)', d['total_income'] == '0.00' and d['total_expense'] == '710000.00', d)
s, j = A.call('GET', f'{q}?wallet_id=1&date_from=2026-11-01&date_to=2026-11-30'); d = j['data']
check('Kantong Utama: saldo 3.800.000, masuk 3.150.000, keluar 0 (semua pengeluaran dari kantong lain)', d['total_balance'] == '3800000.00' and d['total_income'] == '3150000.00' and d['total_expense'] == '0.00', d)
s, j = Bc.call('GET', f'{q}?wallet_id=1'); check('kantong orang lain 404', s == 404, j)
s, j = A.call('GET', f'{q}?wallet_id=99999'); check('kantong tak ada 404', s == 404, j)

print('== GRAFIK')
s, j = A.call('GET', f'{q}?date_from=2026-11-01&date_to=2026-11-30&include=charts'); c = j['data']['charts']
ot = c['over_time']
check('rentang 30 hari -> per hari, 30 titik', ot['granularity'] == 'day' and len(ot['points']) == 30, (ot['granularity'], len(ot['points'])))
check('hari tanpa transaksi diisi 0.00', ot['points'][3] == {'period': '2026-11-04', 'period_start': '2026-11-04', 'period_end': '2026-11-04', 'income': '0.00', 'expense': '0.00'}, ot['points'][3])
check('1 Nov: masuk 3.000.000', ot['points'][0]['income'] == '3000000.00', ot['points'][0])
check('jumlah titik = total kartu', sum(float(p['income']) for p in ot['points']) == 3150000 and sum(float(p['expense']) for p in ot['points']) == 882000)
cat = c['expense_by_category']
check('pengeluaran per kategori, terbesar dulu', [x['name'] for x in cat][:3] == ['Pendidikan', 'Pakaian', 'Kesehatan'] or [x['name'] for x in cat][:3] == ['Pendidikan', 'Pakaian', 'Makanan & Minuman'], [x['name'] for x in cat])
check('Pendidikan 350.000, Transportasi 42.000', {x['name']: x['total'] for x in cat}['Pendidikan'] == '350000.00' and {x['name']: x['total'] for x in cat}['Transportasi'] == '42000.00')
check('jumlah semua kategori = total pengeluaran', sum(float(x['total']) for x in cat) == 882000)
check('pemasukan per kategori', {x['name']: x['total'] for x in c['income_by_category']} == {'Uang Jajan': '3000000.00', 'Tugas Kecil': '150000.00'}, c['income_by_category'])
s, j = A.call('GET', f'{q}?date_from=2026-11-01&date_to=2026-12-31&include=charts'); ot = j['data']['charts']['over_time']
check('rentang 61 hari -> per bulan, 2 titik', ot['granularity'] == 'month' and [p['period'] for p in ot['points']] == ['2026-11', '2026-12'], ot)
check('titik bulanan benar', ot['points'][0]['income'] == '3150000.00' and ot['points'][0]['expense'] == '882000.00' and ot['points'][1]['income'] == '3100000.00' and ot['points'][1]['expense'] == '138000.00', ot['points'])
s, j = A.call('GET', f'{q}?date_from=2026-11-01&date_to=2026-11-07&include=charts'); ot = j['data']['charts']['over_time']
check('7 hari -> 7 titik', len(ot['points']) == 7)
s, j = A.call('GET', f'{q}?date_from=2026-12-01&include=charts'); ot = j['data']['charts']['over_time']
check('rentang terbuka diturunkan dari data (1-7 Des -> per hari)', ot['granularity'] == 'day' and ot['points'][0]['period'] == '2026-12-01' and ot['points'][-1]['period'] == '2026-12-07', (ot['granularity'], ot['points'][:1], ot['points'][-1:]))
s, j = A.call('GET', f'{q}?date_from=2026-01-01&date_to=2026-01-31&include=charts'); c = j['data']['charts']
check('periode kosong: kategori kosong, titik tetap 0', c['expense_by_category'] == [] and all(p['income'] == '0.00' for p in c['over_time']['points']))
s, j = A.call('GET', f'{q}?wallet_id=4&date_from=2026-11-01&date_to=2026-11-30&include=charts')
check('grafik ikut filter kantong (E-wallet: transportasi 42.000 + makanan 32.000)', sum(float(x['total']) for x in j['data']['charts']['expense_by_category']) == 74000, j['data']['charts']['expense_by_category'])

print('== GROUP_BY (tab Minggu / Bulan / Tahun di Laporan)')
def ot_of(qs):
    s, j = A.call('GET', f'{q}?{qs}&include=charts'); return s, j, (j['data']['charts']['over_time'] if s == 200 else None)

s, j, ot = ot_of('date_from=2026-11-01&date_to=2026-11-30&group_by=week')
check('bulan per minggu: 5 titik (1-7, 8-14, 15-21, 22-28, 29-30)', s == 200 and ot['granularity'] == 'week' and [p['period_start'] for p in ot['points']] == ['2026-11-01', '2026-11-08', '2026-11-15', '2026-11-22', '2026-11-29'], ot and [p['period_start'] for p in ot['points']])
check('minggu terakhir dipotong di akhir rentang (29-30 Nov)', ot['points'][-1]['period_end'] == '2026-11-30' and ot['points'][0]['period_end'] == '2026-11-07', (ot['points'][0], ot['points'][-1]))
exp = [p['expense'] for p in ot['points']]; inc = [p['income'] for p in ot['points']]
check('pengeluaran per minggu 88.000 / 382.000 / 303.000 / 109.000 / 0', exp == ['88000.00', '382000.00', '303000.00', '109000.00', '0.00'], exp)
check('pemasukan per minggu 3.000.000 / 0 / 150.000 / 0 / 0', inc == ['3000000.00', '0.00', '150000.00', '0.00', '0.00'], inc)
check('jumlah semua minggu = kartu ringkasan', sum(float(x) for x in exp) == 882000 and sum(float(x) for x in inc) == 3150000)

s, j, ot = ot_of('date_from=2026-11-01&date_to=2026-11-30&group_by=month')
check('bulan per bulan: 1 titik, 2026-11, 1-30 Nov', ot['granularity'] == 'month' and len(ot['points']) == 1 and ot['points'][0]['period'] == '2026-11' and ot['points'][0]['period_start'] == '2026-11-01' and ot['points'][0]['period_end'] == '2026-11-30', ot)
check('  ...dengan total benar', ot['points'][0]['income'] == '3150000.00' and ot['points'][0]['expense'] == '882000.00')

s, j, ot = ot_of('date_from=2026-01-01&date_to=2026-12-31&group_by=month')
check('tahun per bulan: 12 titik, Januari kosong, Nov & Des terisi', len(ot['points']) == 12 and ot['points'][0]['expense'] == '0.00' and ot['points'][10]['expense'] == '882000.00' and ot['points'][11]['expense'] == '138000.00', [(p['period'], p['expense']) for p in ot['points']])

s, j, ot = ot_of('date_from=2026-11-01&date_to=2026-12-31&group_by=day')
check('group_by=day dipaksa pada rentang 61 hari: 61 titik', ot['granularity'] == 'day' and len(ot['points']) == 61, ot and len(ot['points']))
s, j, ot = ot_of('date_from=2026-12-01&date_to=2026-12-07&group_by=week')
check('7 hari per minggu: 1 titik, 1-7 Des', len(ot['points']) == 1 and ot['points'][0]['period_end'] == '2026-12-07' and ot['points'][0]['income'] == '3100000.00' and ot['points'][0]['expense'] == '138000.00', ot)
s, j, ot = ot_of('date_from=2026-11-15&date_to=2026-12-10&group_by=month')
check('rentang tidak penuh: bulan pertama mulai 15 Nov, bulan terakhir berakhir 10 Des', [(p['period_start'], p['period_end']) for p in ot['points']] == [('2026-11-15', '2026-11-30'), ('2026-12-01', '2026-12-10')], [(p['period_start'], p['period_end']) for p in ot['points']])
s, j, ot = ot_of('date_from=2026-11-01&date_to=2026-11-30&wallet_id=3&group_by=week')
check('group_by ikut filter kantong (Bank: pengeluaran 350.000 di minggu ke-2, 275.000+85.000 di minggu ke-3/4)', sum(float(p['expense']) for p in ot['points']) == 710000 and ot['points'][1]['expense'] == '350000.00', [p['expense'] for p in ot['points']])
s, j, ot = ot_of('date_from=2026-11-01&date_to=2026-11-30')
check('tanpa group_by tetap otomatis (30 hari -> per hari)', ot['granularity'] == 'day' and len(ot['points']) == 30)
s, j = A.call('GET', f'{q}?date_from=2026-11-01&date_to=2026-11-30&group_by=week')
check('group_by tanpa include=charts diabaikan (tidak ada grafik)', s == 200 and 'charts' not in j['data'])
s, j = A.call('GET', f'{q}?group_by=tahun&include=charts'); check('group_by tidak dikenal 422', s == 422 and 'group_by' in j['errors'], j)
s, j = A.call('GET', f'{q}?date_from=2000-01-01&date_to=2026-12-31&group_by=day&include=charts'); check('rentang terlalu panjang untuk day 422', s == 422 and 'maksimal 400' in j['errors']['group_by'], j)

print('== ISOLASI & VALIDASI')
s, j = Bc.call('GET', f'{q}?date_from=2026-11-01&date_to=2026-12-31&include=charts'); d = j['data']
check('pengguna lain: semua nol, tidak melihat data demo', d['total_balance'] == '0.00' and d['total_income'] == '0.00' and d['charts']['expense_by_category'] == [], d)
for bad in ['wallet_id=abc', 'date_from=kemarin', 'date_to=2026-13-01', 'date_from=2026-12-31&date_to=2026-12-01', 'include=semua', 'wallet_id=0']:
    s, j = A.call('GET', f'{q}?{bad}'); check(f'filter ngawur "{bad}" 422', s == 422, (s, j))
s, j = Client().call('GET', q); check('tanpa login 401', s == 401, j)

print(f'\nTOTAL: {passed} lulus, {failed} gagal'); raise SystemExit(1 if failed else 0)