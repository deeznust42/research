"""How much of a paper's prose reads like AI output, by a free open detector (Desklib academic, MIT licence).

    pip install torch transformers          # once; the 1.7 GB model downloads on first run
    python3 tools/ai_text.py PAPER.pdf      # or a .txt file; needs pdftotext for a PDF

Prints the "ai_text" part of a report: the detector, how many passages it read, and the share that scored 0.9 or more.
The body (references dropped) is split into passages of about 250 words. Tables, equations and headers are left out.
This is something to show next to a paper, never a verdict. It can't tell polishing from writing. Of 51 NUST papers
from before chatbots existed, the highest scored 0.5, so the site only calls out a paper at 0.65 or more.
English only: text in other scripts is left out, because the detector scores it as AI whatever it says.
"""
import json, re, subprocess, sys
M = 'desklib/ai-text-detector-academic-v1.01'
def passages(t, n=250):
    t = re.sub(r'-\n(?=[a-z])', '', t)
    cut = [m.start() for m in re.finditer(r'\n\s*(references|bibliography|works cited)\s*\n', t, re.I)]
    if cut and cut[-1] > len(t) * .5: t = t[:cut[-1]]
    L = [l.strip() for l in t.split('\n')]; L = [l for l in L if len(l) > 40 and sum((c.isascii() and c.isalpha()) or c == ' ' for c in l) / len(l) > .85]      # English prose only
    w = ' '.join(L).split(); return [' '.join(w[i:i + n]) for i in range(0, len(w) - n // 2, n)]
def main():
    if len(sys.argv) < 2: raise SystemExit(__doc__)
    import torch, torch.nn as nn
    from transformers import AutoConfig, AutoModel, AutoTokenizer, PreTrainedModel
    class D(PreTrainedModel):
        config_class = AutoConfig
        def __init__(s, c): super().__init__(c); s.model = AutoModel.from_config(c); s.classifier = nn.Linear(c.hidden_size, 1); s.post_init()
        def forward(s, input_ids, attention_mask):
            h = s.model(input_ids, attention_mask=attention_mask)[0]; m = attention_mask.unsqueeze(-1).float()
            return s.classifier((h * m).sum(1) / m.sum(1).clamp(min=1e-9))
    tok = AutoTokenizer.from_pretrained(M); model = D.from_pretrained(M).eval()
    if torch.cuda.is_available(): model.cuda()
    for f in sys.argv[1:]:
        t = subprocess.run(['pdftotext', f, '-'], capture_output=True, text=True).stdout if f.lower().endswith('.pdf') else open(f, errors='ignore').read()
        P = passages(t); S = []
        for i in range(0, len(P), 8):
            e = tok(P[i:i + 8], padding=True, truncation=True, max_length=512, return_tensors='pt').to(model.device)
            with torch.no_grad(): S += torch.sigmoid(model(e['input_ids'], e['attention_mask'])).flatten().tolist()
        if len(S) < 5: print(json.dumps({'file': f, 'error': 'too little text to say anything: leave ai_text out'})); continue
        print(json.dumps({'file': f, 'ai_text': {'detector': M, 'passages': len(S), 'share': round(sum(s >= .9 for s in S) / len(S), 3)}}), flush=True)
main()
