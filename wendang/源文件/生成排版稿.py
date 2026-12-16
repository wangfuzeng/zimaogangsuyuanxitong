# -*- coding: utf-8 -*-
"""
把「报告正文.md」转换成排版稿「排版稿.html」（A4 学术排版，供导出 docx）。

用法：改完 报告正文.md 后在本目录执行
    python 生成排版稿.py
脚本会保留 排版稿.html 的 <head>（含全部 CSS）、封面节与目录节，只重建正文节，
因此封面信息与目录不需要重填。

再由排版稿导出 Word（在 workbuddy-docx 技能目录下）：
    python skills/html-to-doc/scripts/convert_doc.py \
        --html <本目录>/排版稿.html \
        --output <项目根>/wendang/自贸港跨境商品溯源与存证系统-项目报告.docx \
        --require-page-furniture --no-verify
"""
import io
import os
import re

BASE = os.path.dirname(os.path.abspath(__file__))
MD = os.path.join(BASE, '报告正文.md')
HTML_IN = os.path.join(BASE, '排版稿.html')
HTML_OUT = HTML_IN

BOX_CHARS = set('┌┐└┘├┤┬┴┼│─▼►◄')


def escape(text):
    return (text.replace('&', '&amp;')
                .replace('<', '&lt;')
                .replace('>', '&gt;'))


def inline(text):
    """行内标记：先转义，再处理 **粗体** 与 `代码`。"""
    s = escape(text)
    s = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', s)
    s = re.sub(r'`([^`]+?)`', r'<code>\1</code>', s)
    return s


def heading_id(title):
    t = title.strip()
    if t == '摘要':
        return 'zhaiyao'
    if t == '参考文献':
        return 'cankao'
    if t.startswith('附录'):
        return 'fulu'
    m = re.match(r'^(\d+)\s+(.*)$', t)
    if m:
        return 's' + m.group(1)
    m = re.match(r'^(\d+)\.(\d+)\s+(.*)$', t)
    if m:
        return 's{}-{}'.format(m.group(1), m.group(2))
    m = re.match(r'^(\d+)\.(\d+)\.(\d+)\s+(.*)$', t)
    if m:
        return 's{}-{}-{}'.format(m.group(1), m.group(2), m.group(3))
    return None


