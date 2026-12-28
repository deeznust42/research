"""Write what the website loads into a folder: every report in 16 parts, and a list of file hashes so it only fetches changes."""
import hashlib, json, pathlib, sys
from common import ROOT, reports
out = pathlib.Path(sys.argv[1]); (out / 'reports').mkdir(parents=True, exist_ok=True)
parts = {h: [] for h in '0123456789abcdef'}
for r in reports(): parts[hashlib.sha1(r['paper'].encode()).hexdigest()[0]].append(r)
for h, rs in parts.items(): (out / 'reports' / f'{h}.json').write_text('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False) for r in rs) + '\n]\n')
sha = lambda f: hashlib.sha256(f.read_bytes()).hexdigest()[:16]
files = {f'papers/{f.name}': sha(f) for f in sorted((ROOT / 'papers').glob('*.json'))} | {f'reports/{f.name}': sha(f) for f in sorted((out / 'reports').glob('*.json'))}
(out / 'files.json').write_text(json.dumps(files, indent=1) + '\n')
