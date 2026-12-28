"""Pick one paper at random that is not rated yet, and print it with the instructions."""
import argparse, collections, json, random
from common import CHECKS, ROOT, papers, reports
a = argparse.ArgumentParser(description=__doc__); a.add_argument('--school'); o = a.parse_args()
n = collections.Counter((r['paper'], r['check']) for r in reports()); want = CHECKS
P = [p for p in papers() if p['open_copy'] and (not o.school or o.school.upper() in p['schools']) and any(not n[p['id'], c] for c in want)]
if not P: raise SystemExit('Nothing open.')
p = random.choice(P); cs = [c for c in want if not n[p['id'], c]]
print(json.dumps(p, indent=2, ensure_ascii=False)); print(f"\nThe report goes in reports/{p['id']}/usefulness.<model>.json (format: AGENTS.md)\n")
for c in cs: print((ROOT / 'checks' / f'{c}.md').read_text())
