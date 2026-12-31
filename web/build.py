"""Build a portable offline app without npm or bundlers."""
import sys
from pathlib import Path

root = Path(__file__).resolve().parent
html = (root / 'index.html').read_text(encoding='utf8')
for name in ['core.js', 'app.js']:
    source = (root / name).read_text(encoding='utf8')
    html = html.replace(f'<script src="{name}"></script>', f'<script>\n{source}\n</script>')
Path(sys.argv[1] if len(sys.argv) > 1 else 'CryptoProof-Risk.html').write_text(html, encoding='utf8')
