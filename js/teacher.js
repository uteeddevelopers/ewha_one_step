// 교사 화면: 잠금, 수업 보내기, 학급 기록
import { $, esc, app, on, onInput, btn, go, render, say, pin, prefs, savePrefs, lessons, lessonById, dropLesson, startLesson, started, resetView, sessions, allRecords, keepRecord, dropRecord, wipeRecords, openDialog, closeDialog, confirmBox, saveFile } from './core.js'
import { BUILT_IN } from './lessons.js'
import { fresh, questionsOf, stepText, firstTry, resultText, insight, stamp, toCSV } from './summary.js'
import { lessonCode } from './share.js'
import { builtin } from './plans.js'
import { editSet } from './units.js'
import { qrSVG } from './qr.js'
import { downloadPDF, exportJSON, readFiles } from './report.js'

/* ---------- 잠금 ---------- */
async function hash(salt, code) {
  const text = salt + ':' + code
  if (globalThis.crypto?.subtle) return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))), b => b.toString(16).padStart(2, '0')).join('')
  let h = 5381
  for (const c of text) h = (h * 33 ^ c.charCodeAt(0)) >>> 0
  return 'x' + h.toString(16)
}
const makePin = async code => { const s = Math.random().toString(36).slice(2, 10); pin.set({ s, h: await hash(s, code) }) }
const pinMsg = t => { const e = $('pinMsg'); if (e) { e.textContent = t; e.hidden = !t } }
const pinInput = hide => `<input id="pin" class="pin ${hide ? 'hide' : ''}" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" aria-describedby="pinMsg" data-in="pin" data-enter="${hide ? 'pinCheck' : 'pinMake'}">`

export function gatePage() {
  const set = !!pin.get()
  return `<section class="gate"><h1 tabindex="-1">선생님 화면이에요</h1>
<p>${set ? '선생님 번호 4자리를 눌러 주세요.' : '처음이시면 4자리 번호를 정해 주세요. 다음부터 이 번호로 열어요.'}</p>
<label for="pin">${set ? '선생님 번호' : '새 선생님 번호'}</label>${pinInput(set)}
<p id="pinMsg" class="bad" role="alert" hidden></p>
<div class="actions">${set ? btn('pinCheck', '열기', { cls: 'primary' }) : btn('pinMake', '정하고 들어가기', { cls: 'primary' })}${btn('tab', '학생 화면으로 돌아가기', { a: 'student' })}</div>
${set ? btn('pinForgot', '번호를 잊었어요', { cls: 'plain' }) : ''}
<small class="muted">학생이 실수로 들어오지 않게 막는 화면 잠금이에요. 중요한 정보를 지키는 보안 장치는 아니에요.</small></section>`
}
function enter() { app.open = true; prefs.student = false; savePrefs(); go('teacher') }

async function pinCheck() {
  const p = pin.get(), el = $('pin')
  if (!p || !el) return
  const left = Math.ceil(((p.until || 0) - Date.now()) / 1000)
  if (left > 0) { el.value = ''; return pinMsg(`여러 번 틀렸어요. ${left}초 뒤에 다시 눌러 주세요.`) }
  if (!/^\d{4}$/.test(el.value)) { pinMsg('숫자 4개를 눌러 주세요.'); return el.focus() }
  const code = el.value
  el.value = ''
  if (await hash(p.s, code) === p.h) { pin.set({ s: p.s, h: p.h }); return enter() }
  const n = (p.n || 0) + 1
  pin.set({ s: p.s, h: p.h, n: n >= 5 ? 0 : n, until: n >= 5 ? Date.now() + 30000 : 0 })
  pinMsg(n >= 5 ? '다섯 번 틀렸어요. 30초 뒤에 다시 눌러 주세요.' : '번호가 달라요. 다시 눌러 주세요.')
  el.focus()
}

/* ---------- 수업 ---------- */
const GUIDE = `<details><summary>45분 수업 운영 안내</summary><p>8분 · 기차 선로의 틈을 관찰해요. 지난 시간에 액체를 데웠을 때 부피가 어떻게 달라졌는지 떠올려요.</p><p>12분 · 네 가지 사례 중 하나 이상을 직접 고르고, 온도 변화 전후를 비교해요.</p><p>18분 · 위쪽은 구리, 아래쪽은 철입니다. 20℃에서 시작해 가열과 냉각을 각각 예측해요. 모형은 휘어짐을 과장해 보여 줍니다.</p><p>7분 · 적용 문제를 풀고 기억에 남는 점을 표현해요. 힌트나 휴식은 평가 점수에 반영하지 않아요.</p></details>`

