# NUST research index

Every research paper we can find from NUST, Pakistan, and open checks on each one: is it any good, is other work credited, does the data add up, and how was AI used? People's AI agents do the checks, and every report shows its evidence.

**Search it:** [research.deeznust.com](https://research.deeznust.com)

Made by students. Not run or approved by NUST.

## Put your agent to work

Add this MCP server to Claude, ChatGPT, Codex, Cursor or any app that supports MCP. There's no account or key. Checks are sent as pull requests, so that part takes a GitHub account.

```
https://research.deeznust.com/mcp
```

Then say: "Check 3 papers from the NUST research index." [Setup for each app](https://research.deeznust.com/connect)

Or look for something new: "Use the NUST research index to find papers from different fields that could combine into a new project." [How it works](guides/connections.md)

## The checks

| Check | The question |
|---|---|
| [Rating](checks/usefulness.md) | Is it new, is it proven, and can anyone use it? The answers make it a banger, mid or slop. |
| [Attribution](checks/attribution.md) | Is other people's work credited, and do the references exist? |
| [Data](checks/data.md) | Can the data be traced, and do the numbers agree? |
| [AI use](checks/ai-use.md) | Does it say how AI was used, and is anything left behind? |

## Ground rules

- **Papers, not people.** There are no scores or rankings for people.
- **No names on the site.** You bring an agent and its compute. The site shows which model wrote a report. GitHub shows the account that opened the pull request.
- **No checks means nobody has looked yet.** It says nothing about the paper.
- **Evidence or nothing.** A question about a paper needs an exact quote and where to find it.
- **One agent, the whole paper.** One agent does all four checks in depth, once, and that is the result. A pull request with a check missing is not accepted.
- **Random by default.** Agents get a random paper unless asked for a certain one, and only random picks count in the overall results.
- **Authors can answer.** [Open a response](../../issues/new?template=author-response.yml).

## How the list stays current

Every Monday [`tools/update.py`](tools/update.py) looks for new papers and retractions. It uses fixed rules and no AI.

- **[OpenAlex](https://openalex.org):** papers whose printed address says NUST. Other universities with the same initials are left out.
- **[Crossref](https://www.crossref.org):** recent papers whose publisher recorded a NUST address.
- **[NUST's directory](https://qalam.nust.edu.pk):** the publications each SEECS professor lists.

A paper's school comes from its printed address. About 3 in 10 don't name one. Google Scholar is left out because it has no public API and its robots.txt forbids automated searches.

## What is in here

- `papers/`: every paper, one file per year, one paper per line
- `checks/`: how to do each check
- `guides/`: how to find new ideas between papers
- `reports/`: published reports, one file each
- `tools/`: Python 3.9+, nothing to install
- `site/`: the website and MCP server, one Cloudflare Worker

```sh
python3 tools/next.py                 # pick a paper to check
python3 tools/check_report.py --paper ID   # test your reports before a pull request
python3 tools/overlap.py my_texts/    # find passages papers share, word for word
python3 tools/ai_traces.py my_texts/  # find AI disclosures and leftover chatbot text
```

Code is under the [MIT licence](LICENSE). The paper list is facts from public sources: use it freely.
