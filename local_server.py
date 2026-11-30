#!/usr/bin/env python3
"""
CricPulse OS — Zero-Dependency Local Server with Real-Time OBS Sync (SSE + REST)
Use this instead of `python -m http.server` so Chrome, Mobile (same Wi-Fi), and
OBS Studio Browser Sources sync scores & animations instantaneously.

Run:
    python local_server.py
    (or `python local_server.py 8080`)
"""
import json
import os
import queue
import sys
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent
CACHE_FILE = ROOT_DIR / ".cricpulse-live-cache.json"

STATE_LOCK = threading.Lock()
LATEST_PAYLOAD = None
SSE_SUBSCRIBERS = set()

if CACHE_FILE.exists():
    try:
        LATEST_PAYLOAD = json.loads(CACHE_FILE.read_text(encoding="utf-8"))
    except Exception:
        LATEST_PAYLOAD = None


def broadcast_payload(payload: dict) -> None:
    frame = f"data: {json.dumps(payload)}\n\n".encode("utf-8")
    with STATE_LOCK:
        dead = []
        for q in SSE_SUBSCRIBERS:
            try:
                q.put_nowait(frame)
            except Exception:
                dead.append(q)
        for q in dead:
            SSE_SUBSCRIBERS.discard(q)


class CricPulseHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT_DIR), **kwargs)

    def log_message(self, format, *args):
        # Keep console clean (hide noisy 200 asset logs)
        if args and isinstance(args[0], str) and ("/__live_" in args[0] or "404" in str(args)):
            super().log_message(format, *args)

    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        if self.path.startswith("/__live_") or self.path.endswith((".js", ".html", ".css")):
            self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(204)
        self.end_headers()

    def do_GET(self):
        clean_path = self.path.split("?", 1)[0]

        if clean_path == "/__live_sync":
            with STATE_LOCK:
                body = json.dumps(LATEST_PAYLOAD or {"empty": True}).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return

        if clean_path == "/__live_stream":
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream; charset=utf-8")
            self.send_header("Connection", "keep-alive")
            self.end_headers()

            client_q = queue.Queue(maxsize=64)
            with STATE_LOCK:
                SSE_SUBSCRIBERS.add(client_q)
                initial = LATEST_PAYLOAD
            try:
                self.wfile.write(b": connected\n\n")
                if initial:
                    self.wfile.write(f"data: {json.dumps(initial)}\n\n".encode("utf-8"))
                self.wfile.flush()

                while True:
                    try:
                        frame = client_q.get(timeout=15)
                        self.wfile.write(frame)
                        self.wfile.flush()
                    except queue.Empty:
                        self.wfile.write(b": ping\n\n")
                        self.wfile.flush()
            except (BrokenPipeError, ConnectionResetError, OSError):
                pass
            finally:
                with STATE_LOCK:
                    SSE_SUBSCRIBERS.discard(client_q)
            return

        super().do_GET()

    def do_POST(self):
        global LATEST_PAYLOAD
        clean_path = self.path.split("?", 1)[0]
        if clean_path != "/__live_sync":
            self.send_error(404, "Not Found")
            return

        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length)
        try:
            parsed = json.loads(raw.decode("utf-8"))
            if parsed and parsed.get("db"):
                payload = {
                    "clientId": parsed.get("clientId", "unknown"),
                    "updatedAt": int(time.time() * 1000),
                    "db": parsed["db"],
                }
                with STATE_LOCK:
                    LATEST_PAYLOAD = payload
                    subscribers = len(SSE_SUBSCRIBERS)
                try:
                    CACHE_FILE.write_text(json.dumps(payload), encoding="utf-8")
                except Exception:
                    pass
                broadcast_payload(payload)
                resp = json.dumps({"ok": True, "clients": subscribers}).encode("utf-8")
            else:
                resp = json.dumps({"ok": False, "error": "Missing db"}).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(resp)))
            self.end_headers()
            self.wfile.write(resp)
        except Exception as exc:
            err = json.dumps({"ok": False, "error": str(exc)}).encode("utf-8")
            self.send_response(400)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(err)))
            self.end_headers()
            self.wfile.write(err)


def run(port: int = 8080) -> None:
    server = ThreadingHTTPServer(("0.0.0.0", port), CricPulseHandler)
    print(f"CricPulse OS Live Sync Server running at:")
    print(f"  Main App : http://localhost:{port}/")
    print(f"  OBS URL  : http://localhost:{port}/obs.html?mode=ticker&match=m_live_01")
    print("Press Ctrl+C to stop.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")
        server.server_close()


if __name__ == "__main__":
    p = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    run(p)
