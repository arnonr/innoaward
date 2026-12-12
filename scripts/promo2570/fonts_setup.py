"""Download and cache Google Fonts locally for deterministic Chrome Headless rendering."""

from __future__ import annotations

import hashlib
import re
import urllib.request
from pathlib import Path

GOOGLE_FONTS_URL = (
    "https://fonts.googleapis.com/css2"
    "?family=Anuphan:wght@500;600;700"
    "&family=Archivo:wght@600;700;800;900"
    "&family=Sarabun:wght@400;500;600;700"
    "&display=swap"
)

CHROME_UA = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/132.0.0.0 Safari/537.36"
)

FALLBACK_CSS = """/* Offline fallback font rules using installed macOS Thai & Latin faces */
@font-face { font-family: 'Archivo'; font-weight: 600 900; src: local('Helvetica Neue'), local('Arial'); }
@font-face { font-family: 'Anuphan'; font-weight: 500 700; src: local('Prompt'), local('Sukhumvit Set'), local('Thonburi'); }
@font-face { font-family: 'Sarabun'; font-weight: 400 700; src: local('TH Sarabun New'), local('Sukhumvit Set'), local('Thonburi'); }
"""

_URL_RE = re.compile(r"url\((https://[^)]+)\)")


def ensure_local_fonts(fonts_dir: Path, timeout: float = 15.0) -> Path:
    """Cache Archivo, Anuphan, and Sarabun .woff2 files locally and write fonts.css."""
    fonts_dir = Path(fonts_dir)
    fonts_dir.mkdir(parents=True, exist_ok=True)
    css_path = fonts_dir / "fonts.css"
    marker_path = fonts_dir / ".cached_ok"

    if css_path.exists() and marker_path.exists() and any(fonts_dir.glob("*.woff2")):
        return css_path

    try:
        req = urllib.request.Request(GOOGLE_FONTS_URL, headers={"User-Agent": CHROME_UA})
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw_css = resp.read().decode("utf-8")

        url_map: dict[str, str] = {}
        for idx, match in enumerate(_URL_RE.finditer(raw_css)):
            remote_url = match.group(1).strip("'\"")
            if remote_url in url_map:
                continue
            digest = hashlib.sha256(remote_url.encode("utf-8")).hexdigest()[:12]
            ext = ".woff2" if ".woff2" in remote_url else ".ttf"
            filename = f"gf_{idx:03d}_{digest}{ext}"
            local_file = fonts_dir / filename
            if not local_file.exists():
                f_req = urllib.request.Request(remote_url, headers={"User-Agent": CHROME_UA})
                with urllib.request.urlopen(f_req, timeout=timeout) as f_resp:
                    local_file.write_bytes(f_resp.read())
            url_map[remote_url] = f"./{filename}"

        def _replace(m: re.Match[str]) -> str:
            u = m.group(1).strip("'\"")
            return f"url({url_map.get(u, u)})"

        localized_css = _URL_RE.sub(_replace, raw_css)
        css_path.write_text(localized_css, encoding="utf-8")
        marker_path.write_text(f"cached {len(url_map)} font files\n", encoding="utf-8")
        return css_path
    except Exception as exc:
        if not css_path.exists():
            css_path.write_text(
                f"/* Fallback due to: {exc} */\n{FALLBACK_CSS}", encoding="utf-8"
            )
        return css_path
