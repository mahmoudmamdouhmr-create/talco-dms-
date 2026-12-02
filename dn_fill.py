#!/usr/bin/env python3
"""Fill the Talco delivery-note (اذن استلام) Excel template and convert it to PDF.
usage: dn_fill.py data.json out_dir"""
import sys, os, json, copy, base64, subprocess, datetime, math, tempfile
from openpyxl import load_workbook
from openpyxl.styles import Alignment

HERE = os.path.dirname(os.path.abspath(__file__))
data = json.load(open(sys.argv[1], encoding='utf-8')); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
tpl = os.path.join(out, 'tpl.xlsx'); open(tpl, 'wb').write(base64.b64decode(open(os.path.join(HERE, 'dn_template.b64')).read()))
wb = load_workbook(tpl); ws = wb['Sheet1']
FIRST, TPL_LAST, TAIL_FIRST, TAIL_LAST = 7, 23, 24, 33
TPL_N = TPL_LAST - FIRST + 1
items = data.get('items') or []; n = max(TPL_N, len(items)); k = n - TPL_N; cols = 'ABCDEFG'

def cs(src, dst):
    dst.font = copy.copy(src.font); dst.border = copy.copy(src.border); dst.fill = copy.copy(src.fill)
    dst.number_format = src.number_format; dst.alignment = copy.copy(src.alignment); dst.protection = copy.copy(src.protection)

merges = [mr.coord for mr in ws.merged_cells.ranges]
for m in merges: ws.unmerge_cells(m)
from openpyxl.worksheet.cell_range import CellRange
def shifted(m):
    r = CellRange(m)
    if r.min_row >= TAIL_FIRST: r.shift(row_shift=k)
    elif r.coord == 'B7:B23': r = CellRange(min_col=2, max_col=2, min_row=7, max_row=7 + n - 1)
    return r.coord
if k > 0:
    for r in range(TAIL_LAST, TAIL_FIRST - 1, -1):
        for c in cols:
            s, d = ws[f'{c}{r}'], ws[f'{c}{r+k}']
            d.value = s.value; cs(s, d); s.value = None
        ws.row_dimensions[r + k].height = ws.row_dimensions[r].height
    for r in range(FIRST, FIRST + n):
        for c in cols: cs(ws[f'{c}8'], ws[f'{c}{r}'])
last = FIRST + n - 1
ws.print_area = f'A1:G{TAIL_LAST + k + 1}'
T = lambda r: r + k  # row of a tail cell after shifting

def lines(txt, w): return sum(max(1, math.ceil(len(l) / w)) for l in str(txt or '').split('\n'))
for i in range(n):
    r = FIRST + i; it = items[i] if i < len(items) else None
    for c in cols: ws[f'{c}{r}'].value = None
    if not it: ws.row_dimensions[r].height = 24; continue
    ws[f'A{r}'] = i + 1; ws[f'C{r}'] = it.get('desc') or ''; ws[f'D{r}'] = it.get('unit') or ''
    if it.get('ordered') is not None: ws[f'E{r}'] = float(it['ordered'])
    if it.get('received') is not None: ws[f'F{r}'] = float(it['received'])
    ws[f'G{r}'] = it.get('reason') or None
    a = copy.copy(ws[f'G{r}'].alignment); a.wrap_text = True; a.vertical = 'center'; a.horizontal = 'center'; ws[f'G{r}'].alignment = a
    nl = max(lines(it.get('desc'), 34), lines(it.get('reason'), 20))
    ws.row_dimensions[r].height = max(26, 17 * nl + 9)
    for _c in cols:
        _a = copy.copy(ws[f'{_c}{r}'].alignment); _a.vertical = 'center'
        if _c == 'C': _a.wrap_text = True; _a.indent = 1
        ws[f'{_c}{r}'].alignment = _a
refs = [it.get('ref') or '' for it in items]
if refs and refs[0] and all(not x for x in refs[1:]):
    ws[f'B{FIRST}'] = refs[0]
