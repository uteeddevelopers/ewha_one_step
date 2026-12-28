// 지도안 → 문항. 지도안의 구조화된 자료(개념, 오개념, 문항, 생성 규칙)만으로 만든다. 화면에 의존하지 않는다.
import { gensFor, makeFrom, rng, GENS } from './generators.js'
import { reviewItem, similar } from './review.js'

export const LEVELS = { basic: '기초', core: '기본', adv: '심화' }
export const TYPES = { choice: '고르기', ox: '맞아요·아니에요', short: '짧게 쓰기', order: '순서 맞추기', essay: '문장으로 쓰기' }
export const SUBJECTS = { kor: '국어', eng: '영어', math: '수학', etc: '올린 지도안' }

/* ---------- 지원 설정 ---------- */
export const FLAGS = {
  easy: '쉬운 낱말로 묻기', short: '한 줄에 한 문장', one: '한 번에 한 문제', fig: '그림과 표', hint: '단계별 힌트', read: '읽어 주기',
  repeat: '틀린 문제 다시 풀기', praise: '맞히면 바로 격려', fix: '틀린 까닭 알려 주기', rest: '쉬기',
}
export const preset = level => ({ easy: level === 'basic', short: level === 'basic', one: true, fig: true, hint: true, read: true, repeat: level !== 'adv', praise: true, fix: true, rest: true, choices: level === 'basic' ? 3 : 4 })
const packOpts = o => [Object.keys(FLAGS).reduce((n, k, i) => n | (o[k] ? 1 << i : 0), 0), o.choices]
const unpackOpts = ([bits, choices]) => ({ ...Object.fromEntries(Object.keys(FLAGS).map((k, i) => [k, !!(bits >> i & 1)])), choices: Math.min(4, Math.max(2, choices | 0)) })

/* ---------- 지도안에서 문항 뽑기 ---------- */
const key = s => String(s).normalize('NFKC').replace(/\s/g, '')
// 받침에 맞는 조사. 한글이 아니면 둘 다 적는다.
export const josa = (w, a, b) => { const n = String(w).replace(/[)\]’”]+$/, '').charCodeAt(String(w).replace(/[)\]’”]+$/, '').length - 1) - 0xAC00; return n >= 0 && n < 11172 ? (n % 28 ? a : b) : `${a}(${b})` }
const mask = (s, term) => String(s).split(term).join('____')
const concept = (plan, id) => plan.concepts.find(c => c.id === id) || plan.concepts[0]

