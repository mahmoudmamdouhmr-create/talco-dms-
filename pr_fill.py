#!/usr/bin/env python3
"""Fill the Talco purchase-request Excel template and convert it to PDF with LibreOffice.
usage: pr_fill.py data.json out_dir   -> writes out_dir/pr.pdf and out_dir/pr.xlsx"""
import sys, os, json, copy, base64, subprocess, datetime, math, tempfile
from openpyxl import load_workbook
from openpyxl.worksheet.cell_range import CellRange

HERE = os.path.dirname(os.path.abspath(__file__))
data = json.load(open(sys.argv[1], encoding='utf-8'))
out = sys.argv[2]; os.makedirs(out, exist_ok=True)
tpl = os.path.join(out, 'tpl.xlsx')
open(tpl, 'wb').write(base64.b64decode(open(os.path.join(HERE, 'pr_template.b64')).read()))
wb = load_workbook(tpl); ws = wb['Sheet1']

FIRST, TPL_LAST, TAIL_FIRST, TAIL_LAST = 6, 22, 23, 31
TPL_N = TPL_LAST - FIRST + 1
items = [i for i in (data.get('items') or [])]
n = max(TPL_N, len(items)); k = n - TPL_N
cols = 'ABCDEFG'

def copy_style(src, dst):
    dst.font = copy.copy(src.font); dst.border = copy.copy(src.border); dst.fill = copy.copy(src.fill)
    dst.number_format = src.number_format; dst.protection = copy.copy(src.protection); dst.alignment = copy.copy(src.alignment)

# unmerge ref column, shift the tail (totals + signature blocks) down by k rows
for mr in list(ws.merged_cells.ranges):
    if mr.coord == 'B6:B22': ws.unmerge_cells('B6:B22')
if k > 0:
    for r in range(TAIL_LAST, TAIL_FIRST - 1, -1):
        for c in cols:
            s = ws[f'{c}{r}']; d = ws[f'{c}{r+k}']
            d.value = s.value; copy_style(s, d)
            s.value = None
        ws.row_dimensions[r + k].height = ws.row_dimensions[r].height
# item rows take the style of row 7 (a plain item row)
for r in range(FIRST, FIRST + n):
    for c in cols:
        copy_style(ws[f'{c}7'] if r != 7 else ws[f'{c}7'], ws[f'{c}{r}']) if r != 7 else None
    ws.row_dimensions[r].height = 28.8
last = FIRST + n - 1
TOT = last + 1  # first totals row
ws.print_area = f'A1:G{TAIL_LAST + k}'

def lines(txt, width):
    return sum(max(1, math.ceil(len(l) / width)) for l in str(txt or '').split('\n'))

money = lambda v: float(v)
any_price = False
for i in range(n):
    r = FIRST + i; it = items[i] if i < len(items) else None
    for c in cols: ws[f'{c}{r}'].value = None
    if not it: continue
    ws[f'A{r}'] = i + 1
    ws[f'C{r}'] = it.get('desc') or ''
    ws[f'D{r}'] = it.get('unit') or ''
    q, p = it.get('qty'), it.get('price')
    if q is not None: ws[f'E{r}'] = money(q)
    if p is not None:
        ws[f'F{r}'] = money(p); any_price = True
        if q is not None: ws[f'G{r}'] = round(money(q) * money(p), 2); ws[f'G{r}'].number_format = '#,##0.00'
        ws[f'F{r}'].number_format = '#,##0.00'
    nl = lines(it.get('desc'), 34)
    ws.row_dimensions[r].height = max(30, 17 * nl + 9)
    from openpyxl.styles import Alignment as _Al
    for _c in cols:
        _a = copy.copy(ws[f'{_c}{r}'].alignment); _a.vertical = 'center'
        if _c == 'C': _a.wrap_text = True; _a.indent = 1
        ws[f'{_c}{r}'].alignment = _a

# quantity-schedule references: one merged cell when only the first item has a ref (as in the template), else per row
refs = [it.get('ref') or '' for it in items]
if refs and refs[0] and all(not x for x in refs[1:]):
    ws[f'B{FIRST}'] = refs[0]; ws.merge_cells(f'B{FIRST}:B{last}')
    from openpyxl.styles import Alignment
    ws[f'B{FIRST}'].alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
    f = copy.copy(ws[f'B{FIRST}'].font); f.b = True; f.sz = 12; ws[f'B{FIRST}'].font = f
    need = lines(refs[0], 14) * 15.5 + 8
    have = sum(ws.row_dimensions[r].height for r in range(FIRST, last + 1))
else:
    for i, x in enumerate(refs): ws[f'B{FIRST+i}'] = x or None
    for i, x in enumerate(refs):
        r = FIRST + i; ws.row_dimensions[r].height = max(ws.row_dimensions[r].height, 15.5 * lines(x, 14) + 6)

# header block
ws['B3'] = data.get('number') or ''
d = data.get('pr_date')
try: ws['C4'] = datetime.datetime.strptime(d, '%Y-%m-%d')
except Exception: pass
ws['D3'] = 'المشروع : ' + (data.get('project_name') or '') + ' '
# totals
if any_price:
    sub = sum(money(i['qty']) * money(i['price']) for i in items if i.get('qty') is not None and i.get('price') is not None)
    ws[f'G{TOT}'] = round(sub, 2); ws[f'G{TOT+1}'] = round(sub * 0.15, 2); ws[f'G{TOT+2}'] = round(sub * 1.15, 2)
    for j in range(3): ws[f'G{TOT+j}'].number_format = '#,##0.00'
