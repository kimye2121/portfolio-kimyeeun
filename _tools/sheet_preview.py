"""엑셀 미리보기 만들기: assets/docs/<이름>.xlsx -> assets/sheets/<이름>.js
엑셀을 바꾼 뒤 실행: python _tools/sheet_preview.py   그리고 assets/line.js 의 SHEET_V 를 올린다.
보이는 시트·행·열만 옮긴다. 도형·글상자·그림은 옮기지 않는다."""
import colorsys, datetime, glob, html, json, os, re
import openpyxl
from openpyxl.styles.colors import COLOR_INDEX
from openpyxl.utils import get_column_letter


def theme_colors(wb):
    xml = (wb.loaded_theme or b'').decode('utf-8', 'ignore')
    found = {}
    for name in ('dk1', 'lt1', 'dk2', 'lt2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6'):
        m = re.search(rf'<a:{name}>.*?(?:srgbClr val|lastClr)="([0-9A-Fa-f]{{6}})"', xml, re.S)
        found[name] = m.group(1) if m else ('000000' if name.startswith('dk') else 'FFFFFF')
    order = ('lt1', 'dk1', 'lt2', 'dk2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6')
    return [found[n] for n in order]


def rgb(color, theme):
    if color is None:
        return None
    if color.type == 'rgb' and isinstance(color.rgb, str):
        base = color.rgb[-6:]
    elif color.type == 'theme' and color.theme < len(theme):
        base = theme[color.theme]
    elif color.type == 'indexed' and color.indexed < len(COLOR_INDEX):
        base = COLOR_INDEX[color.indexed][-6:]
    else:
        return None
    r, g, b = (int(base[i:i + 2], 16) / 255 for i in (0, 2, 4))
    t = color.tint or 0
    if t:
        h, l, s = colorsys.rgb_to_hls(r, g, b)
        l = l * (1 + t) if t < 0 else l * (1 - t) + t
        r, g, b = colorsys.hls_to_rgb(h, l, s)
    return '#%02x%02x%02x' % (round(r * 255), round(g * 255), round(b * 255))


def text(cell):
    v = cell.value
    if v is None:
        return ''
    if isinstance(v, datetime.datetime):
        return v.strftime('%Y-%m-%d')
    if isinstance(v, (int, float)) and '%' in (cell.number_format or ''):
        return f'{round(v * 100, 1):g}%'
    if isinstance(v, float):
        return f'{v:g}'
    return str(v).replace('\r\n', '\n').strip('\n')


def cover_html(ws, theme):
    """표지: 칸 너비를 따르지 않고 줄 순서대로 한 열에 담는다 (오른쪽 정렬 글이 좁은 칸에서 세로로 늘어지지 않게)."""
    found = {r[0].row: [c for c in r if text(c) != ''] for r in ws.iter_rows()}
    rows = [n for n, cells in found.items() if cells]
    if not rows:   # 글상자만 있는 표지
        return None
    out = ['<table class="cover">']
    for n in range(min(rows), max(rows) + 1):
        style = []
        if any(c.border.bottom.style == 'thick' for c in ws[n]):
            style.append('border-bottom:3px solid var(--ink)')
        value = ' '.join(text(c) for c in found.get(n, []))
        if value:
            cell = found[n][0]
            if cell.font.b: style.append('font-weight:700')
            if cell.font.sz and cell.font.sz >= 14: style.append(f'font-size:{min(round(cell.font.sz), 24)}px')
            if cell.alignment.horizontal in ('center', 'right'): style.append('text-align:' + cell.alignment.horizontal)
        attrs = f' style="{";".join(style)}"' if style else ''
        out.append(f'<tr><td{attrs}>{html.escape(value, quote=False) or "&nbsp;"}</td></tr>')
    out.append('</table>')
    return ''.join(out)