function lessonCard(l) {
  const own = !BUILT_IN[l.id], t = esc(l.title)
  return `<article class="lesson"><div class="about"><h3 class="topic">${t}</h3><p>${esc(l.about || l.pairs.map(p => p[0]).join(', '))}</p><small>${esc(l.tag || (l.linked ? '링크로 받은 수업' : '내가 만든 수업') + (l.kind === 'set' ? '' : ', 낱말 ' + l.pairs.length + '개'))}</small></div>
<div class="actions">${btn('send', '학생에게 보내기', { a: l.id, cls: 'primary', more: `aria-label="${t} 학생에게 보내기"` })}${btn('startHere', '이 기기에서 시작', { a: l.id, more: `aria-label="${t} 이 기기에서 시작"` })}${btn('preview', '미리 해 보기', { a: l.id, more: `aria-label="${t} 미리 해 보기"` })}</div>
${l.kind === 'set' ? `<div class="minor">${l.src && !l.linked ? btn('editSet', '문항 고치기', { a: l.id, cls: 'plain', more: `aria-label="${t} 문항 고치기"` }) : ''}${btn('dropLesson', '삭제', { a: l.id, cls: 'plain', more: `aria-label="${t} 삭제"` })}</div>` : ''}${l.kind === 'words' ? `<div class="minor">${btn('editLesson', own ? '고치기' : '고쳐서 새 수업 만들기', { a: l.id, cls: 'plain', more: `aria-label="${t} ${own ? '고치기' : '고쳐서 새 수업 만들기'}"` })}${own ? btn('dropLesson', '삭제', { a: l.id, cls: 'plain', more: `aria-label="${t} 삭제"` }) : ''}</div>` : ''}${l.id === 'heat' ? GUIDE : ''}</article>`
}

export function teacherPage() {
  const note = app.note
  app.note = ''
  return `<div class="row"><h1 tabindex="-1">교사 수업 관리</h1></div><div class="actions top">${btn('openUnits', '단원으로 복습 만들기', { cls: 'primary' })}${btn('newPlan', '수업 지도안 넣기')}${btn('openLibrary', '지도안 관리')}</div>
${note ? `<p class="note" role="status">${esc(note)}</p>` : ''}
<section aria-labelledby="hLessons"><h2 id="hLessons" class="sect">수업</h2><div class="lessons">${[BUILT_IN.heat, BUILT_IN.state, ...lessons()].map(lessonCard).join('')}</div></section>
${classSection()}
<section class="device" aria-labelledby="hDevice"><h2 id="hDevice">이 기기</h2><p>수업과 기록은 이 브라우저에만 저장돼요. 여러 학생이 함께 쓰는 기기라면 수업이 끝난 뒤 기록을 저장하고 지워 주세요.</p>${btn('pinChange', '선생님 번호 바꾸기')}</section>`
}

/* ---------- 학급 기록 ---------- */
const load = '<label class="filebtn">기록 파일 불러오기<input type="file" class="sr" multiple accept=".json,application/json" data-file="recordFiles"></label>'

function groups() {
  const map = new Map()
  for (const r of allRecords()) { if (!map.has(r.lesson.id)) map.set(r.lesson.id, []); map.get(r.lesson.id).push(r) }
  return map
}
const chosen = map => map.get(app.lesson) || map.values().next().value || []

function classSection() {
  const map = groups(), list = chosen(map), title = '<h2 id="hClass" class="sect">학급 기록</h2>'
  if (!list.length) return `<section aria-labelledby="hClass">${title}<div class="empty"><h3>아직 모은 기록이 없어요</h3><ol><li>위 수업에서 ‘학생에게 보내기’를 눌러 QR을 보여 주세요.</li><li>학생은 활동을 마치고 ‘선생님께 보여 주기’를 눌러요.</li><li>선생님 휴대폰 카메라로 학생 화면의 QR을 찍으면 그 휴대폰에 기록이 모여요.</li></ol><p class="muted">학생이 저장한 기록 파일이나, 다른 기기에서 ‘모두 저장’한 파일도 불러올 수 있어요.</p><div class="actions">${load}</div></div></section>`
  const id = list[0].lesson.id, done = list.filter(r => r.done).length
  const pick = map.size > 1 ? `<div class="chips" role="group" aria-label="수업 고르기">${[...map].map(([k, v]) => btn('pickLesson', `${esc(v[0].lesson.title)} ${v.length}`, { a: k, cls: k === id ? 'on' : '', more: `aria-pressed="${k === id}"` })).join('')}</div>` : ''
  return `<section aria-labelledby="hClass">${title}${pick}<div class="class"><div class="row"><h3 class="topic">${esc(list[0].lesson.title)}</h3><span class="count">학생 ${list.length}명 · 마침 ${done}명</span></div>
${bars(insight(list))}${table(list)}
<div class="actions">${load}${btn('saveCSV', '표로 저장(CSV)')}${btn('saveAll', '모두 저장')}${btn('wipeAll', '모두 지우기', { cls: 'danger' })}</div>
<small class="muted">‘표로 저장’은 지금 보이는 수업만, ‘모두 저장’은 모든 수업을 다른 기기로 옮길 수 있는 파일로 저장해요.</small></div></section>`
}

