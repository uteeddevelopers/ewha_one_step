// 수업·결과를 서버 없이 링크(QR)에 담는다. 주소의 # 뒤는 서버로 전송되지 않는다.
import { cleanRecord, slimQs, fatQs } from './summary.js'
import { BUILT_IN, questions } from './lessons.js'

const b64 = bytes => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '') }
const unb64 = s => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0))
const LIMIT = 200000

async function pipe(bytes, stream) {
  const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader(), parts = []
  let size = 0
  for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > LIMIT) throw Error('too big'); parts.push(value) }
  return new Uint8Array(await new Blob(parts).arrayBuffer())
}

export async function pack(data) {
  const raw = new TextEncoder().encode(JSON.stringify(data))
  try { const z = await pipe(raw, new CompressionStream('deflate-raw')); if (z.length < raw.length) return 'z' + b64(z) } catch { /* 압축을 못 하는 브라우저 */ }
  return 'p' + b64(raw)
}
export async function unpack(code) {
  if (typeof code !== 'string' || code.length > LIMIT || !/^[zp][\w-]+$/.test(code)) throw Error('bad code')
  let bytes = unb64(code.slice(1))
  if (code[0] === 'z') bytes = await pipe(bytes, new DecompressionStream('deflate-raw'))
  return JSON.parse(new TextDecoder().decode(bytes))
}

export function lessonId(title, pairs) {
  let h = 5381
  for (const c of JSON.stringify([title, pairs])) h = (h * 33 ^ c.codePointAt(0)) >>> 0
  return 'c' + h.toString(36)
}
export function makeLesson(title, pairs) {
  const p = pairs.map(a => [a[0], a[1], ...(a[2] ? [a[2]] : [])])
  return { id: lessonId(title, p), kind: 'words', title, pairs: p }
}
// 맞춤 활동은 지도안 번호와 문항 번호만 담아 짧게 보낸다. 교사가 고친 문항만 내용을 함께 담는다.
export async function lessonCode(l, loadPlan) {
  if (BUILT_IN[l.id]) return l.id
  if (l.kind !== 'set') return pack([l.title, l.pairs])
  const { linkData } = await import('./bank.js')
  return pack(linkData(l, l.plan === 'up' ? null : await loadPlan(l.plan).catch(() => null)))
}
export async function readLesson(code, loadPlan) {
  if (Object.hasOwn(BUILT_IN, code)) return BUILT_IN[code]
  const data = await unpack(code)
  if (data[0] === 3) { const { readSet } = await import('./bank.js'); return readSet(data, loadPlan) }
  const [title, pairs] = data
  const clean = pairs.slice(0, 5).map(p => [String(p[0]).slice(0, 24), String(p[1]).slice(0, 200), String(p[2] || '').slice(0, 120)])
  if (typeof title !== 'string' || !title.trim() || clean.length < 2 || clean.some(p => !p[0].trim() || !p[1].trim())) throw Error('bad lesson')
  return makeLesson(title.slice(0, 80), clean)
}

const built = id => Object.hasOwn(BUILT_IN, id)
export function recordCode(r) {
  const qs = questions(built(r.lesson.id) ? BUILT_IN[r.lesson.id] : { ...r.lesson, pairs: r.lesson.words.map(w => [w, '']) })
  return pack([1, r.id, r.who, built(r.lesson.id) ? r.lesson.id : [r.lesson.id, r.lesson.title, r.lesson.words, ...(r.lesson.kind === 'set' ? [slimQs(r.lesson.qs)] : [])], Math.round(r.start / 6e4), Math.round(r.end / 6e4),
    r.done ? 1 : 0, r.step, r.hints, r.rests, r.seen, qs.map(x => { const e = r.q[x.key]; return x.type === 'essay' ? [e.a ?? -1, e.h, e.c || 0, (e.t || '').slice(0, 200)] : [e.g ? -2 : e.a ?? -1, e.h, ...e.w.slice(0, 30)] }), r.thought])
}
export async function readRecord(code) {
  const a = await unpack(code)
  if (!Array.isArray(a) || a[0] !== 1) throw Error('bad record')
  const l = typeof a[3] === 'string' ? BUILT_IN[a[3]] : { id: a[3][0], kind: a[3][3] ? 'set' : 'words', title: a[3][1], words: a[3][2], ...(a[3][3] ? { qs: fatQs(a[3][3]) } : {}) }
  if (!l) throw Error('bad record')
  const shape = l.pairs ? l : { ...l, pairs: l.words.map(w => [w, '']) }, q = {}
  questions(shape).forEach((x, n) => { const e = a[11]?.[n] || []; q[x.key] = x.type === 'essay' ? { a: e[0], h: e[1], w: [], c: e[2], t: e[3] } : { a: e[0], h: e[1], w: e.slice(2), ...(e[0] === -2 ? { g: 1 } : {}) } })
  const r = cleanRecord({ id: a[1], who: a[2], lesson: { id: l.id, kind: l.kind, title: l.title, words: l.words || [], ...(l.qs ? { qs: l.qs } : {}) }, start: a[4] * 6e4, end: a[5] * 6e4, done: a[6], step: a[7], hints: a[8], rests: a[9], seen: a[10], q, thought: a[12] })
  if (!r) throw Error('bad record')
  return r
}
