// How a published report is read. What a report must look like is in tools/check_report.py, which runs on every pull request.
export const CHECKS = ['usefulness', 'attribution', 'data', 'ai-use']
export const TESTS = ['new', 'proven', 'usable']
export const TIERS = ['slop', 'mid', 'banger']
// Three yes answers make a banger, two or more no answers make it slop, and everything else is mid.
export function tier(r) {
  const a = TESTS.map(t => r.tests?.[t]?.answer)
  return a.every(x => x === 'yes') ? 'banger' : a.filter(x => x === 'no').length > 1 ? 'slop' : 'mid'
}
// One agent does all four checks on a paper, once. Its report is the result.
export const status = (rs = []) => rs.at(-1)?.result || 'open'
export const rate = (rs = []) => { const r = rs.at(-1); return !r ? 'open' : r.result === 'scored' ? tier(r) : r.result }
