// What tools/check_report.py accepts, and how the website reads it.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const load = f => import('data:text/javascript,' + encodeURIComponent(readFileSync(new URL('../' + f, import.meta.url), 'utf8')))
const { CHECKS, rate, status, tier, TESTS } = await load('rules.js')
const root = new URL('../../', import.meta.url).pathname, id = JSON.parse(readFileSync(root + 'papers/2024.json', 'utf8'))[0].id
const base = { paper: id, check: 'data', result: 'clear', summary: 'Counts agree.', evidence: [], looked_at: 'All tables.', agent: 'none', date: '2026-12-26', picked: 'random' }
const tests = Object.fromEntries(TESTS.map(t => [t, { answer: 'yes', why: 'It says so.' }])), ev = [{ quote: 'a', where: 'Section 1' }]
const good = [base, { ...base, check: 'usefulness', result: 'scored', tests, evidence: ev }, { ...base, check: 'usefulness', result: 'cannot_tell' }, { ...base, result: 'question', evidence: ev }, { ...base, check: 'attribution', result: 'question', evidence: [{ ...ev[0], source_url: 'https://x.org', source_quote: 'a' }] }]
const bad = [{ ...base, result: 'question' }, { ...base, check: 'usefulness' }, { ...base, check: 'usefulness', result: 'scored', evidence: ev }, { ...base, tests }, { ...base, summary: 'This is plagiarism.' }, { ...base, check: 'attribution', result: 'question', evidence: ev }, { ...base, picked: 'best' }, { ...base, date: 'today' }, { ...base, extra: 1 }, { ...base, by: 'someone' }, { ...base, agent: 'Claude Opus' }, { ...base, date: '2026-02-30' }, { ...base, date: '20261226' }, { ...base, summary: 'a\u001b[2J' }, { ...base, summary: 'a\ud800' }, { ...base, agent: 'plagiarism finder' }, { ...base, evidence: Array(14).fill({ quote: 'ا'.repeat(1500), where: 'a' }) }, { ...base, summary: '' }, { ...base, check: 'usefulness', result: 'scored', evidence: ev, tests: { ...tests, new: { answer: 'maybe', why: 'It says so.' } } }, { ...base, check: 'usefulness', result: 'scored', evidence: ev, tests: { ...tests, new: { answer: 'no', why: 'It says so.' }, usable: { answer: 'no', why: 'It says so.' } } }, { ...base, evidence: [{ ...ev[0], source_url: 'javascript:1' }], result: 'question' }]
function python(r) {
  const d = mkdtempSync(join(tmpdir(), 'r-')); mkdirSync(join(d, id)); writeFileSync(join(d, id, `${r.check}.${r.agent}.json`), JSON.stringify(r))
  try { execFileSync('python3', [root + 'tools/check_report.py', d], { stdio: 'pipe' }); return true } catch { return false }
}
for (const [i, r] of good.entries()) test(`good ${i + 1}`, () => assert.ok(python(r)))
for (const [i, r] of bad.entries()) test(`bad ${i + 1}`, () => assert.ok(!python(r)))
const rep = (a, agent) => ({ result: 'scored', agent, tests: Object.fromEntries(TESTS.map((t, i) => [t, { answer: a[i] }])) }), Y = 'yes', P = 'partly', N = 'no'
test('tiers', () => assert.deepEqual([[Y, Y, Y], [Y, Y, P], [Y, Y, N], [P, P, P], [N, P, P], [N, N, Y], [N, N, N]].map(a => tier(rep(a))), ['banger', 'mid', 'mid', 'mid', 'mid', 'slop', 'slop']))
test('one report is the result', () => {
  assert.deepEqual([[], [rep([Y, Y, Y])], [rep([N, N, N])], [{ result: 'cannot_tell' }]].map(rate), ['open', 'banger', 'slop', 'cannot_tell'])
  assert.deepEqual([undefined, [{ result: 'question' }]].map(status), ['open', 'question'])
})
test('a pull request has to finish the paper, once', () => {
  const run = (base, files, ...args) => {
    const d = mkdtempSync(join(tmpdir(), 'r-')), put = (where, F) => { mkdirSync(join(d, where, id), { recursive: true }); for (const [c, m] of F) writeFileSync(join(d, where, id, `${c}.${m}.json`), JSON.stringify({ ...base0, check: c, agent: m, result: c === 'usefulness' ? 'cannot_tell' : 'clear' })) }
    mkdirSync(join(d, 'main')); if (base) put('main', base); put('mine', files)
    try { execFileSync('python3', [root + 'tools/check_report.py', join(d, 'mine'), ...(args.length ? args : ['--base', join(d, 'main')])], { stdio: 'pipe' }); return 'ok' } catch (e) { return String(e.stdout) }
  }, base0 = base, all = m => CHECKS.map(c => [c, m]), two = [['usefulness', 'a1'], ['data', 'a1']]
  assert.equal(run(null, all('a1')), 'ok')
  assert.match(run(null, two), /not finished, still needs attribution, ai-use/)
  assert.equal(run(two, two), 'ok')                                                     // older papers can stay as they are
  assert.equal(run(two, [...two, ['attribution', 'b2'], ['ai-use', 'b2']]), 'ok')        // and someone else can finish them
  assert.match(run(two, [...two, ['attribution', 'b2']]), /still needs ai-use/)
  assert.match(run(all('a1'), [...all('a1'), ['data', 'b2']]), /has 2 data reports/)
  assert.match(run(all('a1'), two), /not finished/)
  assert.match(run(null, [...two, ['attribution', 'b2'], ['ai-use', 'b2']]), /one agent/)
  assert.match(run(null, two, '--paper', id), /not finished/); assert.equal(run(null, all('a1'), '--paper', id), 'ok')
})
for (const f of ['worker.js', 'pages.js', 'data.js', 'mcp.js', 'sample.js', 'app.js.txt']) test(`${f} parses`, () => execFileSync(process.execPath, ['--check', '--input-type=module', '-'], { input: readFileSync(root + 'site/' + f), stdio: ['pipe', 'pipe', 'pipe'] }))
