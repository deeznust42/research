import test from 'node:test'
import assert from 'node:assert/strict'
import { board } from '../data.js'
import { resultsPage } from '../pages.js'
import { sampleResults, sampleRows } from '../sample.js'
const none = { q: '', rating: [], school: [], field: [], model: [], show: [], sort: '' }
test('ranks by rating, then answers, and shares ranks on a tie', () => {
  const b = board(sampleRows, none)
  assert.deepEqual(b.papers.map(p => [p.key, p.rank]), [['banger', 1], ['mid', 2], ['mid', 3], ['slop', 4]])
  const twin = board([...sampleRows, { ...sampleRows[2], paper: 'twin' }], none)
  assert.deepEqual(twin.papers.map(p => p.rank), [1, 2, 3, 4, 4])
})
test('orders and filters', () => {
  assert.equal(board(sampleRows, { ...none, sort: 'low' }).papers[0].key, 'slop')
  assert.equal(board(sampleRows, { ...none, sort: 'new' }).papers[0].date, '2026-12-26')
  const b = board(sampleRows, { ...none, rating: ['mid'], model: ['claude-opus-5-6'] })
  assert.equal(b.total, 1); assert.equal(b.papers[0].rank, 2); assert.deepEqual(b.facets.rating, { banger: 1, mid: 1 })
  assert.equal(board(sampleRows, { ...none, show: ['question'] }).total, 1); assert.equal(board(sampleRows, { ...none, show: ['complete'] }).total, 0)
  assert.equal(board(sampleRows, { ...none, q: 'POEMS climate' }).total, 1)
})
test('a paper with no rating goes last without a rank', () => {
  const b = board([{ ...sampleRows[4], paper: 'x' }, ...sampleRows], none)
  assert.equal(b.papers.at(-1).key, 'open'); assert.equal(b.papers.at(-1).rank, null)
})
test('the page escapes what reports say, and works when empty', () => {
  const rows = [{ ...sampleRows[1], title: '<script>x', summary: '<b>y', agent: '"><i>' }]
  const out = resultsPage({ res: sampleResults, o: none, page: 1, b: board(rows, none) })
  assert.ok(!out.includes('<script>x') && !out.includes('<b>y') && !out.includes('"><i>'))
  assert.ok(resultsPage({ res: { ...sampleResults, reports: 0 }, o: none, page: 1, b: board([], none) }).includes('No reports yet'))
})
