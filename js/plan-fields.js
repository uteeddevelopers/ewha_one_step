// 지도안의 각 항목을 글로 바꾸고 다시 읽는 규칙. 편집 화면, 미리보기, CSV가 함께 쓴다.
const lines = t => String(t ?? '').replace(/\r/g, '').split('\n').map(s => s.trim()).filter(Boolean)
const cells = (l, n) => { const a = l.split('|').map(s => s.trim()); while (a.length < n) a.push(''); return [...a.slice(0, n - 1), a.slice(n - 1).join(' | ')] }
const one = (key, label, help = '') => ({ key, label, help, get: p => p[key] || '', set: (p, t) => { p[key] = t.trim() } })
const many = (key, label, help = '한 줄에 하나씩 써요.') => ({ key, label, help, long: true, get: p => (p[key] || []).join('\n'), set: (p, t) => { p[key] = lines(t) } })
// 줄 순서로 예전 값을 이어받아 번호(id)와 화면에 없는 정보를 지킨다.
const rows = (key, label, cols, prefix, help) => ({
  key, label, long: true, help: help || `한 줄에 하나씩, ‘ | ’로 나눠 써요. ${cols.map(c => c[1]).join(' | ')}`,
  get: p => (p[key] || []).map(x => cols.map(c => String(x[c[0]] ?? '').replaceAll('|', '/').replaceAll('\n', ' ')).join(' | ')).join('\n'),
  set: (p, t) => {
    const old = p[key] || [], used = new Set(old.map(x => x.id))
    let n = 1
    p[key] = lines(t).map((l, i) => {
      const v = cells(l, cols.length), x = { ...(old[i] || {}) }
      cols.forEach((c, k) => { x[c[0]] = c[2] ? Number(v[k]) || 0 : v[k] })
      if (prefix && !x.id) { while (used.has(prefix + n)) n++; x.id = prefix + n; used.add(x.id) }
      return x
    })
  },
})
const nest = (a, b, label, long = true) => ({ key: a + '.' + b, label, help: '', long, get: p => { const v = p[a]?.[b]; return Array.isArray(v) ? v.join('\n') : v || '' }, set: (p, t) => { p[a] = { ...(p[a] || {}), [b]: ['in', 'out', 'outTerms'].includes(b) ? lines(t) : t.trim() } } })