# signature / info block (rows relative to the shifted tail)
sup, req, mgr, notes = TOT + 3, TOT + 4, TOT + 5, TOT + 7
ws[f'C{sup}'] = data.get('supplier') or None
ws[f'B{req}'] = data.get('requester_name') or None
ws[f'C{req}'] = data.get('requester_title') or None
ws[f'B{mgr}'] = data.get('manager') or None
nt = []
if data.get('category'): nt.append('نوع الطلب: ' + data['category'])
if data.get('notes'): nt.append(data['notes'])
ws[f'B{notes}'] = '\n'.join(nt) or None
ws.merge_cells(f'B{notes}:G{notes}')
a = copy.copy(ws[f'B{notes}'].alignment); a.wrap_text = True; a.vertical = 'center'; a.horizontal = 'right'; ws[f'B{notes}'].alignment = a
ws.row_dimensions[notes].height = max(19.8, 15.5 * lines('\n'.join(nt), 70) + 6)
ws.row_dimensions[sup].height = max(31.2, 15.5 * lines(data.get('supplier'), 28) + 6)

# border alignment: totals labels merged across D:F with a clean box, BOQ ref column boxed on its merged span
from openpyxl.styles import Border, Side, Alignment as _A2
_t = Side(style='thin'); _m = Side(style='medium')
for j in range(3):
    r = TOT + j
    lab = ws[f'F{r}'].value
    for c in 'DEF':
        ws[f'{c}{r}'].value = None
        ws[f'{c}{r}'].border = Border(left=_t, right=_t, top=_t, bottom=_t)
    ws[f'D{r}'] = lab.strip() if isinstance(lab, str) else lab
    ws.merge_cells(f'D{r}:F{r}')
    from openpyxl.styles import Font as _Fn
    ws[f'D{r}'].font = _Fn(name='Sakkal Majalla', sz=14, b=True); ws.row_dimensions[r].height = 28
    _cb = copy.copy(ws[f'C{r}'].border); ws[f'C{r}'].border = Border(left=_cb.left, right=_t, top=_cb.top, bottom=_cb.bottom)
    ws[f'D{r}'].alignment = _A2(horizontal='center', vertical='center', readingOrder=2)
    ws[f'G{r}'].alignment = _A2(horizontal='center', vertical='center')
    _gf = copy.copy(ws[f'G{r}'].font); _gf.b = True; _gf.sz = 14 if j == 2 else 12; ws[f'G{r}'].font = _gf
    ws[f'G{r}'].border = Border(left=_t, right=_m, top=_t, bottom=_t)
if refs and refs[0] and all(not x for x in refs[1:]):
    for r in range(FIRST, last + 1):
        ws[f'B{r}'].border = Border(left=_t, right=_t, top=_t if r == FIRST else None, bottom=_t if r == last else None)
# header: project name in one merged cell (no grid lines through the text); BOQ header centered
from openpyxl.styles import Border as _B3, Side as _S3, Alignment as _A3
_th = _S3(style='thin')
for c in 'DEFG': ws[f'{c}3'].border = _B3(left=_th, right=_th, top=_th, bottom=_th)
ws.merge_cells('D3:G3')
ws['D3'].alignment = _A3(horizontal='right', vertical='center', wrap_text=True, readingOrder=2)
ws['B5'].value = 'رقم البند في\nجداول الكميات'
ws['B5'].alignment = _A3(horizontal='center', vertical='center', wrap_text=True)
# Arabic typography: Arabic cells render in Sakkal Majalla (his Windows Arabic font, regular/bold as templated)
import re
AR = re.compile(r'[\u0600-\u06FF]')
if isinstance(ws['A1'].value, str):
    ws['A1'].value = ws['A1'].value.strip()
    aa = copy.copy(ws['A1'].alignment); aa.horizontal = 'right'; ws['A1'].alignment = aa
for row in ws.iter_rows(min_row=1, max_row=TAIL_LAST + k, max_col=7):
    for c in row:
        if isinstance(c.value, str) and AR.search(c.value):
            f = copy.copy(c.font); f.name = 'Sakkal Majalla'
            if f.sz and f.sz <= 13 and not (c.column_letter == 'A' and c.row >= TOT): f.sz = f.sz + 2   # Majalla draws ~2pt smaller than Calibri at the same size
            c.font = f
ws.row_dimensions[FIRST - 1].height = max(ws.row_dimensions[FIRST - 1].height or 0, 38)
# tail labels in narrow column A: 10pt and trimmed, so wrapped lines never overflow the page edge
for r in range(TOT, TAIL_LAST + k + 1):
    c = ws[f'A{r}']
    if isinstance(c.value, str) and AR.search(c.value):
        c.value = c.value.strip()
        f = copy.copy(c.font); f.name = 'Sakkal Majalla'; c.font = f
from openpyxl.worksheet.properties import PageSetupProperties
ws.page_setup.fitToWidth = 1; ws.page_setup.fitToHeight = 0
ws.sheet_properties.pageSetUpPr = PageSetupProperties(fitToPage=True)

# 'Calibri Light' has no metric-compatible substitute on the server (falls back to wide DejaVu Sans Bold): use Calibri (Carlito) like the rest of the form
for _row in ws.iter_rows(min_row=1, max_row=ws.max_row, max_col=7):
    for _c in _row:
        if _c.font and _c.font.name == 'Calibri Light':
            _f = copy.copy(_c.font); _f.name = 'Calibri'; _c.font = _f
x = os.path.join(out, 'pr.xlsx'); wb.save(x)
prof = os.environ.get('LO_PROFILE') or tempfile.mkdtemp(prefix='lo')
subprocess.run(['soffice', f'-env:UserInstallation=file://{prof}', '--headless', '--convert-to', 'pdf', '--outdir', out, x],
               check=True, timeout=90, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
print(os.path.join(out, 'pr.pdf'))
