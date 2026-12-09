import re, sys
# install-mods.ps1 的語法層級檢查（沒有 pwsh 時的替代）：編碼、括號字串配對、PS7 限定語法、變數緊鄰中文
p = sys.argv[1]; raw = open(p, 'rb').read()
nl = raw.count(b'\n')
print('BOM:', raw[:3] == b'\xef\xbb\xbf')
print('全部 CRLF:', raw.count(b'\r\n') == nl, '（%d 行）' % nl)
s = raw.decode('utf-8-sig')
stack, pairs, i, line, err, in_block = [], {')': '(', '}': '{', ']': '['}, 0, 1, [], False
while i < len(s):
    c = s[i]
    if c == '\n': line += 1
    if in_block:
        if s.startswith('#>', i): in_block = False; i += 2; continue
        i += 1; continue
    if s.startswith('<#', i): in_block = True; i += 2; continue
    if c == '#':
        while i < len(s) and s[i] != '\n': i += 1
        continue
    if c in "'\"":
        q = c; i += 1; closed = False
        while i < len(s):
            if s[i] == '\n': line += 1
            if q == '"' and s[i] == '`': i += 2; continue
            if s[i] == q:
                if q == "'" and s.startswith("''", i): i += 2; continue
                closed = True; break
            i += 1
        if not closed: err.append('第 %d 行字串沒有結束' % line)
        i += 1; continue
    if c in '({[': stack.append((c, line))
    elif c in ')}]':
        if not stack or stack[-1][0] != pairs[c]: err.append('第 %d 行多了 %s' % (line, c))
        else: stack.pop()
    i += 1
err += ['第 %d 行的 %s 沒有關閉' % (l, c) for c, l in stack]
print('括號／字串配對:', '正常' if not err else err)
code = re.sub(r'<#.*?#>', lambda m: '\n' * m.group(0).count('\n'), s, flags=re.S)  # 保留換行，行號才對得上
code = re.sub(r"'[^'\n]*'|\"(?:`.|[^\"\n])*\"", '""', code)
lines = [l.split('#')[0] for l in code.splitlines()]
pats = {'??': r'\?\?', '?.': r'\?\.', '&& 或 ||': r'&&|\|\|', '三元運算子': r'\s\?\s[^:\n]+\s:\s', '-Parallel': r'-Parallel', '$PSStyle': r'\$PSStyle',
        'Join-Path 3 個以上參數': r'Join-Path\s+[^\s)]+\s+[^\s)]+\s+[^|)\s{-]'}
hits = {k: [n + 1 for n, l in enumerate(lines) if re.search(v, l)] for k, v in pats.items()}
print('PS7 限定語法:', {k: v for k, v in hits.items() if v} or '沒有')
adj = [n + 1 for n, l in enumerate(s.splitlines()) if re.search(r'\$(?![{(])[A-Za-z_][A-Za-z0-9_]*[\u4e00-\u9fff\uff08\uff0c\u3002\uff1a]', l)]
print('變數緊鄰中文（應寫 ${var}）:', adj or '沒有')
