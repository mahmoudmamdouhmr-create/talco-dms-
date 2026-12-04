#!/usr/bin/env python3
"""Parse delivery-note (اذن استلام) Excel files in the Talco template layout. usage: dn_parse.py manifest.json -> JSON"""
import sys, json, re, datetime
from openpyxl import load_workbook
NUM = re.compile(r'[A-Za-z]{2,8}-[A-Za-z]{2,8}-\d{1,6}')
s = lambda v: '' if v is None else str(v).strip()
def num(v):
    if v is None or s(v) == '': return None
    if isinstance(v, (int, float)): return float(v)
    t = s(v).replace(',', '').replace('٫', '.')
    return float(t) if re.fullmatch(r'-?\d+(\.\d+)?', t) else None
def dateof(ws, wsv):
    for row in ws.iter_rows(min_row=1, max_row=ws.max_row, max_col=8):
        for c in row:
            v = c.value; vv = wsv[c.coordinate].value
            if isinstance(vv, (datetime.datetime, datetime.date)): return vv.strftime('%Y-%m-%d')
            if isinstance(v, str):
                m = re.match(r'=DATE\((\d{4}),\s*(\d{1,2}),\s*(\d{1,2})\)', v.replace(' ', ''))
                if m: return '%04d-%02d-%02d' % tuple(map(int, m.groups()))
    return None
def parse_sheet(ws, wsv):
    cell = lambda r, c: ws.cell(r, c).value
    pr = ''
    for r in range(1, 8):
        for c in range(1, 8):
            m = NUM.search(s(cell(r, c)))
            if m: pr = m.group(0).upper(); break
        if pr: break
    if not pr: return None
    hdr = next((r for r in range(1, 15) if any('الوصف' in s(cell(r, c)) for c in range(1, 8))), None)
    if not hdr: return None
    end = ws.max_row + 1
    for r in range(hdr + 1, ws.max_row + 1):
        if 'اسم المستلم' in s(cell(r, 1)): end = r; break
    merged = {}
    for mr in ws.merged_cells.ranges:
        if mr.min_col == 2 and mr.max_col == 2:
            for r in range(mr.min_row, mr.max_row + 1): merged[r] = (mr.min_row, 2)
    items = []; seen = set()
    for r in range(hdr + 1, end):
        d = s(cell(r, 3)); rc = num(cell(r, 6)); od = num(cell(r, 5))
        ref = ''
        if r in merged:
            t = merged[r]
            if t not in seen: seen.add(t); ref = s(cell(*t))
        else: ref = s(cell(r, 2))
        if not d and rc is None and od is None and not ref: continue
        items.append({'ref': ref, 'desc': d, 'unit': s(cell(r, 4)), 'ordered': od, 'received': rc, 'reason': s(cell(r, 7))})
    def at(label, col):
        for r in range(end, min(ws.max_row, end + 6) + 1):
            if label in s(cell(r, 1 if col == 3 else 4)): return s(cell(r, col))
        return ''
    notes = []
    for r in range(end, ws.max_row + 1):
        if s(cell(r, 1)).startswith('ملاحظات'):
            for rr in range(r + 1, ws.max_row + 1):
                if s(cell(rr, 1)): notes.append(s(cell(rr, 1)))
            break
    return {'pr_number': pr, 'material_type': s(cell(3, 2)), 'dn_date': dateof(ws, wsv), 'items': items,
            'receiver_name': at('اسم المستلم', 3), 'receiver_title': at('الوظيفة', 3), 'manager': at('اسم مدير المشروع', 6), 'notes': '\n'.join(notes)}
out = []
for f in json.load(open(sys.argv[1], encoding='utf-8')):
    res = {'file': f['name'], 'dns': [], 'error': None}
    try:
        wb = load_workbook(open(f['path'], 'rb')); wbv = load_workbook(open(f['path'], 'rb'), data_only=True)
        for ws in wb.worksheets:
            try:
                p = parse_sheet(ws, wbv[ws.title])
                if p: res['dns'].append(p)
            except Exception as e: res.setdefault('warn', []).append(ws.title + ': ' + str(e)[:80])
        if not res['dns']: res['error'] = 'لم يتم التعرف على قالب إذن الاستلام'
    except Exception as e: res['error'] = 'تعذر فتح الملف'
    out.append(res)
print(json.dumps(out, ensure_ascii=False))
