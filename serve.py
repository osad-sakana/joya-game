"""同じWi-Fiの端末にゲームをHTTPSで配信する（マイクはHTTPSでないと使えない）。

使い方: uv run python -I serve.py <証明書.pem> <秘密鍵.pem> [ポート]
"""
import ssl
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parent
PAGE_FILES = frozenset({"index.html", "icon.png", "manifest.webmanifest"})
PUBLIC = PAGE_FILES | frozenset({p.name for p in ROOT.glob("*.js") if not p.name.endswith(".test.js")})


class GameHandler(SimpleHTTPRequestHandler):
    """ゲームに必要なファイルだけを返す。.git などは見せない。"""

    timeout = 15  # つないだまま黙っている相手を切る

    def send_head(self):
        name = unquote(urlsplit(self.path).path).lstrip("/") or "index.html"
        if name not in PUBLIC:
            self.send_error(404)
            return None
        return super().send_head()

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()


class TlsServer(ThreadingHTTPServer):
    """TLSの握手を接続ごとのスレッドで行い、1台の失敗で全体を止めない。"""

    def __init__(self, address, handler, context):
        self.context = context
        super().__init__(address, handler)

    def finish_request(self, request, client_address):
        request.settimeout(GameHandler.timeout)
        try:
            with self.context.wrap_socket(request, server_side=True) as secure:
                super().finish_request(secure, client_address)
        except OSError as error:  # 証明書の警告で切られた場合など
            print(f"接続が切れた: {error}", file=sys.stderr)


def main():
    if len(sys.argv) not in (3, 4):
        sys.exit(__doc__)
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.load_cert_chain(sys.argv[1], sys.argv[2])
    port = int(sys.argv[3]) if len(sys.argv) == 4 else 8443
    TlsServer(("0.0.0.0", port), partial(GameHandler, directory=str(ROOT)), context).serve_forever()


if __name__ == "__main__":
    main()
