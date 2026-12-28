// 시작, 화면 전환, 이벤트 연결
import { fresh } from './summary.js'
import { resetView, $, app, actions, inputs, on, btn, render, setRender, go, save, prefs, savePrefs, say, openDialog, closeDialog, watchDialog, bringOld, activeId, lessonById, sessions, startLesson, started, keepLesson, keepRecord, records } from './core.js'
import { heatLesson } from './lessons.js'
import { readLesson, readRecord } from './share.js'
import { icon } from './art.js'
import { stopReading, stopVoice } from './speech.js'
import { studentPage, clock } from './student.js'
import { gatePage, teacherPage, recordPage, gotPage } from './teacher.js'
import { planPage } from './plan.js'
import { unitsPage } from './units.js'
import { libraryPage } from './library.js'
import { builtin } from './plans.js'
import { aiCheck } from './ai.js'

const pages = { student: studentPage, gate: gatePage, teacher: teacherPage, plan: planPage, record: recordPage, got: gotPage, units: unitsPage, library: libraryPage }
const RESUME_AFTER = 20 * 60000 // 이보다 오래 지난 활동은 이어 할지 물어본다

setRender((o = {}) => {
  const old = document.activeElement, key = old?.dataset?.act ? old.dataset.act + '|' + (old.dataset.a || '') : null, inside = !old || old === document.body || $('app').contains(old)
  stopReading()
  if (app.mode === 'student') save()
  const student = app.mode === 'student'
  $('tabs').hidden = prefs.student || app.preview || app.mode === 'got'
  $('tabs').innerHTML = [['student', '학생'], ['teacher', '교사']].map(([m, t], k) => btn('tab', icon(k) + t, { a: m, cls: student === !k ? 'on' : '', more: `aria-pressed="${student === !k}"` })).join('')
  $('teacherLink').hidden = !(prefs.student && student && !app.preview)
  $('app').innerHTML = (app.volatile ? '<p class="note warn">이 브라우저에는 기록을 저장할 수 없어요. 새로고침하면 활동이 사라져요.</p>' : '') + pages[app.mode]()
  document.body.dataset.mode = app.mode
  if (o.top) scrollTo(0, 0)
  if (!inside) return
  const same = !o.top && !o.heading && key && [...$('app').querySelectorAll('[data-act]')].find(b => b.dataset.act + '|' + (b.dataset.a || '') === key && !b.disabled)
  const target = same || $('app').querySelector('#heading, h1[tabindex], h2[tabindex]')
  if (target && (key || o.top || o.heading)) target.focus({ preventScroll: true })
})

/* ---------- 글자 크기 ---------- */
const SIZES = ['보통', '크게', '더 크게']
function size() { document.documentElement.dataset.size = prefs.size; $('size').innerHTML = `<span aria-hidden="true">가</span> ${SIZES[prefs.size]}`; $('size').setAttribute('aria-label', '글자 크기: ' + SIZES[prefs.size] + '. 누르면 바뀌어요.') }

on({
  size: () => { prefs.size = (prefs.size + 1) % 3; savePrefs(); size(); say('글자 크기 ' + SIZES[prefs.size]) },
  tab: a => {
    stopVoice(); closeDialog()
    if (a === 'teacher') return go(app.open ? 'teacher' : 'gate')
    if (app.mode === 'student') return
    app.open = false; app.ask = false
    go('student')
  },
  endPreview: () => { stopVoice(); const to = app.back || 'teacher'; app.back = null; app.preview = false; app.english = false; startLesson(lessonById(activeId()) || heatLesson); go(to) },
})

on({ retryLink: () => { closeDialog(); location.hash = app.lastLink } })
document.addEventListener('trylesson', () => { app.preview = true; app.d = fresh(app.tryLesson); resetView(); go('student') })

document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (el && !el.disabled) actions[el.dataset.act]?.(el.dataset.a || '', el) })
document.addEventListener('input', e => inputs[e.target.dataset?.in]?.(e.target, e))
document.addEventListener('change', e => { inputs[e.target.dataset?.change]?.(e.target, e); inputs[e.target.dataset?.file]?.(e.target, e) })
document.addEventListener('keydown', e => { const act = e.target.dataset?.enter; if (e.key === 'Enter' && act && !e.isComposing) { e.preventDefault(); actions[act]?.(e.target.dataset.a || '', e.target) } })
setInterval(() => { const c = $('clock'); if (c && app.d?.pause) c.textContent = clock(Date.now() - app.d.pause) }, 1000)
addEventListener('storage', e => { if (e.key === 'tok4.records' && app.mode === 'teacher' && !$('dialog').open && !document.activeElement?.matches('input,textarea')) render() })

/* ---------- 링크로 들어온 수업·기록 ---------- */
async function openLink() {
  const m = location.hash.match(/^#([lr])=([\w-]+)$/)
  if (!m) return false
  history.replaceState(null, '', location.pathname + location.search)
  if (m[1] === 'r') {
    try { const r = await readRecord(m[2]), isNew = keepRecord(r); app.got = { r, isNew, count: records().length } } catch { app.got = { error: true } }
    app.mode = 'got'
    return true
  }
  const hash = '#l=' + m[2]
  try {
    const l = await readLesson(m[2], builtin)
    keepLesson(l, true); prefs.student = true; savePrefs()
    app.preview = false; app.open = false
    startLesson(l); app.ask = stale(app.d); app.mode = 'student'
  } catch (e) { app.badLink = /fetch|data \d|network|load failed/i.test(e.message) ? 'net' : 'bad'; app.lastLink = hash }
  return true
}
const stale = d => started(d) && (d.finished || Date.now() - (d.at || 0) > RESUME_AFTER)
addEventListener('hashchange', async () => { stopVoice(); closeDialog(); if (await openLink()) { render({ top: true }); warnLink() } })
function warnLink() {
  if (!app.badLink) return
  const net = app.badLink === 'net'
  app.badLink = false
  if (net) return openDialog(`<h2>수업을 불러오지 못했어요</h2><p>인터넷 연결이 끊겼을 수 있어요. 연결을 확인하고 다시 눌러 주세요.</p><div class="actions">${btn('retryLink', '다시 불러오기', { cls: 'primary' })}${btn('closeDialog', '닫기')}</div>`, 'narrow')
  openDialog(`<h2>수업 링크를 열 수 없어요</h2><p>링크가 잘렸거나 브라우저가 오래됐을 수 있어요. 선생님께 QR 코드를 다시 보여 달라고 해 주세요.</p><div class="actions">${btn('closeDialog', '확인', { cls: 'primary' })}</div>`, 'narrow') }

bringOld()
watchDialog()
size()
{ const id = activeId(), l = sessions()[id]?.l || lessonById(id) || heatLesson; startLesson(l); if (started(app.d)) app.ask = stale(app.d) }
await openLink()
render({ top: true })
warnLink()
aiCheck()