function fromFact(plan, c, n) {
  const f = c.facts?.[n]
  if (!f) return null
  const x = plan.misconceptions?.find(m => m.id === f.m)
  return { type: 'ox', stage: f.ok ? 2 : 4, level: 'basic', goal: c.goal, c: c.id, q: f.s, eq: f.s, answer: f.ok, fb: x?.fb || c.easy, explain: f.why, basis: c.def, hints: [c.easy, `예를 떠올려 봐요. ${c.example}`] }
}
function fromTerm(plan, c) {
  const others = c.alts?.length ? c.alts : plan.concepts.filter(x => x.id !== c.id).map(x => x.term)
  if (!others.length || c.term.length > 24) return null
  return {
    type: 'choice', stage: 2, level: 'basic', goal: c.goal, c: c.id, q: `다음 설명에 알맞은 말은 무엇일까요?\n“${mask(c.easy, c.term)}”`, eq: `설명을 읽어 봐요. 알맞은 말은 무엇일까요?\n“${mask(c.easy, c.term)}”`,
    options: [{ t: c.term, ok: true }, ...others.slice(0, 3).map(t => ({ t, fb: `‘${t}’의 뜻과는 다른 설명이에요. 설명에서 중요한 말을 다시 찾아봐요.` }))],
    explain: `${c.easy}`, basis: c.def, hints: [c.example ? `예를 보면 떠올리기 쉬워요. ${mask(c.example, c.term)}` : '설명에서 중요한 말에 손가락을 대고 다시 읽어 봐요.', `첫 글자는 ‘${c.term[0]}’예요.`],
  }
}
function fromMeaning(plan, c) {
  const others = plan.concepts.filter(x => x.id !== c.id)
  if (others.length < 1) return null
  return {
    type: 'choice', stage: 1, level: 'basic', goal: c.goal, c: c.id, q: `‘${c.term}’의 뜻으로 알맞은 것은 무엇일까요?`, eq: `‘${c.term}’${josa(c.term, '은', '는')} 무슨 뜻일까요?`,
    options: [{ t: mask(c.easy, c.term), ok: true }, ...others.slice(0, 3).map(x => ({ t: mask(x.easy, x.term), fb: `이것은 ‘${x.term}’의 뜻이에요.` }))],
    explain: c.easy, basis: c.def, hints: [c.hint || '낱말을 소리 내어 읽고, 들어 본 적이 있는지 떠올려 봐요.', '나머지 설명이 어떤 낱말의 뜻인지 먼저 찾아봐요.'],
  }
}
const fromLife = c => ({
  type: 'essay', stage: 3, level: 'core', goal: c.goal, c: c.id, q: `생활에서 ‘${c.term}’${josa(c.term, '을', '를')} 볼 수 있는 때를 하나 써 봐요.`, eq: `‘${c.term}’${josa(c.term, '을', '를')} 본 적이 있나요? 언제 보았는지 써 봐요.`, starter: '나는 …할 때 볼 수 있어요.', model: `뜻: ${c.easy}`, rubric: [{ point: '어떤 때인지 썼어요.', need: true }, { point: '낱말의 뜻과 맞는 장면이에요.', need: true }], fb: '쓴 장면이 낱말의 뜻과 맞는지 한 번 더 읽어 봐요.', explain: c.easy, basis: c.def, hints: ['집이나 학교에서 본 것을 떠올려 봐요.', '언제, 무엇이 어떻게 되었는지 차례로 써 봐요.'],
})
const fromOwn = c => ({
  type: 'essay', stage: 4, level: 'core', goal: c.goal, c: c.id, q: `‘${c.term}’${josa(c.term, '을', '를')} 내 말로 설명해 봐요.`, eq: `‘${c.term}’${josa(c.term, '은', '는')} 무엇인가요? 한 문장으로 써 봐요.`, starter: `${c.term}${josa(c.term, '은', '는')} …`, model: c.easy, rubric: [{ point: '뜻에서 중요한 말이 들어 있어요.', need: true }, { point: '예를 함께 썼어요.' }], fb: '모범 답과 비교하고 빠진 말이 있으면 덧붙여 봐요.', explain: c.easy, basis: c.def, hints: ['카드에서 읽은 뜻을 떠올려 봐요.', '중요한 말 하나를 먼저 쓰고 문장으로 이어 봐요.'],
})

export function refsOf(plan) {
  const out = (plan.items || []).map(x => x.id)
  for (const c of plan.concepts) {
    (c.facts || []).forEach((_, n) => out.push(`f:${c.id}:${n}`))
    out.push(`t:${c.id}`)
    if (!plan.items?.length) out.push(`d:${c.id}`, `u:${c.id}`, `e:${c.id}`)
  }
  return out
}
// 참조 하나를 스스로 완결된 문항으로 바꾼다(그림과 지문까지 담는다).
export function resolve(plan, ref) {
  const [kind, a, b] = ref.split(':')
  let x = null
  if (b === undefined && a === undefined) {
    x = plan.items?.find(i => i.id === ref)
    if (!x) return null
    x = { ...x, fig: typeof x.fig === 'string' ? plan.visual?.figs?.[x.fig] : x.fig, text: typeof x.text === 'string' ? plan.texts?.[x.text] : x.text }
  } else if (kind === 'g') {
    x = GENS.some(g => g.id === a) ? makeFrom(a, Number(b)) : null
    const g = GENS.find(g => g.id === a)
    if (x) { const c = plan.concepts.find(c => c.term.includes(g.key) || g.key.includes(c.term)) || plan.concepts.find(c => (c.def + c.easy).includes(g.key)) || plan.concepts[0]; x = { ...x, stage: g.stage, level: g.level, c: c.id, goal: c.goal } }
  } else {
    const c = plan.concepts.find(c => c.id === a)
    if (!c) return null
    x = kind === 'f' ? fromFact(plan, c, +b) : kind === 't' ? fromTerm(plan, c) : kind === 'd' ? fromMeaning(plan, c) : kind === 'u' ? fromLife(c) : kind === 'e' ? fromOwn(c) : null
  }
  return x && { ...x, ref, term: concept(plan, x.c).term }
}

