// 지도안 원고(content/*.mjs)의 형식과 내용을 검사한다. 사용: node scripts/check-content.mjs [id …]
import { readFileSync, existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const root = new URL('../', import.meta.url)
export const catalog = JSON.parse(readFileSync(new URL('data/catalog.json', root)))
const FIGS = 'numline table stem bars hist plane factor dots tiles balance segment cross parallel poly sector solid net sets dialog parts compare flow timeline clock map poster place'.split(' ')
const squash = s => String(s).normalize('NFKC').replace(/[\s.,?!'"‘’“”·]/g, '').toLowerCase()

export function check(p, cat) {
  const e = [], w = [], err = t => e.push(t), warn = t => w.push(t)
  const text = (v, name, min = 2) => { if (typeof v !== 'string' || v.trim().length < min) err(`${name}: 비었거나 너무 짧음`) }
  const list = (v, name, a, b = 99) => { if (!Array.isArray(v) || v.length < a || v.length > b) { err(`${name}: ${a}~${b}개 필요 (지금 ${v?.length ?? '없음'})`); return [] } return v }
  if (p.id !== cat.id) err('id가 파일 이름과 다름')
  list(p.elements, 'elements', 2, 6); text(p.period, 'period')
  list(p.prior, 'prior', 2, 4).forEach((x, i) => text(x, 'prior' + i, 4))
  const goals = list(p.goals, 'goals', 2, 3), G = new Set(goals.map(g => g.id)); goals.forEach(g => text(g.text, g.id, 8))
  const cs = list(p.concepts, 'concepts', 2, 4), C = new Set(cs.map(c => c.id))
  const xs = list(p.misconceptions, 'misconceptions', 2, 4), X = new Set(xs.map(x => x.id))
  for (const c of cs) {
    for (const k of ['term', 'def', 'easy', 'example', 'nonExample']) text(c[k], `${c.id}.${k}`, 1)
    if (!G.has(c.goal)) err(`${c.id}.goal 없음`)
    const alts = list(c.alts, `${c.id}.alts`, 3, 3)
    if (new Set([c.term, ...alts].map(squash)).size !== 4) err(`${c.id}.alts 중복`)
    if (squash(c.easy).includes(squash(c.term)) && squash(c.term).length > 1) warn(`${c.id}.easy에 term이 그대로 있음(이름 고르기 문항에서 답이 보임 → 앱이 빈칸으로 가림)`)
    const f = list(c.facts, `${c.id}.facts`, 2, 3)
    if (!f.some(x => x.ok === true) || !f.some(x => x.ok === false)) err(`${c.id}.facts 참·거짓 하나씩 필요`)
    f.forEach(x => { text(x.s, c.id + '.facts.s', 5); text(x.why, c.id + '.facts.why', 5); if (x.m && !X.has(x.m)) err(`${c.id}.facts.m ${x.m} 없음`) })
  }
  for (const x of xs) { if (!C.has(x.c)) err(`${x.id}.c 없음`); for (const k of ['wrong', 'why', 'fix', 'fb']) text(x[k], `${x.id}.${k}`, 6) }
  list(p.relations, 'relations', 1, 4).forEach((x, i) => text(x, 'relations' + i, 8))
  const acts = list(p.activities, 'activities', 4, 8); acts.forEach((a, i) => { text(a.title, 'activities.title' + i); text(a.text, 'activities.text' + i, 12); if (!(a.min > 0)) err('activities.min' + i) })
  for (const s of [1, 2, 3, 4]) if (!acts.some(a => a.stage === s)) err(`activities stage ${s} 없음`)
  list(p.questions, 'questions', 3, 5).forEach((q, i) => { text(q.ask, 'questions.ask' + i, 6); text(q.expect, 'questions.expect' + i, 2); if (!C.has(q.c)) err('questions.c' + i) })
  text(p.visual?.guide, 'visual.guide', 15)
  const figs = p.visual?.figs || {}
  if (!Object.keys(figs).length) err('visual.figs 없음')
  for (const [k, f] of Object.entries(figs)) { if (!FIGS.includes(f.type)) err(`${k}.type ${f.type}`); text(f.alt, k + '.alt', 5) }
  list(p.reallife, 'reallife', 2, 4).forEach((x, i) => text(x, 'reallife' + i, 8))
  const T = p.texts || {}
  if (cat.subject !== 'math' && !Object.keys(T).length) err('texts 없음')
  for (const [k, t] of Object.entries(T)) { text(t.title, k + '.title', 1); text(t.kind, k + '.kind', 1); text(t.body, k + '.body', 20) }
  for (const k of ['basic', 'core', 'advanced', 'notes']) text(p.support?.[k], 'support.' + k, 15)
  list(p.scope?.in, 'scope.in', 1); list(p.scope?.out, 'scope.out', 1)
  if (!Array.isArray(p.scope?.outTerms)) err('scope.outTerms 없음')

  const items = list(p.items, 'items', 10, 10), count = (k, v) => items.filter(x => x[k] === v).length
  const want = { stage: { 1: 2, 2: 3, 3: 3, 4: 2 }, level: { basic: 4, core: 4, adv: 2 } }
  for (const [s, n] of Object.entries(want.stage)) if (count('stage', +s) !== n) err(`stage ${s}은 ${n}개여야 함 (지금 ${count('stage', +s)})`)
  for (const [s, n] of Object.entries(want.level)) if (count('level', s) !== n) err(`level ${s}는 ${n}개여야 함 (지금 ${count('level', s)})`)
  if (count('type', 'essay') !== 1) err('essay는 1개')
  if (count('type', 'order') < 1) err('order가 없음')
  if (count('type', 'choice') < 5) err('choice는 5개 이상')
  const seen = new Set(), ids = new Set()
  for (const x of items) {
    const n = x.id
    if (ids.has(n)) err(`${n}: id 중복`); ids.add(n)
    if (!G.has(x.goal)) err(`${n}.goal`); if (!C.has(x.c)) err(`${n}.c`)
    if (x.type === 'essay' && x.stage !== 4) err(`${n}: essay는 stage 4`)
    text(x.q, n + '.q', 5); text(x.eq, n + '.eq', 5); text(x.basis, n + '.basis', 6); text(x.explain, n + '.explain', 6)
    if (x.text && !T[x.text]) err(`${n}.text ${x.text} 없음`)
    if (x.fig && !figs[x.fig]) err(`${n}.fig ${x.fig} 없음`)
    const key = squash(x.q + (x.text || '') + (x.options?.find(o => o.ok)?.t || x.answers?.[0] || x.seq || '')); if (seen.has(key)) err(`${n}: 앞 문항과 같음`); seen.add(key)
    const hints = list(x.hints, n + '.hints', 2, 3)
    let ans = ''
    if (x.type === 'choice') {
      const o = list(x.options, n + '.options', 4, 4), ok = o.filter(y => y.ok)
      if (ok.length !== 1) { err(`${n}: 정답 ${ok.length}개`); continue }
      ans = ok[0].t
      o.forEach((y, i) => { text(y.t, `${n}.options${i}`, 1); if (!y.ok) text(y.fb, `${n}.options${i}.fb`, 5); if (y.m && !X.has(y.m)) err(`${n}: 오개념 ${y.m} 없음`); if (!y.ok && squash(ans).length > 1 && squash(y.fb).includes(squash(ans)) && !squash(x.q).includes(squash(ans))) warn(`${n}: 피드백에 정답 “${ans}”`) })
      if (new Set(o.map(y => squash(y.t))).size !== 4 && new Set(o.map(y => y.t.trim())).size !== 4) err(`${n}: 보기 중복`)
      const L = o.map(y => y.t.length), others = o.filter(y => !y.ok).map(y => y.t.length)
      if (ans.length > 12 && ans.length > Math.max(...others) * 1.35) err(`${n}: 정답만 너무 김 (${L})`)
    } else if (x.type === 'ox') { if (typeof x.answer !== 'boolean') err(`${n}.answer`); text(x.fb, n + '.fb', 5) }
    else if (x.type === 'short') {
      const a = list(x.answers, n + '.answers', 1); ans = a[0] || ''; if (ans.length > 20) err(`${n}: 단답이 너무 김`); text(x.fb, n + '.fb', 5)
      list(x.near, n + '.near', 2).forEach(y => { text(y.t, n + '.near.t', 1); text(y.fb, n + '.near.fb', 5); if (a.map(squash).includes(squash(y.t)) && a.includes(y.t)) err(`${n}: near가 정답과 같음`); if (y.m && !X.has(y.m)) err(`${n}: 오개념 ${y.m} 없음`) })
    } else if (x.type === 'order') { const s = list(x.seq, n + '.seq', 3, 6); if (new Set(s).size !== s.length) err(`${n}: 같은 조각 있음`); text(x.fb, n + '.fb', 5); ans = s.join(x.inline ? ' ' : ' → ') }
    else if (x.type === 'essay') { text(x.starter, n + '.starter'); text(x.model, n + '.model', 8); text(x.fb, n + '.fb', 5); const r = list(x.rubric, n + '.rubric', 2, 3); if (!r.some(y => y.need)) err(`${n}.rubric need 없음`); r.forEach(y => text(y.point, n + '.rubric.point', 5)) }
    else err(`${n}: 유형 ${x.type}`)
    if (squash(ans).length > 1 && x.type !== 'essay') hints.forEach((h, i) => { if (squash(h).includes(squash(ans))) err(`${n}: 힌트 ${i + 1}에 정답 “${ans}”`) })
    if (cat.subject === 'math' && x.type !== 'essay') {
      if (x.check) { let v; try { v = String(x.check()) } catch (z) { err(`${n}.check 실행 오류 ${z.message}`) } const real = x.type === 'ox' ? String(x.answer) : ans; if (v !== undefined && squash(v) !== squash(real)) err(`${n}: 계산값 “${v}” ≠ 정답 “${real}”`) }
      else if (/\d/.test(ans)) err(`${n}: 숫자 답인데 check 없음`)
    }
    const all = JSON.stringify([x.q, x.eq, x.options, x.explain, x.hints, x.answers, x.seq, x.model])
    for (const t of p.scope?.outTerms || []) if (t.length > 1 && all.includes(t)) err(`${n}: 제외 용어 “${t}”`)
  }
  const whole = JSON.stringify(p)
  if (/—/.test(whole)) err('줄표(—) 사용')
  if (/추후|TODO|준비 중입니다|lorem/i.test(whole)) err('자리 채움 문구')
  if (/9(수|국|영)\d\d-\d\d/.test(whole)) err('본문에 성취기준 번호를 쓰지 않음')
  if (/<\/?[a-z]+>/i.test(whole)) err('HTML 태그')
  if (cat.subject === 'math' && /(^|[\s(=×÷+,“‘:])-\d/.test(whole.replace(/":-\d/g, '":0').replace(/([[,])-(?=\d[\d.]*[\],])/g, '$1'))) err('음수에 하이픈(-) 사용. −를 쓸 것')
  return { errors: e, warns: w }
}
export async function load(id) { return (await import(pathToFileURL(new URL(`content/${id}.mjs`, root).pathname).href)).default }

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const want = process.argv.slice(2), list = want.length ? catalog.filter(c => want.includes(c.id)) : catalog
  let bad = 0
  for (const c of list) {
    if (!existsSync(new URL(`content/${c.id}.mjs`, root))) { console.log(`✗ ${c.id} 파일 없음`); bad++; continue }
    try { const r = check(await load(c.id), c); if (r.errors.length) bad++; console.log(`${r.errors.length ? '✗' : '✓'} ${c.id} ${c.topic}${r.errors.map(x => '\n   오류 ' + x).join('')}${r.warns.map(x => '\n   확인 ' + x).join('')}`) }
    catch (e) { bad++; console.log(`✗ ${c.id} 읽기 실패: ${e.message}`) }
  }
  console.log(`\n${list.length}개 중 오류 있는 지도안 ${bad}개`); process.exit(bad ? 1 : 0)
}
