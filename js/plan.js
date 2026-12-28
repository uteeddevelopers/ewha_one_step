// 지도안으로 복습 만들기
import { $, esc, app, on, onInput, btn, go, say, lessonById, keepLesson, dropLesson } from './core.js'
import { EXAMPLE_PLAN, BUILT_IN } from './lessons.js'
import { parse, suspect } from './plan-parse.js'
import { makeLesson } from './share.js'
import { useUpload } from './units.js'

let plan = '', draft = null, editing = null, problem = ''
const reset = () => { plan = ''; draft = null; editing = null; problem = '' }

export function planPage() {
  return `<section class="plan"><div class="row"><h2 tabindex="-1">${editing ? '수업 고치기' : '지도안으로 복습 만들기'}</h2>${btn('leavePlan', '돌아가기')}</div>
<p>중학교 1학년 수업 지도안을 붙여 넣거나 파일을 열어 주세요. 이름 등 개인정보는 빼 주세요.</p>
<div class="filerow"><label class="filebtn">파일 열기<input type="file" class="sr" accept=".txt,.docx,.hwpx,.pdf" data-file="planFile" aria-label="수업 지도안 파일"></label><small id="fileStatus" class="muted" role="status">글자가 있는 PDF, DOCX, HWPX, TXT · 최대 15MB</small></div>
<label for="raw">지도안 내용</label>
<textarea id="raw" rows="7" data-in="planText" placeholder="수업 주제: 물질의 상태 변화&#10;융해: 고체가 액체로 변해요.&#10;응고: 액체가 고체로 변해요.">${esc(plan)}</textarea>
<p id="planMsg" class="bad" role="alert" hidden></p>
<div class="actions">${btn('planExample', '예시 넣기')}${btn('planMake', '복습 활동 만들기', { cls: 'primary' })}</div>
<small class="muted">‘낱말: 설명’ 줄과 뜻을 풀어 쓴 문장을 규칙으로 찾아요. 낱말과 뜻을 확인한 뒤 저장해 주세요.</small>
<div id="draft">${draft ? editor() : ''}</div></section>`
}

function editor() {
  if (draft.thermal && !draft.cards) return `<div class="note"><h2>이 주제는 전용 실험이 준비되어 있어요</h2><p>선로와 생활 속 사례를 살펴보고, 바이메탈이 어느 쪽으로 휘는지 예측하고 관찰해요.</p><div class="actions">${btn('send', '학생에게 보내기', { a: 'heat', cls: 'primary' })}${btn('preview', '미리 해 보기', { a: 'heat' })}${btn('startHere', '이 기기에서 시작', { a: 'heat' })}</div><p>실험 대신 낱말 복습으로 만들 수도 있어요.</p>${btn('planCards', '개념 카드 4개 검토하기')}</div>`
  return `${draft.incomplete ? '<div class="note warn">지도안에서 낱말과 뜻을 두 쌍 이상 찾지 못했어요. 아래에 직접 채우거나, 지도안에 “낱말: 설명” 형식으로 두 줄 이상 넣어 주세요.</div>' : ''}
<h2 class="spaced" id="draftTitle" tabindex="-1">복습 내용 확인</h2><p>2~5개의 낱말과 설명으로 카드, 빈칸, 짝 맞추기 활동을 만들어요. 마지막에는 자신의 생각을 남겨요.</p>
<label>수업 주제<input id="lessonTitle" maxlength="80" value="${esc(draft.title)}" data-in="draftTitle"></label>
${draft.pairs.map((a, i) => `<fieldset class="word"><legend>낱말 ${i + 1}</legend><div class="wordrow"><label>낱말<input id="w${i}" maxlength="24" value="${esc(a[0])}" data-in="draftPair" data-n="${i}" data-f="0"></label><label>쉬운 설명<textarea id="m${i}" rows="2" maxlength="200" data-in="draftPair" data-n="${i}" data-f="1">${esc(a[1])}</textarea></label></div>
<label>힌트 <small class="muted">안 써도 돼요. 비우면 다른 낱말의 뜻과 비교하는 힌트가 나와요.</small><input maxlength="120" value="${esc(a[2] || '')}" data-in="draftPair" data-n="${i}" data-f="2" placeholder="예: 무엇이 무엇으로 바뀌었는지 봐요."></label>
${draft.pairs.length > 2 ? btn('wordDrop', '이 낱말 빼기', { a: i, more: `aria-label="낱말 ${i + 1} 빼기"` }) : ''}</fieldset>`).join('')}
<p id="draftMsg" class="bad" role="alert" ${problem ? '' : 'hidden'}>${esc(problem)}</p>
<div class="actions">${draft.pairs.length < 5 ? btn('wordAdd', '낱말 추가') : ''}${btn('planSave', editing ? '고친 내용 저장하기' : app.toUnits ? '낱말 복습으로 저장' : '수업 저장하기', { cls: app.toUnits ? '' : 'primary' })}${editing ? '' : btn('planToUnits', '이 내용으로 맞춤 활동 만들기', { cls: app.toUnits ? 'primary' : '' })}</div>`
}