export const FIELDS = [
  { ...one('semester', '권장 학기'), help: '1 또는 2', get: p => String(p.semester || ''), set: (p, t) => { p.semester = t.trim() === '2' ? 2 : 1 } },
  one('major', '대단원'), one('middle', '중단원'), one('minor', '소단원'), one('topic', '수업 주제'), one('period', '권장 차시'),
  { key: 'standards', label: '성취기준', help: '번호를 띄어쓰기로 나눠 써요. 교육부 고시에 있는 번호만 저장돼요.', get: p => (p.standards || []).map(s => `[${s}]`).join(' '), set: (p, t) => { p.standards = [...new Set(t.match(/9[가-힣]\d\d-\d\d/g) || [])] } },
  many('elements', '핵심 학습 요소'), many('prior', '사전 학습 내용'),
  rows('goals', '학습 목표', [['text', '목표']], 'g', '한 줄에 하나씩, 관찰할 수 있는 행동으로 써요.'),
  rows('concepts', '핵심 개념', [['term', '용어'], ['def', '정확한 뜻'], ['easy', '쉬운 설명'], ['example', '예'], ['nonExample', '예가 아닌 것']], 'c'),
  many('relations', '개념의 관계와 원리'),
  rows('activities', '단계별 학습 활동', [['stage', '단계(1~4)', true], ['min', '분', true], ['title', '활동'], ['text', '내용']]),
  rows('questions', '교사 발문과 예상 응답', [['ask', '발문'], ['expect', '예상 응답']]),
  rows('misconceptions', '예상 오개념과 교정', [['wrong', '학생의 생각'], ['why', '까닭'], ['fix', '교정 방법'], ['fb', '학생에게 보일 말']], 'x'),
  nest('visual', 'guide', '시각 자료 지침'), many('reallife', '실생활 사례'),
  nest('support', 'basic', '기초 학생 지원'), nest('support', 'core', '기본 학생 지원'), nest('support', 'advanced', '심화 학생 지원'), nest('support', 'notes', '느린 학습자 지원'),
  nest('scope', 'in', '출제 범위'), nest('scope', 'out', '제외 범위'), nest('scope', 'outTerms', '문항에 나오면 안 되는 말'),
  one('source', '출처'),
]
// 줄로 쓸 때 빠질 수 있는 연결(목표, 개념)을 채워 문항을 만들 수 있게 한다.
export function repair(p) {
  p.goals = (p.goals || []).filter(g => g.text); if (!p.goals.length) p.goals = [{ id: 'g1', text: '핵심 개념의 뜻을 말할 수 있다.' }]
  p.concepts = (p.concepts || []).filter(c => c.term && (c.easy || c.def)).map(c => ({ ...c, easy: c.easy || c.def, def: c.def || c.easy, goal: p.goals.some(g => g.id === c.goal) ? c.goal : p.goals[0].id }))
  const has = id => p.concepts.some(c => c.id === id), first = p.concepts[0]?.id
  p.misconceptions = (p.misconceptions || []).map(x => ({ ...x, c: has(x.c) ? x.c : first }))
  p.items = (p.items || []).filter(x => x && x.q).map(x => ({ ...x, c: has(x.c) ? x.c : first, goal: p.goals.some(g => g.id === x.goal) ? x.goal : p.goals[0].id }))
  p.visual = { guide: '', figs: {}, ...(p.visual || {}) }; p.texts = p.texts || {}; p.support = p.support || {}; p.scope = { in: [], out: [], outTerms: [], ...(p.scope || {}) }
  p.grade = 1; p.standards = p.standards || []
  return p
}
// 지도안에 비어 있는 항목
export const missing = p => FIELDS.filter(f => !f.get(p).trim() && f.key !== 'scope.outTerms').map(f => f.label).concat(p.items?.length ? [] : ['평가 문항'])
export const problem = p => !p.topic?.trim() ? '수업 주제를 써 주세요.' : !['kor', 'eng', 'math'].includes(p.subject) ? '교과를 골라 주세요.' : (p.concepts || []).filter(c => c.term && (c.easy || c.def)).length < 2 ? '핵심 개념을 두 개 이상 써 주세요. 용어와 쉬운 설명이 필요해요.' : new Set(p.concepts.map(c => c.term)).size !== p.concepts.length ? '같은 용어가 두 번 있어요.' : ''

/* ---------- CSV ---------- */
const SUB = { kor: '국어', eng: '영어', math: '수학' }
const quote = v => { let s = String(v ?? ''); if (/^[=+@\t]/.test(s)) s = "'" + s; return '"' + s.replaceAll('"', '""') + '"' }
export function toCSV(plans) {
  const head = ['번호', '교과', ...FIELDS.map(f => f.label), '검토 상태', '원본(고치지 마세요)']
  return '\ufeff' + [head, ...plans.map(p => [p.id, SUB[p.subject], ...FIELDS.map(f => f.get(p)), p.status, JSON.stringify(p)])].map(r => r.map(quote).join(',')).join('\r\n')
}
export function parseCSV(text) {
  const out = []; let row = [], cell = '', q = false
  const t = text.replace(/^\ufeff/, '')
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++ } else q = false } else cell += c }
    else if (c === '"') q = true
    else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some(Boolean)) out.push(row); row = [] }
    else cell += c
  }
  row.push(cell); if (row.some(Boolean)) out.push(row)
  return out
}
export function fromCSV(text) {
  const [head, ...body] = parseCSV(text)
  if (!head?.includes('수업 주제') || !head.includes('교과')) throw Error('형식이 달라요.')
  const at = name => head.indexOf(name), un = v => /^'[=+@\t]/.test(v || '') ? v.slice(1) : v || ''
  return body.map(r => {
    let p = {}
    try { p = JSON.parse(un(r[at('원본(고치지 마세요)')]) || '{}') } catch { /* 원본 칸이 없거나 잘린 줄은 다른 칸으로 채운다 */ }
    p.id = un(r[at('번호')]) || p.id || ''
    p.subject = Object.keys(SUB).find(k => SUB[k] === un(r[at('교과')]).trim()) || p.subject
    for (const f of FIELDS) { const k = at(f.label); if (k < 0) continue; const v = un(r[k]); if (v.replace(/\r\n/g, '\n') !== f.get(p)) f.set(p, v) }
    return repair(p)
  })
}
