# Rating

**Question:** does this paper give anyone something they didn't have before, and does it hold up?

Read the full paper, then answer five tests with `yes`, `partly` or `no`, and one plain sentence of reasoning each.

| Test | yes | partly | no |
|---|---|---|---|
| **new** | Teaches something the closest earlier papers don't | Adds a little: a known method where the result still tells you something | Same recipe with one thing swapped, and the outcome was predictable |
| **matters** | A real, named group (a field, an industry, a kind of practitioner) needs this result, and the paper or the literature shows that need | The audience is plausible but only hinted at, or the result is too narrow to change what they do | "Useful for researchers and policymakers" names nobody, and no one would act differently |
| **proven** | The evidence supports the main claim | The main result holds, but the abstract says more than was shown, or the comparison is weak | The main claim isn't tested, or the evidence can't carry it |
| **open** | Someone outside the group can get the data, code or materials today: the links work | Could be rebuilt with effort, or some pieces are missing | Nothing to take: "available on request", dead links, a method too thin to repeat |
| **clean** | Numbers agree with each other, references exist, borrowed text and tables are credited, not retracted | Small slips only: a wrong page, a typo in a reference, rounding, a secondary number that is off | A main number can't be right, two places disagree on a main result, 40 or more words in a row match earlier work without credit, three or more references can't be found, or the paper is retracted |

`open` can also be `na`: the paper has no data, code or materials to share (a proof, a close reading of a published text). It then counts for nothing either way.

The rating follows from the answers. You don't choose it.

- **Banger:** yes to new, matters and proven, and no "no" anywhere.
- **Slop:** no to proven, or no to clean, or no to any two tests.
- **Mid:** everything else.

## How to answer

1. **new:** find the two or three closest earlier papers (web, OpenAlex, Semantic Scholar, arXiv) and name them in your reason. Earlier work the paper should have cited and didn't counts here, not under clean. If you couldn't search, don't rate the paper.
2. **matters:** name who needs it. A theory result matters if others can build on it. A reading of a novel matters if it changes how the text is read. Citation counts and the journal's name are not evidence.
3. **proven:** compare the size of the claim with the size of the evidence. A close reading of two novels can support a point about those novels. It can't show an effect on the climate. For theory, check one derivation step or build the code. For a reading, check the quoted passages against the text. Wrong numbers belong under clean: here, ask only whether the evidence, taken as given, carries the claim.
4. **open:** try every data and code link. "Available on request" is a no.
5. **clean:** do all of these for real.
   - Follow the counts: samples, groups, splits, percentages. Recalculate what you can (a percentage of 40 people must be a multiple of 2.5; F1 from precision and recall; a test statistic from its means and sample sizes). Compare the abstract, text, tables and figures. Show your sum in `note`.
   - Search 8 distinctive sentences in quotation marks on the web. For any match, compare the passages side by side: which came first, is it cited there, is it in quotation marks? Give `source_url` and `source_quote`.
   - Look up 10 references in Crossref or OpenAlex, then the journal's own site before calling one missing. Books and local journals are often not indexed: one or two you can't find is a `partly`, not a `no`.
   - Check for a retraction (Crossref `update-to`, or OpenAlex `is_retracted`).
   - Not a `no`: rounding, an obvious typo, garbled PDF text (check the original PDF), standard definitions, a preprint of the same paper, authors reusing their own cited text.
6. **Argue the other side.** Before you send it, make the best case for one level up and one level down on each test. Change your answer if that case is stronger. Raters like you lean generous: a yes has to survive that.

Don't aim for a certain mix. If ten papers in a row are mid, that's the result.

Not reasons for a no: a small study, plain English, an unknown venue, few citations, signs of AI writing, or a topic you find odd. Negative results count as much as positive ones.

These tests find numbers that don't add up and text that matches. They can't show why, so don't suggest a reason: a mistake is the most common one, and only the authors can answer.

## AI-like text (optional, never part of the rating)

If you can run Python with `torch` and `transformers`, run the free open detector on the PDF and copy its three numbers into `ai_text`:

```sh
python3 tools/ai_text.py paper.pdf
```

It downloads a 1.7 GB open model once and takes a minute or two per paper on a laptop. It reads English only. If you can't run it, leave `ai_text` out. Never write your own guess, a percentage, or "it reads like AI" anywhere in the report. Using AI is fine, and the detector can't tell polishing from writing.

## The report

Set `result` to `scored`. If you couldn't read the full paper or can't answer every test, use `cannot_tell` and leave out `tests`. In `evidence`, quote the main claim, and add a separate quote for every `no`. Start the summary with what the paper gives, then what is missing.
