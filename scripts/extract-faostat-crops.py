#!/usr/bin/env python3
"""Extract Maize / Wheat / Rice production for 12 major producers from the FAOSTAT
Production_Crops_Livestock normalized bulk CSV (1961-2024). Writes a compact JSON subset."""
import csv
import io
import json
import sys
import zipfile

ITEMS = {
    '56': ('maize', 'Maize (corn)', '玉米'),
    '15': ('wheat', 'Wheat', '小麦'),
    '27': ('rice', 'Rice', '稻谷'),
}
AREAS = [
    'Argentina', 'Australia', 'Brazil', 'Canada', 'China', 'France',
    'India', 'Indonesia', 'Mexico', 'Russian Federation', 'Ukraine',
    'United States of America',
]

def main():
    if len(sys.argv) != 3:
        raise SystemExit('usage: extract-faostat-crops.py <zip> <out.json>')
    zpath, out = sys.argv[1], sys.argv[2]
    rows = []
    z = zipfile.ZipFile(zpath)
    name = next(n for n in z.namelist() if n.lower().endswith('.csv') and 'Normalized' in n)
    with z.open(name) as f:
        reader = csv.reader(io.TextIOWrapper(f, encoding='utf-8-sig'))
        header = next(reader)
        assert header[2] == 'Area' and header[3] == 'Item Code' and header[7] == 'Element' and header[9] == 'Year' and header[11] == 'Value', header
        for row in reader:
            if row[3] not in ITEMS or row[7] != 'Production' or row[2] not in AREAS:
                continue
            try:
                val = float(row[11])
                yr = int(row[9])
            except (ValueError, TypeError):
                continue
            rows.append({
                'area': row[2], 'itemCode': row[3], 'item': row[5],
                'element': row[7], 'year': yr, 'value': val, 'unit': row[10],
            })
    rows.sort(key=lambda r: (r['itemCode'], r['area'], r['year']))
    payload = {
        'source': 'FAOSTAT Production_Crops_Livestock_E_All_Data_(Normalized)',
        'retrievedFrom': 'https://bulks-faostat.fao.org/production/Production_Crops_Livestock_E_All_Data_(Normalized).zip',
        'items': {k: {'key': v[0], 'itemEn': v[1], 'itemZh': v[2]} for k, v in ITEMS.items()},
        'areas': AREAS,
        'records': rows,
    }
    with open(out, 'w', encoding='utf-8') as fh:
        json.dump(payload, fh, ensure_ascii=False)
    print(f'FAOSTAT subset records={len(rows)} areas={len(set(r["area"] for r in rows))} years={min(r["year"] for r in rows)}-{max(r["year"] for r in rows)}')

if __name__ == '__main__':
    main()