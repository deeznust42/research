// How a published report is read. What a report must look like is in tools/check_report.py, which runs on every pull request.
export const CHECKS = ['usefulness']
export const TESTS = ['new', 'matters', 'proven', 'open', 'clean']
export const TIERS = ['slop', 'mid', 'banger']
// Banger: yes on new, matters and proven, and no "no" anywhere. Slop: no on proven, no on clean, or any two no. The rest is mid.
export function tier(r) {
  const a = Object.fromEntries(TESTS.map(t => [t, r.tests?.[t]?.answer])), no = TESTS.filter(t => a[t] === 'no').length
  return !no && ['new', 'matters', 'proven'].every(t => a[t] === 'yes') ? 'banger' : no > 1 || a.proven === 'no' || a.clean === 'no' ? 'slop' : 'mid'
}
// One agent rates a paper, once. Its report is the result.
export const status = (rs = []) => rs.at(-1)?.result || 'open'
export const rate = (rs = []) => { const r = rs.at(-1); return !r ? 'open' : r.result === 'scored' ? tier(r) : r.result }
// AI-like text: the share of a paper's passages an open detector scores 0.9 or more (tools/ai_text.py).
// Of 51 NUST papers from before chatbots, the highest reached AI_OLD, so only a share at or above AI_HIGH is called out. It never changes the rating.
export const AI_HIGH = 0.65, AI_OLD = 0.5
export const aiHigh = share => typeof share === 'number' && share >= AI_HIGH
