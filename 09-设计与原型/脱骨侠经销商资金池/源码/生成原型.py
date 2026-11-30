"""将同目录的可维护源码合成为可离线打开的开发交付件。使用 Python 3。"""
from pathlib import Path

source_dir = Path(__file__).resolve().parent
html = (source_dir / "shell.html").read_text(encoding="utf-8-sig")
assets = [
    ("<!-- INLINE_STYLE -->", "style", "style.css"),
    ("<!-- INLINE_ENGINE -->", "script", "ledger.js"),
    ("<!-- INLINE_APP -->", "script", "app.js"),
]
for marker, tag, name in assets:
    if html.count(marker) != 1:
        raise ValueError(f"Expected exactly one {marker} in shell.html")
    source = (source_dir / name).read_text(encoding="utf-8-sig")
    if f"</{tag}" in source.lower():
        raise ValueError(f"Unescaped closing tag in {name}")
    html = html.replace(marker, f"<{tag}>\n{source}\n</{tag}>")
output = source_dir.parent / "资金池工作台.html"
output.write_text(html, encoding="utf-8")
print(output.name)

