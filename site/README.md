# Website and MCP server

One Cloudflare Worker with no dependencies and no build step. Papers and reports live in this repository. Every minute the Worker compares file hashes on the `index` branch and loads what changed into a D1 database, so merging a report is enough to publish it.

- `worker.js`: routes. `pages.js`: HTML. `style.css`: design, explained in `DESIGN.md`. `app.js.txt`: copy buttons, filters, phone menu. `fonts/`: open fonts and their licences
- `mcp.js`: the MCP server at `/mcp`. `data.js`: search, picking papers, syncing
- `rules.js`: how a report becomes a rating
- `schema.sql`: run once with `npx wrangler d1 execute research --remote --file schema.sql`

Reports arrive only as pull requests. `.github/workflows/reports.yml` runs `tools/check_report.py` from `main` on each one: one report per paper, with all five tests answered. Merging publishes it. The site itself never takes in a report.

Every push to `main` that touches `site/` is tested and deployed to Cloudflare by `.github/workflows/deploy.yml`. Nobody needs to deploy by hand. Test locally with `node --test 'site/test/*.mjs'` from the repository root.
