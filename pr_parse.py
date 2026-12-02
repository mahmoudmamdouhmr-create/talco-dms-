#!/usr/bin/env python3
"""Parse purchase-request Excel files (Talco template layout). usage: pr_parse.py manifest.json  (manifest: [{path,name}])  -> JSON on stdout"""
import sys, json, re, datetime
from openpyxl import load_workbook

NUM = re.compile(r'[A-Za-z]{2,8}-[A-Za-z]{2,8}-\d{1,6}')
s = lambda v: '' if v is None else str(v).strip()
num = lambda v: None if v is None or s(v) == '' else (float(v) if isinstance(v, (int, float)) else (lambda t: float(t) if re.fullmatch(r'-?\d+(\.\d+)?', t) else None)(s(v).replace(',', '').replace('٫', '.')))

def parse_sheet(ws, wsv):
    rows = ws.max_row; cols = min(ws.max_column, 12)
    cell = lambda r, c: ws.cell(r, c).value
    number = ''
    for r in range(1, 8):
        for c in range(1, cols + 1):
            m = NUM.search(s(cell(r, c)))
            if m: number = m.group(0).upper(); break
        if number: break
    if not number: return None
    date = None; project = ''
    for r in range(1, 8):
        for c in range(1, cols + 1):
            v = cell(r, c); vv = wsv.cell(r, c).value
            if isinstance(vv, (datetime.datetime, datetime.date)) and not date: date = vv.strftime('%Y-%m-%d')
            elif isinstance(v, str):
                m = re.match(r'=DATE\((\d{4}),\s*(\d{1,2}),\s*(\d{1,2})\)', v.replace(' ', ''))
                if m and not date: date = '%04d-%02d-%02d' % tuple(map(int, m.groups()))
                t = v.strip()
                if t.startswith('المشروع') and not project: project = re.sub(r'^المشروع\s*[:：]?\s*', '', t).strip()
    # header row
    hdr = None
    for r in range(1, 15):
        if any('الوصف' in s(cell(r, c)) for c in range(1, cols + 1)): hdr = r; break
    if not hdr: return None
    cm = {}
    for c in range(1, cols + 1):
        t = s(cell(hdr, c))
        if 'الوصف' in t: cm['desc'] = c
        elif 'رقم البند' in t or 'جداول' in t: cm['ref'] = c
        elif 'الوحدة' in t: cm['unit'] = c
        elif 'الكمية' in t: cm['qty'] = c
        elif 'السعر' in t: cm['price'] = c
    end = rows + 1
    for r in range(hdr + 1, rows + 1):
        if any(re.match(r'^ال[إا]جمالي', s(cell(r, c))) for c in range(1, cols + 1)): end = r; break
    merged = {}
    for mr in ws.merged_cells.ranges:
        if 'ref' in cm and mr.min_col <= cm['ref'] <= mr.max_col:
            for r in range(mr.min_row, mr.max_row + 1): merged[r] = (mr.min_row, mr.min_col)
    items = []; seen_merge = set()
    for r in range(hdr + 1, end):
        d = s(cell(r, cm.get('desc', 3))); q = num(cell(r, cm['qty'])) if 'qty' in cm else None
        p = num(cell(r, cm['price'])) if 'price' in cm else None
        ref = ''
        if 'ref' in cm:
            if r in merged:
                top = merged[r]
                if top not in seen_merge: seen_merge.add(top); ref = s(cell(top[0], top[1]))
            else: ref = s(cell(r, cm['ref']))
        if not d and q is None and p is None and not ref: continue
        items.append({'ref': ref, 'desc': d, 'unit': s(cell(r, cm['unit'])) if 'unit' in cm else '', 'qty': q, 'price': p})
    def after(label, n=1):
        for r in range(end, rows + 1):
            if label in s(cell(r, 1)).replace('ة', 'ه'):
                vals = [s(cell(r, c)) for c in range(2, cols + 1) if s(cell(r, c))]
                return vals[:n] + [''] * (n - len(vals))
        return [''] * n
    sup = after('الشركه')[0]; rq = after('مقدم', 2); mg = after('مدير المشروع')[0]; nt = after('ملاحظات')[0]
    return {'number': number, 'pr_date': date, 'project_name': project, 'items': items, 'supplier': sup, 'requester_name': rq[0], 'requester_title': rq[1], 'manager': mg, 'notes': nt}

out = []
for f in json.load(open(sys.argv[1], encoding='utf-8')):
    res = {'file': f['name'], 'prs': [], 'error': None}
    try:
        wb = load_workbook(open(f['path'], 'rb')); wbv = load_workbook(open(f['path'], 'rb'), data_only=True)
        for ws in wb.worksheets:
            try:
                p = parse_sheet(ws, wbv[ws.title])
                if p: p['sheet'] = ws.title; res['prs'].append(p)
            except Exception as e: res.setdefault('warn', []).append(ws.title + ': ' + str(e)[:80])
        if not res['prs']: res['error'] = 'لم يتم العثور على طلب شراء بصيغة القالب'
    except Exception as e: res['error'] = 'تعذر قراءة الملف'
    out.append(res)
print(json.dumps(out, ensure_ascii=False))
