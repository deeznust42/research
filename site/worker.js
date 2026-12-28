import css from './style.css'
import js from './app.js.txt'
import aspekta from './fonts/aspekta-2.100.woff2'
import mono from './fonts/jetbrains-mono-latin.woff2'
import aspektaLicence from './fonts/aspekta-OFL.txt'
import monoLicence from './fonts/jetbrains-mono-OFL.txt'
import { SCHOOLS } from './schools.js'
import { CHECKS } from './rules.js'
import { mcp } from './mcp.js'
import { RATINGS, board, reportRows, who, short, connections, next, paper, raw, results, search, stats, submit, sync } from './data.js'
import * as page from './pages.js'
import { samplePaper, sampleResults, sampleRows } from './sample.js'

const SAFE = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY', 'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; form-action 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'" }
const html = (b, status = 200) => new Response(b, { status, headers: { ...SAFE, 'content-type': 'text/html; charset=utf-8', 'cache-control': status === 200 ? 'public, max-age=60' : 'no-store' } })
const file = (b, type, age = 300) => new Response(b, { headers: { ...SAFE, 'access-control-allow-origin': '*', 'content-type': type + '; charset=utf-8', 'cache-control': `public, max-age=${age}` } })
// A font file never changes under its name. Rename it when it does.
const FONTS = { '/fonts/aspekta-2.100.woff2': aspekta, '/fonts/jetbrains-mono-latin.woff2': mono }
const font = b => new Response(b, { headers: { ...SAFE, 'access-control-allow-origin': '*', 'content-type': 'font/woff2', 'cache-control': 'public, max-age=31536000, immutable' } })
const json = (o, status = 200) => new Response(JSON.stringify(o, null, 2), { status, headers: { ...SAFE, 'access-control-allow-origin': '*', 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })

async function route(req, env, url) {
  const path = url.pathname, g = k => (url.searchParams.get(k) || '').trim().slice(0, 200), ip = who(req)
  if (path === '/mcp') return mcp(req, env)
  if (path === '/submit' && req.method === 'POST') {
    if (!(await env.WRITES.limit({ key: ip })).success) return json({ ok: false, problems: ['too many reports from this address, wait a minute'] }, 429)
    const t = await req.text(); if (t.length > 60000) return json({ ok: false, problems: ['keep the report under 40 KB'] }, 413)
    let r; try { r = JSON.parse(t) } catch { return json({ ok: false, problems: ['not valid JSON'] }, 400) }
    const out = await submit(env, r, ip); return json(out, out.ok ? 200 : 400)
  }
  if (!['GET', 'HEAD'].includes(req.method)) return json({ error: 'Not allowed' }, 405)
  if (path === '/style.css') return file(css, 'text/css')
  if (path === '/app.js') return file(js, 'text/javascript')
  if (Object.hasOwn(FONTS, path)) return font(FONTS[path])
  if (path === '/fonts/aspekta-OFL.txt') return file(aspektaLicence, 'text/plain')
  if (path === '/fonts/jetbrains-mono-OFL.txt') return file(monoLicence, 'text/plain')
  if (path === '/llms.txt') return file(await raw('main/AGENTS.md'), 'text/plain')
  if (path === '/robots.txt') return file('User-agent: *\nAllow: /\nDisallow: /search\nDisallow: /next\nDisallow: /connections\n', 'text/plain')
  if (path === '/connect') return html(page.connect())
  if (path === '/about') return html(page.about())
  if (path === '/browse') return html(page.browse({ stats: await stats(env) }))
  const many = (k, ok = () => true) => [...new Set(url.searchParams.getAll(k).map(x => x.trim().slice(0, 100)))].filter(x => x && ok(x)).slice(0, 30)
  if (path === '/results') {
    const sample = !!g('sample'), n = Math.min(Math.max(parseInt(g('page')) || 1, 1), 2000)
    const o = { sample: sample ? '1' : '', q: g('q'), rating: many('rating', x => RATINGS.includes(x)), school: many('school', x => SCHOOLS[x]), field: many('field'), model: many('model'), show: many('show', x => ['settled', 'question', 'random'].includes(x)), sort: ['new', 'low'].includes(g('sort')) ? g('sort') : '' }
    const [res, rows] = sample ? [sampleResults, sampleRows] : await Promise.all([results(env), reportRows(env)])
    return html(page.resultsPage({ o, page: n, sample, res, b: board(rows, { ...o, limit: 50, offset: (n - 1) * 50 }) }))
  }
  if (path === '/paper/sample') return html(page.paperPage({ ...samplePaper, sample: true }))
  if (path === '/next') {
    if (!(await env.READS.limit({ key: ip })).success) return json({ error: 'Too many requests. Wait a minute.' }, 429)
    const odd = [...url.searchParams.keys()].filter(k => !['check', 'school', 'field', 'paper', 'by', 'agent'].includes(k)); if (odd.length) return json({ error: `Unknown: ${odd.join(', ')}. Use check, school, field, paper and agent.` }, 400)
    const c = g('check'), s = g('school').toUpperCase()
    if (c && !CHECKS.includes(c)) return json({ error: 'check must be one of ' + CHECKS.join(', ') }, 400)
    if (s && !SCHOOLS[s]) return json({ error: 'school must be one of ' + Object.keys(SCHOOLS).join(', ') }, 400)
    const r = await next(env, { checks: c ? [c] : [], school: s, field: g('field'), paper: g('paper'), agent: g('agent') })
    return r ? json({ ...r, send_reports_to: url.origin + '/submit', report_format: url.origin + '/llms.txt' }) : json({ error: 'Nothing open matches' }, 404)
  }
  if (path === '/connections') {
    if (!(await env.READS.limit({ key: ip })).success) return json({ error: 'Too many requests. Wait a minute.' }, 429)
    const r = await connections(env, { paper: g('paper'), about: g('about') })
    return r ? json(r) : json({ error: 'Give paper (an id from this index) or about (a few key words)' }, 400)
  }
  if (path === '/' || path === '/search') {
    const year = k => /^\d{4}$/.test(g(k)) ? g(k) : ''
    const o = { q: g('q'), school: many('school', x => SCHOOLS[x]), field: many('field'), topic: g('topic'), from: year('from'), to: year('to'), show: many('show', x => ['free', 'checked', 'retracted'].includes(x)), sort: ['new', 'useful'].includes(g('sort')) ? g('sort') : '' }
    const n = Math.min(Math.max(parseInt(g('page')) || 1, 1), 2000), [s, r] = await Promise.all([stats(env), search(env, { ...o, limit: 25, offset: (n - 1) * 25 })])
    if (g('format') === 'json') return json({ total: r.total, ...(r.loose && { note: 'Few papers have all of these words, so the closest ones are included.' }), page: n, results: r.papers.map(p => short(p, r.reports[p.id])) })
    return html(page.papersPage({ o, r, stats: s, page: n, home: path === '/' }))
  }
  const m = path.match(/^\/paper\/([A-Za-z0-9]{1,60})$/)
  if (m) {
    const r = await paper(env, m[1])
    if (r) return html(page.paperPage({ ...r, related: r.paper.topic ? (await search(env, { topic: r.paper.topic, limit: 6 })).papers.filter(p => p.id !== r.paper.id).slice(0, 5) : [] }))
  }
  return html(page.missing(), 404)
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url)
    try { return await route(req, env, url) } catch (e) { console.error(url.pathname, e.stack); return req.headers.get('accept')?.includes('text/html') ? html(page.broken(), 500) : json({ error: 'Something went wrong. Try again in a minute.' }, 500) }
  },
  async scheduled(_, env) { const r = await sync(env); if (r.changed) console.log(JSON.stringify(r)) },
}
