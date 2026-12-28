"""Find long passages that two papers share, word for word. Free, runs on a laptop, standard library only.

    python3 tools/overlap.py FOLDER_OF_TXT [--out overlap.json] [--run 12] [--min 60]

It compares every .txt in the folder with every other one. A shared passage is a lead, not a finding: authors may reuse
their own methods text, quote with credit, or use standard wording. Read both papers before saying anything.
"""
import argparse, collections, json, pathlib, re

def body(t):
    """Text without LaTeX debris and the reference list, where matches mean nothing."""
    t = re.sub(r'(?s)\\documentclass.{0,900}?\\end\s*\{document\}', ' ', t)
    cut = [m.start() for m in re.finditer(r'(?im)^\W*(?:\d+\.?\s*|[ivx]+\.\s*)?(references|bibliography|literature cited|works cited)\W*$', t)]
    return t[:cut[-1]] if cut and cut[-1] > len(t) * .4 else t

def main():
    a = argparse.ArgumentParser(); a.add_argument('folder'); a.add_argument('--out', default='overlap.json')
    a.add_argument('--run', type=int, default=12, help='words in a row that must match'); a.add_argument('--min', type=int, default=60, help='shared words needed to report a pair')
    o = a.parse_args(); n = o.run; words, seen = {}, collections.defaultdict(list)
    for f in sorted(pathlib.Path(o.folder).glob('*.txt')):
        w = re.findall(r'[a-z0-9]+', re.sub(r'-\s*\n\s*', '', body(f.read_text(errors='ignore'))).lower()); words[f.stem] = w
        here = collections.defaultdict(list)
        for i in range(len(w) - n + 1):
            s = w[i:i + n]
            if sum(x.isalpha() and len(x) > 2 for x in s) >= n * .6: here[hash(tuple(s))].append(i)
        for h, at in here.items():                    # three or more times in one paper is a page footer or LaTeX debris
            if len(at) < 3: seen[h].extend((f.stem, i) for i in at)
    pairs = collections.defaultdict(set)
    for hits in seen.values():
        docs = {d for d, _ in hits}
        if 2 <= len(docs) <= 4:                       # in more papers than that it is publisher boilerplate
            for d, i in hits:
                for e in docs - {d}: pairs[d, e].update(range(i, i + n))
    out = []
    for (x, y), px in pairs.items():
        if x > y or len(px) < o.min: continue
        runs, cur = [], []
        for i in sorted(px):
            if cur and i != cur[-1] + 1: runs.append(cur); cur = []
            cur.append(i)
        runs.append(cur); runs.sort(key=len, reverse=True)
        out.append({'a': x, 'b': y, 'shared_words': len(px), 'share_of_a': round(len(px) / len(words[x]), 3), 'share_of_b': round(len(pairs[y, x]) / len(words[y]), 3),
                    'longest': len(runs[0]), 'passages': [' '.join(words[x][r[0]:r[-1] + 1]) for r in runs[:5]]})
    out.sort(key=lambda r: -max(r['share_of_a'], r['share_of_b'])); json.dump(out, open(o.out, 'w'), indent=1)
    print(len(words), 'papers,', len(out), 'pairs share at least', o.min, 'words. Saved to', o.out)
main()
