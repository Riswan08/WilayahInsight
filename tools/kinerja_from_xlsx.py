"""
Bangun js/kinerja-data.js dari berkas Excel "Laporan Pencapaian Kinerja" (UP3 & ULP).
Logika pembacaan sama dengan js/kinerja-xlsx.js (unggah di aplikasi); skrip ini dipakai
bila ingin memperbarui data bawaan di repo tanpa lewat browser.

Pakai:  python tools/kinerja_from_xlsx.py "Laporan Kinerja UP3 Masohi s.d November 2026.xlsx"
        python tools/kinerja_from_xlsx.py laporan.xlsx --bulan 11      # paksa s.d. November
        python tools/kinerja_from_xlsx.py laporan.xlsx --print         # ringkasan saja
Butuh: pip install openpyxl
"""
import json
import os
import re
import sys
from datetime import datetime, timezone

try:
    import openpyxl
except ImportError:  # pragma: no cover
    sys.exit("butuh openpyxl: pip install openpyxl")

MONTHS = ["januari", "februari", "maret", "april", "mei", "juni", "juli", "agustus", "september", "oktober", "november", "desember"]
UNIT_ORDER = ["up3", "masohi", "kairatu", "piru", "kobisonta", "bula"]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "js", "kinerja-data.js")


def num(v):
    if v is None or v == "" or isinstance(v, bool):
        return None
    if isinstance(v, (int, float)):
        return float(v) if v == v and abs(v) != float("inf") else None
    t = str(v).strip()
    if t.startswith("#"):
        return None
    try:
        return float(t.replace(" ", "").replace(",", "."))
    except ValueError:
        return None


def target(v):
    if v is None or v == "":
        return None
    n = num(v)
    if n is not None:
        return n
    t = re.sub(r"\s", "", str(v))
    return t.replace(",", ".") if re.match(r"^-?\d+(?:[.,]\d+)?[-–]-?\d+(?:[.,]\d+)?$", t) else None


def s(v):
    return "" if v is None else re.sub(r"\s+", " ", str(v)).strip()


def slug(t):
    return re.sub(r"^-+|-+$", "", re.sub(r"[^a-z0-9]+", "-", t.lower()))


def title_case(t):
    return re.sub(r"\w\S*", lambda m: m.group(0)[0] + m.group(0)[1:].lower(), t)


def parse_sheet(name, rows):
    hdr = -1
    for r in range(min(len(rows), 30)):
        cells = [s(c).upper() for c in rows[r]]
        if any(c.startswith("INDIKATOR") for c in cells) and "REALISASI" in cells and "PENCAPAIAN" in cells:
            hdr = r
            break
    if hdr < 0:
        raise ValueError(f'Sheet "{name}": baris judul tidak ditemukan')
    H = [s(c).upper() for c in rows[hdr]]
    col = {}
    for i, t in enumerate(H):
        if t and t not in col:
            col[t] = i
    for k in ("TARGET", "REALISASI", "PENCAPAIAN", "NILAI 110"):
        if k not in col:
            raise ValueError(f'Sheet "{name}": blok {k} tidak ditemukan')
    c_no = H.index("NO") if "NO" in H else -1
    c_name = next(i for i, t in enumerate(H) if t.startswith("INDIKATOR"))
    c_pol = next((i for i, t in enumerate(H) if t.startswith("POLARIT")), -1)
    c_sat = H.index("SATUAN") if "SATUAN" in H else -1
    c_bob = H.index("BOBOT")
    kpi, cur_main, cur_sub = [], None, None
    for r in range(hdr + 2, len(rows)):
        row = rows[r]
        name_raw = s(row[c_name]) if c_name < len(row) else ""
        if not name_raw:
            continue
        up = name_raw.upper()
        if re.match(r"^(TOTAL|NKO|PERFORMANCE INDICATORS|NILAI KINERJA)", up):
            break
        if up == "KEY PERFORMANCE INDICATOR":
            continue
        no_raw = s(row[c_no]) if 0 <= c_no < len(row) else ""
        m_sub = re.match(r"^([a-zA-Z])\s*[.)]\s*(.+)$", name_raw)
        m_dash = re.match(r"^[-–•]\s*(.+)$", name_raw)
        parent, label = None, name_raw
        if re.match(r"^\d+$", no_raw):
            no, cur_main, cur_sub, level = no_raw, no_raw, None, 1
        elif m_sub and cur_main:
            no = cur_main + m_sub.group(1).lower()
            parent, cur_sub, level, label = cur_main, no, 2, m_sub.group(2).strip()
        elif m_dash and (cur_sub or cur_main):
            parent = cur_sub or cur_main
            no = parent + str(sum(1 for k in kpi if k["parent"] == parent) + 1)
            level, label = 3, m_dash.group(1).strip()
        else:
            print(f'  lewati "{name_raw[:40]}" (sheet {name}, baris {r + 1})')
            continue
        bob_raw = row[c_bob] if c_bob < len(row) else None
        sat_raw = s(row[c_sat]) if 0 <= c_sat < len(row) else ""
        bn = num(bob_raw)
        bobot = bn if bn is not None else (s(bob_raw) or (sat_raw if re.search(r"max-?\d", sat_raw, re.I) else None))
        if isinstance(bobot, float) and bobot.is_integer():
            bobot = int(bobot)
        pol = num(row[c_pol]) if 0 <= c_pol < len(row) else None
        polarity = {3: "max", 1: "min", 2: "range"}.get(int(pol) if pol is not None else None)

        def take(k, f):
            a = col[k]
            return [f(row[a + i]) if a + i < len(row) else None for i in range(12)]

        kpi.append({"no": no, "name": label, "satuan": "" if re.search(r"max-?\d", sat_raw, re.I) else sat_raw, "bobot": bobot,
                    "isGroup": False, "level": level, "parent": parent, "polarity": polarity,
                    "target": take("TARGET", target), "realisasi": take("REALISASI", num), "pencapaian": take("PENCAPAIAN", num), "nilai100": take("NILAI 110", num)})
    if not kpi:
        raise ValueError(f'Sheet "{name}": tidak ada indikator')
    for k in kpi:
        k["isGroup"] = any(c["parent"] == k["no"] for c in kpi)
    upn = name.upper().strip()
    is_up3 = "UP3" in upn
    key = "up3" if is_up3 else slug(re.sub(r"^ULP\s+", "", upn))
    label = ("UP3 " + title_case(s(re.sub(r"UP3", "", upn, flags=re.I)))) if is_up3 else ("ULP " + title_case(re.sub(r"^ULP\s+", "", upn)))
    nko = []
    for m in range(12):
        v = [k["nilai100"][m] for k in kpi if k["level"] == 1 and k["nilai100"][m] is not None]
        nko.append(round(sum(v), 2) if v else None)
    leaf = [k for k in kpi if not k["isGroup"] and isinstance(k["bobot"], (int, float))]
    cnt = [sum(1 for k in leaf if k["realisasi"][m] is not None) for m in range(12)]
    peak = max(cnt) if cnt else 0
    last = max([m for m, c in enumerate(cnt) if peak and c >= peak * 0.7] or [-1])
    return {"key": key, "label": label, "subtitle": "Unit Pelaksana Pelayanan Pelanggan" if is_up3 else "Unit Layanan Pelanggan",
            "isUP3": is_up3, "nko": nko, "kpi": kpi, "lastMonth": last}