// 올린 지도안(낱말: 설명)을 임시 지도안으로 만든다.
export function planFromPairs(title, pairs) {
  return { id: 'up', subject: 'etc', topic: title, major: '', middle: '', minor: '', standards: [], goals: [{ id: 'g1', text: '수업에서 배운 낱말의 뜻을 말할 수 있다.' }], misconceptions: [], items: [], scope: { in: [], out: [], outTerms: [] }, visual: { figs: {} },
    concepts: pairs.map((p, i) => ({ id: 'c' + (i + 1), goal: 'g1', term: p[0], def: p[1], easy: p[1], example: '', hint: p[2] || '' })) }
}

/* ---------- 고르기 ---------- */
export function share(count) {
  const want = [.2, .35, .25, .2].map(x => x * count), out = want.map(Math.floor)
  if (count >= 4) out.forEach((v, i) => { if (!v) out[i] = 1 })
  while (out.reduce((a, b) => a + b) > count) out[out.indexOf(Math.max(...out))]--
  while (out.reduce((a, b) => a + b) < count) { let k = 0; want.forEach((v, i) => { if (v - out[i] > want[k] - out[k]) k = i }); out[k]++ }
  return out
}
const FAR = { basic: { basic: 0, core: 1.6, adv: 6 }, core: { core: 0, basic: .9, adv: 1.2 }, adv: { adv: 0, core: .7, basic: 2.6 } }

function pool(plan, seed) {
  const r = rng('pool' + seed), refs = refsOf(plan)
  for (const g of plan.subject === 'math' ? gensFor(plan.id === 'up' ? '' : plan.base || plan.id) : []) for (let k = 0; k < 2; k++) refs.push(`g:${g.id}:${Math.floor(r() * 1e6)}`)
  return refs
}

// 문항을 고르고, 검수에서 걸린 문항은 다른 문항으로 바꾼다. 바꾼 기록을 log로 돌려준다.
export function choose(plan, { level = 'core', count = 6, types = Object.keys(TYPES), seed = 1, upload = null }) {
  const r = rng(seed), log = [], picked = [], used = { c: {}, type: {}, gen: {}, ox: 0 }
  const make = (p, up) => pool(p, seed).map(ref => ({ ref: (up ? 'up/' : '') + ref, x: resolve(p, ref), up })).filter(v => v.x && types.includes(v.x.type)).map(v => ({ ...v, x: { ...v.x, ref: v.ref }, plan: p, roll: r() }))
  const all = [...(upload ? make(upload, true) : []), ...(plan ? make(plan, false) : [])]
  const score = v => (v.up ? -6 : 0) + (FAR[level][v.x.level] ?? 1) * 3 + (used.c[(v.up ? 'u' : '') + v.x.c] || 0) * 1.5 + (used.type[v.x.type] || 0) * .8 + (used.gen[v.ref.split(':')[1]] || 0) * 5 + (/^(up\/)?[tf]:/.test(v.ref) ? .6 : 0) + (v.x.type === 'ox' ? (v.x.answer ? used.ox : -used.ox) * 1.2 : 0) + v.roll
  const take = stage => {
    for (;;) {
      const at = all.filter(v => !v.gone && (stage === null || v.x.stage === stage)).sort((a, b) => score(a) - score(b))[0]
      if (!at) return false
      at.gone = true
      const fail = reviewItem(at.x, at.plan, { level, before: picked.map(p => p.x) }).filter(c => !c.ok)
      if (fail.length) { log.push({ q: at.x.q, ref: at.ref, why: fail.map(f => f.name + ': ' + f.msg) }); continue }
      picked.push(at)
      used.c[(at.up ? 'u' : '') + at.x.c] = (used.c[(at.up ? 'u' : '') + at.x.c] || 0) + 1; used.type[at.x.type] = (used.type[at.x.type] || 0) + 1
      if (at.ref.includes('g:')) used.gen[at.ref.split(':')[1]] = (used.gen[at.ref.split(':')[1]] || 0) + 1
      if (at.x.type === 'ox') used.ox += at.x.answer ? 1 : -1
      return true
    }
  }
  const quota = share(count)
  quota.forEach((n, i) => { for (let k = 0; k < n; k++) take(i + 1) })
  while (picked.length < count && take(null));
  return { items: picked.map(p => p.x).sort((a, b) => a.stage - b.stage), log, short: count - picked.length }
}
// 한 문항만 다른 것으로 바꾼다.
export function another(plan, items, at, { level, types, upload, seed }) {
  const now = items[at], rest = items.filter((_, i) => i !== at), seen = new Set(items.map(x => x.ref))
  for (const stageOnly of [true, false]) for (const [p, up] of [[upload, true], [plan, false]]) {
    if (!p) continue
    const list = pool(p, seed).map(ref => { const x = resolve(p, ref); return x && { ...x, ref: (up ? 'up/' : '') + ref } }).filter(x => x && !seen.has(x.ref) && types.includes(x.type) && (!stageOnly || x.stage === now.stage))
    list.sort((a, b) => (FAR[level][a.level] - FAR[level][b.level]) || (a.type === now.type) - (b.type === now.type))
    for (const x of list) if (reviewItem(x, p, { level, before: rest }).every(c => c.ok)) return { ...x, stage: now.stage }
  }
  return null
}

