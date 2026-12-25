#!/usr/bin/env python3
"""Выполнить выражение на странице внутри приложения: python3 js.py 'document.title'. Нужна отладочная сборка."""
import base64, json, os, re, socket, struct, subprocess, sys, urllib.request

pid = subprocess.run(['adb', 'shell', 'pidof', 'io.github.okolomoiets.konspekt'], capture_output=True, text=True, timeout=20).stdout.strip()
if not pid: print(''); sys.exit()
subprocess.run(['adb', 'forward', 'tcp:9333', f'localabstract:webview_devtools_remote_{pid}'], capture_output=True, timeout=20)
try: url = json.load(urllib.request.urlopen('http://127.0.0.1:9333/json', timeout=5))[0]['webSocketDebuggerUrl']
except Exception: print(''); sys.exit()
s = socket.create_connection(('127.0.0.1', 9333), timeout=30); path = re.sub(r'^ws://[^/]+', '', url)
s.sendall(f'GET {path} HTTP/1.1\r\nHost: 127.0.0.1:9333\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: {base64.b64encode(os.urandom(16)).decode()}\r\nSec-WebSocket-Version: 13\r\n\r\n'.encode())
f = s.makefile('rb')
while f.readline() not in (b'\r\n', b''): pass
m = json.dumps({'id': 1, 'method': 'Runtime.evaluate', 'params': {'expression': sys.argv[1], 'returnByValue': True, 'awaitPromise': True}}).encode(); k = os.urandom(4)
s.sendall(b'\x81' + (struct.pack('!B', 128 | len(m)) if len(m) < 126 else struct.pack('!BH', 254, len(m))) + k + bytes(c ^ k[i % 4] for i, c in enumerate(m)))
while True:
    h = f.read(2); n = h[1] & 127; n = struct.unpack('!H', f.read(2))[0] if n == 126 else struct.unpack('!Q', f.read(8))[0] if n == 127 else n; d = json.loads(f.read(n))
    if d.get('id') == 1: break
r = d.get('result', {}); v = r.get('result', {}).get('value'); print(json.dumps(v, ensure_ascii=False) if not isinstance(v, str) else v) if 'exceptionDetails' not in r else print('исключение: ' + r['exceptionDetails'].get('text', ''))
