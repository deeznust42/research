"""Maintainer only: read reports waiting on the website and turn the good ones into files.

    python3 tools/inbox.py                        # list what is waiting
    python3 tools/inbox.py show 12-3fa9           # one report in full
    python3 tools/inbox.py accept 12-3fa9 13-0b21 # write files into reports/, then commit and push
    python3 tools/inbox.py reject 14-77c0

The part after the dash comes from the text itself, so you can only accept the exact version you read.
"""
import hashlib, json, re, subprocess, sys
from common import ROOT, tier
BAD = re.compile(r"\b(fraud|fake|fabricat|falsif|plagiar|stole|theft|misconduct|dishonest|cheat|liar|scam)", re.I)
def db(sql):
    r = subprocess.run(['npx', 'wrangler', 'd1', 'execute', 'research', '--remote', '--json', '--command', sql], cwd=ROOT / 'site', capture_output=True, text=True)
    if r.returncode: raise SystemExit(r.stdout + r.stderr)
    return json.loads(r.stdout)[0]['results']
def tag(r): return f"{r['id']}-{hashlib.sha256(r['raw'].encode()).hexdigest()[:4]}"
def flat(s): return re.sub(r'\s+', ' ', s)            # one line each, so a report can't pose as two
what, want = (sys.argv[1] if len(sys.argv) > 1 else 'list'), sys.argv[2:]
if what not in ('list', 'show', 'accept', 'reject') or (what != 'list' and not want) or not all(re.fullmatch(r'\d+-[0-9a-f]{4}', w) for w in want): raise SystemExit(__doc__)
rows = {tag(r): r for r in db("SELECT id, raw FROM inbox WHERE state = 'new'" + (f" AND id IN ({','.join(w.split('-')[0] for w in want)})" if want else '') + ' ORDER BY id')}
gone = [w for w in want if w not in rows]
if gone: raise SystemExit('Not waiting, or changed since you read it: ' + ', '.join(gone))
ids = ','.join(str(r['id']) for r in rows.values())
if what == 'list':
    for t, r in rows.items():
        x = json.loads(r['raw']); s = f" {tier(x)}" if 'tests' in x else ''
        print(f"{t}  {x['paper']}  {x['check']}: {x['result']}{s}  by {flat(x['agent'])}\n    {flat(x['summary'])}")
        if BAD.search(' '.join(e['quote'] + e.get('source_quote', '') for e in x['evidence'])): print('    LOOK CLOSELY: a quote contains accusing words. Make sure they are really in the paper.')
elif what == 'show':
    for r in rows.values(): print(json.dumps(json.loads(r['raw']), indent=2, ensure_ascii=False))
elif what == 'accept':
    for r in rows.values():
        x = json.loads(r['raw']); f = ROOT / 'reports' / x['paper'] / f"{x['check']}.{x['agent']}.json"; f.parent.mkdir(exist_ok=True); f.write_text(json.dumps(x, indent=2, ensure_ascii=False) + '\n'); print(f)
    if subprocess.run([sys.executable, str(ROOT / 'tools/check_report.py')]).returncode: raise SystemExit('Fix or delete the files above. Nothing was marked as accepted.')
    db(f"UPDATE inbox SET state = 'accepted' WHERE id IN ({ids})")
else: db(f"UPDATE inbox SET state = 'rejected' WHERE id IN ({ids})")
