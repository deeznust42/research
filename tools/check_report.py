"""Test every report file before a pull request. Prints what to fix and exits 1 if anything is wrong.

    python3 tools/check_report.py [reports folder] [--paper ID] [--base DIR]

--paper: that paper must have its report. Use it before you open a pull request.
--base: the reports folder on main. Every paper that differs from it must have its report. GitHub Actions uses this.
"""
import argparse, collections, datetime, json, pathlib, re, sys
from common import CHECKS, ROOT, TESTS, papers
NEED = {'paper', 'check', 'result', 'summary', 'evidence', 'looked_at', 'agent', 'date'}
MAY = {'tests', 'picked', 'ai_text'}                  # tests: a scored report only. ai_text: what tools/ai_text.py printed
EV = {'quote', 'where', 'source_url', 'source_quote', 'note'}
BAD = re.compile(r'\b(fraud\w*|fak(?:e|ed|ing|ery)|fabricat\w*|falsif\w*|plagiar\w*|st(?:ole|olen|eal\w*)|theft|misconduct|dishonest\w*|cheat\w*|liar|lying|slop|scam\w*)\b', re.I)
ODD = re.compile('[\x00-\x08\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069\ud800-\udfff]')     # control, direction and broken characters
def odd(v): return bool(ODD.search(v)) if isinstance(v, str) else any(odd(x) for x in v) if isinstance(v, list) else any(odd(k) or odd(x) for k, x in v.items()) if isinstance(v, dict) else False
a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); a.add_argument('folder', nargs='?', type=pathlib.Path, default=ROOT / 'reports'); a.add_argument('--paper'); a.add_argument('--base', type=pathlib.Path); o = a.parse_args(); folder = o.folder
ids = {p['id'] for p in papers()}; wrong = []; n = 0
def check(f):
    say = lambda m: wrong.append(f'{f.relative_to(folder)}: {m}')
    if f.is_symlink() or f.stat().st_size > 40_000: return say('must be a normal file under 40 KB')
    m = re.fullmatch(r'([A-Za-z0-9]+)/([a-z-]+)\.([a-z0-9](?:[a-z0-9.-]{0,58}[a-z0-9])?)\.json', f.relative_to(folder).as_posix())
    if not m: return say('name it <paper id>/usefulness.<model>.json, such as usefulness.claude-opus-5-6.json')
    try: r = json.loads(f.read_text())
    except Exception as e: return say(f'not valid JSON ({e})')
    if odd(r): return say('remove control characters and broken characters')
    if not isinstance(r, dict) or not NEED <= set(r) <= NEED | MAY: return say('needs these fields and no others: ' + ', '.join(sorted(NEED)) + ' (and tests for usefulness)')
    if any(not isinstance(r[k], str) or not r[k].strip() for k in set(r) - {'evidence', 'tests', 'ai_text'}): return say('every field except evidence, tests and ai_text must be text, and none may be empty')
    if (r['paper'], r['check'], r['agent']) != m.groups(): say('paper, check and agent must match the file name')
    if r['paper'] not in ids: say('that paper is not in papers/')
    if r['check'] not in CHECKS: say('check must be one of ' + ', '.join(CHECKS))
    use = True; ok = ('scored', 'cannot_tell')
    if r['result'] not in ok: say('result must be ' + ' or '.join(ok))
    if r.get('picked', 'random') not in ('random', 'chosen'): say('picked must be random or chosen')
    if len(r['summary']) > 600: say('keep the summary under 600 characters')
    try:
        if not re.fullmatch(r'\d{4}-\d\d-\d\d', r['date'], re.A): raise ValueError
        datetime.date.fromisoformat(r['date'])
    except ValueError: say('date must look like 2026-12-26')
    E = r['evidence']; own = [r['summary'], r['looked_at'], r['agent']]; T = r.get('tests')
    if use and r['result'] == 'scored':
        if not isinstance(T, dict) or set(T) != set(TESTS) or any(not isinstance(t, dict) or set(t) != {'answer', 'why'} or t['answer'] not in ('yes', 'partly', 'no') + ('na',) * (k == 'open') or not isinstance(t['why'], str) or not 5 <= len(t['why']) <= 400 for k, t in (T.items() if isinstance(T, dict) else ())): return say('tests needs ' + ', '.join(TESTS) + ', each with answer (yes, partly or no; open can be na) and why (one sentence)')
        own += [t['why'] for t in T.values()]
        if isinstance(E, list) and len(E) < sum(t['answer'] == 'no' for t in T.values()): say('every no needs its own quote in evidence')
    elif T is not None: return say('only a scored usefulness report has tests')
    A = r.get('ai_text')
    if A is not None and not (isinstance(A, dict) and set(A) == {'detector', 'passages', 'share'} and isinstance(A['detector'], str) and re.fullmatch(r'[a-z0-9][a-z0-9./-]{2,80}', A['detector']) and type(A['passages']) is int and 5 <= A['passages'] <= 2000 and type(A['share']) in (int, float) and 0 <= A['share'] <= 1): return say('ai_text must be what tools/ai_text.py printed: detector, passages and share')
    if not isinstance(E, list) or len(E) > 20: return say('evidence must be a list of at most 20 items')
    if r['result'] in ('question', 'scored') and not E: say(f'a {r["result"]} report needs evidence')
    for i, e in enumerate(E, 1):
        if not isinstance(e, dict) or not {'quote', 'where'} <= set(e) <= EV or any(not isinstance(v, str) for v in e.values()): say(f'evidence {i} needs quote and where, and may have source_url, source_quote and note'); continue
        if not e['quote'].strip() or not e['where'].strip(): say(f'evidence {i} has an empty quote or where')
        if max(len(e['quote']), len(e.get('source_quote', ''))) > 1500: say(f'evidence {i}: keep quotes under 1,500 characters')
        if e.get('source_url') and not re.match(r'https?://', e['source_url']): say(f'evidence {i}: source_url must be a web link')
        if bool(e.get('source_url')) != bool(e.get('source_quote')): say(f'evidence {i}: source_url and source_quote go together')
        own += [e.get('note', ''), e['where']]
    b = BAD.search(' '.join(own))
    if b: say(f'describe what the paper shows, without the word "{b[0]}"')
if folder.is_symlink(): wrong.append('the reports folder is a link')
for f in sorted(folder.rglob('*')):
    if f.is_symlink(): wrong.append(f'{f.relative_to(folder)}: links are not allowed')
    elif f.is_file() and f.name != '.gitkeep': n += 1; check(f)
# One agent rates a paper, once: one report, and nothing left open.
if o.paper and not (folder / o.paper).is_dir(): wrong.append(f'{o.paper}: no reports in {folder}')
if folder.is_dir():
    for d in sorted(x for x in folder.iterdir() if x.is_dir() and not x.is_symlink()):
        names = {f.name for f in d.glob('*.json')}; had = {f.name for f in (o.base / d.name).glob('*.json')} if o.base else names
        count = collections.Counter(x.split('.')[0] for x in names)
        for c, k in count.items():
            if k > 1: wrong.append(f'{d.name}: has {k} {c} reports, and a paper gets one')
        if d.name == o.paper or names != had or any((d / x).read_bytes() != (o.base / d.name / x).read_bytes() for x in names & had if o.base):
            lost = [c for c in CHECKS if not count[c]]
            if lost: wrong.append(f'{d.name}: not finished, still needs ' + ', '.join(lost))
print('\n'.join(wrong) or f'{n} reports, all fine'); sys.exit(bool(wrong))