/* ---------- 학생용 수업으로 ---------- */
export function hashId(v) { let h = 5381, g = 52711; for (const c of JSON.stringify(v)) { const n = c.codePointAt(0); h = (h * 33 ^ n) >>> 0; g = (g * 31 ^ n) >>> 0 } return 's' + h.toString(36) + g.toString(36).slice(0, 4) }
const mix = (list, r) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a }

function arrange(items, opts, seed) {
  const r = rng('place' + seed)
  let spots = []
  return items.map(x => {
    const y = { type: x.type, stage: x.stage, level: x.level, term: x.term, q: opts.easy ? x.eq || x.q : x.q, explain: x.explain, hints: x.hints || [], ...(x.text ? { text: { title: x.text.title, kind: x.text.kind, body: x.text.body } } : {}), ...(x.fig ? { fig: x.fig } : {}) }
    if (x.type === 'choice') {
      const right = x.options.find(o => o.ok), wrong = x.options.filter(o => !o.ok).slice(0, opts.choices - 1), n = wrong.length + 1
      if (!spots.some(s => s < n)) spots = spots.concat(mix([0, 1, 2, 3].slice(0, n), r)) // 정답 자리를 고르게 돌린다
      const at = spots.splice(spots.findIndex(s => s < n), 1)[0], list = mix(wrong, r)
      list.splice(at, 0, right)
      return { ...y, options: list.map(o => ({ t: o.t, ...(o.ok ? { ok: true } : { fb: o.fb }) })) }
    }
    if (x.type === 'ox') return { ...y, answer: x.answer, fb: x.fb }
    if (x.type === 'short') return { ...y, answers: x.answers, unit: x.unit || '', near: (x.near || []).map(n => ({ t: n.t, fb: n.fb })), fb: x.fb }
    if (x.type === 'order') { let m = mix(x.seq.map((_, i) => i), r); if (m.every((v, i) => v === i)) m = m.reverse(); return { ...y, seq: x.seq, mix: m, inline: !!x.inline, fb: x.fb } }
    return { ...y, starter: x.starter || '', model: x.model, rubric: (x.rubric || []).map(r => ({ point: r.point, need: !!r.need })), fb: x.fb || '' }
  })
}
const cardsOf = plan => plan.concepts.slice(0, 5).map(c => [c.term, c.easy, ...(c.example ? [c.example] : [])])

