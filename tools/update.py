"""Look for new NUST papers and retractions, and add them to papers/<year>.json. Fixed rules, no AI.

    python3 tools/fetch_faculty.py && python3 tools/fetch_profiles.py   # optional: professors' own lists, into data/
    python3 tools/update.py

Each source is tried on its own, so one being down does not stop the others. Exits 1 at the end if any failed.
Set OPENALEX_API_KEY to use your own OpenAlex allowance.
"""
import datetime, hashlib, html, json, os, re, sys, time, urllib.parse, urllib.request
from common import ROOT, SCHOOLS, papers, save, tidy
NUST = re.compile(r'\bnust\b|\bnational univ[a-z.]* of sciences?,? ?(and|&|,)? ?tech', re.I); PK = re.compile(r'pakistan|islamabad|rawalpindi|risalpur|karachi|quetta|h-12|nust\.edu\.pk', re.I)
# Half a dozen other universities abbreviate NUST, and several print no country: Bulawayo (Zimbabwe), Windhoek
# (Namibia), Muscat (Oman), MISIS (Moscow), Politehnica Bucharest (Romania), Seoul (Korea), Thi-Qar (Iraq).
ELSEWHERE = re.compile(r'zimbabwe|bulawayo|harare|ascot|namibia|windhoek|misis|moscow|russia|norw|oman\b|muscat|seeb|politehnica|bucharest|romania|\bseoul\b|korea|thi-?qar|iraq', re.I)
# Parts of NUST Pakistan, as printed on its papers. Only these count as proof that a bare "National University
# of Science(s) and Technology" is the one in Pakistan: the other NUSTs spell their name the same way, plural
# included, so the name alone proves nothing. Deliberately leaves out the loose patterns in SCHOOLS
# ("business school", "social sciences", "art, design", \bnit\b, \bnice\b), which other NUSTs also match.
PK_UNIT = re.compile(r'\b(seecs|smme|scme|scee|iese|igis|sines|rcms|asab|uspcas|pnec|ceme|mcs|cae|nshs|s3h|sada|cips|niit|nbs|camp)\b'
                     r'|school of electrical engineering|electrical engineering (and|&) computer science|mechanical (and|&) manufacturing'
                     r'|chemical (and|&) materials|civil (and|&) environmental|national institute of transportation|interdisciplinary engineering'
                     r'|modell?ing (and|&) simulation|atta[- ]ur[- ]rahman|applied bio-?sci|military college of (signals|engineering)'
                     r'|college of (aeronautical|signals)|electrical (and|&) mechanical|navy engineering|advanced studies in energy'
                     r'|cent(er|re) for advanced mathematics|peace (and|&) stability|school of health sciences|army medical college', re.I)
WHERE = {k: re.compile(p, re.I) for k, (_, p) in SCHOOLS.items()}
def ours(affiliations):
    """(is it NUST Pakistan, which schools) from the affiliations printed on the paper.

    An address counts only if it names NUST *and* places it in Pakistan, either by a Pakistani
    city, the country, a nust.edu.pk address, or a part of NUST Pakistan by name. Without that
    the name on its own belongs to any of the other universities called NUST.
    """
    a = [x for x in affiliations if x and NUST.search(x) and not ELSEWHERE.search(x) and (PK.search(x) or PK_UNIT.search(x))]
    return bool(a), sorted(k for k, p in WHERE.items() if any(p.search(x) for x in a))
SKIP = {'peer-review', 'erratum', 'paratext', 'dataset', 'editorial', 'retraction', 'conference-abstract', 'software', 'letter', 'book-review'}
NOT_PAPER = re.compile(r'(abstract \w*\d+\s*:|reply to\b|correction\b|corrigendum|erratum|retraction note|editorial\b)', re.I)
norm = lambda s: re.sub(r'[^a-z0-9]', '', re.sub(r'(?i)^retracted( article)?: *', '', s or '').lower())
doi = lambda d: (d or '').lower().replace('https://doi.org/', '').strip()
clean = lambda s: re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', s or ''))).strip()
def get(u, p):
    for a in range(5):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(u + '?' + urllib.parse.urlencode(p), headers={'User-Agent': 'research-index/1.0'}), timeout=90))
        except Exception as e: err = e; time.sleep(3 * 2 ** a)
    raise RuntimeError(err)

# Journals that moved house. OpenAlex keeps the old address, which no longer resolves.
MOVED = {'jalt.com.pk': 'jaltpk.com'}
def fix(u):
    for old, new in MOVED.items():
        u = u.replace('://' + old + '/', '://' + new + '/')
    return u

P = papers(); by_doi = {p['doi']: p for p in P if p['doi']}; by_title = {norm(p['title']): p for p in P}; ids = {p['id'] for p in P}; added, changed, failed = [], [], []
def put(new, only_known=False):
    key = norm(new['title']); old = by_doi.get(new['doi']) or (by_title.get(key) if len(key) > 12 else None)
    if old:
        if set(new['schools']) - set(old['schools']): old['schools'] = sorted({*old['schools'], *new['schools']}); changed.append(old['id'])
        for k in ('doi', 'open_copy', 'venue', 'year', 'authors', 'field', 'topic'):
            if not old[k] and new[k]: old[k] = new[k]; changed.append(old['id'])
        if new['retracted'] and not old['retracted']: old['retracted'] = True; changed.append(old['id'])
    elif not only_known and new['title'] and not NOT_PAPER.match(new['title']) and new['id'] not in ids:
        P.append(new); added.append(new); ids.add(new['id']); by_title[key] = new
        if new['doi']: by_doi[new['doi']] = new

