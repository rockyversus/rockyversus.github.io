#!/usr/bin/env python3
"""Build the existing MOTORPG beta as one offline review file.

Usage: python3 tools/build_standalone.py /absolute/path/motorpg-fitting-room-beta.html
No third-party packages or network access are needed. Source assets remain unchanged.
"""

import argparse
import base64
import hashlib
import json
import mimetypes
from pathlib import Path
import re


ROOT = Path(__file__).resolve().parents[1]


def data_url(path: Path) -> str:
    mime = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
    return "data:" + mime + ";base64," + base64.b64encode(path.read_bytes()).decode("ascii")


def local_path(name: str) -> Path:
    path = (ROOT / name).resolve()
    if not path.is_relative_to(ROOT) or not path.is_file():
        raise ValueError("Not a local source asset: " + name)
    return path


def inline_style(match: re.Match) -> str:
    css = local_path(match.group(1)).read_text(encoding="utf-8")

    def inline_url(item: re.Match) -> str:
        name = item.group(1).strip("\"' ")
        if name.startswith("data:"):
            return item.group(0)
        if ":" in name or name.startswith("//"):
            raise ValueError("Unexpected network-loaded CSS asset: " + name)
        return 'url("' + data_url(local_path(name)) + '")'

    css = re.sub(r"url\(([^)]+)\)", inline_url, css)
    return "<style>\n" + css + "\n</style>"


def build(destination: Path) -> dict:
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    assets = {path.stem: data_url(path) for path in sorted(ROOT.glob("*.webp"))}
    scripts = ["const ASSET_DATA=" + json.dumps(assets, ensure_ascii=True, separators=(",", ":")) + ";"]
    source_scripts = []

    def collect_script(match: re.Match) -> str:
        name = match.group(1)
        source_scripts.append(name)
        code = local_path(name).read_text(encoding="utf-8")
        if name == "visuals.js":
            needle = 'const imageURL=key=>"./"+key+".webp";'
            if code.count(needle) != 1:
                raise ValueError("The visual asset resolver changed; update this builder explicitly.")
            code = code.replace(needle, 'const imageURL=key=>ASSET_DATA[key]||"data:,";')
        code = re.sub(r"</script", r"<\\/script", code, flags=re.IGNORECASE)
        scripts.append(code)
        return ""

    html = re.sub(r'<link\s+rel="stylesheet"\s+href="([^"]+)"\s*>', inline_style, html)
    html = re.sub(r'<script\b[^>]*\bsrc="([^"]+)"[^>]*>\s*</script>', collect_script, html)
    hashes = ["'sha256-" + base64.b64encode(hashlib.sha256(code.encode("utf-8")).digest()).decode("ascii") + "'" for code in scripts]
    policy = "default-src 'none'; script-src " + " ".join(hashes) + "; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'"
    csp = '<meta http-equiv="Content-Security-Policy" content="' + policy + '">'
    html, count = re.subn(r'<meta http-equiv="Content-Security-Policy"[^>]*>', csp, html)
    if count != 1 or html.count("</body>") != 1:
        raise ValueError("Unexpected document structure.")
    script_tags = "\n".join("<script>" + code + "</script>" for code in scripts)
    html = html.replace("</body>", script_tags + "\n</body>")
    if re.search(r'<(?:script|link)\b[^>]*(?:src|href)="\.?/?(?:app|garage|fitting|library|visuals|masks|base|hybrid|armory)', html):
        raise ValueError("A local dependency was not embedded.")
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(html, encoding="utf-8")
    return {"output": str(destination), "bytes": destination.stat().st_size, "images": len(assets), "scripts": source_scripts, "sha256": hashlib.sha256(destination.read_bytes()).hexdigest()}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    arguments = parser.parse_args()
    print(json.dumps(build(arguments.output.resolve()), ensure_ascii=False))
