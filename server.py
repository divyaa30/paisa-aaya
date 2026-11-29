"""Paisa Aaya server: serves the app and keeps complaints in one shared file,
so a worker's phone and the block office laptop see the same data.

Python standard library only: nothing to install, no keys.
Run:  python server.py          (then open http://localhost:8080)
"""

import json
import os
import re
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA_DIR = Path(os.environ.get("DATA_DIR", ROOT / "data"))
DATA_FILE = DATA_DIR / "complaints.json"
SEED_FILE = ROOT / "src" / "seed-complaints.json"
PORT = int(os.environ.get("PORT", "8080"))
FIRST_ID = 4721
DAY_MS = 24 * 60 * 60 * 1000
MAX_BODY = 64 * 1024

lock = threading.Lock()


def now_ms():
    return int(time.time() * 1000)


def seeds():
    out = []
    for s in json.loads(SEED_FILE.read_text(encoding="utf-8")):
        age = s.pop("ageDays", 0)
        created = now_ms() - age * DAY_MS
        out.append({**s, "status": "OPEN", "replies": [], "createdAt": created, "updatedAt": created})
    return out


def load():
    if not DATA_FILE.exists():
        save(seeds())
    return json.loads(DATA_FILE.read_text(encoding="utf-8"))


def save(items):
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    tmp = DATA_FILE.with_suffix(".tmp")
    tmp.write_text(json.dumps(items, ensure_ascii=False, indent=1), encoding="utf-8")
    tmp.replace(DATA_FILE)


# Only these fields come from the browser; id, status and times are set here.
DRAFT_FIELDS = {
    "verified", "kind", "lang", "workerId", "gender", "name", "relative", "husband", "village", "jobCard", "worksite",
    "days", "recordDays", "amount", "overdueDays", "reason", "quote",
}
# Fields with a fixed set of values: anything else is refused, not stored.
ALLOWED_VALUES = {
    "lang": {"hi", "bn", "en", None},
    "gender": {"f", "m", None},
    "kind": {"PENDING", "REJECTED", "PAID_NOT_RECEIVED", "UNVERIFIED"},
}


class Handler(SimpleHTTPRequestHandler):
    # Windows can map .js to text/plain, which browsers refuse for modules.
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".json": "application/json",
        ".css": "text/css",
        ".html": "text/html; charset=utf-8",
        ".svg": "image/svg+xml",
        ".webmanifest": "application/manifest+json",
        ".png": "image/png",
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt, *args):
        if self.path.startswith("/api/complaints") and self.command == "GET":
            return  # polling is noisy
        super().log_message(fmt, *args)

    def send_json(self, data, status=200):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def read_json(self):
        length = int(self.headers.get("Content-Length") or 0)
        if length > MAX_BODY:
            raise ValueError("body too large")
        raw = self.rfile.read(length) if length else b"{}"
        data = json.loads(raw or b"{}")
        if not isinstance(data, dict):
            raise ValueError("expected a JSON object")
        return data

    def do_GET(self):
        if self.path == "/api/health":
            return self.send_json({"ok": True})
        if self.path == "/api/complaints":
            with lock:
                return self.send_json(load())
        if self.path.startswith("/data/") or self.path.startswith("/.git"):
            return self.send_error(404)
        return super().do_GET()

    def do_POST(self):
        try:
            body = self.read_json()
        except (ValueError, json.JSONDecodeError) as e:
            return self.send_json({"error": str(e)}, 400)

        with lock:
            items = load()
            if self.path == "/api/complaints":
                draft = {k: v for k, v in body.items() if k in DRAFT_FIELDS}
                for field, allowed in ALLOWED_VALUES.items():
                    value = draft.get(field)
                    if field in draft and (not isinstance(value, (str, type(None))) or value not in allowed):
                        return self.send_json({"error": f"{field} must be one of {sorted(v for v in allowed if v)}"}, 400)
                if not isinstance(draft.get("name"), dict):
                    return self.send_json({"error": "name is required"}, 400)
                cid = max([FIRST_ID - 1] + [c["id"] for c in items]) + 1
                ts = now_ms()
                c = {**draft, "id": cid, "status": "OPEN", "replies": [], "createdAt": ts, "updatedAt": ts}
                items.append(c)
                save(items)
                return self.send_json(c, 201)

            if self.path == "/api/reset":
                save(seeds())
                return self.send_json({"ok": True})

            m = re.fullmatch(r"/api/complaints/(\d+)/(paid|reply)", self.path)
            if not m:
                return self.send_json({"error": "not found"}, 404)
            cid, action = int(m.group(1)), m.group(2)
            target = next((c for c in items if c["id"] == cid), None)
            if not target:
                return self.send_json({"error": "no such complaint"}, 404)
            if action == "paid":
                target["status"] = "PAID"
            else:
                text = str(body.get("text", "")).strip()[:500]
                if not text:
                    return self.send_json({"error": "text is required"}, 400)
                target["replies"].append({"text": text, "at": now_ms()})
            target["updatedAt"] = now_ms()
            save(items)
            return self.send_json(target)


if __name__ == "__main__":
    print(f"Paisa Aaya running at http://localhost:{PORT}  (office: /office.html)")
    ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
