import os
import re
import sys

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
missing = []

for page in ["index.html", "pad.html"]:
    text = open(os.path.join(root, page), encoding="utf-8").read()
    attrs = re.findall(r'(?:href|src)="([^"]+)"', text)
    for a in attrs:
        if a.startswith(("http:", "https:", "#", "mailto:", "data:")):
            continue
        if a.startswith("//"):
            continue
        path = a.split("?")[0].split("#")[0]
        if not path:
            continue
        full = os.path.join(root, path)
        if not os.path.exists(full):
            missing.append((page, a))

css = open(os.path.join(root, "css", "style.css"), encoding="utf-8").read()
for a in re.findall(r'url\("?([^")]+)"?\)', css):
    if a.startswith(("http:", "https:", "data:")):
        continue
    full = os.path.normpath(os.path.join(root, "css", a))
    if not os.path.exists(full):
        missing.append(("css/style.css", a))

readme = open(os.path.join(root, "README.md"), encoding="utf-8").read()
for a in re.findall(r'!\[[^\]]*\]\(([^)]+)\)', readme):
    if a.startswith(("http:", "https:")):
        continue
    full = os.path.join(root, a)
    if not os.path.exists(full):
        missing.append(("README.md", a))

if missing:
    print("MISSING:")
    for item in missing:
        print(" ", item)
    sys.exit(1)
print("All local links and assets resolve.")
