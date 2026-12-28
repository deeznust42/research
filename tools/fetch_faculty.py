"""Crawl NUST's public faculty directory listing (robots.txt allows it) to data/faculty.json."""
import re,html,json,time,urllib.request,pathlib
D=pathlib.Path(__file__).parent.parent/'data'; out={}
def get(u):
    for a in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0 (research crawler)'}),timeout=90).read().decode('utf8','ignore')
        except Exception as e: err=e; time.sleep(5*(a+1))
    raise SystemExit(f'{u}: {err}')
clean=lambda x: re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>',' ',x))).strip()
p=1
while p<200:
    s=re.sub(r'(?s)<(script|style).*?</\1>','',get(f'https://qalam.nust.edu.pk/search-result?page={p}'))
    parts=re.split(r'href="/faculty-profile/([\w=%-]+)"',s); new=0
    for i in range(1,len(parts),2):
        t=clean('<a '+parts[i+1])
        if parts[i] not in out: new+=1
        out[parts[i]]=t[:300]
    if not new: break
    p+=1; time.sleep(1)
json.dump(out,open(D/'faculty.json','w'),indent=1); print('pages',p-1,'faculty',len(out)); print(list(out.items())[:3])
