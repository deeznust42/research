import collections, difflib, re
import json, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
CHECKS = ('usefulness',)
TESTS = ('new', 'matters', 'proven', 'open', 'clean')
# Short name: (full name, how papers write it). Matched only against affiliations that already say NUST.
SCHOOLS = {
    'SEECS': ('School of Electrical Engineering and Computer Science', r'\bseecs\b|electrical engineering (and|&) computer science|school of electrical engineering|\bniit\b|institute of information technology'),
    'CEME': ('College of Electrical and Mechanical Engineering', r'\bceme\b|\be ?& ?me\b|\beme\b|electrical (and|&) mechanical'),
    'SMME': ('School of Mechanical and Manufacturing Engineering', r'\bsmme\b|mechanical (and|&) manufacturing'),
    'SCEE': ('School of Civil and Environmental Engineering', r'\bscee\b|\bnice\b|civil (and|&) environmental|institute of civil|\bigis\b|geographical information|\biese\b|environmental sciences? (and|&) eng|\bnit\b|national institute of transportation'),
    'SCME': ('School of Chemical and Materials Engineering', r'\bscme\b|chemical (and|&) materials?'),
    'SNS': ('School of Natural Sciences', r'\bsns\b|school of natural|\bcamp\b|centre for advanced mathematics|center for advanced mathematics'),
    'ASAB': ('Atta-ur-Rahman School of Applied Biosciences', r'\basab\b|applied bio-?sci'),
    'USPCAS-E': ('US-Pakistan Center for Advanced Studies in Energy', r'uspcas|(advanced studies in|cent(er|re) for) energy'),
    'SINES': ('School of Interdisciplinary Engineering and Sciences', r'\bsines\b|\brcms\b|interdisciplinary engineering|modell?ing (and|&) simulation'),
    'MCS': ('Military College of Signals', r'\bmcs\b|college of signals'),
    'MCE': ('Military College of Engineering', r'\bmce\b|military college of engineering'),
    'CAE': ('College of Aeronautical Engineering', r'\bcae\b|aeronautical eng'),
    'PNEC': ('Pakistan Navy Engineering College', r'\bpnec\b|navy engineering'),
    'NBS': ('NUST Business School', r'\bnbs\b|business school'),
    'S3H': ('School of Social Sciences and Humanities', r'\bs3h\b|social sciences'),
    'NSHS': ('NUST School of Health Sciences', r'\bnshs\b|school of health sciences|army medical college'),
    'CIPS': ('Centre for International Peace and Stability', r'\bcips\b|peace (and|&) stability'),
    'SADA': ('School of Art, Design and Architecture', r'\bsada\b|art,? design'),
}

def tier(r):
    a = {k: t['answer'] for k, t in r['tests'].items()}; no = list(a.values()).count('no')
    return 'banger' if not no and all(a[k] == 'yes' for k in ('new', 'matters', 'proven')) else 'slop' if no > 1 or 'no' in (a['proven'], a['clean']) else 'mid'

def papers():
    return [p for f in sorted((ROOT / 'papers').glob('*.json')) for p in json.loads(f.read_text())]

def save(P):
    """One file per year, one paper per line, always in the same order, so a change shows up as one line."""
    years = {}
    for p in P: years.setdefault(str(p['year'] or 'undated') if (p['year'] or 9999) >= 1990 else 'undated', []).append(p)
    for y, ps in years.items():
        ps.sort(key=lambda p: (p['title'], p['id']))
        (ROOT / 'papers').mkdir(exist_ok=True); (ROOT / 'papers' / f'{y}.json').write_text('[\n' + ',\n'.join(json.dumps(p, ensure_ascii=False) for p in ps) + '\n]\n')
    for f in (ROOT / 'papers').glob('*.json'):
        if f.stem not in years: f.unlink()

def reports():
    return [json.loads(f.read_text()) | {'file': f'reports/{f.parent.name}/{f.name}'} for f in sorted((ROOT / 'reports').glob('*/*.json'))]

JOURNAL = re.compile(r'((ieee|iet|acm) )?(transactions on|(international )?journal (of|on)) ', re.I)
def tidy(P):
    """Clean up titles that only come from professors' own lists (ids starting with Q): drop journal names, and fold near-identical titles into the full record."""
    flat = lambda t: re.sub(r'\W+', ' ', t.lower()).strip()
    own = [p for p in P if p['id'][0] == 'Q']; full = [p for p in P if p['id'][0] != 'Q']; venues = {flat(p['venue']) for p in P if p['venue']}
    T = {p['id']: flat(p['title']) for p in P}; often = collections.Counter(w for t in T.values() for w in set(t.split())); rare = lambda t: sorted(set(t.split()), key=lambda w: (often[w], w))[:4]
    having = collections.defaultdict(list); drop = set()
    for p in full:
        for w in rare(T[p['id']]): having[w].append(p)
    for q in own:
        t = T[q['id']]
        if t in venues or JOURNAL.match(q['title']): drop.add(q['id']); continue
        near = {p['id']: p for w in rare(t) if often[w] < 400 for p in having[w] if abs(len(T[p['id']]) - len(t)) < 12}
        m = difflib.SequenceMatcher(None, '', t, autojunk=False); best = (.95, None)
        for i, p in near.items():
            m.set_seq1(T[i])
            if m.real_quick_ratio() >= best[0] and m.quick_ratio() >= best[0] and m.ratio() >= best[0] and re.findall(r'\d+', t) == re.findall(r'\d+', T[i]): best = (m.ratio(), p)
        if best[1]: best[1]['listed_by'] = sorted({*best[1]['listed_by'], *q['listed_by']}); drop.add(q['id'])
    return [p for p in P if p['id'] not in drop]
