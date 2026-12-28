// 공통 도구: 상태, 저장, 창, 알림
import { fresh, summarize, cleanRecord, newId } from './summary.js'
import { BUILT_IN, heatLesson, stateLesson } from './lessons.js'
import { makeLesson } from './share.js'
import { suspect } from './plan-parse.js'

export const $ = id => document.getElementById(id)
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

export const app = { mode: 'student', d: null, view: null, sel: null, hint: false, english: false, preview: false, ask: false, open: false, note: '', lesson: '', record: null, got: null, volatile: false }
export const actions = {}
export const on = map => Object.assign(actions, map)
export const inputs = {}
export const onInput = map => Object.assign(inputs, map) // data-in="이름" 입력칸 → inputs.이름(el, event)
export const btn = (act, label, { a = '', cls = '', off = false, more = '' } = {}) => `<button type="button" data-act="${act}" data-a="${esc(a)}" class="${cls}" ${off ? 'disabled' : ''} ${more}>${label}</button>`

let draw = () => {}
export const setRender = f => { draw = f }
export const render = o => draw(o)
export const go = mode => { app.mode = mode; app.view = null; app.hint = false; app.sel = null; render({ top: true }) }

/* ---------- 저장 ---------- */
const read = (k, or) => { try { return JSON.parse(localStorage.getItem('tok4.' + k)) ?? or } catch { return or } }
const write = (k, v) => { try { localStorage.setItem('tok4.' + k, JSON.stringify(v)) } catch { app.volatile = true } }
export const prefs = read('prefs', { size: 0, student: false })
export const savePrefs = () => write('prefs', prefs)
export const pin = { get: () => read('pin', null), set: v => write('pin', v) }

export const lessons = () => read('lessons', [])
export const lessonById = id => BUILT_IN[id] || lessons().find(l => l.id === id)
export function keepLesson(l, linked = false) { if (BUILT_IN[l.id]) return; const all = lessons(), old = all.find(x => x.id === l.id); write('lessons', [{ ...(old?.src ? { src: old.src } : {}), ...l, linked: linked && !old?.src }, ...all.filter(x => x.id !== l.id)].slice(0, 40)) }
export const dropLesson = id => write('lessons', lessons().filter(l => l.id !== id))

export const sessions = () => read('sessions', {})
export function save() {
  if (app.preview || !app.d) return
  write('sessions', { ...sessions(), [app.d.l.id]: app.d }); write('active', app.d.l.id)
}
// QR로 받은 맞춤 활동 기록에는 보기 글이 없다. 이 기기에 그 수업이 있으면 보기 글을 채운다.
const fill = r => { const qs = r.lesson?.kind === 'set' && lessonById(r.lesson.id)?.qs; return qs && qs.length === r.lesson.qs.length ? { ...r, lesson: { ...r.lesson, qs } } : r }
export const records = () => read('records', []).map(r => fill({ ...cleanRecord(r), events: r.events || [] })).filter(r => r.id)
export function keepRecord(r, events = []) {
  const all = read('records', []), old = all.find(x => x.id === r.id)
  write('records', [{ ...r, who: r.who || old?.who || '', events: events.length ? events : old?.events || [] }, ...all.filter(x => x.id !== r.id)])
  return !old
}
export const dropRecord = id => { write('records', read('records', []).filter(r => r.id !== id)); const s = sessions(); for (const k in s) if (s[k].id === id) { delete s[k]; if (app.d?.id === id) app.d = fresh(app.d.l) } write('sessions', s) }
export function wipeRecords() { write('records', []); write('sessions', {}); if (app.d) app.d = fresh(app.d.l) }
export const started = d => !!(d.events.length || d.thought)
export const archive = d => { if (started(d)) keepRecord(summarize(d), d.events) }
// 이 기기에서 진행 중인 활동도 학급 기록에 함께 보인다.
export function allRecords() {
  const kept = records(), live = Object.values(sessions()).filter(started).map(d => ({ ...summarize(d), who: d.who || kept.find(r => r.id === d.id)?.who || '', events: d.events, live: !d.finished }))
  return [...live, ...kept.filter(r => !live.some(x => x.id === r.id))].sort((a, b) => b.end - a.end)
}

export function startLesson(l, restart = false) {
  const old = sessions()[l.id]
  app.d = old && !restart ? old : fresh(l)
  app.d.l = lessonById(l.id) || l
  app.view = null; app.sel = null; app.hint = false; app.empty = false
}
export function resetView() { const d = app.d; app.sel = null; app.hint = false; app.note = ''; app.empty = false; if (d) { d.wrong = null; d.correct = false; d.hints = 0 } }

// 이전 버전(tokHeat1, tokReview3)에 남은 활동은 읽어 오기만 하고 원래 값은 지우지 않는다.
export function bringOld() {
  if (read('sessions', null)) return
  const all = {}
  let active = 'heat'
  const old = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }
  for (const [key, isHeat] of [['tokHeat1', true], ['tokReview3', false]]) {
    const d = old(key)
    if (!d?.l?.pairs || !Array.isArray(d.events) || (!isHeat && suspect({ ...d.l, kind: 'words' }))) continue
    let l = isHeat ? heatLesson : JSON.stringify(d.l.pairs) === JSON.stringify(stateLesson.pairs.map(p => p.slice(0, 2))) ? stateLesson : makeLesson(d.l.title, d.l.pairs)
    if (!BUILT_IN[l.id]) keepLesson(l)
    all[l.id] = { ...fresh(l), ...d, id: newId(), l, wrong: isHeat || d.i === 1 ? d.wrong ?? null : null, at: d.events.at(-1)?.at || 0 }
    if (!isHeat && old('tokLast') === null) { try { if (localStorage.getItem('tokLast') === 'other') active = l.id } catch { /* 저장소를 못 씀 */ } }
  }
  write('sessions', all); write('active', active)
}
export const activeId = () => read('active', 'heat')

/* ---------- 창과 알림 ---------- */
export const say = t => { const e = $('live'); if (!e) return; e.textContent = ''; setTimeout(() => { e.textContent = t }, 60) }
export function openDialog(html, cls = '') {
  const e = $('dialog'); e.className = cls; e.innerHTML = html
  if (!e.open) e.showModal()
  e.scrollTop = 0
  return e
}
export const closeDialog = () => { if ($('dialog').open) $('dialog').close() }
let answerBox = null
export function confirmBox({ title, body, ok, cancel = '취소', danger = false, type = '' }) {
  return new Promise(done => {
    answerBox?.(false); answerBox = done
    openDialog(`<h2>${title}</h2><p>${body}</p>${type ? `<label>확인을 위해 ‘${type}’라고 써 주세요.<input id="typed" autocomplete="off"></label>` : ''}<div class="actions">${btn('boxNo', cancel)}${btn('boxYes', ok, { cls: danger ? 'danger' : 'primary', a: type })}</div>`)
  })
}
const settle = v => { const f = answerBox; answerBox = null; closeDialog(); f?.(v) }
on({ boxNo: () => settle(false), boxYes: a => { if (a && $('typed').value.trim() !== a) { $('typed').focus(); return } settle(true) }, closeDialog })
export const watchDialog = () => $('dialog').addEventListener('close', () => { const f = answerBox; answerBox = null; f?.(false) })

export function saveFile(name, blob) {
  const a = document.createElement('a'), url = URL.createObjectURL(blob)
  a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000)
}
