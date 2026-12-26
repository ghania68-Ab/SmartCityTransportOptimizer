"""Lightweight local HTTP server for the Smart City Transport Optimizer UI."""

import functools
import http.server
import os
import socketserver
import webbrowser

UI_DIR = os.path.dirname(os.path.abspath(__file__))
HOST = "127.0.0.1"
PORT = 8000


def main() -> None:
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=UI_DIR)
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer((HOST, PORT), handler) as httpd:
        url = f"http://{HOST}:{PORT}/index.html"
        print(f"Smart City Transport Optimizer UI running at {url}")
        print("Press Ctrl+C to stop the server.")
        try:
            webbrowser.open(url)
        except Exception:
            pass
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nServer stopped.")


if __name__ == "__main__":
    main()