def directory():
    """Titles professors list on their NUST page, as {title: names}."""
    f = ROOT / 'data/profiles.json'; out = {}
    if not f.exists(): raise RuntimeError('data/profiles.json is missing: run fetch_faculty.py and fetch_profiles.py first')
    for p in json.loads(f.read_text()):
        for t, y in p['pubs']:
            if len(norm(t)) > 12: out.setdefault(norm(t), [t, y, []])[2].append(p['name'])
    if len(out) < 1000: raise RuntimeError('the directory gave far fewer papers than usual')
    return out

def openalex(listed):
    key = {'api_key': os.environ['OPENALEX_API_KEY']} if os.environ.get('OPENALEX_API_KEY') else {}
    y = datetime.date.today().year
    # Keyless paging stops at 10,000 results, so go year by year. Ordinary listings leave out retracted papers, so ask for those separately.
    for s in ['is_retracted:true', 'publication_year:-2012', *(f'publication_year:{i}' for i in range(2013, y + 2))]:
        page = 1
        while True:
            d = get('https://api.openalex.org/works', {'filter': f'authorships.institutions.id:I929597975,{s}', 'per_page': 200, 'page': page, 'select': 'id,doi,title,publication_year,type,is_retracted,authorships,primary_location,best_oa_location,primary_topic'} | key)
            for w in d['results']:
                if w['type'] in SKIP or not w['title']: continue
                mine, schools = ours([x for a in w['authorships'] for x in a.get('raw_affiliation_strings') or []])
                l = w['best_oa_location'] or {}; t = w.get('primary_topic') or {}
                put({'id': w['id'].split('/')[-1], 'title': clean(w['title']), 'year': w['publication_year'], 'venue': ((w['primary_location'] or {}).get('source') or {}).get('display_name') or '', 'doi': doi(w['doi']),
                     'authors': [a['author']['display_name'] or '' for a in w['authorships']], 'open_copy': '' if 'CC%20BY' in (l.get('pdf_url') or '') else fix(l.get('pdf_url') or l.get('landing_page_url') or ''), 'retracted': w['is_retracted'], 'schools': schools or ([] if mine else ['SEECS']), 'field': (t.get('field') or {}).get('display_name') or '', 'topic': t.get('display_name') or '',
                     'found_by': 'affiliation' if mine else 'directory', 'listed_by': []}, only_known=not mine and norm(w['title']) not in listed)
            if page * 200 >= d['meta']['count']: break
            page += 1

def crossref():
    since = (datetime.date.today() - datetime.timedelta(days=180)).isoformat()
    for q in ('National University of Sciences and Technology NUST Islamabad Pakistan', 'School of Electrical Engineering and Computer Science SEECS NUST', 'NUST College of Electrical and Mechanical Engineering Rawalpindi', 'School of Mechanical and Manufacturing Engineering SMME NUST'):
        for off in (0, 200, 400):
            for w in get('https://api.crossref.org/works', {'query.affiliation': q, 'filter': f'from-pub-date:{since},has-affiliation:true', 'rows': 200, 'offset': off, 'select': 'DOI,title,author,issued,container-title,type'})['message']['items']:
                if w['type'] not in ('journal-article', 'proceedings-article', 'book-chapter', 'posted-content', 'book'): continue
                mine, schools = ours([x['name'] for a in w.get('author', []) for x in a.get('affiliation', []) if x.get('name') and PK.search(x['name'])])
                if mine:
                    d = doi(w['DOI']); put({'id': 'C' + re.sub(r'[^a-z0-9]', '', d), 'title': clean((w.get('title') or [''])[0]), 'year': (w['issued']['date-parts'][0] or [None])[0], 'venue': clean((w.get('container-title') or [''])[0]), 'doi': d,
                        'authors': [clean(f"{a.get('given', '')} {a.get('family', '')}") for a in w.get('author', [])], 'open_copy': '', 'retracted': False, 'schools': schools, 'field': '', 'topic': '', 'found_by': 'affiliation', 'listed_by': []})

def attempt(name, f, *a):
    n = len(added)
    try: r = f(*a); print(f'{name}: {len(added) - n} new'); return r
    except Exception as e: failed.append(name); print(f'{name}: failed ({e})')
listed = attempt('NUST directory', directory) or {}
attempt('OpenAlex', openalex, listed); attempt('Crossref', crossref)
for k, (t, y, names) in listed.items():
    put({'id': 'Q' + hashlib.sha1(k.encode()).hexdigest()[:12], 'title': clean(t), 'year': int(y) if str(y).isdigit() else None, 'venue': '', 'doi': '', 'authors': [], 'open_copy': '', 'retracted': False, 'schools': ['SEECS'], 'field': '', 'topic': '', 'found_by': 'directory', 'listed_by': []})
    if k in by_title: by_title[k]['listed_by'] = sorted({*by_title[k]['listed_by'], *names})
P = tidy(P); save(P)
print(f'{len(P)} papers, {len(added)} new, {len(set(changed))} updated'); sys.exit(bool(failed))
