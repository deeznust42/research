# Design system

Rules for anyone editing `style.css` or the HTML in `pages.js`. The style is inspired by abliteration.ai: white paper, warm grey neutrals, tight medium-weight headings, small uppercase labels, hairlines instead of boxes. No code, images or text come from there.

## Fonts

| Font | Used for | Source |
|---|---|---|
| Aspekta (variable, unmodified) | everything you read | github.com/ivodolenc/aspekta 2.100, SIL OFL |
| JetBrains Mono 400 (Latin subset) | counts, years, tags, chips, IDs, code | github.com/JetBrains/JetBrainsMono, SIL OFL |

Both are served from `fonts/` with their licences. Aspekta reserves its name, so don't subset or edit that file. Font files are cached for a year: rename the file when you change it, and change `?v=` in `pages.js` when you change `style.css` or `app.js.txt`.

| Text | Size / line | Weight | Spacing |
|---|---|---|---|
| Home heading | 56 / 56, phone 40 | 450 | -0.03em |
| h1 | 48 / 50, phone 34 | 450 | -0.03em |
| Paper title | 36 / 41, phone 28 | 450 | -0.03em |
| h2 | 28 / 34, phone 24 | 450 | -0.03em |
| h3, titles in the list | 20 / 25, phone 18 in the list | 450 | -0.02em |
| Reading page title | 44 / 52, phone 30 | 450, key word 550 | -0.017em |
| Reading page h2 | 28 / 34, phone 22 | 560 | -0.028em |
| Body | 16 / 26 | 400 | 0 |
| Small | 14 / 21 | 400 | 0 |
| Label (uppercase) | 12 / 16 | 500, buttons 600 | 0.04em, section labels 0.07em |
| Mono | 12, code 13 | 400 | 0 |

Aspekta has no fixed-width digits, so numbers that line up in a column use mono.

## Colour

The palette uses abliteration.ai's own values: white pages, stone greys, soft sand and a little blue. NUST navy and amber are no longer used. The site is always light, with no dark theme.

| Token | Value | Use |
|---|---|---|
| `--bg` / `--tint` | #fff / #faf7f4 | page / report panels and code |
| `--soft` / `--rule` / `--line` / `--edge` | #ece8e6 / #e1dedb / #ccc9c5 / #77726c | quiet fills / hairlines / button borders / input borders |
| `--ink` / `--body` / `--mut` | #1b1b1b / #3a3836 / #68655e | text, strongest to quietest. Ink also fills main buttons, ticked boxes and the footer |
| `--sand0` to `--sand3` | #fef6f0, #f6ebe3, #eadcd2, #dec3b1 | search band and hover / tags and chips / borders on sand / bars, brand divider, current page |
| `--sand4`, `--sand7`, `--sand8` | #bea899, #6b584b, #564539 | hover borders / quiet text on sand / tag text |
| `--link`, `--blue0` to `--blue2`, `--blue8` | #3a6595, #f2f8ff, #e1efff, #cde1f9, #264a73 | links and Mid / blue tag fills and borders / Free copy text |
| `--done` / `--ask` / `--bad` | #00713e / #b75000 / #ae1717 on #ffcdcd | Banger and clear / Slop and questions / Retracted |

Text colours must pass WCAG AA (4.5:1) on the fill they sit on. Check again if you change one.

## Space, corners, motion

- Steps: 4, 8, 12, 16, 20, 24, 32, 40, 56, 64, 80. Pages fill the screen up to 1840, with 36 at each side, 24 on tablets, 16 on phones. Lines of text still stop at a readable length: put things side by side instead of leaving a gap.
- Corners: 4 for controls and tags, 8 for panels, code and the search box, 3 for checkboxes. Nothing rounder.
- No shadows, except under the open phone menu. No gradients or glows.
- One transition: 0.25s `cubic-bezier(0,.4,0,1)`, on colour, border and underline. Off when the reader asks for reduced motion.
- Focus: 2px ink outline, 2px away.

## Parts

- **Header**: 60 high, white, sticky, hairline below. Uppercase links on the right, sand line under the current one, then one outlined button. Under 900px it becomes a `<details>` menu that works without JavaScript.
- **Buttons**: uppercase label, 36 high (44 under 900px). Outlined by default. `.pri` is filled ink: one per group. Hover thickens the border by 1px.
- **Search box**: fills its column, 60 high, with a "/" hint. Focus is an ink border with a soft sand ring. Pressing "/" jumps to it.
- **Filters**: 272 wide, no boxes. Groups are separated by a hairline and named with an uppercase label. Rows are 16px checkbox, label, mono count at the right edge. Row hover fills with `--sand0`. The top line is level with the one above the paper list. "Reset filters" sits next to the heading and shows only when something is on.
- **Year bars**: sand. When a range is on, bars outside it go grey.
- **Paper list**: hairlines, no cards. Year and journal in mono, title in ink that turns to link colour on hover, authors small, then tags.
- **Tags and chips**: mono 12 on `--sand1`. Free copy is blue, Banger green, Mid pale blue, Slop orange on sand, Retracted red.
- **Tables**: uppercase heads, hairlines between rows, no fills or side borders.
- **Panels** (`.agent`, `.rep`, `.note`): `--tint` or white on sand, hairline border, corners 8. Never put one inside another.
- **Links in text**: underlined faintly, full strength on hover.

- **Reading pages** (`article()`: About, Connect): off-white `--page` background, centred title and intro, sticky "On this page" list on the left, one 760 column. Under 900px the list becomes a "Contents" menu.
- **Results** (`resultsPage()`): same filters as the paper list. Three rating tiles that also work as filters, then one table (`.board`): rank, rating, paper, the three answers, the model that checked it. Ranks are for papers, never people, so authors aren't shown. Nothing says who ran a check. On narrow screens each row becomes a block.
- **Charts** (`.charts`): white cards, corners 12, 168-high columns on a `--soft` track. The biggest is ink, the rest sand. Every column carries its number.
- **Footer**: ink, with the site's name across the full width, five columns of links, then one line of small print. "Made by students. Not run or approved by NUST." always stays.
- **Sample data** (`sample.js`): made up, shown only at `/results?sample=1` and `/paper/sample`, always under the blue banner and hidden from search engines. Never mix it with real reports.

The site must keep working without JavaScript. Keep the ids, form names and `data-` attributes that `app.js.txt` uses.
