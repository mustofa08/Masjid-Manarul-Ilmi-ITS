"""Server pengembangan lokal untuk situs di folder `public/`.

Jalankan dari mana saja:  python scripts/serve.py [--port 5174]

Cache browser dimatikan agar perubahan kode langsung terlihat saat halaman dimuat ulang.
Server ini perlu karena modul JavaScript dan file GLB tidak bisa dimuat lewat file:// .
"""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PUBLIC_DIR = Path(__file__).resolve().parent.parent / "public"


class NoCacheHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--port", type=int, default=5174)
    args = parser.parse_args()

    handler = partial(NoCacheHandler, directory=str(PUBLIC_DIR))
    print(f"Buka http://localhost:{args.port}  (Ctrl+C untuk berhenti)")
    ThreadingHTTPServer(("127.0.0.1", args.port), handler).serve_forever()


if __name__ == "__main__":
    main()
