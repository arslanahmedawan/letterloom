import json
import os
import re
import subprocess
import sys

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
html = open(os.path.join(root, "index.html"), encoding="utf-8").read()

ids = re.findall(r'\sid="([^"]+)"', html)
dupes = sorted({i for i in ids if ids.count(i) > 1})
print("duplicate ids:", dupes or "none")

# Extract keys from js/i18n.js by loading it through node.
node = subprocess.run(
    ["node", "-e", "global.window={}; require('./js/i18n.js'); console.log(JSON.stringify(Object.keys(window.I18N.en)));"],
    cwd=root, capture_output=True, text=True,
)
keys = set(json.loads(node.stdout))
used = set(re.findall(r'data-i18n(?:-ph|-aria|-title)?="([^"]+)"', html))
missing = sorted(used - keys)
print("i18n keys used:", len(used), "missing in en:", missing or "none")

# Also check keys referenced by t("...") in app.js
app = open(os.path.join(root, "js", "app.js"), encoding="utf-8").read()
tkeys = set(re.findall(r'\bt\("([^"]+)"', app))
missing2 = sorted(tkeys - keys)
print("t() keys missing:", missing2 or "none")

if dupes or missing or missing2:
    sys.exit(1)