def build(path, force_month=None):
    wb = openpyxl.load_workbook(path, data_only=True)
    units = []
    for ws in wb.worksheets:
        rows = [[c for c in r] for r in ws.iter_rows(values_only=True)]
        try:
            units.append(parse_sheet(ws.title, rows))
        except ValueError as e:
            print("  sheet dilewati:", e)
    if not units:
        sys.exit("tidak ada sheet laporan kinerja yang terbaca")
    units.sort(key=lambda u: UNIT_ORDER.index(u["key"]) if u["key"] in UNIT_ORDER else 99)
    fname = os.path.basename(path)
    ym = re.search(r"20\d{2}", fname)
    year = int(ym.group(0)) if ym else datetime.now().year
    fm = re.search(r"s\.?\s*d\.?\s*(" + "|".join(MONTHS) + ")", fname.lower())
    last = MONTHS.index(fm.group(1)) if fm else max(u["lastMonth"] for u in units)
    if force_month:
        last = force_month - 1
    n = last + 1
    months = [m.capitalize() for m in MONTHS[:n]]
    for u in units:
        u["nko"] = u["nko"][:n]
        for k in u["kpi"]:
            for f in ("target", "realisasi", "pencapaian", "nilai100"):
                k[f] = k[f][:n]
            k.pop("level", None)
        u.pop("lastMonth", None)
    up3 = next((u for u in units if u["isUP3"]), units[0])
    main = [{"name": k["name"], "bobot": k["bobot"], "nilai100": list(k["nilai100"])} for k in up3["kpi"] if k["parent"] is None]
    return {"source": fname, "fetchedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"), "year": year, "months": months, "mainKPIs": main, "units": units}


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if not args:
        sys.exit(__doc__)
    force = None
    if "--bulan" in sys.argv:
        force = int(sys.argv[sys.argv.index("--bulan") + 1])
    data = build(args[0], force)
    for u in data["units"]:
        print(f"{u['label']:<14} NKO {u['nko'][-1]!s:>7} · {len(u['kpi'])} indikator")
    print("bulan:", ", ".join(data["months"]))
    if "--print" in sys.argv:
        return
    js = ("/* Data Kinerja UP3 & ULP Masohi — dibangun dari Excel laporan kinerja oleh tools/kinerja_from_xlsx.py\n"
          f"   Sumber: {data['source']} pada {data['fetchedAt']}. Perbarui lewat unggah Excel di aplikasi atau skrip ini. */\n"
          "'use strict';\n"
          "const KIN_SNAPSHOT = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n"
          "/* Dipakai juga oleh REST API (netlify/functions/kinerja.js) */\n"
          "if (typeof module !== 'undefined' && module.exports) module.exports = { KIN_SNAPSHOT };\n")
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(js)
    print(f"ditulis {OUT} ({len(js):,} byte)")


if __name__ == "__main__":
    main()
