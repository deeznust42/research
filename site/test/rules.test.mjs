// The website and tools/check_report.py must agree on what a good report is.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const load = f => import('data:text/javascript,' + encodeURIComponent(readFileSync(new URL('../' + f, import.meta.url), 'utf8')))
const { clean, problems, rate, tier, TESTS } = await load('rules.js')
const root = new URL('../../', import.meta.url).pathname, id = JSON.parse(readFileSync(root + 'papers/2024.json', 'utf8'))[0].id
const base = { paper: id, check: 'data', result: 'clear', summary: 'Counts agree.', evidence: [], looked_at: 'All tables.', agent: 'none', date: '2026-12-26', picked: 'random' }
const tests = Object.fromEntries(TESTS.map(t => [t, { answer: 'yes', why: 'It says so.' }])), ev = [{ quote: 'a', where: 'Section 1' }]
const good = [base, { ...base, check: 'usefulness', result: 'scored', tests, evidence: ev }, { ...base, check: 'usefulness', result: 'cannot_tell' }, { ...base, result: 'question', evidence: ev }, { ...base, check: 'attribution', result: 'question', evidence: [{ ...ev[0], source_url: 'https://x.org', source_quote: 'a' }] }]
const bad = [{ ...base, result: 'question' }, { ...base, check: 'usefulness' }, { ...base, check: 'usefulness', result: 'scored', evidence: ev }, { ...base, tests }, { ...base, summary: 'This is plagiarism.' }, { ...base, check: 'attribution', result: 'question', evidence: ev }, { ...base, picked: 'best' }, { ...base, date: 'today' }, { ...base, extra: 1 }, { ...base, by: 'someone' }, { ...base, agent: 'Claude Opus' }, { ...base, date: '2026-02-30' }, { ...base, date: '20261226' }, { ...base, summary: 'a\u001b[2J' }, { ...base, summary: 'a\ud800' }, { ...base, agent: 'plagiarism finder' }, { ...base, evidence: Array(14).fill({ quote: 'ا'.repeat(1500), where: 'a' }) }, { ...base, summary: '' }, { ...base, check: 'usefulness', result: 'scored', evidence: ev, tests: { ...tests, new: { answer: 'maybe', why: 'It says so.' } } }, { ...base, check: 'usefulness', result: 'scored', evidence: ev, tests: { ...tests, new: { answer: 'no', why: 'It says so.' }, usable: { answer: 'no', why: 'It says so.' } } }, { ...base, evidence: [{ ...ev[0], source_url: 'javascript:1' }], result: 'question' }]
function python(r) {
  const d = mkdtempSync(join(tmpdir(), 'r-')); mkdirSync(join(d, id)); writeFileSync(join(d, id, `${r.check}.${r.agent}.json`), JSON.stringify(r))
  try { execFileSync('python3', [root + 'tools/check_report.py', d], { stdio: 'pipe' }); return true } catch { return false }
}
for (const [i, r] of good.entries()) test(`good ${i + 1}`, () => { assert.deepEqual(problems(r), []); assert.ok(python(r)) })
for (const [i, r] of bad.entries()) test(`bad ${i + 1}`, () => { assert.ok(problems(r).length); assert.ok(!python(r)) })
const rep = (a, agent) => ({ result: 'scored', agent, tests: Object.fromEntries(TESTS.map((t, i) => [t, { answer: a[i] }])) }), Y = 'yes', P = 'partly', N = 'no'
test('tiers', () => assert.deepEqual([[Y, Y, Y], [Y, Y, P], [Y, Y, N], [P, P, P], [N, P, P], [N, N, Y], [N, N, N]].map(a => tier(rep(a))), ['banger', 'mid', 'mid', 'mid', 'mid', 'slop', 'slop']))
test('two model families settle a rating', () => {
  const a = rep([Y, Y, Y], 'claude-opus-5-6'), b = rep([Y, Y, Y], 'Claude Sonnet'), c = rep([Y, Y, Y], 'gpt-6'), d = rep([N, N, N], 'gpt-6')
  assert.deepEqual([[], [a], [a, b], [a, c], [a, d], [a, d, c]].map(x => rate(x).state), ['open', 'provisional', 'provisional', 'settled', 'differ', 'settled'])
})
test('names are dropped and models are written one way', () => {
  const r = clean({ ...base, by: 'someone', agent: ' Claude Opus 5.6 (Max)' })
  assert.equal(r.agent, 'claude-opus-5.6-max'); assert.ok(!('by' in r)); assert.deepEqual(problems(r), []); assert.equal(clean(null), null)
})
for (const f of ['worker.js', 'pages.js', 'data.js', 'mcp.js', 'sample.js', 'app.js.txt']) test(`${f} parses`, () => execFileSync(process.execPath, ['--check', '--input-type=module', '-'], { input: readFileSync(root + 'site/' + f), stdio: ['pipe', 'pipe', 'pipe'] }))