else:
    for i, x in enumerate(refs): ws[f'B{FIRST+i}'] = x or None
    # merged column B: keep first ref only when per-row refs exist (rare); unmerge for per-row refs
    for mm in [m for m in ws.merged_cells.ranges if m.min_col == 2 and m.min_row == FIRST and m.max_col == 2]: ws.unmerge_cells(mm.coord)
    for i, x in enumerate(refs): ws.row_dimensions[FIRST + i].height = max(ws.row_dimensions[FIRST + i].height, 15.5 * lines(x, 14) + 6)
# header
ws['B3'] = data.get('material_type') or None
ws['B4'] = data.get('pr_number') or ''
ws['D4'] = 'المشروع : ' + (data.get('project_name') or '') + ' '
d = data.get('dn_date')
try:
    dt = datetime.datetime.strptime(d, '%Y-%m-%d')
    ws[f'C{T(26)}'] = f'=DATE({dt.year},{dt.month},{dt.day})'
    ws['C4'] = f'=C{T(26)}'
    ws[f'F{T(25)}'] = f'=C{T(26)}'
except Exception: pass
ws[f'C{T(24)}'] = data.get('receiver_name') or None
ws[f'C{T(25)}'] = data.get('receiver_title') or None
ws[f'F{T(24)}'] = data.get('manager') or None
nl = [l for l in str(data.get('notes') or '').split('\n') if l.strip()]
for i, l in enumerate(nl[:3]):
    c = ws[f'A{T(30)+i}']; c.value = l; a = copy.copy(c.alignment); a.horizontal = 'right'; a.wrap_text = False; c.alignment = a
if len(nl) > 3: ws[f'A{T(32)}'] = ' / '.join(nl[2:])
for m in merges: ws.merge_cells(shifted(m))

# border alignment: BOQ ref column boxed on its merged span, header centered
from openpyxl.styles import Border as _Bd, Side as _Sd, Alignment as _Al3
_t = _Sd(style='thin')
if any(m.min_col == 2 and m.min_row == FIRST and m.max_col == 2 for m in ws.merged_cells.ranges):
    for r in range(FIRST, last + 1):
        ws[f'B{r}'].border = _Bd(left=_t, right=_t, top=_t if r == FIRST else None, bottom=_t if r == last else None)
for _c in 'ACDEFG':
    _b = copy.copy(ws[f'{_c}{last}'].border); ws[f'{_c}{last}'].border = _Bd(left=_b.left, right=_b.right, top=_b.top, bottom=_t)
ws['B6'].value = 'رقم البند في\nجداول الكميات'
ws['B6'].alignment = _Al3(horizontal='center', vertical='center', wrap_text=True)
ws.row_dimensions[6].height = max(ws.row_dimensions[6].height or 0, 38)
# Arabic typography + fit (same as pr_fill.py)
import re
AR = re.compile(r'[\u0600-\u06FF]')
for row in ws.iter_rows(min_row=1, max_row=TAIL_LAST + k, max_col=7):
    for c in row:
        if isinstance(c.value, str) and AR.search(c.value):
            f = copy.copy(c.font); f.name = 'Sakkal Majalla'
            if f.sz and f.sz <= 13: f.sz = f.sz + 2
            c.font = f
from openpyxl.worksheet.properties import PageSetupProperties
ws.page_setup.fitToWidth = 1; ws.page_setup.fitToHeight = 0
ws.sheet_properties.pageSetUpPr = PageSetupProperties(fitToPage=True)
# 'Calibri Light' has no metric-compatible substitute on the server (falls back to wide DejaVu Sans Bold): use Calibri (Carlito) like the rest of the form
for _row in ws.iter_rows(min_row=1, max_row=ws.max_row, max_col=7):
    for _c in _row:
        if _c.font and _c.font.name == 'Calibri Light':
            _f = copy.copy(_c.font); _f.name = 'Calibri'; _c.font = _f
x = os.path.join(out, 'dn.xlsx'); wb.save(x)
prof = os.environ.get('LO_PROFILE') or tempfile.mkdtemp(prefix='lo')
subprocess.run(['soffice', f'-env:UserInstallation=file://{prof}', '--headless', '--convert-to', 'pdf', '--outdir', out, x], check=True, timeout=90, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
print(os.path.join(out, 'dn.pdf'))