// raws: 고른 문항들(교사가 고친 것 포함), meta: 제목·교과·카드
export function build({ title, subject, planId, cards, goals, level, opts, seed, raws }) {
  const items = arrange(raws, opts, seed)
  const id = hashId([title, packOpts(opts), items]) // 학생에게 보이는 내용이 같으면 어느 기기에서나 같은 번호
  return {
    id, kind: 'set', title, subject, plan: planId, level, opts, seed, goals, pairs: cards, items, qs: qsOf({ items }),
    tag: `중1 ${SUBJECTS[subject] || '복습'}, ${LEVELS[level]}, 문항 ${items.length}개`, about: cards.map(c => c[0]).join(', '),
    src: { title, subject, planId, cards, goals, level, opts, seed, raws },
  }
}
export const metaOf = (plan, upload) => ({ subject: plan?.subject || 'etc', planId: plan?.id || 'up', cards: cardsOf(upload || plan), goals: (upload || plan).goals.map(g => g.text) })

/* ---------- 링크로 주고받기: 지도안 번호와 문항 번호만 담는다 ---------- */
const slim = x => { const { check, calc, value, ...y } = x; return y }
export function linkData(l, builtin) {
  const s = l.src
  if (!s) throw Error('no source')
  const same = x => { if (x.edited || x.ref.startsWith('up/') || !builtin) return false; const y = resolve(builtin, x.ref); return !!y && JSON.stringify(slim({ ...y, stage: 0 })) === JSON.stringify(slim({ ...x, stage: 0 })) }
  const up = s.raws.some(x => x.ref.startsWith('up/')) || !builtin, plain = builtin && JSON.stringify(s.cards) === JSON.stringify(cardsOf(builtin))
  return [3, s.title, s.subject, builtin ? s.planId : '', Object.keys(LEVELS).indexOf(s.level), packOpts(s.opts), s.seed, plain ? 0 : s.cards, plain || !builtin ? 0 : 1,
    s.raws.map(x => same(x) ? [x.ref, x.stage] : up && x.ref.startsWith('up/') && !x.edited ? [x.ref, x.stage] : slim(x)), plain ? 0 : s.goals]
}
const text = (v, n) => String(v ?? '').slice(0, n)
function cleanItem(x) {
  if (!x || !TYPES[x.type] || typeof x.q !== 'string' || !x.q.trim()) throw Error('bad item')
  const y = { type: x.type, stage: Math.min(4, Math.max(1, x.stage | 0)), level: LEVELS[x.level] ? x.level : 'core', term: text(x.term, 24), ref: text(x.ref, 60), edited: true, q: text(x.q, 600), eq: text(x.eq || x.q, 600), explain: text(x.explain, 500), hints: (Array.isArray(x.hints) ? x.hints : []).slice(0, 3).map(h => text(h, 300)) }
  if (x.fig && typeof x.fig === 'object') y.fig = x.fig
  if (x.text && typeof x.text === 'object') y.text = { title: text(x.text.title, 80), kind: text(x.text.kind, 20), body: text(x.text.body, 3000) }
  if (x.type === 'choice') { y.options = x.options.slice(0, 5).map(o => ({ t: text(o.t, 200), ...(o.ok ? { ok: true } : { fb: text(o.fb, 300) }) })); if (y.options.filter(o => o.ok).length !== 1 || y.options.length < 2) throw Error('bad options') }
  if (x.type === 'ox') y.answer = !!x.answer
  if (x.type === 'short') { y.answers = x.answers.slice(0, 8).map(a => text(a, 60)).filter(Boolean); if (!y.answers.length) throw Error('bad answer'); y.unit = text(x.unit, 10); y.near = (x.near || []).slice(0, 6).map(n => ({ t: text(n.t, 60), fb: text(n.fb, 300) })) }
  if (x.type === 'order') { y.seq = x.seq.slice(0, 8).map(a => text(a, 160)); if (y.seq.length < 2) throw Error('bad order'); y.inline = !!x.inline }
  if (x.type === 'essay') { y.starter = text(x.starter, 120); y.model = text(x.model, 600); y.rubric = (x.rubric || []).slice(0, 4).map(r => ({ point: text(r.point, 160), need: !!r.need })) }
  y.fb = text(x.fb, 300)
  return y
}
export async function readSet(a, loadPlan) {
  const [, title, subject, planId, level, opts, seed, cards, , list, goals] = a
  const plan = planId ? await loadPlan(String(planId)) : null
  const k = cards ? cards.slice(0, 5).map(c => c.slice(0, 3).map(v => text(v, 240))) : cardsOf(plan)
  const up = cards ? planFromPairs(text(title, 80), k) : null
  if (!Array.isArray(list) || !list.length || list.length > 20 || !text(title, 80).trim()) throw Error('bad set')
  const raws = list.map(x => {
    if (!Array.isArray(x)) return cleanItem(x)
    const ref = String(x[0]), y = ref.startsWith('up/') ? up && resolve(up, ref.slice(3)) : plan && resolve(plan, ref)
    if (!y) throw Error('missing item')
    return { ...y, ref, stage: Math.min(4, Math.max(1, x[1] | 0)) }
  })
  return build({ title: text(title, 80), subject: SUBJECTS[subject] ? subject : 'etc', planId: String(planId || 'up'), cards: k, goals: Array.isArray(goals) ? goals.slice(0, 4).map(g => text(g, 200)) : plan.goals.map(g => g.text), level: Object.keys(LEVELS)[level] || 'core', opts: unpackOpts(opts), seed: Number(seed) || 1, raws })
}

