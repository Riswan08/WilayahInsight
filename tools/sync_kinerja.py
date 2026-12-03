"""
Sinkronkan data Kinerja dari Dashboard Kinerja UP3 & ULP Masohi 2026
(https://riswan08.github.io/KInerjaUP3Masohi-026/) ke js/kinerja-data.js.

Halaman sumber adalah situs statis; datanya berada dalam satu <script> inline
sebagai literal JavaScript (kpiData, mainKPIs, nkoValues, ulpData, months).
Skrip ini mengunduh HTML, memotong literal tersebut dengan pencocokan kurung,
lalu mengubahnya ke JSON (tanpa mengeksekusi kode sumber).

Pakai:  python tools/sync_kinerja.py            # tulis js/kinerja-data.js
        python tools/sync_kinerja.py --print    # cetak ringkasan saja
"""
import json
import os
import re
import sys
import urllib.request
from datetime import datetime, timezone

SOURCE_URL = "https://riswan08.github.io/KInerjaUP3Masohi-026/"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "js", "kinerja-data.js")
NAMES = ["months", "nkoValues", "kpiData", "mainKPIs", "ulpData"]


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "wilayah-insight-sync/1.0", "Cache-Control": "no-cache"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode("utf-8", "replace")


def cut_literal(src, name):
    """Potong teks literal setelah `const <name> =` dengan pencocokan kurung yang sadar string."""
    m = re.search(r"(?:const|let|var)\s+" + re.escape(name) + r"\s*=\s*", src)
    if not m:
        raise ValueError(f"deklarasi {name} tidak ditemukan")
    i = m.end()
    open_ch = src[i]
    if open_ch not in "[{":
        raise ValueError(f"{name} bukan literal array/objek")
    pairs = {"[": "]", "{": "}"}
    depth, j, n = 0, i, len(src)
    quote = None
    while j < n:
        ch = src[j]
        if quote:
            if ch == "\\":
                j += 2
                continue
            if ch == quote:
                quote = None
        elif ch in "'\"`":
            quote = ch
        elif ch == "/" and src[j:j + 2] == "//":
            j = src.find("\n", j)
            if j < 0:
                break
            continue
        elif ch == "/" and src[j:j + 2] == "/*":
            j = src.find("*/", j) + 2
            continue
        elif ch in "[{":
            depth += 1
        elif ch in "]}":
            depth -= 1
            if depth == 0:
                return src[i:j + 1]
        j += 1
    raise ValueError(f"literal {name} tidak tertutup")


TOKEN = re.compile(r"""
    (?P<ws>\s+|//[^\n]*|/\*.*?\*/) |
    (?P<str>"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*') |
    (?P<num>-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?) |
    (?P<word>[A-Za-z_$][\w$]*) |
    (?P<punct>[\[\]{}:,])
""", re.S | re.X)


def js_to_json(text):
    """Ubah literal JS sederhana (kunci tanpa kutip, kutip tunggal, koma akhir) menjadi JSON."""
    out = []
    expect_key = [False]
    prev = None
    pos = 0
    for m in TOKEN.finditer(text):
        if m.start() != pos:
            raise ValueError(f"token tak dikenal dekat: {text[pos:pos + 40]!r}")
        pos = m.end()
        kind = m.lastgroup
        tok = m.group(kind)
        if kind == "ws":
            continue
        if kind == "punct":
            if tok in "]}" and prev == ",":
                out.pop()  # koma akhir
            if tok == "{":
                expect_key.append(True)
            elif tok == "[":
                expect_key.append(False)
            elif tok in "]}":
                expect_key.pop()
            elif tok == ":":
                expect_key[-1] = False
            elif tok == "," and expect_key and out and out[-1] not in "[{":
                # dalam objek, setelah koma kembali ke kunci
                pass
            out.append(tok)
            if tok == "," and len(expect_key) and _in_object(out):
                expect_key[-1] = True
        elif kind == "str":
            body = tok[1:-1]
            if tok[0] == "'":
                body = body.replace("\\'", "'").replace('"', '\\"')
            out.append('"' + body + '"')
        elif kind == "num":
            out.append(tok)
        elif kind == "word":
            if tok in ("null", "true", "false"):
                out.append(tok)
            elif tok in ("undefined", "NaN"):
                out.append("null")
            elif expect_key and expect_key[-1]:
                out.append('"' + tok + '"')
            else:
                raise ValueError(f"identifier {tok!r} tidak didukung (bukan literal murni)")
        prev = tok
    if pos != len(text):
        raise ValueError("sisa teks tidak terurai")
    return json.loads("".join(out))


def _in_object(out):
    depth = 0
    for t in reversed(out):
        if t in "]}":
            depth += 1
        elif t in "[{":
            if depth == 0:
                return t == "{"
            depth -= 1
    return False


def norm_kpi(k):
    """Samakan bentuk KPI UP3 (name/satuan/bobot/isGroup) dan ULP (name/sat/bob/grp)."""
    return {
        "no": str(k.get("no", "")),
        "name": k.get("name", ""),
        "satuan": k.get("satuan", k.get("sat", "")) or "",
        "bobot": k.get("bobot", k.get("bob")),
        "isGroup": bool(k.get("isGroup", k.get("grp", False))),
        "target": k.get("target") or [],
        "realisasi": k.get("realisasi") or [],
        "pencapaian": k.get("pencapaian") or [],
        "nilai100": k.get("nilai100") or [],
    }


def build(src):
    lit = {n: js_to_json(cut_literal(src, n)) for n in NAMES}
    units = [{"key": "up3", "label": "UP3 Masohi", "subtitle": "Unit Pelaksana Pelayanan Pelanggan",
              "nko": lit["nkoValues"], "kpi": [norm_kpi(k) for k in lit["kpiData"]], "isUP3": True}]
    for key, u in lit["ulpData"].items():
        if key == "up3" or not u.get("kpi"):
            continue
        units.append({"key": key, "label": u.get("label", key), "subtitle": u.get("subtitle", ""),
                      "nko": u.get("nko") or [], "kpi": [norm_kpi(k) for k in u["kpi"]], "isUP3": False})
    data = {
        "source": SOURCE_URL,
        "fetchedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "year": 2026,
        "months": lit["months"],
        "mainKPIs": lit["mainKPIs"],
        "units": units,
    }
    return data


def main():
    src = fetch(SOURCE_URL)
    data = build(src)
    if "--print" in sys.argv:
        for u in data["units"]:
            print(f"{u['label']:<14} NKO {u['nko'][-1]:>7} · {len(u['kpi'])} indikator")
        print("bulan:", len(data["months"]), "| mainKPIs:", len(data["mainKPIs"]))
        return
    js = ("/* Data Kinerja UP3 & ULP Masohi 2026 — hasil sinkronisasi otomatis dari\n"
          f"   {SOURCE_URL}\n   Dibuat oleh tools/sync_kinerja.py pada {data['fetchedAt']}. Jangan diedit manual. */\n"
          "'use strict';\n"
          "const KIN_SNAPSHOT = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n")
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(js)
    print(f"ditulis {OUT} ({len(js):,} byte) · {len(data['units'])} unit · {len(data['months'])} bulan")


if __name__ == "__main__":
    main()
