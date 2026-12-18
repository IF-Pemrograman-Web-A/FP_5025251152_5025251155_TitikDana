import json, time
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import urlparse, parse_qs
now=int(time.time())
OK={'iss':'https://accounts.google.com','aud':'test-client-id','exp':str(now+3600),'email_verified':'true'}
T={
 'good-demo':{**OK,'sub':'demo-google-sub-0001','email':'demo@titikdana.test','name':'Pengguna Demo'},
 'good-new':{**OK,'sub':'new-sub-9999','email':'baru@example.com','name':'Pengguna Baru'},
 'wrong-aud':{**OK,'aud':'client-lain','sub':'x','email':'x@x.com','name':'X'},
 'wrong-iss':{**OK,'iss':'evil.com','sub':'x','email':'x@x.com','name':'X'},
 'unverified':{**OK,'email_verified':'false','sub':'y','email':'y@y.com','name':'Y'},
 'expired':{**OK,'exp':str(now-10),'sub':'z','email':'z@z.com','name':'Z'},
}
class H(BaseHTTPRequestHandler):
    def do_GET(self):
        tok=parse_qs(urlparse(self.path).query).get('id_token',[''])[0]
        if tok in T: code,body=200,T[tok]
        else: code,body=400,{'error':'invalid_token'}
        self.send_response(code); self.send_header('Content-Type','application/json'); self.end_headers()
        self.wfile.write(json.dumps(body).encode())
    def log_message(self,*a): pass
HTTPServer(('127.0.0.1',8098),H).serve_forever()