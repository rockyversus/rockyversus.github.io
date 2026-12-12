"""Create a fresh stand-alone QA copy. Never runs the checks against a user garage."""
from pathlib import Path
from shutil import copytree
from uuid import uuid4
import sys

source=Path(sys.argv[1])
dest=Path(sys.argv[2])
copytree(source,dest)
nonce=uuid4().hex
for filename,key in [('app.js','kit-8f31-mode'),('garage.js','motorpg-kit-8f31')]:
    file=dest/filename
    code=file.read_text(encoding='utf8')
    assert key in code
    file.write_text(code.replace(key,'kit-qa-'+nonce),encoding='utf8')
fixture=Path(__file__).with_name('qa.html').read_text(encoding='utf8')
(dest/'run.html').write_text(fixture,encoding='utf8')
