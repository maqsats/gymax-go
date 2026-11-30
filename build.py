"""Builds the Gymax Go website from src/ into docs/ (served by GitHub Pages from /docs).

docs/index.html          the whole site in one file (Three.js comes from jsDelivr)
docs/manifest.webmanifest, docs/icon-*.png   so the site installs on the home screen like an app
"""
import pathlib
import struct
import zlib

ROOT = pathlib.Path(__file__).resolve().parent
SRC, OUT = ROOT / "src", ROOT / "docs"

HEAD = """<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#11151a">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Gymax Go">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icon-180.png">
<link rel="icon" type="image/png" href="icon-192.png">
<style>html{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style>
"""

MANIFEST = """{
  "name": "Gymax Go",
  "short_name": "Gymax Go",
  "lang": "ru",
  "start_url": "./",
  "scope": "./",
  "display": "standalone",
  "background_color": "#11151a",
  "theme_color": "#11151a",
  "icons": [
    { "src": "icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable" }
  ]
}
"""


def icon_png(size: int) -> bytes:
    """A red weight plate (ring with a hub) on a dark square, drawn without any image library."""
    bg, red, hub = (17, 21, 26), (200, 30, 50), (190, 196, 204)
    c = (size - 1) / 2
    rows = []
    for y in range(size):
        row = bytearray([0])
        for x in range(size):
            d = ((x - c) ** 2 + (y - c) ** 2) ** 0.5 / size
            if 0.17 < d < 0.4:
                px = red
            elif 0.07 < d <= 0.17:
                px = (150, 20, 36)
            elif d <= 0.07:
                px = hub
            else:
                px = bg
            row += bytes(px)
        rows.append(bytes(row))
    raw = zlib.compress(b"".join(rows), 9)

    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0)) + chunk(b"IDAT", raw) + chunk(b"IEND", b"")


def build() -> str:
    page = (SRC / "page.html").read_text(encoding="utf-8")
    app = (SRC / "app.js").read_text(encoding="utf-8").replace("/*VIDS*/", (SRC / "vids.js").read_text(encoding="utf-8"))
    page = (page
            .replace("/*ANIM*/", (SRC / "anim.js").read_text(encoding="utf-8"))
            .replace("/*APP*/", (SRC / "igreview.js").read_text(encoding="utf-8") + "\n" + app))
    split = page.index("<header")
    out = HEAD + page[:split] + "</head>\n<body>\n" + page[split:] + "\n</body>\n</html>\n"
    if "—" in out:
        raise SystemExit("В тексте есть длинное тире, замени на обычный дефис.")
    return out


def main() -> None:
    OUT.mkdir(exist_ok=True)
    html = build()
    (OUT / "index.html").write_text(html, encoding="utf-8")
    (OUT / "manifest.webmanifest").write_text(MANIFEST, encoding="utf-8")
    for size in (180, 192, 512):
        (OUT / f"icon-{size}.png").write_bytes(icon_png(size))
    print(f"docs/index.html: {len(html):,} байт")


if __name__ == "__main__":
    main()