function bars(items) {
  const tried = items.filter(x => x.tried)
  if (!tried.length) return ''
  const again = tried.filter(x => !x.predict && x.good / x.tried < .6)
  return `<h4>문항별로 보기</h4><p>${again.length ? '다시 볼 문항: ' + again.map(x => esc(x.label)).join(', ') : '처음에 맞힌 학생이 60%보다 적은 문항은 없어요.'}</p><ul class="bars">${tried.map(x => {
    const rate = Math.round(x.good / x.tried * 100)
    return `<li class="${again.includes(x) ? 'again' : ''}"><span>${esc(x.label)}</span><span class="meter" aria-hidden="true"><i style="width:${rate}%"></i></span><span>${x.predict ? '예상과 결과가 같음' : '처음에 맞힘'} ${x.good}/${x.tried}명${x.top ? `<small class="muted">${x.predict ? '다른 예상' : '먼저 많이 고른 답'}: ${esc(x.top.text)} ${x.top.n}명</small>` : ''}</span></li>`
  }).join('')}</ul><small class="muted">예상은 맞고 틀림을 매기지 않고, 결과와 비교한 것만 보여 줘요.</small>`
}

const who = r => r.who || '이름 없음'
function table(list) {
  return `<h4>학생별로 보기</h4><table class="list"><thead><tr><th scope="col">번호·별명</th><th scope="col">진행</th><th scope="col">처음에 맞힌 문항</th><th scope="col">도움 사용</th><th scope="col">내 생각</th><th scope="col"><span class="sr">자세히</span></th></tr></thead><tbody>${list.map(r => {
    const f = firstTry(r)
    return `<tr><th scope="row">${esc(who(r))}${r.live ? ' <small class="muted">이 기기</small>' : ''}</th><td data-label="진행">${stepText(r)}<small class="muted">${stamp(r.end)}</small></td><td data-label="처음에 맞힌 문항">${f.all}개 중 ${f.ok}개</td><td data-label="도움 사용">힌트 ${r.hints}번 · 쉬기 ${r.rests}번</td><td data-label="내 생각" class="think">${r.thought ? esc(r.thought.length > 40 ? r.thought.slice(0, 40) + '…' : r.thought) : '<span class="muted">아직 없어요</span>'}</td><td>${btn('openRecord', '자세히', { a: r.id, more: `aria-label="${esc(who(r))} 기록 자세히 보기"` })}</td></tr>`
  }).join('')}</tbody></table><small class="muted">도움을 쓴 횟수는 평가에 넣지 않아요. 어떤 도움이 필요한지 볼 때만 써 주세요.</small>`
}

const current = () => allRecords().find(r => r.id === app.record)
export function recordPage() {
  const r = current()
  if (!r) return `<section class="panel"><h1 tabindex="-1">기록을 찾지 못했어요</h1><p>지워졌거나 다른 기기에 있는 기록이에요.</p>${btn('backTeacher', '학급 기록으로 돌아가기', { cls: 'primary' })}</section>`
  return `<section class="record"><div class="row"><h1 class="topic" tabindex="-1">${esc(who(r))}</h1>${btn('backTeacher', '돌아가기', { cls: 'noprint' })}</div>
<p>${esc(r.lesson.title)} · ${stepText(r)}<br><small class="muted">시작 ${stamp(r.start)} · 마지막 활동 ${stamp(r.end)}</small></p>
<h2>문항별 요약</h2><dl class="results">${questionsOf(r).map(x => { const e = r.q[x.key]; return `<div><dt>${esc(x.label)}</dt><dd>${esc(resultText(x, e))}${e?.h ? `<small class="muted">힌트 ${e.h}번</small>` : ''}</dd></div>` }).join('')}</dl>
<h2>내 생각</h2><p class="thought">${esc(r.thought || '아직 쓰지 않았어요')}</p>
<p class="muted">도움 사용: 힌트 ${r.hints}번 · 쉬기 ${r.rests}번 (평가에 넣지 않아요)</p>
${r.events?.length ? `<details id="fullLog"><summary>상세 기록 ${r.events.length}개</summary><ol class="log">${r.events.map(e => `<li><small class="muted">${stamp(e.at)}</small> ${esc(e.where)} · ${esc(e.type)}${e.text ? ' · ' + esc(e.text) : ''}</li>`).join('')}</ol></details>` : '<small class="muted">QR이나 링크로 받은 기록에는 요약만 들어 있어요.</small>'}
<div class="actions">${btn('recordPDF', 'PDF 저장', { cls: 'primary' })}${btn('recordPrint', '인쇄')}${btn('recordName', '번호·별명 바꾸기')}${btn('recordDrop', '기록 지우기', { cls: 'danger' })}</div></section>`
}