const redraw = () => { problem = ''; $('draft').innerHTML = draft ? editor() : '' }
const tell = (id, text) => { const e = $(id); if (e) { e.hidden = !text; e.textContent = text } }
function complain(text, field) { problem = text; tell('draftMsg', text); $(field)?.focus() }

function check() {
  const p = draft.pairs.map(a => [0, 1, 2].map(k => String(a[k] || '').trim())), title = draft.title.trim()
  if (!title) return complain('수업 주제를 써 주세요.', 'lessonTitle')
  if (suspect({ title, pairs: p })) return complain('제목이나 낱말이 중간에 잘린 것 같아요. 확인해 주세요.', 'lessonTitle')
  for (const [i, a] of p.entries()) {
    if (!a[0]) return complain(`낱말 ${i + 1}을 써 주세요.`, 'w' + i)
    if (!a[1].replaceAll(a[0], '').trim()) return complain(`낱말 ${i + 1}의 설명을 써 주세요.`, 'm' + i)
    if (p.findIndex(x => x[0] === a[0]) < i) return complain(`‘${a[0]}’ 낱말이 두 번 있어요. 서로 다른 낱말을 써 주세요.`, 'w' + i)
    if (p.findIndex(x => x[1].replaceAll(x[0], '___') === a[1].replaceAll(a[0], '___')) < i) return complain('설명이 같은 낱말이 있어요. 뜻이 구분되게 써 주세요.', 'm' + i)
  }
  return { title, pairs: p }
}

on({
  newPlan: () => { app.toUnits = false; reset(); go('plan') },
  planToUnits: () => { const ok = check(); if (!ok) return; reset(); app.toUnits = false; useUpload(ok.title, ok.pairs) },
  editLesson: id => {
    const l = lessonById(id)
    if (!l || l.kind === 'heat') return
    reset()
    editing = BUILT_IN[id] ? null : id
    draft = { title: l.title, pairs: l.pairs.map(a => [a[0], a[1], a[2] || '']) }
    plan = ['수업 주제: ' + l.title, ...l.pairs.map(a => a[0] + ': ' + a[1])].join('\n')
    go('plan')
  },
  leavePlan: () => { reset(); const to = app.toUnits ? 'units' : 'teacher'; app.toUnits = false; go(to) },
  planExample: () => { plan = EXAMPLE_PLAN; $('raw').value = plan; draft = null; tell('planMsg', ''); redraw() },
  planMake: () => {
    if (!plan.trim()) { tell('planMsg', '지도안 내용이 비어 있어요. 글을 붙여 넣거나 파일을 열어 주세요. ‘예시 넣기’로 먼저 볼 수도 있어요.'); $('raw').focus(); return }
    tell('planMsg', '')
    draft = parse(plan)
    draft.pairs = draft.pairs.map(a => [...a])
    while (draft.pairs.length < 2) draft.pairs.push(['', ''])
    redraw(); $('draft').scrollIntoView({ block: 'start' }); $('draftTitle')?.focus({ preventScroll: true })
  },
  planCards: () => { draft.cards = true; redraw(); $('draftTitle').focus() },
  wordAdd: () => { draft.pairs.push(['', '']); redraw(); $('w' + (draft.pairs.length - 1)).focus() },
  wordDrop: a => { draft.pairs.splice(Number(a), 1); redraw(); $('draftTitle').focus() },
  planSave: () => {
    const ok = check()
    if (!ok) return
    const l = makeLesson(ok.title, ok.pairs)
    if (editing && editing !== l.id) dropLesson(editing)
    keepLesson(l); reset()
    app.note = `‘${l.title}’ 수업을 저장했어요. 학생에게 보내거나 이 기기에서 시작해 보세요.`
    say(app.note); go('teacher')
  },
})
onInput({
  planText: el => { plan = el.value; tell('planMsg', ''); if (draft && !editing) { draft = null; redraw() } },
  draftTitle: el => { draft.title = el.value; tell('draftMsg', '') },
  draftPair: el => { draft.pairs[el.dataset.n][el.dataset.f] = el.value; tell('draftMsg', '') },
  planFile: el => { const f = el.files[0]; el.value = ''; loadFile(f) },
})

