"""Create an isolated, local-only static QA copy for sites-preview.

Usage: python tests/prepare-browser-preview.py /workspace/scratch/f854778aa5b1/motorpg-preview
Then: sites-preview start /workspace/scratch/f854778aa5b1/motorpg-preview
The source index.html is not modified. The generated test frame adds a test-only
adapter for storage isolation, download interception, and state observation.
"""
import json
import shutil
import sys
from pathlib import Path

source = Path(__file__).resolve().parent.parent
target = Path(sys.argv[1]).resolve()
(target / ".openai").mkdir(parents=True, exist_ok=True)
(target / ".openai" / "hosting.json").write_text(json.dumps({"static": {"directory": "dist"}}))
shutil.copytree(source, target / "dist", dirs_exist_ok=True, ignore=shutil.ignore_patterns("tests", "tools", "__pycache__"))
tests = target / "dist" / "tests"
tests.mkdir(exist_ok=True)
for name in ("browser-runner.html", "browser-acceptance.js", "browser-adapter.js"):
    shutil.copy2(source / "tests" / name, tests / name)
page = (source / "index.html").read_text()
page = page.replace('<script defer src="app.js"></script>', '<script defer src="tests/browser-adapter.js"></script><script defer src="app.js"></script>')
assert "tests/browser-adapter.js" in page, "App script tag changed; update preview generator."
(target / "dist" / "qa-frame.html").write_text(page)
print("Updated local QA copy:", target)
