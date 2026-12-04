# W-20：用第三方 gnehs zipcode.txt（V2603）與官方 geo.xml 計算統計（只當估算）
import re,gzip,collections,statistics
cities=dists=roads=rules=0;codes=collections.defaultdict(set);zh=[];kinds=collections.Counter();bulk=0
for line in open('gnehs_zipcode.txt',encoding='utf-8'):
    line=line.rstrip('\n')
    if line.startswith('#'): cities+=1; city=line[1:].split('\t')[0]; continue
    if line.startswith('@'): p=line[1:].split('\t'); dists+=1; pre=p[2]; dist=p[0]; continue
    p=line.split('\t'); roads+=1
    for r in p[2:]:
        if not r: continue
        rules+=1; z,_,rule=r.partition(':'); z=pre+z if len(z)==3 else z
        if '|' in rule: bulk+=1
        codes[z].add(p[0]); zh.append(f"{z}\t{city}\t{dist}\t{p[0]}\t{rule}")
        kinds[re.sub(r'\d+','N',rule.split('|')[0])]+=1
n=[len(v) for v in codes.values()]
print('縣市',cities,'行政區',dists,'路名列',roads,'規則',rules,'不重複6碼',len(codes),'大宗收件人規則',bulk)
print('每碼路名數 中位',statistics.median(n),'最大',max(n),'=1',sum(x==1 for x in n),'>20',sum(x>20 for x in n))
raw='\n'.join(zh).encode(); print('中文 TSV bytes',len(raw),'gzip -9',len(gzip.compress(raw,9)))
print('規則樣式數',len(kinds))
for k,c in kinds.most_common(30): print(c,k)
s=open('geo.xml',encoding='utf-8-sig').read()
g=re.findall(r'<行政區名>(.*?)</行政區名>\s*<_x0033_碼郵遞區號>(\d+)</_x0033_碼郵遞區號>',s)
print('geo.xml 列數',len(g),'不重複3碼',len({c for _,c in g}))
m=collections.defaultdict(list)
for nme,c in g: m[c].append(nme)
print('一碼多區',{k:v for k,v in m.items() if len(v)>1})