/* ---------- 채점 ---------- */
const tidy = s => String(s).normalize('NFKC').toLowerCase().replace(/[‐‑‒–—−]/g, '-').replace(/[‘’`´]/g, "'").replace(/[{}]/g, '').replace(/×/g, '*').replace(/\s+/g, ' ').replace(/^[\s"“”']+|[\s.!?,"“”']+$/g, '').trim()
const number = s => { const t = tidy(s).replace(/(\d),(?=\d{3}(\D|$))/g, '$1').replace(/\s/g, ''); let m = t.match(/^([+-]?)(\d+)\/(\d+)$/); if (m && +m[3]) return (m[1] === '-' ? -1 : 1) * m[2] / m[3]; return /^[+-]?\d+(\.\d+)?$/.test(t) ? Number(t) : null }
export function sameAnswer(a, b, unit = '') {
  const cut = s => { let t = tidy(s); const u = tidy(unit); if (u && t.endsWith(u)) t = t.slice(0, -u.length).trim(); return t }
  const x = cut(a), y = cut(b)
  if (!x) return false
  const m = number(x), n = number(y)
  if (m !== null && n !== null) return Math.abs(m - n) < 1e-9
  return x.replace(/\s/g, '') === y.replace(/\s/g, '')
}
// 짧은 답을 채점한다. 기약분수가 아니어도 값이 같으면 맞다고 본다.
export function gradeShort(item, value) {
  if (item.answers.some(a => sameAnswer(value, a, item.unit))) return { ok: true, k: 0 }
  const at = item.near.findIndex(n => sameAnswer(value, n.t, item.unit))
  return { ok: false, k: at < 0 ? item.near.length + 1 : at + 1, fb: at < 0 ? item.fb : item.near[at].fb }
}
// 기록에 쓰는 문항 목록: [이름, 단계, 보기, 정답 번호, 유형]
const cut = (s, n = 40) => { const t = String(s).replace(/\{([^{}/]+)\/([^{}]+)\}/g, '$1/$2').replace(/\[\[|\]\]/g, '').replace(/\n/g, ' '); return t.length > n ? t.slice(0, n - 1) + '…' : t }
export const qsOf = l => l.items.map((x, n) => [`${n + 1}번 ${x.term || ''}`.trim(), x.stage - 1,
  x.type === 'choice' ? x.options.map(o => cut(o.t)) : x.type === 'ox' ? ['맞아요', '아니에요'] : x.type === 'short' ? [cut(x.answers[0]), ...x.near.map(v => cut(v.t)), '그 밖의 답'] : x.type === 'order' ? ['맞는 순서', '다른 순서'] : ['썼어요'],
  x.type === 'choice' ? x.options.findIndex(o => o.ok) : x.type === 'ox' ? +!x.answer : 0, x.type])
export { similar }
