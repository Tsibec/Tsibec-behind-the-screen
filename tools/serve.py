# Local preview server: serves static files like python3 -m http.server,
# and accepts POST /__save?name=xxx.jpg (dataURL body) to save keyframe contact sheets into keyframes.
# Usage: python3 serve.py <site_dir> <port> <output_dir>
import base64
import http.server
import os
import sys
import urllib.parse

ROOT, PORT, OUT = sys.argv[1], int(sys.argv[2]), sys.argv[3]


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def do_POST(self):
        u = urllib.parse.urlparse(self.path)
        name = os.path.basename(urllib.parse.parse_qs(u.query).get('name', [''])[0])
        if u.path != '/__save' or not name.endswith(('.jpg', '.png')):
            self.send_error(404)
            return
        body = self.rfile.read(int(self.headers['Content-Length'])).decode()
        os.makedirs(OUT, exist_ok=True)
        with open(os.path.join(OUT, name), 'wb') as f:
            f.write(base64.b64decode(body.split(',', 1)[1]))
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b'ok')


http.server.ThreadingHTTPServer(('127.0.0.1', PORT), Handler).serve_forever()
