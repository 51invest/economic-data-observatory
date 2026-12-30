#!/usr/bin/env python3
"""Extract selected country GDP-per-capita series (1820–2022) from Maddison Project Database 2023 xlsx.

Usage: python scripts/extract-maddison-gdppc.py <mpd2023_web.xlsx> <out.json>
Uses only Python standard library (zipfile + ElementTree) so it runs without pandas/openpyxl.
Values are the workbook's 'GDPpc' sheet (GDP per capita, 2011 prices); no interpolation.
"""
import json
import re
import sys
import zipfile
import xml.etree.ElementTree as ET

WANT = ["CHN", "IND", "USA", "GBR", "DEU", "FRA", "ITA", "ESP", "NLD", "JPN", "KOR", "BRA", "MEX", "ARG", "RUS", "TUR", "IDN", "NGA"]
NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}

def colnum(ref):
    letters = re.match(r"([A-Z]+)", ref).group(1)
    n = 0
    for ch in letters:
        n = n * 26 + ord(ch) - 64
    return n

def main():
    xlsx_path, out_path = sys.argv[1], sys.argv[2]
    z = zipfile.ZipFile(xlsx_path)
    shared_root = ET.fromstring(z.read("xl/sharedStrings.xml"))
    shared = ["".join(t.text or "" for t in si.findall(".//m:t", NS)) for si in shared_root.findall("m:si", NS)]
    root = ET.fromstring(z.read("xl/worksheets/sheet3.xml"))  # 'GDPpc' sheet
    rows = root.findall(".//m:sheetData/m:row", NS)

    def cellval(c):
        v = c.findtext("m:v", default="", namespaces=NS)
        if c.attrib.get("t") == "s" and v != "":
            return shared[int(v)]
        return v

    codes, names = {}, {}
    for r in rows:
        rn = int(r.attrib["r"])
        if rn == 1:
            for c in r.findall("m:c", NS):
                names[colnum(c.attrib["r"])] = cellval(c)
        elif rn == 3:
            for c in r.findall("m:c", NS):
                v = cellval(c)
                if v:
                    codes[v] = colnum(c.attrib["r"])

    out = {w: {"name": names.get(codes.get(w), w), "points": []} for w in WANT}
    for r in rows:
        if int(r.attrib["r"]) < 4:
            continue
        d = {colnum(c.attrib["r"]): cellval(c) for c in r.findall("m:c", NS)}
        year = (d.get(1) or "").strip()
        if not re.match(r"^\d+$", year):
            continue
        y = int(year)
        if y < 1820 or y > 2022:
            continue
        for w in WANT:
            col = codes.get(w)
            v = d.get(col, "")
            if v not in ("", None):
                try:
                    out[w]["points"].append([str(y), round(float(v), 2)])
                except ValueError:
                    pass
    for w in WANT:
        out[w]["points"].sort(key=lambda p: p[0])
    payload = {
        "source": "Maddison Project Database 2023 (mpd2023_web.xlsx), GDPpc sheet",
        "unit": "2011 international dollars",
        "years": "1820-2022",
        "series": out,
    }
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print("Maddison subset written", out_path, {w: len(v["points"]) for w, v in out.items()})

if __name__ == "__main__":
    main()