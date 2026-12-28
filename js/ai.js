// 선택 기능: 서버 함수가 켜져 있을 때만 AI로 문항을 더 만든다. 꺼져 있거나 실패해도 기본 문항은 그대로 쓴다.
import { TYPES } from './bank.js'
const URL_ = '/.netlify/functions/generate'
let state = null
export const aiReady = () => state === true
export async function aiCheck() {
  if (state !== null || ['localhost', '127.0.0.1'].includes(location.hostname) && !globalThis.__ai) return
  try { const r = await fetch(URL_, { signal: AbortSignal.timeout(4000) }); state = r.ok && (await r.json()).on === true } catch { state = false }
}
const WHY = { 401: '선생님 코드가 맞지 않아요.', 429: 'AI를 너무 자주 불렀거나 사용량이 다 찼어요. 잠시 뒤에 다시 해 주세요.', 503: 'AI 기능이 꺼져 있어요.' }
export async function aiMake(plan, { level, types, code, have }) {
  const same = '지금 있는 문항은 그대로 쓸 수 있어요.'
  if (navigator.onLine === false) return { error: '인터넷에 연결되어 있지 않아요. ' + same }
  const c = plan.concepts.map(({ id, goal, term, def, easy, example, nonExample }) => ({ id, goal, term, def, easy, example, nonExample }))
  const body = { subject: plan.subject, topic: plan.topic, goals: plan.goals, concepts: c, misconceptions: plan.misconceptions, scope: plan.scope, level, types, have: have.slice(0, 12) }
  let r
  try { r = await fetch(URL_, { method: 'POST', headers: { 'content-type': 'application/json', 'x-teacher-code': encodeURIComponent(code) }, body: JSON.stringify(body), signal: AbortSignal.timeout(28000) }) }
  catch (e) { return { error: (e.name === 'TimeoutError' ? 'AI가 제때 답하지 않았어요. ' : 'AI에 연결하지 못했어요. ') + same } }
  if (!r.ok) return { error: (WHY[r.status] || 'AI가 문항을 만들지 못했어요. ') + ' ' + same }
  try { return { items: tidy((await r.json()).items, plan) } } catch { return { error: 'AI가 보낸 문항을 읽을 수 없어요. ' + same } }
}
// AI가 보낸 문항은 정해진 꼴만 남긴다.
export function tidy(list, plan) {
  const s = (v, n = 300) => String(v ?? '').slice(0, n)
  const out = (Array.isArray(list) ? list : []).slice(0, 5).map((x, i) => {
    const c = plan.concepts.find(k => k.id === x.c)
    if (!c || !['choice', 'ox', 'short'].includes(x.type) || !TYPES[x.type]) return null
    const y = { ref: 'ai' + Date.now().toString(36) + i, type: x.type, stage: Math.min(4, Math.max(1, x.stage | 0)), level: ['basic', 'core', 'adv'].includes(x.level) ? x.level : 'core', goal: c.goal, c: c.id, term: c.term, q: s(x.q), eq: s(x.eq || x.q), basis: s(x.basis), explain: s(x.explain), hints: (x.hints || []).slice(0, 3).map(h => s(h)) }
    if (x.type === 'choice') y.options = (x.options || []).slice(0, 4).map(o => ({ t: s(o.t, 120), ...(o.ok === true ? { ok: true } : { fb: s(o.fb) }) }))
    if (x.type === 'ox') { y.answer = x.answer === true; y.fb = s(x.fb) }
    if (x.type === 'short') { y.answers = (x.answers || []).slice(0, 5).map(a => s(a, 40)); y.near = (x.near || []).slice(0, 4).map(n => ({ t: s(n.t, 40), fb: s(n.fb) })); y.fb = s(x.fb) }
    return y
  }).filter(Boolean)
  if (!out.length) throw Error('empty')
  return out
}