def sheet_html(ws, theme):
    widths = {}
    for dim in ws.column_dimensions.values():
        if dim.min is None:
            continue
        for c in range(dim.min, dim.max + 1):
            widths[c] = 0 if dim.hidden else (dim.width if dim.customWidth or dim.width else None)
    default = ws.sheet_format.defaultColWidth or 8.43

    def filled(c):
        return c.fill is not None and c.fill.fill_type == 'solid' and rgb(c.fill.fgColor, theme) not in (None, '#ffffff')

    used_r, used_c = set(), set()
    for row in ws.iter_rows():
        for c in row:
            if text(c) != '' or filled(c):
                used_r.add(c.row); used_c.add(c.column)
    if not used_r:
        return None
    span, covered = {}, set()
    for m in ws.merged_cells.ranges:
        anchor = ws.cell(m.min_row, m.min_col)
        if text(anchor) == '' and not filled(anchor):
            continue
        span[(m.min_row, m.min_col)] = (m.max_row, m.max_col)
        used_r.update(range(m.min_row, m.max_row + 1)); used_c.update(range(m.min_col, m.max_col + 1))
        covered.update((r, c) for r in range(m.min_row, m.max_row + 1) for c in range(m.min_col, m.max_col + 1))
        covered.discard((m.min_row, m.min_col))
    rows = [r for r in range(min(used_r), max(used_r) + 1) if not ws.row_dimensions[r].hidden]
    cols = [c for c in range(min(used_c), max(used_c) + 1) if widths.get(c) != 0]

    def px(c):
        return round((widths.get(c) or default) * 7 + 5)

    out = [f'<table style="width:{sum(px(c) for c in cols)}px"><colgroup>']
    out += [f'<col style="width:{px(c)}px">' for c in cols]
    out.append('</colgroup>')
    for r in rows:
        out.append('<tr>')
        for i, c in enumerate(cols):
            if (r, c) in covered:
                continue
            cell = ws.cell(r, c)
            attrs, style = '', []
            if (r, c) in span:
                last_r, last_c = span[(r, c)]
                rs, cs = sum(1 for x in rows if r <= x <= last_r), sum(1 for x in cols if c <= x <= last_c)
                if rs > 1: attrs += f' rowspan="{rs}"'
                if cs > 1: attrs += f' colspan="{cs}"'
            value = text(cell)
            if filled(cell):
                style.append('background:' + rgb(cell.fill.fgColor, theme))
            if value:
                f, a = cell.font, cell.alignment
                color = rgb(f.color, theme)
                if color and color != '#000000': style.append('color:' + color)
                if f.b: style.append('font-weight:700')
                if f.sz and f.sz >= 14: style.append(f'font-size:{min(round(f.sz), 24)}px')
                if a.horizontal in ('center', 'right'): style.append('text-align:' + a.horizontal)
                elif a.horizontal is None and isinstance(cell.value, (int, float)): style.append('text-align:right')
                if a.vertical == 'top': style.append('vertical-align:top')
                # like Excel: unwrapped text runs on over empty cells to its right
                nxt = cols[i + 1] if i + 1 < len(cols) else None
                if not a.wrap_text and '\n' not in value and (r, c) not in span and nxt and text(ws.cell(r, nxt)) == '' and not filled(ws.cell(r, nxt)):
                    attrs += ' class="o"'
            if style:
                attrs += f' style="{";".join(style)}"'
            out.append(f'<td{attrs}>{html.escape(value, quote=False)}</td>')
        out.append('</tr>')
    out.append('</table>')
    return ''.join(out)


os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
os.makedirs('assets/sheets', exist_ok=True)
for path in sorted(glob.glob('assets/docs/*.xlsx')):
    name = os.path.basename(path)[:-5]
    wb = openpyxl.load_workbook(path, data_only=True)
    theme = theme_colors(wb)
    sheets = []
    for ws in wb.worksheets:
        if ws.sheet_state != 'visible':
            continue
        table = cover_html(ws, theme) if '표지' in ws.title else sheet_html(ws, theme)
        if table:
            sheets.append({'name': ws.title, 'html': table})
    with open(f'assets/sheets/{name}.js', 'w', encoding='utf-8', newline='\n') as out:
        out.write(f'(window.SHEETS=window.SHEETS||{{}})["{name}"]={json.dumps(sheets, ensure_ascii=False, separators=(",", ":"))};\n')
    print(name, [s['name'] for s in sheets], os.path.getsize(f'assets/sheets/{name}.js') // 1024, 'KB')
