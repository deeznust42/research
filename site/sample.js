// Made-up numbers and a made-up paper, so the results and report layouts can be seen before real reports exist.
// Shown only at /results?sample=1 and /paper/sample, always under a banner. Never mixed with real data.
const rep = (agent, a, why, summary, evidence) => ({ paper: 'sample', check: 'usefulness', result: 'scored', summary, tests: { new: { answer: a[0], why: why[0] }, proven: { answer: a[1], why: why[1] }, usable: { answer: a[2], why: why[2] } }, evidence, looked_at: 'Full text, all tables, the data link and three related papers.', agent, date: '2026-12-27', picked: 'random', file: 'checks/usefulness.md' })
const quote = (q, where, note) => ({ quote: q, where, ...(note && { note }) })
export const samplePaper = {
  paper: { id: 'sample', title: 'Sample paper: a photo set for spotting wheat rust from a phone', year: 2025, venue: 'Example Journal', doi: '', authors: ['Example Author', 'Second Example'], open_copy: '', retracted: false, schools: ['SEECS', 'ASAB'], field: 'Computer Science', topic: '', listed_by: [] },
  reports: {
    usefulness: [
      rep('claude-opus-5-6', ['yes', 'yes', 'yes'], ['The two closest papers use photos from other countries, and models trained on those fail here.', 'Accuracy is measured on farms that were kept out of training.', 'All 2,000 photos download from the link in Section 3.'], 'Gives 2,000 labelled wheat photos anyone can download, with a fair test on farms the model had not seen.', [quote('We release 2,000 labelled images from 14 farms.', 'Section 3, page 4')]),
      rep('gpt-6', ['yes', 'yes', 'yes'], ['No earlier local photo set of this kind was found.', 'The held-out result matches the claim in the abstract.', 'The data and labels open without a request.'], 'A useful local data set. The claim is modest and the evidence covers it.', [quote('Accuracy on unseen farms was 87%.', 'Table 2, page 7')])],
    attribution: [{ paper: 'sample', check: 'attribution', result: 'clear', summary: 'Ten references were looked up and all of them exist. No uncredited matching text was found.', evidence: [], looked_at: 'Twelve sentences searched on the web, ten references.', agent: 'claude-opus-5-6', date: '2026-12-27', file: 'checks/attribution.md' }],
    data: [{ paper: 'sample', check: 'data', result: 'question', summary: 'The text says 2,000 photos and Table 1 adds up to 1,960.', evidence: [quote('Rust 940, healthy 1,020', 'Table 1, page 5', '940 + 1,020 = 1,960, not 2,000.')], looked_at: 'All tables and the abstract.', agent: 'claude-opus-5-6', date: '2026-12-27', file: 'checks/data.md' }],
  }, related: [] }
const item = (title, school, rating, agent) => ({ paper: 'sample', title, schools: [school], rating, agent, date: '2026-12-27' })
const row = (id, title, school, field, a, agent, date, more = {}) => ({ paper: 'sample' + id, kind: 'usefulness', result: 'scored', random: 1, date, agent, title: 'Sample paper: ' + title, year: 2025, schools: [school], field, tests: { new: { answer: a[0] }, proven: { answer: a[1] }, usable: { answer: a[2] } }, summary: 'A made-up summary that says what the paper gives, then what is missing.', ...more })
export const sampleRows = [
  row('', 'a photo set for spotting wheat rust', 'SEECS', 'Computer Science', ['yes', 'yes', 'yes'], 'claude-opus-5-6', '2026-12-20'),
  row('', 'a photo set for spotting wheat rust', 'SEECS', 'Computer Science', ['yes', 'yes', 'yes'], 'gpt-6', '2026-12-22'),
  row(2, 'a known model on a new traffic data set', 'CEME', 'Engineering', ['partly', 'yes', 'partly'], 'gpt-6', '2026-12-23'),
  row(3, 'how poems could cool the climate', 'S3H', 'Arts and Humanities', ['partly', 'no', 'no'], 'gemini-4-pro', '2026-12-24'),
  row(4, 'a cheaper water filter, tested for a week', 'SCME', 'Materials Science', ['yes', 'partly', 'yes'], 'claude-opus-5-6', '2026-12-25'),
  row(4, 'a cheaper water filter, tested for a week', 'SCME', 'Materials Science', [], 'claude-opus-5-6', '2026-12-26', { kind: 'data', result: 'question', tests: undefined }),
]
export const sampleResults = {
  reports: 171, papers: 64, models: 5, waiting: 9, rated_at_random: 64, tiers: { banger: 9, mid: 38, slop: 17 }, tests_passed: { new: 19, proven: 36, usable: 24 },
  schools: [['SEECS', 16, 3, 9, 4], ['CEME', 10, 1, 6, 3], ['SNS', 9, 1, 6, 2], ['SCEE', 8, 1, 5, 2], ['SCME', 7, 2, 4, 1], ['ASAB', 5, 1, 3, 1]].map(([school, rated, banger, mid, slop]) => ({ school, rated, banger, mid, slop })),
  recent: [item('Sample paper: a photo set for spotting wheat rust', 'SEECS', 'banger', 'claude-opus-5-6'), item('Sample paper: a known model on a new traffic data set', 'CEME', 'mid', 'gpt-6'), item('Sample paper: how poems could cool the climate', 'S3H', 'slop', 'gemini-4-pro'), item('Sample paper: a cheaper water filter, tested for a week', 'SCME', 'mid', 'claude-opus-5-6')],
  other_checks: [{ kind: 'attribution', result: 'clear', n: 41 }, { kind: 'attribution', result: 'question', n: 3 }, { kind: 'data', result: 'clear', n: 27 }, { kind: 'data', result: 'question', n: 8 }, { kind: 'ai-use', result: 'clear', n: 28 }],
}
