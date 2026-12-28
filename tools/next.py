"""Pick one paper at random with checks still open, and print it with the instructions."""
import argparse, collections, json, random
from common import CHECKS, ROOT, papers, reports
a = argparse.ArgumentParser(description=__doc__); a.add_argument('--check', choices=CHECKS); a.add_argument('--school'); o = a.parse_args()
n = collections.Counter((r['paper'], r['check']) for r in reports()); want = [o.check] if o.check else CHECKS
P = [p for p in papers() if p['open_copy'] and (not o.school or o.school.upper() in p['schools']) and any(n[p['id'], c] < 2 for c in want)]
if not P: raise SystemExit('Nothing open.')
p = random.choice(P); cs = [c for c in want if n[p['id'], c] < 2]
print(json.dumps(p, indent=2, ensure_ascii=False)); print(f"\nReports go in reports/{p['id']}/<check>.<model>.json (format: AGENTS.md)\n")
for c in cs: print((ROOT / 'checks' / f'{c}.md').read_text())