export function gotPage() {
  const g = app.got || {}
  if (g.error || !g.r) return `<section class="got"><h1 tabindex="-1">기록을 읽지 못했어요</h1><p>링크가 중간에 잘렸을 수 있어요. 학생 화면의 QR을 다시 찍거나, 기록 파일을 받아 주세요.</p><div class="actions">${btn('tab', '학급 기록 보기', { a: 'teacher', cls: 'primary' })}</div></section>`
  return `<section class="got"><h1 class="topic" tabindex="-1">${esc(who(g.r))} 기록을 ${g.isNew ? '받았어요' : '새로 고쳤어요'}</h1><p>${esc(g.r.lesson.title)} · ${stepText(g.r)}</p><p class="muted">이 기기에 모인 기록 ${g.count}개</p><p>다음 학생 화면의 QR을 이어서 찍어 주세요.</p><div class="actions">${btn('tab', '학급 기록 보기', { a: 'teacher' })}</div></section>`
}

/* ---------- 동작 ---------- */
async function send(id) {
  const l = lessonById(id)
  if (!l) return
  const url = location.origin + location.pathname + '#l=' + await lessonCode(l, builtin), qr = qrSVG(url, '학생용 수업 QR 코드')
  const local = ['localhost', '127.0.0.1', '[::1]', ''].includes(location.hostname)
  openDialog(`<div class="row"><h2 class="topic">${esc(l.title)}</h2>${btn('closeDialog', '닫기')}</div>
${local ? '<p class="note warn">지금 주소는 이 컴퓨터에서만 열려요. 사이트에 올린 주소에서 보내 주세요.</p>' : ''}
${qr ? `<div class="qrbox">${qr}</div><p>학생이 태블릿이나 휴대폰 카메라로 찍으면 바로 시작해요.</p>` : '<p class="note warn">설명 글이 길어서 QR로 만들 수 없어요. 아래 링크를 복사해 학급 게시판이나 메신저로 보내 주세요.</p>'}
<label for="shareUrl">링크</label><div class="copyrow"><input id="shareUrl" readonly value="${esc(url)}">${btn('copyLink', '링크 복사', { cls: 'primary' })}</div><p id="copyMsg" class="teal" role="status"></p>`, 'send')
}
function rename(value) {
  const r = current(), name = value.trim().slice(0, 12)
  if (!r || !name) return $('newName')?.focus()
  // 진행 중인 활동은 활동 쪽 이름도 함께 바꿔야 다시 덮이지 않는다.
  const all = sessions(), key = Object.keys(all).find(k => all[k].id === r.id)
  if (key) { all[key].who = name; try { localStorage.setItem('tok4.sessions', JSON.stringify(all)) } catch { app.volatile = true } }
  if (app.d?.id === r.id) app.d.who = name
  const { live, events, ...rest } = r
  keepRecord({ ...rest, who: name }, events)
  closeDialog(); render(); say('번호·별명을 바꿨어요.')
}

