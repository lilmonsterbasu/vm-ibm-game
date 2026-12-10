#!/usr/bin/env python3
"""Tiny static server for previewing the game where file:// pages cannot load their scripts
(for example the Claude app's browser pane). The game itself needs no server: opening
index.html in a normal browser works. Usage: python3 dev/serve.py [port]   (default 8791)"""
import http.server
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        # never cache: an edited script must show up on the next reload
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8791
    print('NANA GOES FERAL: http://127.0.0.1:%d/' % port, flush=True)
    http.server.ThreadingHTTPServer(('127.0.0.1', port), Handler).serve_forever()
