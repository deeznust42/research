"""Look for things a person can check about AI use in a paper: a stated disclosure, leftover chatbot text, and odd synonyms.

    python3 tools/ai_traces.py FOLDER_OF_TXT [--out ai_traces.json]

It gives no "percent AI", on purpose: detectors that do are unreliable, and wrongly flag people writing in a second language.
"""
import argparse, collections, json, pathlib, re
LEFT = r"as an ai (?:language )?model|as a large language model|i(?:'m| am) sorry,? but i (?:can(?:no|')t|cannot)|regenerate response|my (?:last )?knowledge cut-?off|knowledge cutoff in 20|certainly[,!] here(?: is|'s| are)|here is (?:a|the) (?:revised|rewritten|polished) version|i do not have access to real-time|oaicite|contentreference\[|turn\d(?:search|view|news)\d|utm_source=(?:chatgpt|openai)|\[insert [a-z ]+ here\]"
ODD = r"counterfeit consciousness|man-?made consciousness|profound (?:learning|neural)|profound convolutional|(?:irregular|arbitrary) (?:timberland|woodland|forest)|bosom (?:malignancy|disease|peril)|colossal information|(?:gullible|innocent|credulous) bayes|bolster vector|(?:flag|motion|sign) to (?:commotion|clamor)|mean square blunder|haze figuring|(?:fluffy|feathery) rationale|counterfeit neural|fake neural organi[sz]ation|leftover vitality|subterranean insect (?:state|province)|lactose bigotry|facial acknowledgm?ent"
TOOL = re.compile(r"\b(?:chatgpt|gpt-?[345]\w*|generative ai|ai[- ]assisted|large language models?|grammarly|quillbot|claude|gemini|copilot)\b", re.I)
SAID = re.compile(r"\b(?:declar\w*|disclos\w*|during the preparation|(?:we|authors?) (?:have )?used|(?:was|were) used (?:to|for)|not used|no (?:generative|ai))\b", re.I)
TEXT = re.compile(r"writ|gramma|languag|edit|manuscript|readab|polish|proofread", re.I)
def main():
    a = argparse.ArgumentParser(); a.add_argument('folder'); a.add_argument('--out', default='ai_traces.json'); o = a.parse_args(); out = {}
    for f in sorted(pathlib.Path(o.folder).glob('*.txt')):
        t = re.sub(r'\s+', ' ', re.sub(r'-\s*\n\s*', '', f.read_text(errors='ignore'))); r = {}
        near = lambda m: t[max(0, m.start() - 100):m.end() + 100]
        for k, p in (('leftover_text', LEFT), ('odd_synonyms', ODD)):
            h = [near(m) for m in re.finditer(p, t, re.I)]
            if h: r[k] = h[:5]
        d = [x[:500] for x in re.split(r'(?<=[.!?]) ', t) if TOOL.search(x) and SAID.search(x) and TEXT.search(TOOL.sub('', x))]
        if d: r['possible_disclosure'] = d[:3]
        if r: out[f.stem] = r
    json.dump(out, open(o.out, 'w'), indent=1, ensure_ascii=False)
    print('Saved to', o.out, dict(collections.Counter(k for r in out.values() for k in r)))
main()