def convert_body(md_text):
    lines = md_text.split('\n')
    out = []
    i = 0
    n = len(lines)

    # 跳过文首的一级标题与英文副标题
    while i < n and not lines[i].startswith('## '):
        i += 1

    while i < n:
        raw = lines[i]
        line = raw.rstrip()
        stripped = line.strip()

        if not stripped:
            i += 1
            continue

        # 分隔线
        if re.fullmatch(r'-{3,}|\*{3,}', stripped):
            i += 1
            continue

        # 代码块
        if stripped.startswith('```'):
            i += 1
            buf = []
            while i < n and not lines[i].strip().startswith('```'):
                buf.append(lines[i])
                i += 1
            i += 1
            while buf and not buf[-1].strip():
                buf.pop()
            while buf and not buf[0].strip():
                buf.pop(0)
            is_diagram = any(ch in BOX_CHARS for ch in '\n'.join(buf))
            cls = 'diagram-table' if is_diagram else 'code-table'
            out.append('<table class="{}">'.format(cls))
            out.append('  <tr><td>')
            for cl in buf:
                content = escape(cl.rstrip()) if cl.strip() else '&nbsp;'
                out.append('    <p class="code-line">{}</p>'.format(content))
            out.append('  </td></tr>')
            out.append('</table>')
            continue

        # 表格
        if stripped.startswith('|') and i + 1 < n and re.match(r'^\|[\s:\-|]+\|$', lines[i + 1].strip()):
            rows = []
            while i < n and lines[i].strip().startswith('|'):
                rows.append(lines[i].strip())
                i += 1
            cells = [[c.strip() for c in r.strip('|').split('|')] for r in rows]
            head = cells[0]
            body_rows = [r for r in cells[2:]]
            out.append('<table>')
            out.append('  <thead>')
            out.append('    <tr>' + ''.join('<th>{}</th>'.format(inline(c)) for c in head) + '</tr>')
            out.append('  </thead>')
            out.append('  <tbody>')
            for r in body_rows:
                # 补齐列数，避免单元格错位
                if len(r) < len(head):
                    r = r + [''] * (len(head) - len(r))
                out.append('    <tr>' + ''.join('<td>{}</td>'.format(inline(c)) for c in r) + '</tr>')
            out.append('  </tbody>')
            out.append('</table>')
            continue

        # 标题
        if stripped.startswith('#### '):
            out.append('<h4>{}</h4>'.format(inline(stripped[5:])))
            i += 1
            continue
        if stripped.startswith('### '):
            title = stripped[4:]
            hid = heading_id(title)
            attr = ' id="{}"'.format(hid) if hid else ''
            out.append('<h2{}>{}</h2>'.format(attr, inline(title)))
            i += 1
            continue
        if stripped.startswith('## '):
            title = stripped[3:]
            hid = heading_id(title)
            attr = ' id="{}"'.format(hid) if hid else ''
            out.append('<h1{}>{}</h1>'.format(attr, inline(title)))
            i += 1
            continue

        # 有序列表
        if re.match(r'^\d+\.\s+', stripped):
            out.append('<ol>')
            while i < n and re.match(r'^\d+\.\s+', lines[i].strip()):
                out.append('  <li>{}</li>'.format(inline(re.sub(r'^\d+\.\s+', '', lines[i].strip()))))
                i += 1
            out.append('</ol>')
            continue

        # 无序列表
        if re.match(r'^[-*]\s+', stripped):
            out.append('<ul>')
            while i < n and re.match(r'^[-*]\s+', lines[i].strip()):
                out.append('  <li>{}</li>'.format(inline(re.sub(r'^[-*]\s+', '', lines[i].strip()))))
                i += 1
            out.append('</ul>')
            continue

        # 普通段落（连续非空行合并）
        para = [stripped]
        i += 1
        while i < n:
            nxt = lines[i].strip()
            if (not nxt or nxt.startswith('#') or nxt.startswith('```')
                    or nxt.startswith('|') or re.match(r'^\d+\.\s+', nxt)
                    or re.match(r'^[-*]\s+', nxt) or re.fullmatch(r'-{3,}', nxt)):
                break
            para.append(nxt)
            i += 1
        text = ' '.join(para)
        # 关键词行单独处理
        if text.startswith('**关键词**'):
            out.append('<p class="guanjianci">{}</p>'.format(inline(text)))
        else:
            out.append('<p>{}</p>'.format(inline(text)))

    return out


def main():
    head_src = io.open(HTML_IN, encoding='utf-8').read()
    # 保留 head + 封面 + 目录 + 正文 section 开标签
    marker = '<section role="body" data-page-restart="1">'
    cut = head_src.index(marker) + len(marker)
    prefix = head_src[:cut]
    # 摘要紧跟在正文 section 之后，若 cutting 点之前丢了开头内容则回退
    if '<section role="body"' not in prefix:
        raise SystemExit('未找到正文 section 起点')

    # 补充行内代码样式
    prefix = prefix.replace('</style>', '''code {
  font-family: var(--ff-mono);
  font-size: var(--fs-code);
  color: #8C1D18;
}
.guanjianci {
  font-size: var(--fs-small);
  line-height: var(--lh-body);
}
</style>''')

    md_text = io.open(MD, encoding='utf-8').read()
    body = convert_body(md_text)

    html = prefix + '\n'.join(body) + '\n<!--BODY-END-->\n</section>\n\n</body>\n</html>\n'
    io.open(HTML_OUT, 'w', encoding='utf-8').write(html)

    # 自检：目录锚点与标题 id 是否一一对应
    ids = set(re.findall(r'<(?:h1|h2) id="([^"]+)"', html))
    hrefs = re.findall(r'<a href="#([^"]+)">', html)
    missing = [h for h in hrefs if h not in ids]
    print('标题 id 数:', len(ids), '| 目录条目:', len(hrefs), '| 缺失锚点:', missing)
    print('h1 数:', len(re.findall(r'<h1', html)), '| h2 数:', len(re.findall(r'<h2', html)))
    print('表格数:', len(re.findall(r'<table', html)) - 1, '| 代码/示意图块:', len(re.findall(r'code-table|diagram-table', html)) // 2)
    print('输出大小: {:.1f} KB'.format(len(html.encode('utf-8')) / 1024))


if __name__ == '__main__':
    main()
