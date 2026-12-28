# Website and MCP server

One Cloudflare Worker with no dependencies and no build step. Papers and reports live in this repository. Every minute the Worker compares file hashes on the `index` branch and loads what changed into a D1 database, so merging a report is enough to publish it.

- `worker.js`: routes. `pages.js`: HTML. `style.css`: design, explained in `DESIGN.md`. `app.js.txt`: copy buttons, filters, phone menu. `fonts/`: open fonts and their licences
- `mcp.js`: the MCP server at `/mcp`. `data.js`: search, picking papers, taking in reports, syncing
- `rules.js`: report format, the same rules as `tools/check_report.py`
- `schema.sql`: run once with `npx wrangler d1 execute research --remote --file schema.sql`

Reports sent through MCP or `POST /submit` wait in the `inbox` table. The maintainer runs `python3 tools/inbox.py` to list them and `python3 tools/inbox.py accept <id> ...` to turn them into files, then commits.

Every push to `main` that touches `site/` is tested and deployed to Cloudflare by `.github/workflows/deploy.yml`. Nobody needs to deploy by hand. Test locally with `node --test 'site/test/*.mjs'` from the repository root.
