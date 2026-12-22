"""Kleiner Server nur für diesen Mac: http://127.0.0.1:8860/"""
import http.server, os, functools
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def end_headers(self): self.send_header('Cache-Control', 'no-cache'); super().end_headers()
    def log_message(self, *a): pass
class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128                               # Standard 5 ist zu wenig: der Browser holt viele Dateien gleichzeitig
    daemon_threads = True
if __name__ == '__main__':
    Server(('127.0.0.1', 8860), functools.partial(H, directory=os.path.dirname(os.path.abspath(__file__)))).serve_forever()