on({
  editSet: id => editSet(lessonById(id)),
  pinCheck,
  pinMake: async () => {
    const v = $('pin').value
    if (!/^\d{4}$/.test(v)) { pinMsg('숫자 4개를 눌러 주세요.'); return $('pin').focus() }
    await makePin(v)
    enter()
  },
  pinForgot: async () => {
    if (!await confirmBox({ title: '선생님 번호를 새로 정할까요?', body: '학생 기록을 다른 사람이 보지 못하게, 이 기기에 있는 학급 기록과 진행 중인 활동을 모두 지운 뒤 새 번호를 정해요. 만든 수업은 남아 있어요.', ok: '기록을 지우고 새로 정하기', danger: true, type: '지우기' })) return
    wipeRecords(); pin.set(null); render({ top: true })
  },
  pinChange: () => openDialog(`<h2>선생님 번호 바꾸기</h2><label for="pin">새 번호 4자리</label>${pinInput(false).replace('pinMake', 'pinSave')}<p id="pinMsg" class="bad" role="alert" hidden></p><div class="actions">${btn('closeDialog', '취소')}${btn('pinSave', '바꾸기', { cls: 'primary' })}</div>`),
  pinSave: async () => {
    const v = $('pin').value
    if (!/^\d{4}$/.test(v)) { pinMsg('숫자 4개를 눌러 주세요.'); return $('pin').focus() }
    await makePin(v)
    closeDialog(); app.note = '선생님 번호를 바꿨어요.'; render({ top: true })
  },
  send,
  copyLink: async () => {
    const el = $('shareUrl')
    let ok = true
    try { await navigator.clipboard.writeText(el.value) } catch { el.select(); ok = document.execCommand?.('copy') }
    $('copyMsg').textContent = ok ? '링크를 복사했어요.' : '복사하지 못했어요. 링크를 길게 눌러 직접 복사해 주세요.'
  },
  startHere: id => { const l = lessonById(id); if (!l) return; startLesson(l); app.open = false; app.ask = started(app.d); go('student') },
  preview: id => { const l = lessonById(id); if (!l) return; app.back = null; app.preview = true; app.d = fresh(l); resetView(); go('student') },
  dropLesson: async id => {
    const l = lessonById(id)
    if (!l || !await confirmBox({ title: '이 수업을 지울까요?', body: `‘${esc(l.title)}’ 수업이 목록에서 사라져요. 학생 기록은 그대로 남아요.`, ok: '수업 지우기', danger: true })) return
    dropLesson(id); app.note = '수업을 지웠어요.'; render()
  },
  pickLesson: id => { app.lesson = id; render() },
  openRecord: id => { app.record = id; go('record') },
  backTeacher: () => go('teacher'),
  saveCSV: () => { const list = chosen(groups()); saveFile('이해톡톡_학급기록.csv', new Blob([toCSV(list)], { type: 'text/csv;charset=utf-8' })) },
  saveAll: () => exportJSON(allRecords(), '이해톡톡_학급기록'),
  wipeAll: async () => {
    const n = allRecords().length
    if (!await confirmBox({ title: '학급 기록을 모두 지울까요?', body: `모든 수업의 기록 ${n}개와 이 기기에서 하던 활동이 지워져요. 되돌릴 수 없으니 필요하면 먼저 ‘모두 저장’을 눌러 주세요.`, ok: `기록 ${n}개 지우기`, danger: true })) return
    wipeRecords(); app.note = '학급 기록을 모두 지웠어요.'; render({ top: true })
  },
  recordPDF: () => { const r = current(); if (r) downloadPDF(r, true) },
  recordPrint: () => { const e = $('fullLog'), was = e?.open; if (e) e.open = true; window.print(); if (e) e.open = was },
  recordName: () => { const r = current(); if (r) openDialog(`<h2>번호·별명 바꾸기</h2><label for="newName">번호나 별명</label><input id="newName" maxlength="12" autocomplete="off" value="${esc(r.who)}" data-enter="nameSave"><small class="muted">실제 이름 대신 번호나 별명을 써 주세요.</small><div class="actions">${btn('closeDialog', '취소')}${btn('nameSave', '바꾸기', { cls: 'primary' })}</div>`) },
  nameSave: () => rename($('newName').value),
  recordDrop: async () => {
    const r = current()
    if (!r || !await confirmBox({ title: '이 기록을 지울까요?', body: `${esc(who(r))}의 ‘${esc(r.lesson.title)}’ 기록이 지워져요. 되돌릴 수 없어요.`, ok: '기록 지우기', danger: true })) return
    dropRecord(r.id); app.note = '기록을 지웠어요.'; go('teacher')
  },
})
onInput({
  pin: el => { el.value = el.value.replace(/\D/g, '').slice(0, 4); pinMsg(''); if (el.value.length === 4 && el.dataset.enter === 'pinCheck') pinCheck() },
  recordFiles: async el => {
    const files = [...el.files]
    el.value = ''
    if (!files.length) return
    const x = await readFiles(files)
    app.note = [x.added ? `새 기록 ${x.added}개를 불러왔어요.` : '', x.updated ? `이미 있던 기록 ${x.updated}개를 새로 고쳤어요.` : '', x.failed ? `${x.failed}개는 읽지 못했어요. 이해톡톡에서 저장한 기록 파일인지 확인해 주세요.` : ''].filter(Boolean).join(' ')
    render({ top: true })
  },
})
