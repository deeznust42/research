"""Download the directory profile of every SEECS faculty member and parse name, role and publication titles."""
import json,re,html,time,urllib.request,pathlib
from concurrent.futures import ThreadPoolExecutor
D=pathlib.Path(__file__).parent.parent/'data'; F=json.load(open(D/'faculty.json'))
K=[k for k,v in F.items() if 'School of Electrical Engineering and Computer Science' in v]
clean=lambda x:re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>',' ',x))).strip()
def one(k):
    f=D/'profiles'/(k+'.html')
    for a in range(4):
        if f.exists(): break
        try: f.write_bytes(urllib.request.urlopen(urllib.request.Request('https://qalam.nust.edu.pk/faculty-profile/'+k,headers={'User-Agent':'Mozilla/5.0 (research crawler)'}),timeout=90).read()); time.sleep(.5)
        except Exception as e: print(k,e,flush=True); time.sleep(4*(a+1))
    if not f.exists(): return None
    s=re.sub(r'(?s)<(script|style).*?</\1>','',f.read_text(errors='ignore'))
    name=re.match(r'View Profile (.*?) \S+@',F[k]) or re.match(r'View Profile (.*?) School of Elec',F[k])
    m=re.search(r'is working as\s*(.*?)\s*in the',clean(s)); pubs=[]
    i=s.find('id="publications"')
    for c in re.split(r'class="publication-card',s[i:])[1:]:
        t=re.search(r'(?s)<strong[^>]*>(.*?)</strong>\s*<span[^>]*>(.*?)</span>',c)
        if t: pubs.append([clean(t[1]),clean(t[2])])
    return {'key':k,'name':name[1] if name else F[k][:60],'role':m[1] if m else '','pubs':pubs}
with ThreadPoolExecutor(2) as ex: P=[p for p in ex.map(one,K) if p]
json.dump(P,open(D/'profiles.json','w'),indent=1); print(len(K),len(P),'with pubs',sum(bool(p['pubs']) for p in P),'pubs',sum(len(p['pubs']) for p in P))
