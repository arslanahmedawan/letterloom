"""
Regenerate js/demo-glyphs.js from the public-domain Hershey font.

Usage:
    python tools/build-demo.py [path/to/hersheytext.json]

If no path is given, the script downloads the MIT-licensed hersheytext package
from npm and caches the JSON in tools/.cache/.
"""

import io
import json
import os
import sys
import tarfile
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CACHE = os.path.join(HERE, ".cache")
URL = "https://registry.npmjs.org/hersheytext/-/hersheytext-2.0.0.tgz"


def load_source(path):
    if path:
        with open(path, encoding="utf-8") as f:
            return json.load(f)

    cached = os.path.join(CACHE, "hersheytext.json")
    if os.path.exists(cached):
        with open(cached, encoding="utf-8") as f:
            return json.load(f)

    os.makedirs(CACHE, exist_ok=True)
    print("Downloading", URL)
    with urllib.request.urlopen(URL) as response:
        payload = response.read()
    with tarfile.open(fileobj=io.BytesIO(payload), mode="r:gz") as tar:
        member = tar.getmember("package/hersheytext.json")
        data = tar.extractfile(member).read()
    with open(cached, "wb") as f:
        f.write(data)
    return json.loads(data.decode("utf-8"))


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else None
    data = load_source(src)
    chars = data["futural"]["chars"]

    out = {}
    for i, item in enumerate(chars):
        out[chr(33 + i)] = {"d": item["d"], "o": item["o"]}

    header = (
        "/* Demo stroke data derived from the public-domain Hershey \"Sans 1-stroke\" font,\n"
        "   via the MIT-licensed hersheytext project (https://github.com/techninja/hersheytext).\n"
        "   See NOTICE.md and assets/LICENSE-hersheytext.txt. */\n"
    )
    target = os.path.join(ROOT, "js", "demo-glyphs.js")
    with open(target, "w", encoding="utf-8", newline="\n") as f:
        f.write(header)
        f.write("window.DEMO_GLYPHS = " + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print("Wrote", target, "with", len(out), "characters")


if __name__ == "__main__":
    main()
