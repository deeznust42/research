// What tools/check_report.py accepts, and how the website reads it.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const load = f => import('data:text/javascript,' + encodeURIComponent(readFileSync(new URL('../' + f, import.meta.url), 'utf8')))
const { rate, status, tier, TESTS } = await load('rules.js')
const root = new URL('../../', import.meta.url).pathname, id = JSON.parse(readFileSync(root + 'papers/2024.json', 'utf8'))[0].id
const tests = Object.fromEntries(TESTS.map(t => [t, { answer: 'yes', why: 'It says so.' }])), ev = [{ quote: 'a', where: 'Section 1' }], ai = { detector: 'desklib/ai-text-detector-academic-v1.01', passages: 24, share: 0.25 }
const base = { paper: id, check: 'usefulness', result: 'scored', summary: 'Gives a data set.', tests, evidence: ev, looked_at: 'All tables.', agent: 'none', date: '2026-12-26', picked: 'random' }
const set = (t, answer) => ({ ...tests, [t]: { answer, why: 'It says so.' } })
const good = [base, { ...base, result: 'cannot_tell', tests: undefined, evidence: [] }, { ...base, tests: set('open', 'na') }, { ...base, ai_text: ai }, { ...base, tests: set('clean', 'no'), evidence: [{ ...ev[0], source_url: 'https://x.org', source_quote: 'a' }] }]
const bad = [{ ...base, evidence: [] }, { ...base, tests: undefined }, { ...base, result: 'cannot_tell' }, { ...base, result: 'clear' }, { ...base, check: 'data', result: 'clear', tests: undefined }, { ...base, summary: 'This is plagiarism.' }, { ...base, picked: 'best' }, { ...base, date: 'today' }, { ...base, extra: 1 }, { ...base, by: 'someone' }, { ...base, agent: 'Claude Opus' }, { ...base, date: '2026-02-30' }, { ...base, date: '20261226' }, { ...base, summary: 'a\u001b[2J' }, { ...base, summary: 'a\ud800' }, { ...base, agent: 'plagiarism finder' }, { ...base, evidence: Array(14).fill({ quote: 'ا'.repeat(1500), where: 'a' }) }, { ...base, summary: '' },
  { ...base, tests: set('new', 'maybe') }, { ...base, tests: set('new', 'na') }, { ...base, tests: { ...set('new', 'no'), open: { answer: 'no', why: 'It says so.' } } }, { ...base, tests: Object.fromEntries(Object.entries(tests).slice(0, 3)) }, { ...base, tests: { ...tests, usable: tests.new } },
  { ...base, evidence: [{ ...ev[0], source_url: 'javascript:1', source_quote: 'a' }] }, { ...base, evidence: [{ ...ev[0], source_url: 'https://x.org' }] }, { ...base, ai_text: { ...ai, share: 1.2 } }, { ...base, ai_text: { ...ai, band: 'most' } }, { ...base, ai_text: { ...ai, passages: 2 } }, { ...base, ai_text: '62% AI' }]
function python(r) {
  const d = mkdtempSync(join(tmpdir(), 'r-')); mkdirSync(join(d, id)); writeFileSync(join(d, id, `${r.check}.${r.agent}.json`), JSON.stringify(r))
  try { execFileSync('python3', [root + 'tools/check_report.py', d], { stdio: 'pipe' }); return true } catch { return false }
}
for (const [i, r] of good.entries()) test(`good ${i + 1}`, () => assert.ok(python(r)))
for (const [i, r] of bad.entries()) test(`bad ${i + 1}`, () => assert.ok(!python(r)))
const rep = (a, agent) => ({ result: 'scored', agent, tests: Object.fromEntries(TESTS.map((t, i) => [t, { answer: a[i] }])) }), Y = 'yes', P = 'partly', N = 'no', A = 'na'
// new, matters, proven, open, clean
const CASES = [[[Y, Y, Y, Y, Y], 'banger'], [[Y, Y, Y, A, P], 'banger'], [[Y, Y, Y, P, P], 'banger'], [[Y, Y, Y, N, Y], 'mid'], [[Y, P, Y, Y, Y], 'mid'], [[P, P, P, A, P], 'mid'], [[N, Y, Y, Y, Y], 'mid'], [[Y, Y, N, Y, Y], 'slop'], [[Y, Y, Y, Y, N], 'slop'], [[N, N, Y, Y, Y], 'slop'], [[N, P, P, N, P], 'slop'], [[N, N, N, N, N], 'slop']]
test('tiers', () => assert.deepEqual(CASES.map(([a]) => tier(rep(a))), CASES.map(c => c[1])))
test('python and the site agree on every tier', () => {
  const out = execFileSync('python3', ['-c', `import sys, json; sys.path.insert(0, '${root}tools'); from common import tier; print(json.dumps([tier(r) for r in json.load(sys.stdin)]))`], { input: JSON.stringify(CASES.map(([a]) => rep(a))) })
  assert.deepEqual(JSON.parse(out), CASES.map(c => c[1]))
})
test('one report is the result', () => {
  assert.deepEqual([[], [rep([Y, Y, Y, Y, Y])], [rep([N, N, N, N, N])], [{ result: 'cannot_tell' }]].map(rate), ['open', 'banger', 'slop', 'cannot_tell'])
  assert.deepEqual([undefined, [{ result: 'scored' }]].map(status), ['open', 'scored'])
})
test('a paper gets one report', () => {
  const run = (files, ...args) => {
    const d = mkdtempSync(join(tmpdir(), 'r-')); mkdirSync(join(d, 'main')); mkdirSync(join(d, 'mine', id), { recursive: true })
    for (const [c, m] of files) writeFileSync(join(d, 'mine', id, `${c}.${m}.json`), JSON.stringify({ ...base, check: c, agent: m }))
    try { execFileSync('python3', [root + 'tools/check_report.py', join(d, 'mine'), ...(args.length ? args : ['--base', join(d, 'main')])], { stdio: 'pipe' }); return 'ok' } catch (e) { return String(e.stdout) }
  }
  assert.equal(run([['usefulness', 'a1']]), 'ok'); assert.equal(run([['usefulness', 'a1']], '--paper', id), 'ok')
  assert.match(run([['usefulness', 'a1'], ['usefulness', 'b2']]), /has 2 usefulness reports/)
  assert.match(run([['data', 'a1']]), /check must be/)
  assert.match(run([], '--paper', id), /not finished|no reports/)
})
for (const f of ['worker.js', 'pages.js', 'data.js', 'mcp.js', 'sample.js', 'app.js.txt']) test(`${f} parses`, () => execFileSync(process.execPath, ['--check', '--input-type=module', '-'], { input: readFileSync(root + 'site/' + f), stdio: ['pipe', 'pipe', 'pipe'] }))