async function loadFile(f) {
  if (!f) return
  const status = $('fileStatus')
  status.textContent = f.name + ' 파일을 읽고 있어요…'
  try {
    if (f.size > 15728640) throw Error('too big')
    const ext = f.name.split('.').pop().toLowerCase(), buf = await f.arrayBuffer()
    let txt = ''
    if (ext === 'txt') txt = await f.text()
    else if (ext === 'pdf') txt = await readPDF(buf)
    else if (['docx', 'hwpx'].includes(ext)) txt = await readZip(buf)
    if (!txt.trim()) throw Error('empty')
    if (!status.isConnected) return
    plan = txt; draft = null
    $('raw').value = txt; redraw(); tell('planMsg', '')
    status.textContent = '파일을 읽었어요. 내용을 확인하고 ‘복습 활동 만들기’를 눌러 주세요.'
  } catch { status.textContent = '내용을 읽지 못했어요. 스캔한 문서는 읽을 수 없어요. 지도안 내용을 아래에 붙여 넣어 주세요.' }
}

async function readPDF(buf) {
  const pdf = await import('../lib/pdf.min.mjs')
  pdf.GlobalWorkerOptions.workerSrc = new URL('../lib/pdf.worker.min.mjs', import.meta.url).href
  const doc = await pdf.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise
  let txt = ''
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i), content = await page.getTextContent()
    let last = null
    for (const it of content.items) {
      if (!it.str) continue
      const x = it.transform[4], y = it.transform[5]
      if (last) txt += Math.abs(y - last.y) > Math.max(3, it.height * .55) ? '\n' : x - last.x > it.height * 1.1 ? ' | ' : x - last.x > it.height * .22 ? ' ' : ''
      txt += it.str; last = { x: x + it.width, y }
      if (it.hasEOL) { txt += '\n'; last = null }
    }
    txt += '\n'
  }
  await doc.destroy()
  return txt
}

async function readZip(buf) {
  const v = new DataView(buf), u = i => v.getUint16(i, true), w = i => v.getUint32(i, true), dec = new TextDecoder()
  let end = buf.byteLength - 22, txt = '', total = 0
  while (end >= 0 && w(end) !== 0x06054b50) end--
  if (end < 0) throw Error('not zip')
  for (let n = u(end + 10), i = w(end + 16); n--;) {
    const name = dec.decode(buf.slice(i + 46, i + 46 + u(i + 28)))
    if (/^word\/document.xml$|^Contents\/section\d+\.xml$/i.test(name)) {
      const o = w(i + 42), start = o + 30 + u(o + 26) + u(o + 28)
      let part = buf.slice(start, start + w(i + 20))
      total += w(i + 24)
      if (total > 20000000) throw Error('too big')
      if (u(i + 10) === 8) part = await new Response(new Blob([part]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()
      const xml = new DOMParser().parseFromString(dec.decode(part), 'application/xml')
      for (const p of xml.getElementsByTagNameNS('*', 'p')) txt += Array.from(p.getElementsByTagNameNS('*', 't')).map(x => x.textContent).join('') + '\n'
    }
    i += 46 + u(i + 28) + u(i + 30) + u(i + 32)
  }
  return txt
}
