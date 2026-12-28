// What a report must look like. Keep in step with tools/check_report.py, which has the last word before a merge.
export const CHECKS = ['usefulness', 'attribution', 'data', 'ai-use']
export const TESTS = ['new', 'proven', 'usable']
export const TIERS = ['slop', 'mid', 'banger']
const NEED = ['paper', 'check', 'result', 'summary', 'evidence', 'looked_at', 'agent', 'date']
const BAD = /\b(fraud\w*|fak(?:e|ed|ing|ery)|fabricat\w*|falsif\w*|plagiar\w*|st(?:ole|olen|eal\w*)|theft|misconduct|dishonest\w*|cheat\w*|liar|lying|slop|scam\w*)\b/i
// Three yes answers make a banger, two or more no answers make it slop, and everything else is mid.
export function tier(r) {
  const a = TESTS.map(t => r.tests?.[t]?.answer)
  return a.every(x => x === 'yes') ? 'banger' : a.filter(x => x === 'no').length > 1 ? 'slop' : 'mid'
}
// Two different models have to agree. The first three letters of the model name tell families apart: cla, gpt, gem.
export const family = agent => String(agent || '').toLowerCase().slice(0, 3)
export function rate(rs = []) {
  if (!rs.length) return { state: 'open' }
  const by = {}; for (const r of rs) (by[r.result === 'scored' ? tier(r) : r.result] ||= new Set()).add(family(r.agent))
  const kinds = Object.keys(by), sure = kinds.find(k => by[k].size > 1)
  return sure ? { state: 'settled', tier: sure } : kinds.length === 1 ? { state: 'provisional', tier: kinds[0] } : { state: 'differ' }
}
// Reports are anonymous. The model is the only thing kept about who made one, always written the same way.
const MODEL = /^[a-z0-9](?:[a-z0-9.-]{0,58}[a-z0-9])?$/
export const model = s => String(s ?? '').toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^[-.]+/, '').slice(0, 60).replace(/[-.]+$/, '')
// Older instructions asked for a name in "by". Drop it, so it is never stored.
export function clean(r) { if (!obj(r)) return r; const { by, ...rest } = r; return typeof r.agent === 'string' ? { ...rest, agent: model(r.agent) } : rest }
const text = v => typeof v === 'string' && v.trim() !== '', obj = v => v !== null && typeof v === 'object' && !Array.isArray(v)

// Control characters, half characters and direction marks could garble a terminal or hide text.
const ODD = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]|\p{Surrogate}/u
const odd = v => typeof v === 'string' ? ODD.test(v) : v !== null && typeof v === 'object' && Object.entries(v).some(([k, x]) => ODD.test(k) || odd(x))
const day = d => /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d)
export const words = s => s.match(BAD)?.[0]

export function problems(r) {
  if (!obj(r)) return ['the report must be a JSON object']
  const p = [], keys = Object.keys(r)
  const all = JSON.stringify(r, null, 2)
  if (new TextEncoder().encode(all).length > 38000) return ['keep the report under 38 KB']
  if (odd(r)) return ['remove control characters and broken characters']
  const lost = NEED.filter(k => !keys.includes(k)), extra = keys.filter(k => ![...NEED, 'tests', 'picked'].includes(k))
  if (lost.length) return ['missing: ' + lost.join(', ')]
  if (extra.length) return ['remove: ' + extra.join(', ')]
  for (const k of keys) if (k !== 'evidence' && k !== 'tests' && !text(r[k])) p.push(k + ' must be text and not empty')
  if (p.length) return p
  if (!/^[A-Za-z0-9]{1,60}$/.test(r.paper)) p.push('paper must be an id from this index')
  if (!CHECKS.includes(r.check)) p.push('check must be one of ' + CHECKS.join(', '))
  const use = r.check === 'usefulness', ok = use ? ['scored', 'cannot_tell'] : ['clear', 'question', 'cannot_tell']
  if (!ok.includes(r.result)) p.push('result must be ' + ok.join(' or '))
  if (!['random', 'chosen'].includes(r.picked ?? 'random')) p.push('picked must be random or chosen')
  if (r.summary.length > 600) p.push('keep the summary under 600 characters')
  if (!MODEL.test(r.agent)) p.push('agent must be your model name, such as claude-opus-5-6: small letters, numbers, dots and hyphens, up to 60')
  if (!day(r.date)) p.push('date must look like 2026-12-26')
  const own = [r.summary, r.looked_at, r.agent]
  if (use && r.result === 'scored') {
    const t = r.tests
    if (!obj(t) || Object.keys(t).sort().join() !== [...TESTS].sort().join() || Object.values(t).some(x => !obj(x) || Object.keys(x).sort().join() !== 'answer,why' || !['yes', 'partly', 'no'].includes(x.answer) || !text(x.why) || x.why.length < 5 || x.why.length > 400)) p.push(`tests needs ${TESTS.join(', ')}, each with answer (yes, partly or no) and why (one sentence)`)
    else { own.push(...Object.values(t).map(x => x.why)); if (Array.isArray(r.evidence) && r.evidence.length < Object.values(t).filter(x => x.answer === 'no').length) p.push('every no needs its own quote in evidence') }
  } else if (r.tests !== undefined) p.push('only a scored usefulness report has tests')
  if (!Array.isArray(r.evidence) || r.evidence.length > 20) return [...p, 'evidence must be a list of at most 20 items']
  if (['question', 'scored'].includes(r.result) && !r.evidence.length) p.push(`a ${r.result} report needs evidence`)
  r.evidence.forEach((e, i) => {
    const n = `evidence ${i + 1}`
    if (!obj(e) || !text(e.quote) || !text(e.where) || Object.entries(e).some(([k, v]) => !['quote', 'where', 'source_url', 'source_quote', 'note'].includes(k) || typeof v !== 'string')) return p.push(`${n} needs quote and where, and may have source_url, source_quote and note`)
    if (Math.max(e.quote.length, (e.source_quote || '').length) > 1500) p.push(`${n}: keep quotes under 1,500 characters`)
    if (e.source_url && !/^https?:\/\//.test(e.source_url)) p.push(`${n}: source_url must be a web link`)
    if (r.check === 'attribution' && r.result === 'question' && !(e.source_url && e.source_quote)) p.push(`${n}: attribution needs source_url and source_quote`)
    own.push(e.note || '', e.where)
  })
  const b = own.join(' ').match(BAD)
  if (b) p.push(`describe what the paper shows, without the word "${b[0]}"`)
  return p
}
