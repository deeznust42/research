import test from 'node:test'
import assert from 'node:assert/strict'
import { board } from '../data.js'
import { paperPage, resultsPage } from '../pages.js'
import { samplePaper, sampleResults, sampleRows } from '../sample.js'
const none = { q: '', rating: [], school: [], field: [], model: [], show: [], sort: '' }
test('ranks by rating, then answers, and shares ranks on a tie', () => {
  const b = board(sampleRows, none)
  assert.deepEqual(b.papers.map(p => [p.key, p.rank]), [['banger', 1], ['mid', 2], ['mid', 3], ['slop', 4], ['cannot_tell', null]])
  const twin = board([...sampleRows, { ...sampleRows[2], paper: 'twin' }], none)
  assert.deepEqual(twin.papers.map(p => p.rank), [1, 2, 3, 4, 4, null])
})
test('orders and filters', () => {
  assert.equal(board(sampleRows, { ...none, sort: 'low' }).papers[0].key, 'slop')
  assert.equal(board(sampleRows, { ...none, sort: 'new' }).papers[0].date, '2026-12-26')
  const b = board(sampleRows, { ...none, rating: ['mid'], model: ['claude-opus-5-6'] })
  assert.equal(b.total, 1); assert.equal(b.papers[0].rank, 3); assert.deepEqual(b.facets.rating, { banger: 1, mid: 1, cannot_tell: 1 })
  assert.equal(board(sampleRows, { ...none, show: ['ai'] }).total, 1); assert.equal(board(sampleRows, { ...none, show: ['random'] }).total, 5)
  assert.equal(board(sampleRows, { ...none, q: 'POEMS climate' }).total, 1)
})
test('a paper that could not be rated goes last without a rank', () => {
  const b = board(sampleRows, none)
  assert.equal(b.papers.at(-1).key, 'cannot_tell'); assert.equal(b.papers.at(-1).rank, null)
})
test('the page escapes what reports say, and works when empty', () => {
  const rows = [{ ...sampleRows[1], title: '<script>x', summary: '<b>y', agent: '"><i>' }]
  const out = resultsPage({ res: sampleResults, o: none, page: 1, b: board(rows, none) })
  assert.ok(!out.includes('<script>x') && !out.includes('<b>y') && !out.includes('"><i>'))
  assert.ok(out.includes('Mostly AI-like text'))
  assert.ok(resultsPage({ res: { ...sampleResults, reports: 0 }, o: none, page: 1, b: board([], none) }).includes('No reports yet'))
})
test('the paper page shows the five tests and the detector line', () => {
  const out = paperPage(samplePaper)
  for (const q of ['Is it new?', 'Does it matter to anyone?', 'Is it proven?', 'Can anyone get the data or code?', 'Do the numbers and references hold up?', 'AI-like text', 'Banger']) assert.ok(out.includes(q), q)
})
