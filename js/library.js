// 지도안 관리: 목록, 검색, 편집, 복제, 가져오기·내보내기, 교과서 연결, 변경 이력, 문항 생성 시험
import { $, esc, app, on, onInput, btn, go, render, say, openDialog, closeDialog, confirmBox, saveFile } from './core.js'
import { listPlans, getPlan, savePlan, undoPlan, canUndo, dropPlan, history, blankPlan, newPlanId, importPlans, isBuiltin, STATUS, standards, books, saveBook, dropBook, ready } from './plans.js'
import { FIELDS, missing, problem, repair, toCSV, fromCSV } from './plan-fields.js'
import { SUBJECTS, LEVELS, TYPES, choose } from './bank.js'
import { stamp } from './summary.js'
import { rich } from './figures.js'
import { openPlan, openUnits, itemForm, readItem, refresh } from './units.js'
import { reviewItem, answerOf } from './review.js'

let plans = null, shelf = null, find = { q: '', subject: '', status: '', tab: 'plans' }, edit = null, book = null, note = '', failed = false, busy = false
const SUB = [['kor', '국어'], ['eng', '영어'], ['math', '수학']]
async function loadAll() {
  if (busy) return
  busy = true; failed = false
  try { plans = await listPlans(); shelf = await books() } catch { failed = true }
  busy = false
  if (app.mode === 'library') render()
}
const reload = () => { plans = null; refresh(); loadAll() }
const flat = s => String(s).replace(/\s/g, '').toLowerCase()
const chips = (act, list, value) => `<div class="chips" role="group">${list.map(([v, t]) => btn(act, t, { a: v, cls: v === value ? 'on' : '', more: `aria-pressed="${v === value}"` })).join('')}</div>`

