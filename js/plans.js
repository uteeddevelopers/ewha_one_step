// 지도안 데이터베이스. 기본 지도안은 사이트에 들어 있고(모든 기기에서 같음), 교사가 고친 것은 이 기기에 덧씌워 저장한다.
import { repair, problem } from './plan-fields.js'

const cache = {}
async function get(path) {
  if (cache[path]) return cache[path]
  const r = await fetch(new URL('../data/' + path, import.meta.url), { cache: 'no-cache' })
  if (!r.ok) throw Error('data ' + r.status)
  return cache[path] = await r.json()
}
export const STATUS = ['교사 검토 전', '검토 중', '검토 완료']
export const index = () => get('plans/index.json')
export const standards = () => get('standards.json')
export async function builtin(id) { if (!/^[mke]\d\d$/.test(id)) return null; return structuredClone(await get(`plans/${id}.json`)) }
export const isBuiltin = id => /^[mke]\d\d$/.test(id)

const KEY = 'tok4.plans', BOOKS = 'tok4.books'
const read = k => { try { return JSON.parse(localStorage.getItem(k)) || {} } catch { return {} } }
function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true } catch { return false } }
export const mine = () => read(KEY)

const brief = p => ({ id: p.id, subject: p.subject, grade: 1, semester: p.semester, order: p.order || 999, major: p.major, middle: p.middle, minor: p.minor, topic: p.topic, standards: p.standards, period: p.period, terms: p.concepts.map(c => c.term), elements: p.elements || [], n: p.items.length, status: p.status })
export async function listPlans() {
  const own = mine(), base = (await index()).map(p => own[p.id] ? { ...p, ...brief(own[p.id].plan), order: p.order, changed: true } : p)
  return [...base, ...Object.values(own).filter(o => !isBuiltin(o.plan.id)).map(o => ({ ...brief(o.plan), own: true }))]
}
export async function getPlan(id) { const o = mine()[id]; return o ? structuredClone(o.plan) : builtin(id) }
export const history = id => mine()[id]?.history || []

export function savePlan(plan, what) {
  const p = repair(structuredClone(plan)), all = mine(), old = all[p.id], why = problem(p)
  if (why) return { error: why }
  const last = old ? old.plan : null
  delete p.v
  all[p.id] = { plan: p, history: [{ at: Date.now(), what, topic: p.topic }, ...(old?.history || [])].slice(0, 30), before: last ? { at: old.history[0]?.at, plan: last } : old?.before || null }
  return write(KEY, all) ? { plan: p } : { error: '이 기기에 저장할 자리가 부족해요. 쓰지 않는 지도안을 지우거나 파일로 저장해 주세요.' }
}
export const canUndo = id => !!mine()[id]?.before
export function undoPlan(id) { const all = mine(), o = all[id]; if (!o?.before) return false; const now = o.plan; o.plan = o.before.plan; o.before = { at: Date.now(), plan: now }; o.history = [{ at: Date.now(), what: '바로 전 내용으로 되돌림', topic: o.plan.topic }, ...o.history].slice(0, 30); return write(KEY, all) }
export function dropPlan(id) { const all = mine(); delete all[id]; write(KEY, all) }
export const newPlanId = () => 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36).padStart(2, '0')
export const blankPlan = subject => ({ id: newPlanId(), subject, grade: 1, semester: 1, major: '', middle: '', minor: '', topic: '', period: '1차시', standards: [], elements: [], prior: [], goals: [], concepts: [], relations: [], activities: [], questions: [], misconceptions: [], visual: { guide: '', figs: {} }, reallife: [], texts: {}, items: [], support: {}, scope: { in: [], out: [], outTerms: [] }, status: STATUS[0], source: '교사 작성' })

const sorted = v => Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).filter(k => k !== 'v' || typeof v[k] !== 'string').sort().map(k => [k, sorted(v[k])])) : v
const equal = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b))
// 파일에서 읽은 지도안은 꼴을 확인하고, 고시에 없는 성취기준 번호는 뺀다.
export async function importPlans(list) {
  const known = (await standards()).items, out = { added: 0, changed: 0, same: 0, failed: [], dropped: 0 }
  for (const raw of (Array.isArray(list) ? list : []).slice(0, 300)) {
    try {
      const p = repair({ ...blankPlan('math'), ...raw })
      const codes = p.standards.filter(s => Object.hasOwn(known, s)); out.dropped += p.standards.length - codes.length; p.standards = codes
      if (!/^[a-z][a-z0-9]{1,20}$/.test(p.id || '')) p.id = newPlanId()
      if (!STATUS.includes(p.status)) p.status = STATUS[0]
      const had = isBuiltin(p.id) || !!mine()[p.id], now = had ? await getPlan(p.id).catch(() => null) : null
      if (now && equal(p, repair(now))) { out.same++; continue }
      const r = savePlan(p, '파일에서 가져옴')
      if (r.error) throw Error(r.error)
      had ? out.changed++ : out.added++
    } catch (e) { out.failed.push(`${raw?.topic || '제목 없음'}: ${e.message}`) }
  }
  return out
}

/* ---------- 교과서 ---------- */
export async function books() {
  const base = (await get('textbooks.json')).books, own = read(BOOKS)
  return [...base.map(b => own[b.id] ? { ...b, ...own[b.id] } : b), ...Object.values(own).filter(b => !base.some(x => x.id === b.id))]
}
export function saveBook(b) { const all = read(BOOKS); all[b.id] = { ...b, history: [{ at: Date.now(), what: '연결 저장' }, ...(b.history || [])].slice(0, 20) }; return write(BOOKS, all) }
export function dropBook(id) { const all = read(BOOKS); delete all[id]; write(BOOKS, all) }
export const ready = b => b.status === '사용' && (b.units || []).some(u => u.plans?.length)
