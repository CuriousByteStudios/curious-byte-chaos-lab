"""Local static server for rendering (threaded, large listen backlog). Serves the parent folder so ../../curious-byte/brand resolves."""
import http.server, os, sys
class S(http.server.ThreadingHTTPServer): request_queue_size = 256; daemon_threads = True
class H(http.server.SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    def log_message(self, *a): pass
root = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(root); S(("127.0.0.1", int(sys.argv[2]) if len(sys.argv) > 2 else 8766), H).serve_forever()