function found() {
  const q = flat(find.q)
  return plans.filter(p => (!find.subject || p.subject === find.subject) && (!find.status || p.status === find.status) && (!q || flat([p.major, p.middle, p.minor, p.topic, ...p.terms, ...p.elements, ...p.standards].join(' ')).includes(q)))
}
function planRow(p) {
  return `<article class="lesson plan-row"><div class="about"><small>${SUBJECTS[p.subject]} · ${p.semester}학기 · ${esc(p.major || '단원 없음')} › ${esc(p.middle)}</small><h3 class="topic">${esc(p.topic)}</h3><p>${p.terms.map(esc).join(', ')}</p><small>${p.standards.map(s => `[${s}]`).join(' ') || '성취기준 없음'} · 문항 ${p.n}개${p.own ? ' · 내 지도안' : p.changed ? ' · 고친 지도안' : ''}</small></div>
<div class="side-act"><label>검토 상태<select data-change="planStatus" data-a="${p.id}">${STATUS.map(s => `<option ${s === p.status ? 'selected' : ''}>${s}</option>`).join('')}</select></label></div>
<div class="minor">${[['planView', '미리보기'], ['planEdit', '고치기'], ['planClone', '복제'], ['planTest', '문항 만들기 시험'], ['planUse', '이 지도안으로 수업 만들기'], ['planHistory', '변경 이력']].map(([a, t]) => btn(a, t, { a: p.id, cls: 'plain', more: `aria-label="${esc(p.topic)} ${t}"` })).join('')}${p.own ? btn('planDrop', '삭제', { a: p.id, cls: 'plain' }) : p.changed ? btn('planReset', '처음 지도안으로', { a: p.id, cls: 'plain' }) : ''}</div></article>`
}
function booksView() {
  return `<p>교과서 단원을 공통형 지도안과 이어 두면, 단원을 고를 때 우리 학교 교과서 순서로 볼 수 있어요. 교과서 본문은 저장하지 않아요. 단원 이름을 확인해 연결하기 전까지는 ‘준비 중’이라 수업 만들기에서 고를 수 없어요.</p>
${SUB.map(([s, t]) => `<h3 class="sect2">${t}</h3><table class="list"><thead><tr><th scope="col">출판사(대표 저자)</th><th scope="col">교과서</th><th scope="col">연결한 단원</th><th scope="col">상태</th><th scope="col"><span class="sr">연결</span></th></tr></thead><tbody>${shelf.filter(b => b.subject === s).map(b => `<tr><th scope="row">${esc(b.publisher)} (${esc(b.author)})</th><td data-label="교과서">${esc(b.title)}</td><td data-label="연결한 단원">${(b.units || []).filter(u => u.plans?.length).length}개</td><td data-label="상태">${ready(b) ? '<b>사용</b>' : '준비 중'}</td><td>${btn('bookEdit', '단원 연결', { a: b.id, more: `aria-label="${esc(b.publisher)} ${esc(b.author)} 단원 연결"` })}</td></tr>`).join('')}</tbody></table>`).join('')}
<div class="actions">${btn('bookNew', '다른 교과서 추가')}</div>`
}
export function libraryPage() {
  if (edit) return editPage()
  if (book) return bookPage()
  if (!plans && !failed) loadAll()
  const msg = note; if (plans) note = ''
  const list = plans ? found() : []
  return `<section class="library"><div class="row"><h1 tabindex="-1">지도안 관리</h1>${btn('libLeave', '돌아가기')}</div>
${msg ? `<p class="note" role="status">${esc(msg)}</p>` : ''}${failed ? `<div class="note warn" role="alert"><p>지도안을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.</p>${btn('libRetry', '다시 불러오기')}</div>` : ''}
${chips('libTab', [['plans', '지도안'], ['books', '교과서 연결']], find.tab)}
${!plans ? failed ? '' : '<p role="status">불러오는 중이에요…</p>' : find.tab === 'books' ? booksView() : `<div class="fields"><label>찾기<input type="search" data-in="libFind" value="${esc(find.q)}" placeholder="단원, 주제, 용어, 성취기준 번호"></label><label>교과<select data-change="libSubject"><option value="">전체</option>${SUB.map(([v, t]) => `<option value="${v}" ${v === find.subject ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label>검토 상태<select data-change="libStatus"><option value="">전체</option>${STATUS.map(s => `<option ${s === find.status ? 'selected' : ''}>${s}</option>`).join('')}</select></label></div>
<div class="actions">${btn('planNew', '새 지도안 쓰기', { cls: 'primary' })}<label class="filebtn">파일에서 가져오기<input type="file" class="sr" accept=".json,.csv" multiple data-file="planImport"></label>${btn('planExport', 'JSON으로 저장', { a: 'json' })}${btn('planExport', '표(CSV)로 저장', { a: 'csv' })}</div>
<small class="muted">저장은 지금 찾은 ${list.length}개만 해요. 고친 지도안은 이 브라우저에 저장돼요. 다른 기기에서도 쓰려면 파일로 저장해 옮겨 주세요. 기본 지도안은 어느 기기에서나 볼 수 있어요.</small>
<p class="count" role="status" id="libCount">지도안 ${list.length}개</p><div class="lessons" id="libList">${list.map(planRow).join('') || '<p>맞는 지도안이 없어요. 찾는 말을 줄여 보세요.</p>'}</div>`}</section>`
}

/* ---------- 편집 ---------- */
function editPage() {
  const p = edit.p
  return `<section class="plan library"><div class="row"><h1 tabindex="-1">${edit.isNew ? '새 지도안 쓰기' : '지도안 고치기'}</h1>${btn('editLeave', '저장 안 하고 나가기')}</div>
<p>${isBuiltin(p.id) ? '기본 지도안을 고치면 이 기기에서만 바뀌고, 언제든 처음으로 되돌릴 수 있어요.' : '핵심 개념을 두 개 이상 쓰면 문항을 자동으로 만들 수 있어요.'}</p>
<label>교과<select data-change="editSubject">${SUB.map(([v, t]) => `<option value="${v}" ${v === p.subject ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
${FIELDS.map((f, i) => { const v = f.get(p), n = v.split('\n').reduce((a, l) => a + Math.max(1, Math.ceil(l.length / 60)), 0); return `<label>${f.label}${f.help ? `<small class="muted fhelp">${f.help}</small>` : ''}${f.long ? `<textarea rows="${Math.min(12, Math.max(2, n))}" data-in="editField" data-n="${i}">${esc(v)}</textarea>` : `<input data-in="editField" data-n="${i}" value="${esc(v)}">`}</label>` }).join('')}
<h2 class="spaced">평가 문항 ${p.items.length}개</h2><ol class="eitems">${p.items.map((x, i) => `<li><p class="rq">${rich(x.q)}</p><small>정답 ${rich(answerOf(x))} · ${LEVELS[x.level]} · ${TYPES[x.type]}</small><div class="minor">${btn('editItem', '고치기', { a: i, cls: 'plain' })}${btn('editItemDrop', '빼기', { a: i, cls: 'plain' })}</div></li>`).join('')}</ol>
<div class="actions">${Object.entries(TYPES).map(([k, t]) => btn('editItemAdd', `${t} 문항 추가`, { a: k, cls: 'small' })).join('')}</div>
<p id="editMsg" class="bad" role="alert" hidden></p><div class="actions">${btn('editSave', '지도안 저장', { cls: 'primary' })}</div></section>`
}
const sync = () => document.querySelectorAll('[data-in=editField]').forEach(e => { const f = FIELDS[e.dataset.n]; if (e.value.trim() !== f.get(edit.p).trim()) f.set(edit.p, e.value) })
const starter = { choice: { options: [{ t: '', ok: true }, { t: '', fb: '' }, { t: '', fb: '' }, { t: '', fb: '' }] }, ox: { answer: true, fb: '' }, short: { answers: [''], near: [], fb: '' }, order: { seq: ['', '', ''], fb: '' }, essay: { starter: '', model: '', rubric: [{ point: '', need: true }], fb: '한 번 더 읽어 봐요.' } }

/* ---------- 교과서 연결 ---------- */
function bookPage() {
  const b = book.b, list = plans.filter(p => p.subject === b.subject)
  return `<section class="library plan"><div class="row"><h1 tabindex="-1">교과서 단원 연결</h1>${btn('bookLeave', '돌아가기')}</div>
<div class="fields">${[['publisher', '출판사'], ['author', '대표 저자'], ['title', '교과서 이름']].map(([k, t]) => `<label>${t}<input data-in="bookField" data-k="${k}" value="${esc(b[k] || '')}"></label>`).join('')}</div>
<p class="muted">교육과정 ${esc(b.curriculum)} · 중1 ${SUBJECTS[b.subject]}${b.check ? ' · ' + esc(b.check) : ''}<br>출처: ${esc(b.source || '교사 입력')}</p>
<h2>단원과 지도안</h2><p>교과서 차례를 보고 단원 이름을 쓰고, 맞는 공통형 지도안을 골라요.</p>
${(b.units || []).map((u, i) => `<fieldset class="word"><legend>단원 ${i + 1}</legend><div class="fields">${[['major', '대단원'], ['middle', '중단원'], ['minor', '소단원'], ['topic', '학습 주제']].map(([k, t]) => `<label>${t}<input data-in="unitField" data-n="${i}" data-k="${k}" value="${esc(u[k] || '')}"></label>`).join('')}<label>학기<select data-change="unitField" data-n="${i}" data-k="semester"><option value="1" ${u.semester == 1 ? 'selected' : ''}>1학기</option><option value="2" ${u.semester == 2 ? 'selected' : ''}>2학기</option></select></label></div>
<p>${(u.plans || []).map(id => { const p = list.find(x => x.id === id); return btn('unlink', `${esc(p?.topic || id)} ✕`, { a: i + ',' + id, cls: 'small', more: `aria-label="${esc(p?.topic || id)} 연결 끊기"` }) }).join(' ') || '<span class="muted">아직 이은 지도안이 없어요.</span>'}</p>
<label>지도안 잇기<select data-change="link" data-n="${i}"><option value="">고르세요</option>${list.filter(p => !(u.plans || []).includes(p.id)).map(p => `<option value="${p.id}">${esc(p.middle.replace(/^\d+\.\s*/, ''))} › ${esc(p.topic)}</option>`).join('')}</select></label>${btn('unitDrop', '이 단원 빼기', { a: i, cls: 'plain' })}</fieldset>`).join('')}
<div class="actions">${btn('unitAdd', '단원 추가')}</div>
<label class="useit">수업 만들기에서<select data-change="bookStatus"><option value="준비 중" ${b.status === '사용' ? '' : 'selected'}>준비 중 (고를 수 없음)</option><option value="사용" ${b.status === '사용' ? 'selected' : ''}>사용 (단원을 확인했어요)</option></select></label>
<p id="bookMsg" class="bad" role="alert" hidden></p><div class="actions">${btn('bookSave', '연결 저장', { cls: 'primary' })}${/^x/.test(b.id) ? btn('bookDrop', '교과서 삭제', { a: b.id }) : ''}</div>
${b.history?.length ? `<small class="muted">마지막 저장 ${stamp(b.history[0].at)}</small>` : ''}</section>`
}

async function startEdit(id) {
  try { edit = { p: repair(await getPlan(id)), isNew: false } } catch { return openDialog(`<h2>지도안을 불러오지 못했어요</h2><p>인터넷 연결을 확인해 주세요.</p>${btn('closeDialog', '닫기', { cls: 'primary' })}`, 'narrow') }
  closeDialog(); find.tab = 'plans'; edit.back = app.mode === 'units' ? 'units' : 'library'; go('library')
}
const leave = () => { const to = edit?.back || 'library'; edit = null; refresh(); plans = null; to === 'units' ? openUnits() : go('library') }

on({
  openLibrary: () => { edit = null; book = null; plans = null; go('library') },
  libLeave: () => go('teacher'), libRetry: () => { failed = false; reload(); render() }, libTab: a => { find.tab = a; render() },
  planEdit: startEdit,
  planNew: () => { edit = { p: blankPlan(find.subject || 'kor'), isNew: true, back: 'library' }; go('library') },
  planClone: async id => {
    try { const p = await getPlan(id); p.base = p.base || (isBuiltin(id) ? id : undefined); p.id = newPlanId(); p.topic += ' (복사본)'; p.status = STATUS[0]; delete p.order; const r = savePlan(p, '복제해서 만듦'); note = r.error || `‘${p.topic}’ 지도안을 만들었어요.` } catch { note = '복제하지 못했어요. 인터넷 연결을 확인해 주세요.' }
    reload()
  },
  planUse: id => openUnits(id),
  planTest: async id => {
    let p
    try { p = await getPlan(id) } catch { note = '지도안을 불러오지 못했어요.'; return render() }
    const rows = Object.keys(LEVELS).map(level => { const r = choose(p, { level, count: 8, types: Object.keys(TYPES), seed: Math.floor(Math.random() * 1e6) }); return `<h3>${LEVELS[level]} · ${r.items.length}개 만듦${r.log.length ? `, 검수에서 ${r.log.length}개 거름` : ''}</h3><ol>${r.items.map(x => `<li><p class="rq">${rich(x.q)}</p><small>정답 ${rich(answerOf(x))}</small></li>`).join('')}</ol>` })
    openDialog(`<div class="row"><h2 class="topic">${esc(p.topic)} 문항 만들기 시험</h2>${btn('closeDialog', '닫기')}</div>${rows.join('')}`, 'wide')
  },
  planHistory: id => { const h = history(id); openDialog(`<div class="row"><h2>변경 이력</h2>${btn('closeDialog', '닫기')}</div>${h.length ? `<ol>${h.map(x => `<li>${stamp(x.at)} · ${esc(x.what)}</li>`).join('')}</ol>${canUndo(id) ? btn('planUndo', '바로 전 내용으로 되돌리기', { a: id }) : ''}` : '<p>아직 고친 적이 없는 기본 지도안이에요.</p>'}`, 'narrow') },
  planUndo: id => { undoPlan(id); closeDialog(); note = '바로 전 내용으로 되돌렸어요.'; reload() },
  planReset: async id => { if (!await confirmBox({ title: '처음 지도안으로 되돌릴까요?', body: '이 기기에서 고친 내용과 변경 이력이 지워져요.', ok: '되돌리기', danger: true })) return; dropPlan(id); note = '처음 지도안으로 되돌렸어요.'; reload() },
  planDrop: async id => { if (!await confirmBox({ title: '이 지도안을 지울까요?', body: '내가 만든 지도안이라 지우면 되돌릴 수 없어요. 이미 저장한 수업은 그대로 남아요.', ok: '지도안 지우기', danger: true })) return; dropPlan(id); note = '지도안을 지웠어요.'; reload() },
  planExport: async kind => {
    const list = found()
    say('파일을 만들고 있어요.')
    try {
      const all = await Promise.all(list.map(p => getPlan(p.id)))
      if (kind === 'csv') saveFile('이해톡톡_지도안.csv', new Blob([toCSV(all)], { type: 'text/csv;charset=utf-8' }))
      else saveFile('이해톡톡_지도안.json', new Blob([JSON.stringify({ app: '이해톡톡', type: 'plans', saved: new Date().toISOString(), plans: all }, null, 1)], { type: 'application/json' }))
    } catch { note = '파일로 저장하지 못했어요. 인터넷 연결을 확인해 주세요.'; render() }
  },
  editLeave: async () => { if (!await confirmBox({ title: '저장하지 않고 나갈까요?', body: '지금 고친 내용은 사라져요.', ok: '나가기', cancel: '계속 고치기' })) return; leave() },
  editItem: a => { sync(); const x = edit.p.items[+a]; openDialog(itemForm({ ...x, text: typeof x.text === 'string' ? undefined : x.text }, 'editItemSave', a), 'wide') },
  editItemSave: a => {
    const old = edit.p.items[+a], y = { ...readItem({ ...old, text: typeof old.text === 'string' ? undefined : old.text }), id: old.id }
    delete y.edited; if (typeof old.text === 'string') y.text = old.text
    const bad = reviewItem({ ...y, fig: typeof y.fig === 'string' ? edit.p.visual.figs[y.fig] : y.fig, text: typeof y.text === 'string' ? edit.p.texts[y.text] : y.text }, edit.p, { level: y.level }).filter(c => !c.ok)
    if (bad.length) { const e = $('itemMsg'); e.hidden = false; e.textContent = bad.map(b => b.name + ': ' + b.msg).join(' '); return }
    edit.p.items[+a] = y; closeDialog(); render()
  },
  editItemDrop: a => { sync(); edit.p.items.splice(+a, 1); render() },
  editItemAdd: type => {
    sync(); repair(edit.p)
    if (!edit.p.concepts.length) { const e = $('editMsg'); e.hidden = false; e.textContent = '문항을 추가하려면 핵심 개념을 먼저 써 주세요.'; return }
    const c = edit.p.concepts[0], ids = new Set(edit.p.items.map(x => x.id)); let n = 1; while (ids.has('i' + n)) n++
    edit.p.items.push({ id: 'i' + n, type, stage: type === 'essay' ? 4 : 2, level: 'core', goal: c.goal, c: c.id, q: '', eq: '', basis: '교사 작성', explain: '', hints: [], ...structuredClone(starter[type]) })
    render(); openDialog(itemForm(edit.p.items.at(-1), 'editItemSave', edit.p.items.length - 1), 'wide')
  },
  editSave: async () => {
    sync()
    const msg = t => { const e = $('editMsg'); e.hidden = false; e.textContent = t; e.scrollIntoView({ block: 'nearest' }) }
    try { const std = (await standards()).items, wrong = edit.p.standards.filter(s => !Object.hasOwn(std, s)); if (wrong.length) return msg(`교육부 고시에서 찾을 수 없는 성취기준 번호예요: ${wrong.join(', ')}`) } catch { return msg('성취기준을 확인하지 못했어요. 인터넷 연결을 확인해 주세요.') }
    edit.p.items = edit.p.items.filter(x => x.q)
    const why = problem(repair(edit.p))
    if (why) return msg(why)
    if (edit.p.status === STATUS[0]) edit.p.status = STATUS[1]
    const r = savePlan(edit.p, edit.isNew ? '새로 씀' : '내용을 고침')
    if (r.error) return msg(r.error)
    const gap = missing(r.plan)
    note = `‘${r.plan.topic}’ 지도안을 저장했어요.${gap.length ? ` 아직 비어 있는 항목: ${gap.join(', ')}` : ''}`
    say(note); leave()
  },
  bookEdit: id => { const b = shelf.find(x => x.id === id); if (b) { book = { b: structuredClone(b) }; go('library') } },
  bookNew: () => { book = { b: { id: 'x' + Date.now().toString(36), curriculum: '2022 개정', subject: find.subject || 'kor', grade: 1, publisher: '', author: '', title: '', status: '준비 중', units: [], source: '교사 입력' } }; openDialog(`<h2>어느 교과의 교과서인가요?</h2><div class="actions">${SUB.map(([v, t]) => btn('bookSubject', t, { a: v })).join('')}</div>`, 'narrow') },
  bookSubject: v => { book.b.subject = v; closeDialog(); go('library') },
  bookLeave: () => { book = null; render({ top: true }) },
  unitAdd: () => { book.b.units.push({ semester: 1, major: book.b.units.at(-1)?.major || '', middle: '', minor: '', topic: '', plans: [] }); render() },
  unitDrop: a => { book.b.units.splice(+a, 1); render() },
  unlink: a => { const [i, id] = a.split(','); const u = book.b.units[+i]; u.plans = u.plans.filter(p => p !== id); render() },
  bookDrop: async id => { if (!await confirmBox({ title: '이 교과서를 지울까요?', body: '단원 연결이 함께 지워져요. 지도안은 그대로 남아요.', ok: '교과서 지우기', danger: true })) return; dropBook(id); book = null; refresh(); reload() },
  bookSave: () => {
    const b = book.b, msg = t => { const e = $('bookMsg'); e.hidden = false; e.textContent = t }
    if (!b.publisher.trim() || !b.title.trim()) return msg('출판사와 교과서 이름을 써 주세요.')
    if (b.status === '사용' && !b.units.some(u => u.major && u.plans?.length)) return msg('사용하려면 단원 이름을 쓰고 지도안을 하나 이상 이어 주세요.')
    if (!saveBook(b)) return msg('이 기기에 저장하지 못했어요.')
    note = `${b.publisher} 교과서 연결을 저장했어요.`; book = null; find.tab = 'books'; refresh(); reload()
  },
})
let typing
onInput({
  libFind: el => { find.q = el.value; clearTimeout(typing); typing = setTimeout(() => { const l = $('libList'); if (!l) return; const f = found(); l.innerHTML = f.map(planRow).join('') || '<p>맞는 지도안이 없어요. 찾는 말을 줄여 보세요.</p>'; $('libCount').textContent = `지도안 ${f.length}개` }, 150) },
  libSubject: el => { find.subject = el.value; render() }, libStatus: el => { find.status = el.value; render() },
  planStatus: async el => { try { const p = await getPlan(el.dataset.a); p.status = el.value; const r = savePlan(p, `검토 상태: ${el.value}`); note = r.error || `‘${p.topic}’의 검토 상태를 ‘${el.value}’로 바꿨어요.` } catch { note = '바꾸지 못했어요. 인터넷 연결을 확인해 주세요.' } reload() },
  editField: () => {}, editSubject: el => { sync(); edit.p.subject = el.value },
  bookField: el => { book.b[el.dataset.k] = el.value }, unitField: el => { book.b.units[el.dataset.n][el.dataset.k] = el.dataset.k === 'semester' ? +el.value : el.value },
  bookStatus: el => { book.b.status = el.value }, link: el => { if (el.value) { const u = book.b.units[el.dataset.n]; u.plans = [...(u.plans || []), el.value]; render() } },
  planImport: async el => {
    const files = [...el.files], sum = { added: 0, changed: 0, same: 0, failed: [], dropped: 0 }
    el.value = ''
    for (const f of files) {
      try {
        if (f.size > 2e7) throw Error('파일이 너무 커요.')
        const t = await f.text(), data = f.name.toLowerCase().endsWith('.csv') ? fromCSV(t) : (d => Array.isArray(d) ? d : d.plans || [d])(JSON.parse(t))
        const r = await importPlans(data)
        sum.added += r.added; sum.changed += r.changed; sum.same += r.same; sum.dropped += r.dropped; sum.failed.push(...r.failed)
      } catch (e) { sum.failed.push(`${f.name}: ${/JSON|token|Unexpected/.test(e.message) ? '읽을 수 없는 파일이에요.' : e.message}`) }
    }
    note = [`새 지도안 ${sum.added}개, 바뀐 지도안 ${sum.changed}개를 가져왔어요.`, sum.same ? `이미 같은 내용인 ${sum.same}개는 건너뛰었어요.` : '', sum.dropped ? `고시에 없는 성취기준 번호 ${sum.dropped}개는 뺐어요.` : '', sum.failed.length ? `가져오지 못한 것 ${sum.failed.length}개: ${sum.failed.slice(0, 5).join(' / ')}` : ''].filter(Boolean).join(' ')
    reload()
  },
})

