import { CHECKS, TESTS, TIERS, rate, status, tier } from './rules.js'
export const SITE = 'https://research.deeznust.com'
export const REPO = 'https://github.com/deeznust42/research'
const RAW = 'https://raw.githubusercontent.com/deeznust42/research/'

export async function raw(path, ttl = 600) {
  const r = await fetch(RAW + path, { cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': ttl, '300-599': 0 } } })
  if (!r.ok) throw new Error(`GitHub answered ${r.status} for ${path}`)
  return r.text()
}

// ---- Keeping the database in step with the repository (runs every minute, normally does nothing) ----
const X = k => `json_extract(j.value, '$.${k}')`
const PUT = `INSERT INTO papers (id, title, authors, year, venue, schools, field, topic, free, retracted, raw)
  SELECT ${X('id')}, ${X('title')}, (SELECT coalesce(group_concat(a.value, ', '), '') FROM json_each(j.value, '$.authors') a), ${X('year')}, ${X('venue')},
    (SELECT ' ' || coalesce(group_concat(s.value, ' '), '') || ' ' FROM json_each(j.value, '$.schools') s), ${X('field')}, ${X('topic')}, ${X('open_copy')} <> '', ${X('retracted')}, j.value
  FROM json_each(?1) j WHERE true
  ON CONFLICT (id) DO UPDATE SET title = excluded.title, authors = excluded.authors, year = excluded.year, venue = excluded.venue, schools = excluded.schools, field = excluded.field, topic = excluded.topic, free = excluded.free, retracted = excluded.retracted, raw = excluded.raw WHERE excluded.raw <> papers.raw`
const PUT_REPORTS = `INSERT OR REPLACE INTO reports (part, paper, kind, model, result, score, random, date, raw)
  SELECT ?2, ${X('paper')}, ${X('check')}, ${X('agent')}, ${X('result')}, CASE WHEN ${X('result')} = 'scored' THEN (SELECT CASE WHEN sum(json_extract(t.value, '$.answer') = 'yes') = count(*) THEN 3 WHEN sum(json_extract(t.value, '$.answer') = 'no') > 1 THEN 1 ELSE 2 END FROM json_each(j.value, '$.tests') t) END, coalesce(${X('picked')}, 'chosen') = 'random', ${X('date')}, j.value FROM json_each(?1) j`

export async function sync(env) {
  const now = JSON.parse(await raw('index/files.json', 30)), had = Object.fromEntries((await env.DB.prepare('SELECT path, sha FROM files').all()).results.map(r => [r.path, r.sha]))
  const todo = Object.keys(now).filter(p => now[p] !== had[p]); let room = 3e6, did = 0
  for (const path of todo) {
    if (room <= 0) break
    const t = await raw('index/' + path, 0)
    // GitHub can serve an old copy for a few minutes. Skip it and try again on the next run.
    if ([...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16) !== now[path]) continue
    const rows = t.split('\n').slice(1, -2).map(l => l.replace(/,$/, '')).filter(Boolean), sql = []; room -= t.length
    if (path.startsWith('reports/')) sql.push(env.DB.prepare('DELETE FROM reports WHERE part = ?').bind(path))
    for (let i = 0; i < rows.length;) { const from = i; let size = 0; do size += rows[i++].length; while (i < rows.length && i - from < 700 && size + rows[i].length < 6e5); const c = `[${rows.slice(from, i).join(',')}]`; sql.push(path.startsWith('reports/') ? env.DB.prepare(PUT_REPORTS).bind(c, path) : env.DB.prepare(PUT).bind(c)) }
    if (path.startsWith('papers/')) { const y = path.match(/\d{4}/), ids = JSON.stringify(rows.map(l => JSON.parse(l).id)); sql.push(env.DB.prepare(`DELETE FROM papers WHERE ${y ? 'year = ' + y[0] : '(year IS NULL OR year < 1990)'} AND id NOT IN (SELECT value FROM json_each(?))`).bind(ids)) }
    sql.push(env.DB.prepare('INSERT OR REPLACE INTO files VALUES (?, ?)').bind(path, now[path])); await env.DB.batch(sql); did++
  }
  if (did || !await env.DB.prepare("SELECT 1 x FROM meta WHERE k = 'catalogue'").first()) await tally(env)
  return { changed: todo.length, loaded: did }
}
// One small row per paper, newest first. Filters and counts run on this in memory, so a visit doesn't scan the table.
async function tally(env) {
  const all = (await env.DB.prepare('SELECT n, schools, field, topic, year, free, retracted FROM papers ORDER BY year DESC, title').all()).results, v = Date.now(), since = new Date().getFullYear() - 2
  const c = { v, schools: [], fields: [], topics: [], n: [], y: [], s: [], f: [], t: [], x: [] }, seen = { schools: new Map(), fields: new Map(), topics: new Map() }
  const ix = (k, name) => { let i = seen[k].get(name); if (i === undefined) { seen[k].set(name, i = c[k].length); c[k].push(name) } return i }
  const s = { v, total: all.length, free: 0, retracted: 0, since, schools: {}, schoolsNew: {} }, T = {}
  for (const p of all) {
    c.n.push(p.n); c.y.push(p.year || 0); c.s.push(ix('schools', p.schools.trim())); c.f.push(ix('fields', p.field)); c.t.push(ix('topics', p.topic)); c.x.push(p.free + 2 * p.retracted)
    const fresh = p.year >= since; s.free += p.free; s.retracted += p.retracted
    for (const k of p.schools.trim().split(' ')) if (k) { s.schools[k] = (s.schools[k] || 0) + 1; if (fresh) s.schoolsNew[k] = (s.schoolsNew[k] || 0) + 1 }
    if (p.topic) { const t = T[p.topic] ||= [p.topic, p.field, 0, 0]; t[2]++; if (fresh) t[3]++ }
  }
  const t = Object.values(T); s.biggest = [...t].sort((a, b) => b[2] - a[2]).slice(0, 20); s.growing = t.filter(x => x[2] >= 40).sort((a, b) => b[3] / b[2] - a[3] / a[2]).slice(0, 20)
  const put = env.DB.prepare('INSERT OR REPLACE INTO meta VALUES (?, ?)'); await env.DB.batch([put.bind('catalogue', JSON.stringify(c)), put.bind('stats', JSON.stringify(s))])
}
const meta = async (env, k) => JSON.parse(await env.DB.prepare('SELECT v FROM meta WHERE k = ?').bind(k).first('v') || 'null')
export const stats = async env => await meta(env, 'stats') || { total: 0, free: 0, retracted: 0, schools: {} }
let kept
async function catalogue(env) {
  const { v } = await stats(env)
  if (kept && kept.v === v) return kept
  const c = await meta(env, 'catalogue') || { v, schools: [], fields: [], topics: [], n: [], y: [], s: [], f: [], t: [], x: [] }
  c.sets = c.schools.map(k => k.split(' ').filter(Boolean)); c.at = new Map(c.n.map((n, i) => [n, i])); return kept = c
}

// ---- Reading ----
const FILLER = new Set('a an and are about at been by can do does done find for from has have how in into is it me nust of on or paper papers publication publications published research show study studies that the their there this to using was were what which who with work'.split(' '))
export function words(q, max = 12) { const w = (String(q || '').normalize('NFKC').match(/[\p{L}\p{N}]+/gu) || []), k = w.filter(x => !FILLER.has(x.toLowerCase())); return (k.length ? k : w).slice(0, max) }
const DULL = new Set('advanced algorithm algorithms analysis approach based case comparative design development effect effects efficient enhanced evaluation framework high improved investigation method methods model modeling modelling new novel performance review some system systems techniques towards toward through under via application applications different ai artificial intelligence machine deep learning neural network networks convolutional cnn detection classification prediction optimization low cost smart intelligent hybrid efficiency optimized automated real time data assessment characterization synthesis properties'.split(' '))
const arr = v => (Array.isArray(v) ? v : [v]).filter(Boolean)
export async function search(env, o) {
  const c = await catalogue(env), ws = words(o.q), schools = arr(o.school), fields = arr(o.field), show = arr(o.show).filter(x => x !== 'all')
  const checked = new Map((await env.DB.prepare('SELECT p.n, avg(r.score) s FROM reports r JOIN papers p ON p.id = r.paper GROUP BY p.n').all()).results.map(r => [r.n, r.s ?? -1]))
  let order, loose = false
  if (ws.length) {
    const find = join => env.DB.prepare('SELECT rowid n FROM papers_fts WHERE papers_fts MATCH ? ORDER BY bm25(papers_fts, 10, 6, 2, 3) LIMIT 5000').bind(ws.map((x, i) => `"${x}"${i === ws.length - 1 && x.length > 2 ? '*' : ''}`).join(join)).all()
    let hits = (await find(' ')).results
    // Few papers have every word: add the closest ones after them.
    if (hits.length < 10 && ws.length > 1) { const got = new Set(hits.map(r => r.n)), more = (await find(' OR ')).results.filter(r => !got.has(r.n)).slice(0, 100); loose = more.length > 0; hits = [...hits, ...more] }
    order = hits.map(r => c.at.get(r.n)).filter(i => i !== undefined)
  }
  // Each group of filters is counted with the other groups applied, so a count says what you'd get by ticking it.
  const F = { schools: {}, fields: {}, years: {}, free: 0, checked: 0, retracted: 0 }, hit = [], up = (k, x) => { F[k][x] = (F[k][x] || 0) + 1 }
  const okS = c.sets.map(k => !schools.length || k.some(x => schools.includes(x))), okF = c.fields.map(f => !fields.length || fields.includes(f)), topic = o.topic ? c.topics.indexOf(o.topic) : null
  for (let j = 0, end = order ? order.length : c.n.length; j < end; j++) {
    const i = order ? order[j] : j; if (topic !== null && c.t[i] !== topic) continue
    const s = okS[c.s[i]], f = okF[c.f[i]], y = (!o.from || c.y[i] >= +o.from) && (!o.to || (c.y[i] && c.y[i] <= +o.to)), free = c.x[i] & 1, ret = c.x[i] & 2, chk = checked.has(c.n[i]), w = (free || !show.includes('free')) && (ret || !show.includes('retracted')) && (chk || !show.includes('checked'))
    if (f && y && w) for (const k of c.sets[c.s[i]]) up('schools', k)
    if (s && y && w && c.fields[c.f[i]]) up('fields', c.fields[c.f[i]])
    if (s && f && w && c.y[i]) up('years', c.y[i])
    if (s && f && y && w) { hit.push(i); if (free) F.free++; if (ret) F.retracted++; if (chk) F.checked++ }
  }
  if (o.sort === 'useful') hit.sort((a, b) => (checked.get(c.n[b]) ?? -2) - (checked.get(c.n[a]) ?? -2) || a - b)
  else if (order && o.sort === 'new') hit.sort((a, b) => a - b)
  const page = hit.slice(o.offset || 0, (o.offset || 0) + (o.limit || 25)).map(i => c.n[i])
  const got = page.length ? new Map((await env.DB.prepare('SELECT n, raw FROM papers WHERE n IN (SELECT value FROM json_each(?))').bind(JSON.stringify(page)).all()).results.map(r => [r.n, JSON.parse(r.raw)])) : new Map()
  const papers = page.map(n => got.get(n)).filter(Boolean)
  return { total: hit.length, papers, loose, facets: F, reports: await reportsFor(env, papers.map(p => p.id)) }
}
export async function reportsFor(env, ids) {
  if (!ids.length) return {}
  const out = {}; for (const r of (await env.DB.prepare(`SELECT paper, kind, raw FROM reports WHERE paper IN (SELECT value FROM json_each(?)) ORDER BY date`).bind(JSON.stringify(ids)).all()).results) ((out[r.paper] ||= {})[r.kind] ||= []).push(JSON.parse(r.raw))
  return out
}
export async function paper(env, id) {
  const r = await env.DB.prepare('SELECT raw FROM papers WHERE id = ?').bind(String(id)).first('raw')
  return r && { paper: JSON.parse(r), reports: (await reportsFor(env, [id]))[id] || {} }
}
// The rating of a paper. An open question about credit or numbers keeps it from being a banger.
export function rating(R = {}) {
  const tier = rate(R.usefulness), held = tier === 'banger' && ['attribution', 'data'].some(c => status(R[c]) === 'question')
  return { tier: held ? 'mid' : tier, held }
}

// ---- Handing out work. Finished reports come back as pull requests, never through the site ----
export async function next(env, o = {}) {
  // A check is open until it has a published report.
  const pick = async (extra, ...b) => env.DB.prepare(`SELECT p.raw, json_group_array(c.value) AS checks FROM papers p, json_each(?1) c WHERE ${extra} AND NOT EXISTS (SELECT 1 FROM reports WHERE paper = p.id AND kind = c.value) GROUP BY p.n ORDER BY random() LIMIT 1`).bind(JSON.stringify(CHECKS), ...b).first()
  let row, picked = 'random'
  if (o.paper) { row = await pick('p.id = ?2', o.paper); picked = 'chosen' }
  else {
    // A random paper keeps the overall numbers honest. About a third of the time, hand out one that was left unfinished.
    if (!o.school && !o.field && Math.random() < 0.34) { row = await pick('p.free = 1 AND p.id IN (SELECT paper FROM reports)'); if (row) picked = 'chosen' }
    if (!row) {
      // Draw a few hundred candidates first, so the counting stays cheap.
      const c = await catalogue(env), f = o.field ? c.fields.indexOf(o.field) : null, able = []
      for (let i = 0; i < c.n.length; i++) if (c.x[i] & 1 && (f === null || c.f[i] === f) && (!o.school || c.sets[c.s[i]].includes(o.school))) able.push(c.n[i])
      const some = Array.from({ length: Math.min(200, able.length) }, () => able[Math.floor(Math.random() * able.length)])
      row = await pick('p.n IN (SELECT value FROM json_each(?2))', JSON.stringify(some))
      if (o.school || o.field) picked = 'chosen'
    }
  }
  if (!row) return null
  const p = JSON.parse(row.raw), checks = JSON.parse(row.checks), instructions = {}
  await Promise.all(checks.map(async c => { instructions[c] = await raw(`main/checks/${c}.md`) }))
  return { paper: p, picked, checks, instructions, then: `Read the whole paper at open_copy. If you can't get the full text, ask for another paper and send nothing. Do every check in "checks" (${checks.join(', ')}) in depth. Yours is the only pass this paper gets, so try to prove yourself wrong before you write anything down. A check that finds nothing is still reported, as clear, and one you can't settle as cannot_tell. Then open one pull request on ${REPO} with one file per check, with picked set to "${picked}". The steps and the file format are in ${SITE}/llms.txt. A paper with a check missing is not accepted.` }
}
export async function results(env) {
  const [a, b, c, d] = await env.DB.batch([
    env.DB.prepare('SELECT count(*) reports, count(DISTINCT paper) papers, count(DISTINCT model) models FROM reports'),
    env.DB.prepare("SELECT r.raw, p.schools FROM reports r LEFT JOIN papers p ON p.id = r.paper WHERE r.kind = 'usefulness' AND r.result = 'scored' AND r.random = 1"),
    env.DB.prepare("SELECT kind, result, count(*) n FROM reports WHERE kind <> 'usefulness' GROUP BY 1, 2"),
    env.DB.prepare("SELECT r.raw, p.title, p.schools FROM reports r JOIN papers p ON p.id = r.paper WHERE r.kind = 'usefulness' AND r.result = 'scored' ORDER BY r.date DESC, r.rowid DESC LIMIT 8")])
  const by = {}, at = {}, S = {}, split = x => (x || '').trim().split(' ').filter(Boolean); for (const { raw, schools } of b.results) { const r = JSON.parse(raw); (by[r.paper] ||= []).push(r); at[r.paper] = split(schools) }
  const P = Object.entries(by), tiers = { banger: 0, mid: 0, slop: 0 }, tests = {}
  for (const [id, rs] of P) {
    const t = TIERS[Math.round(rs.reduce((x, r) => x + TIERS.indexOf(tier(r)), 0) / rs.length)]; tiers[t]++
    for (const k of at[id]) { const x = S[k] ||= { school: k, rated: 0, banger: 0, mid: 0, slop: 0 }; x.rated++; x[t]++ }
    for (const [k, q] of Object.entries(rs[0].tests)) if (q.answer === 'yes') tests[k] = (tests[k] || 0) + 1
  }
  const recent = d.results.map(x => { const r = JSON.parse(x.raw); return { paper: r.paper, title: x.title, schools: split(x.schools), rating: tier(r), agent: r.agent, date: r.date } })
  return { ...a.results[0], rated_at_random: P.length, tiers, tests_passed: tests, schools: Object.values(S).sort((x, y) => y.rated - x.rated), recent, other_checks: c.results }
}

// ---- The results table: every paper with a published report, ranked ----
export const RATINGS = ['banger', 'mid', 'slop', 'cannot_tell', 'open']
const POINTS = { yes: 2, partly: 1, no: 0 }
export async function reportRows(env) {
  const answer = t => `json_extract(r.raw, '$.tests.${t}.answer')`
  const got = (await env.DB.prepare(`SELECT r.paper, r.kind, r.model agent, r.result, r.random, r.date, json_extract(r.raw, '$.summary') summary, ${TESTS.map(t => `${answer(t)} t_${t}`).join(', ')}, p.title, p.year, p.schools, p.field FROM reports r JOIN papers p ON p.id = r.paper ORDER BY r.date, r.rowid`).all()).results
  return got.map(({ schools, ...r }) => ({ ...r, schools: schools.trim().split(' ').filter(Boolean), ...(r.result === 'scored' && { tests: Object.fromEntries(TESTS.map(t => [t, { answer: r['t_' + t] }])) }) }))
}
// Order: rating first, then how many of the three answers were yes or partly. Papers that tie share a rank.
export function board(rows, o = {}) {
  const at = new Map()
  rows.forEach((r, i) => { let p = at.get(r.paper); if (!p) at.set(r.paper, p = { id: r.paper, title: r.title, year: r.year, schools: r.schools, field: r.field, R: {}, models: new Set(), random: false }); (p.R[r.kind] ||= []).push(r); p.models.delete(r.agent); p.models.add(r.agent); if (r.random) p.random = true; if (!p.date || r.date >= p.date) { p.date = r.date; p.last = i } })
  const all = [...at.values()].map(p => {
    const key = rating(p.R).tier, r = (p.R.usefulness || []).filter(r => r.tests).at(-1)
    const answers = r ? Object.fromEntries(TESTS.map(t => [t, r.tests[t].answer])) : null, points = r ? TESTS.reduce((s, t) => s + POINTS[answers[t]], 0) : 0
    return { ...p, models: [...p.models].reverse(), key, answers, score: TIERS.includes(key) ? 100 * (TIERS.indexOf(key) + 1) + points : 0, summary: (p.R.usefulness || Object.values(p.R)[0]).at(-1).summary, question: CHECKS.some(c => status(p.R[c]) === 'question') }
  })
  const newest = (a, b) => b.last - a.last, best = (a, b) => b.score - a.score || RATINGS.indexOf(a.key) - RATINGS.indexOf(b.key) || newest(a, b)
  all.sort(best).forEach((p, i) => { p.rank = !p.score ? null : i && all[i - 1].score === p.score ? all[i - 1].rank : i + 1 })
  const ws = String(o.q || '').toLowerCase().split(/\s+/).filter(Boolean), has = (k, L) => !o[k]?.length || L.some(x => o[k].includes(x))
  const G = { rating: p => [p.key], school: p => p.schools, field: p => [p.field].filter(Boolean), model: p => p.models, show: p => [CHECKS.every(c => p.R[c]) && 'complete', p.question && 'question', p.random && 'random'].filter(Boolean) }
  const ok = (p, k) => k === 'show' ? (o.show || []).every(x => G.show(p).includes(x)) : has(k, G[k](p))
  const found = all.filter(p => ws.every(w => p.title.toLowerCase().includes(w))), facets = {}
  // As on the papers page, each group is counted with the other groups applied. "Show only" boxes narrow each other.
  for (const k in G) { facets[k] = {}; for (const p of found) if (Object.keys(G).every(j => (j === k && k !== 'show') || ok(p, j))) for (const x of G[k](p)) facets[k][x] = (facets[k][x] || 0) + 1 }
  const hit = found.filter(p => Object.keys(G).every(k => ok(p, k)))
  if (o.sort === 'new') hit.sort(newest)
  if (o.sort === 'low') hit.sort((a, b) => !a.score - !b.score || a.score - b.score || newest(a, b))
  return { total: hit.length, all: all.length, papers: hit.slice(o.offset || 0, (o.offset || 0) + (o.limit || 50)), facets }
}

// ---- Papers from other topics that might fit together with this one ----
export async function connections(env, o) {
  const seed = o.paper ? await env.DB.prepare('SELECT n, title, topic, raw FROM papers WHERE id = ?').bind(o.paper).first() : null
  if (o.paper && !seed) return null
  // Words like "deep learning" or "low cost" link almost anything, so they only count when nothing else is left.
  const all = [...new Set(words(`${o.about || ''} ${seed?.title || ''}`.toLowerCase(), 30).filter(w => w.length > 1))], some = all.filter(w => !DULL.has(w)), ws = (some.length ? some : all).slice(0, 12)
  if (!ws.length) return null
  const hits = (await env.DB.prepare('SELECT p.topic, p.free, p.raw FROM papers_fts JOIN papers p ON p.n = papers_fts.rowid WHERE papers_fts MATCH ?1 AND p.n <> ?2 AND p.retracted = 0 ORDER BY bm25(papers_fts, 10, 0, 0, 4) LIMIT 300').bind(ws.map(w => `"${w}"`).join(' OR '), seed?.n ?? -1).all()).results
  // Without a seed paper, the most common topic among the best hits counts as home.
  const top = {}; for (const h of hits.slice(0, 15)) if (h.topic) top[h.topic] = (top[h.topic] || 0) + 1
  const home = seed?.topic || Object.keys(top).sort((a, b) => top[b] - top[a])[0], seen = new Set(), far = []
  for (const h of hits) if (h.topic && h.topic !== home && !seen.has(h.topic)) { seen.add(h.topic); far.push(h) }
  const say = h => { const p = JSON.parse(h.raw); return { id: p.id, title: p.title, year: p.year, authors: p.authors, schools: p.schools, field: p.field, topic: p.topic, open_copy: p.open_copy, doi: p.doi } }
  return { ...(seed && { start: say(seed) }), ...(o.about && { about: o.about }), home_topic: home || '', same_topic: hits.filter(h => h.topic === home).slice(0, 6).map(say), other_topics: far.slice(0, 30).sort((a, b) => b.free - a.free).slice(0, 15).map(say), instructions: await raw('main/guides/connections.md') }
}

export const short = (p, r = {}) => ({ id: p.id, title: p.title, url: `${SITE}/paper/${p.id}`, authors: p.authors, year: p.year, venue: p.venue, schools: p.schools, field: p.field, topic: p.topic, open_copy: p.open_copy, retracted: p.retracted, rating: rating(r).tier === 'open' ? 'not rated' : rating(r).tier, checks: Object.fromEntries(CHECKS.filter(c => c !== 'usefulness').map(c => [c, status(r[c])])) })
// One home connection holds a whole IPv6 /64, so count that as one visitor.
export const who = req => { const ip = req.headers.get('cf-connecting-ip') || 'none'; if (!ip.includes(':')) return ip; const [a, b = ''] = ip.split('::'), L = a.split(':'), R = b.split(':').filter(Boolean); return [...L, ...Array(Math.max(0, 8 - L.length - R.length)).fill('0'), ...R].slice(0, 4).join(':') }
