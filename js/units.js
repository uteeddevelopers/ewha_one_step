// 교과·단원을 골라 맞춤 복습 활동 만들기: 고르기 → 미리보기 → 자동 검수 → 교사 검토 → 저장
import { $, esc, app, on, onInput, btn, go, render, say, keepLesson, dropLesson, lessonById, openDialog, closeDialog, prefs, savePrefs } from './core.js'
import { listPlans, getPlan, standards, books, ready } from './plans.js'
import { FIELDS } from './plan-fields.js'
import { LEVELS, TYPES, FLAGS, preset, choose, another, build, metaOf, planFromPairs, SUBJECTS } from './bank.js'
import { reviewItem, RULES, answerOf } from './review.js'
import { rich, plain, figure } from './figures.js'
import { SET_STEPS } from './lessons.js'
import { aiReady, aiMake } from './ai.js'

const start = () => ({ subject: 'kor', kind: 'common', book: '', semester: '', major: '', minor: '', id: '', level: 'core', count: 6, types: Object.keys(TYPES), opts: preset('core'), upload: null, seed: 1 })
export let pick = { ...start(), ...(prefs.pick || {}), upload: null }
let plans = null, plan = null, shelf = [], failed = '', busy = false
let made = null // { items, log, title, editing }

/* ---------- 자료 불러오기 ---------- */
export async function loadUnits(force) {
  if (busy) return
  busy = true; failed = ''
  try {
    if (!plans || force) { plans = await listPlans(); shelf = await books() }
    if (pick.id && plan?.id !== pick.id || force) plan = pick.id ? await getPlan(pick.id) : null
  } catch { failed = '지도안을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.' }
  busy = false
  if (app.mode === 'units') render()
}
export const refresh = () => { plans = null; plan = null }
const keep = () => { const { upload, seed, ...rest } = pick; prefs.pick = rest; savePrefs() }

const sel = (name, label, list, value, more = '') => `<label>${label}<select data-change="unitPick" data-f="${name}" ${more}>${list.map(([v, t, off]) => `<option value="${esc(v)}" ${v === value ? 'selected' : ''} ${off ? 'disabled' : ''}>${esc(t)}</option>`).join('')}</select></label>`
const chips = (name, list, value) => `<div class="chips" role="group">${list.map(([v, t]) => btn('unitSet', t, { a: name + ',' + v, cls: String(v) === String(value) ? 'on' : '', more: `aria-pressed="${String(v) === String(value)}"` })).join('')}</div>`
const uniq = a => [...new Set(a)]

function scope() {
  let list = plans.filter(p => p.subject === pick.subject)
  const book = pick.kind === 'book' && shelf.find(b => b.id === pick.book)
  if (book) { const ids = new Set(book.units.flatMap(u => u.plans || [])); list = list.filter(p => ids.has(p.id)) }
  return list
}
function chooser() {
  const all = scope(), sem = all.filter(p => !pick.semester || String(p.semester) === pick.semester), majors = uniq(sem.map(p => p.major))
  const inMajor = sem.filter(p => !pick.major || p.major === pick.major), mids = uniq(inMajor.map(p => p.middle + ' › ' + p.minor))
  const topics = inMajor.filter(p => !pick.minor || p.middle + ' › ' + p.minor === pick.minor)
  const mybooks = shelf.filter(b => b.subject === pick.subject)
  return `<fieldset class="pickset"><legend>단원 고르기</legend>
<div class="fields">${sel('grade', '학년', [['1', '중학교 1학년'], ['2', '중학교 2학년 (준비 중)', true], ['3', '중학교 3학년 (준비 중)', true]], '1')}
${sel('source', '지도안', [['common', '2022 개정 공통형'], ...mybooks.map(b => ['book:' + b.id, `${b.publisher} (${b.author})${ready(b) ? '' : ' 준비 중'}`, !ready(b)])], pick.kind === 'book' ? 'book:' + pick.book : 'common')}</div>
<p class="flabel" id="subl">교과</p>${chips('subject', [['kor', '국어'], ['eng', '영어'], ['math', '수학']], pick.subject)}
<div class="fields">${sel('semester', '학기 (권장 순서)', [['', '전체'], ['1', '1학기'], ['2', '2학기']], pick.semester)}
${sel('major', '대단원', [['', '전체'], ...majors.map(m => [m, m || '단원 없음'])], pick.major)}
${sel('minor', '중단원 › 소단원', [['', '전체'], ...mids.map(m => [m, m])], pick.minor)}
${sel('id', '세부 학습 주제', [['', `고르세요 (${topics.length}개)`], ...topics.map(p => [p.id, p.topic + (p.own ? ' (내 지도안)' : p.changed ? ' (고친 지도안)' : '')])], pick.id)}</div></fieldset>`
}
function summary() {
  if (pick.upload) return `<div class="planbox"><div><h3 class="topic">${esc(pick.upload.topic)}</h3><p>올린 지도안에서 낱말 ${pick.upload.concepts.length}개를 읽었어요: ${pick.upload.concepts.map(c => esc(c.term)).join(', ')}</p><small>이 수업에는 올린 지도안의 내용을 먼저 써요.${plan ? ` 모자란 문항은 공통형 지도안 ‘${esc(plan.topic)}’에서 채워요.` : ' 위에서 단원도 고르면 모자란 문항을 공통형 지도안에서 채워요.'}</small></div><div class="actions">${btn('uploadDrop', '올린 지도안 빼기')}</div></div>`
  if (!pick.id) return `<div class="planbox empty0"><p>세부 학습 주제를 고르면 지도안이 바로 불러와져요.</p></div>`
  if (!plan) return '<div class="planbox"><p>지도안을 불러오는 중이에요…</p></div>'
  return `<div class="planbox"><div><h3 class="topic">${esc(plan.topic)}</h3><p>${plan.concepts.map(c => esc(c.term)).join(', ')}</p><small>${plan.standards.map(s => `[${s}]`).join(' ') || '성취기준 없음'} · ${esc(plan.period)} · ${esc(plan.status)}</small></div><div class="actions">${btn('planView', '지도안 미리보기', { a: plan.id })}${btn('planEdit', '고치기', { a: plan.id })}</div></div>`
}
function settings() {
  const o = pick.opts, tick = (act, k, label, onNow) => btn(act, `<span class="tick" aria-hidden="true">${onNow ? '✓' : ''}</span><span>${label}</span>`, { a: k, cls: onNow ? 'picked' : '', more: `aria-pressed="${onNow}"` })
  return `<fieldset class="pickset"><legend>학생에게 맞추기</legend>
<p class="flabel">학습 수준</p>${chips('level', Object.entries(LEVELS), pick.level)}<small class="muted">수준을 바꾸면 아래 지원도 알맞게 바뀌어요. 어느 수준이든 배우는 핵심은 같아요.</small>
<p class="flabel">학습 지원</p><div class="checks">${Object.entries(FLAGS).map(([k, t]) => tick('unitFlag', k, t, o[k])).join('')}</div>
<div class="fields">${sel('choices', '보기 개수', [['2', '2개'], ['3', '3개'], ['4', '4개']], String(o.choices))}${sel('count', '문항 수', [4, 5, 6, 8, 10, 12].map(n => [String(n), n + '개']), String(pick.count))}</div>
<p class="flabel">문항 유형</p><div class="checks">${Object.entries(TYPES).map(([k, t]) => tick('unitType', k, t, pick.types.includes(k))).join('')}</div></fieldset>`
}

export function unitsPage() {
  if (made) return reviewPage()
  if (!plans && !failed) loadUnits()
  else if (plans && pick.id && plan?.id !== pick.id && !failed) loadUnits()
  const can = !!(pick.upload || plan) && pick.types.length
  return `<section class="units"><div class="row"><h1 tabindex="-1">단원으로 복습 만들기</h1>${btn('unitLeave', '돌아가기')}</div>
<p>교과와 단원을 고르면 준비된 지도안으로 4단계 복습 활동을 만들어요.</p>
${failed ? `<div class="note warn" role="alert"><p>${failed}</p>${btn('unitRetry', '다시 불러오기')}</div>` : !plans ? '<p role="status">단원 목록을 불러오는 중이에요…</p>' : chooser() + summary()}
<p class="orline">지도안 파일이 있으면 그 내용으로 만들 수 있어요. ${btn('uploadPlan', '지도안 올리기', { cls: 'plain' })}</p>
${settings()}
<div class="actions">${btn('unitMake', '활동 만들기', { cls: 'primary wide', off: !can })}${can ? '' : `<small class="muted">${pick.types.length ? '먼저 세부 학습 주제를 골라 주세요.' : '문항 유형을 하나 이상 골라 주세요.'}</small>`}</div></section>`
}

/* ---------- 검토 ---------- */
const planFor = x => x.ref?.startsWith('up/') ? made.upload : made.plan || made.upload
const checks = i => reviewItem(made.items[i], planFor(made.items[i]), { level: made.level, before: made.items.slice(0, i) })
const gone = (x, n) => !x.options[n].ok && x.options.slice(0, n).filter(o => !o.ok).length >= pick.opts.choices - 1
function itemView(x, i) {
  const c = checks(i), bad = c.filter(k => !k.ok), opt = x.type === 'choice' ? `<ol class="ropts">${x.options.map((o, n) => `<li class="${o.ok ? 'ok' : ''}"><span class="${gone(x, n) ? 'cut' : ''}">${rich(o.t)}</span>${o.ok ? ' <b>정답</b>' : gone(x, n) ? ' <small>보기 개수 설정 때문에 나오지 않아요</small>' : ''}${o.fb ? `<small>${rich(o.fb)}</small>` : ''}</li>`).join('')}</ol>` : ''
  const other = x.type === 'essay' ? `<p><b>모범 답</b> ${rich(x.model)}</p><p><b>인정 기준</b> ${x.rubric.map(r => rich(r.point) + (r.need ? ' (꼭)' : '')).join(' / ')}</p>` : x.type === 'choice' ? '' : `<p><b>정답</b> ${rich(answerOf(x))}${x.unit ? ' ' + esc(x.unit) : ''}</p>${x.near?.length ? `<p><b>예상 오답</b> ${x.near.map(n => `${rich(n.t)} → ${rich(n.fb)}`).join(' / ')}</p>` : ''}`
  const from = x.edited ? '선생님이 고침' : x.ref.startsWith('up/') ? '올린 지도안' : x.ref.startsWith('g:') ? '계산으로 만든 문항' : x.ref.startsWith('ai') ? 'AI가 만든 문항' : /^[mke]\d\d$/.test(made.plan?.id) ? '공통형 지도안' : '내 지도안'
  return `<article class="ritem ${bad.length ? 'flag' : ''}"><div class="rhead"><span class="qn">${i + 1}</span><p><b>${SET_STEPS[x.stage - 1]}</b> · ${TYPES[x.type]} · ${LEVELS[x.level]} · ${esc(x.term || '')}</p><small>${from}</small></div>
${x.text ? `<details class="rtext"><summary>${rich(x.text.title)} (${esc(x.text.kind)})</summary><p>${rich(x.text.body)}</p></details>` : ''}
<p class="rq">${rich(pick.opts.easy && !x.edited ? x.eq || x.q : x.q)}</p>${x.fig && pick.opts.fig ? figure(x.fig) : ''}${opt}${other}
<details><summary>해설, 힌트, 검수 결과${bad.length ? ` <b class="badword">확인할 것 ${bad.length}개</b>` : ''}</summary><p><b>해설</b> ${rich(x.explain)}</p>${x.basis ? `<p><b>근거</b> ${rich(x.basis)}</p>` : ''}${x.calc ? `<p><b>계산 확인</b> ${esc(x.calc)} = ${esc(x.value)}</p>` : ''}<ol>${(x.hints || []).map(h => `<li>${rich(h)}</li>`).join('')}</ol><ul class="rules">${c.map(k => `<li class="${k.ok ? '' : 'no'}">${k.ok ? '✓' : '✕'} ${k.name}${k.ok ? '' : ': ' + esc(k.msg)}</li>`).join('')}</ul></details>
<div class="minor">${btn('itemEdit', '고치기', { a: i, cls: 'plain', more: `aria-label="${i + 1}번 고치기"` })}${btn('itemSwap', '다른 문항으로', { a: i, cls: 'plain', more: `aria-label="${i + 1}번을 다른 문항으로"` })}${made.items.length > 2 ? btn('itemDrop', '빼기', { a: i, cls: 'plain', more: `aria-label="${i + 1}번 빼기"` }) : ''}</div></article>`
}
function reviewPage() {
  const n = made.items.length, flags = made.items.filter((_, i) => checks(i).some(c => !c.ok)).length
  return `<section class="units review"><div class="row"><h1 tabindex="-1">문항 검토하기</h1>${btn('reviewBack', '설정으로')}</div>
<label>수업 이름<input data-in="unitTitle" maxlength="60" value="${esc(made.title)}"></label>
<div class="note"><p><b>자동 검수</b> 문항마다 ${RULES.length}가지를 확인했어요. ${flags ? `<b class="badword">확인할 문항이 ${flags}개 있어요.</b>` : '모두 통과했어요.'}</p>${made.log.length ? `<details><summary>검수에서 걸러 낸 문항 ${made.log.length}개</summary><ul>${made.log.map(l => `<li>${esc(plain(l.q)).slice(0, 80)}<small>${esc(l.why.join(' / '))}</small></li>`).join('')}</ul></details>` : ''}${made.short ? `<p>고른 유형으로 만들 수 있는 문항이 모자라 ${n}개만 만들었어요. 문항 유형을 더 고르면 늘어나요.</p>` : ''}<p>학생에게 보내기 전에 선생님이 한 번 더 읽어 주세요.</p></div>
${made.note ? `<p class="note warn" role="status">${esc(made.note)}</p>` : ''}
${made.items.map(itemView).join('')}
<div class="actions">${btn('unitAgain', '모두 새로 만들기')}${aiReady() ? btn('aiMore', 'AI로 문항 더 만들기') : ''}</div>
<div class="approve"><p id="approveMsg" class="bad" role="alert" ${flags ? '' : 'hidden'}>표시된 문항을 고치거나 다른 문항으로 바꾼 뒤 저장할 수 있어요.</p><div class="actions">${btn('unitTry', '학생 화면으로 미리 해 보기', { off: !!flags })}${btn('unitApprove', '검토했어요, 수업 저장', { cls: 'primary', off: !!flags })}</div></div></section>`
}
function make(newSeed) {
  if (newSeed) pick.seed = Math.floor(Math.random() * 1e6)
  const r = choose(plan, { level: pick.level, count: pick.count, types: pick.types, seed: pick.seed, upload: pick.upload })
  made = { ...r, title: made?.title || pick.upload?.topic || plan.topic, plan, upload: pick.upload, level: pick.level, seed: pick.seed, editing: made?.editing || null, note: '' }
}
const lesson = () => build({ title: made.title.trim() || made.plan?.topic || '오늘의 복습', ...(made.meta || metaOf(made.plan, made.upload)), level: made.level, opts: pick.opts, seed: made.seed, raws: made.items })

/* ---------- 문항 고치기 창 ---------- */
export function itemForm(x, act, a = '') {
  const f = (k, label, v, long) => `<label>${label}${long ? `<textarea rows="${long}" data-k="${k}">${esc(v)}</textarea>` : `<input data-k="${k}" value="${esc(v)}">`}</label>`
  const inner = x.type === 'choice' ? x.options.map((o, i) => `<fieldset class="word"><legend>${o.ok ? '정답 보기' : '틀린 보기 ' + (x.options.slice(0, i).filter(v => !v.ok).length + 1)}</legend>${f('o' + i, '보기', o.t)}${o.ok ? '' : f('b' + i, '골랐을 때 피드백', o.fb || '')}</fieldset>`).join('')
    : x.type === 'ox' ? `<label>정답<select data-k="answer"><option value="1" ${x.answer ? 'selected' : ''}>맞아요</option><option value="" ${x.answer ? '' : 'selected'}>아니에요</option></select></label>` + f('fb', '틀렸을 때 피드백', x.fb)
    : x.type === 'short' ? f('answers', '정답 (여러 표기는 줄을 바꿔 써요)', x.answers.join('\n'), 2) + f('unit', '단위', x.unit || '') + f('near', '예상 오답 | 피드백 (한 줄에 하나)', (x.near || []).map(n => n.t + ' | ' + n.fb).join('\n'), 3) + f('fb', '그 밖의 오답 피드백', x.fb)
    : x.type === 'order' ? f('seq', '맞는 순서 (한 줄에 하나)', x.seq.join('\n'), 5) + f('fb', '틀렸을 때 피드백', x.fb)
    : f('starter', '첫머리 도움말', x.starter || '') + f('model', '모범 답', x.model, 3) + f('rubric', '인정 기준 (한 줄에 하나)', x.rubric.map(r => r.point).join('\n'), 3)
  return `<div class="row"><h2>문항 고치기</h2>${btn('closeDialog', '닫기')}</div><div id="itemForm">${f('q', '문제', x.q, 3)}${x.text ? f('body', '지문', x.text.body, 6) : ''}${inner}${f('explain', '해설', x.explain, 2)}${f('hints', '힌트 (한 줄에 하나, 뒤로 갈수록 자세하게)', (x.hints || []).join('\n'), 3)}</div><p id="itemMsg" class="bad" role="alert" hidden></p><div class="actions">${btn(act, '고친 내용 적용', { a, cls: 'primary' })}</div>`
}
export function readItem(x) {
  const v = {}, ls = s => String(s || '').split('\n').map(t => t.trim()).filter(Boolean)
  $('itemForm').querySelectorAll('[data-k]').forEach(e => { v[e.dataset.k] = e.value.trim() })
  const y = { ...x, q: v.q, eq: v.q === x.q ? x.eq : v.q, explain: v.explain, hints: ls(v.hints), edited: true }
  delete y.value; delete y.calc
  if (x.text) y.text = { ...x.text, body: v.body }
  if (x.type === 'choice') y.options = x.options.map((o, i) => ({ ...o, t: v['o' + i], ...(o.ok ? {} : { fb: v['b' + i] }) })).filter(o => o.t)
  if (x.type === 'ox') y.answer = !!v.answer
  if (x.type === 'short') { y.answers = ls(v.answers); y.unit = v.unit; y.near = ls(v.near).map(l => { const [t, ...f] = l.split('|'); return { t: t.trim(), fb: f.join('|').trim() || v.fb } }) }
  if (x.type === 'order') y.seq = ls(v.seq)
  if (x.type === 'essay') { y.starter = v.starter; y.model = v.model; y.rubric = ls(v.rubric).map((point, i) => ({ point, need: x.rubric[i]?.need ?? false })); if (y.rubric.length && !y.rubric.some(r => r.need)) y.rubric[0].need = true }
  if (v.fb !== undefined) y.fb = v.fb
  return y
}

/* ---------- 지도안 미리보기 ---------- */
export async function openPlan(id) {
  let p, std
  try { [p, std] = await Promise.all([getPlan(id), standards()]) } catch { app.note = '지도안을 불러오지 못했어요.'; return openDialog(`<h2>지도안을 불러오지 못했어요</h2><p>인터넷 연결을 확인하고 다시 눌러 주세요.</p>${btn('closeDialog', '닫기', { cls: 'primary' })}`, 'narrow') }
  const show = f => {
    if (f.key === 'standards') return p.standards.map(s => `<p><b>[${s}]</b> ${esc(std.items[s]?.text || '')}</p>`).join('') + (p.standards.length ? `<small class="muted">출처: ${esc(std.source[p.subject] || '')}</small>` : '')
    if (f.key === 'concepts') return p.concepts.map(c => `<div class="cdef"><b>${rich(c.term)}</b><p>${rich(c.def)}</p><p>쉬운 설명: ${rich(c.easy)}</p>${c.example ? `<p>예: ${rich(c.example)}</p>` : ''}${c.nonExample ? `<p>예가 아닌 것: ${rich(c.nonExample)}</p>` : ''}</div>`).join('')
    if (f.key === 'activities') return `<ol>${p.activities.map(a => `<li><b>${SET_STEPS[(a.stage || 1) - 1]}</b> · ${a.min}분 · ${rich(a.title)}<br>${rich(a.text)}</li>`).join('')}</ol>`
    if (f.key === 'questions') return `<ul>${p.questions.map(q => `<li>${rich(q.ask)}<br><small>예상 응답: ${rich(q.expect)}</small></li>`).join('')}</ul>`
    if (f.key === 'misconceptions') return `<ul>${p.misconceptions.map(x => `<li><b>${rich(x.wrong)}</b><br>까닭: ${rich(x.why)}<br>교정: ${rich(x.fix)}<br>학생에게: ${rich(x.fb)}</li>`).join('')}</ul>`
    if (f.key === 'visual.guide') return `<p>${rich(p.visual.guide)}</p>${Object.values(p.visual.figs || {}).map(figure).join('')}`
    const t = f.get(p).split('\n').filter(Boolean)
    return t.length > 1 ? `<ul>${t.map(l => `<li>${rich(l)}</li>`).join('')}</ul>` : `<p>${rich(t[0] || '')}</p>`
  }
  const items = p.items.map((x, i) => `<li><small>${SET_STEPS[x.stage - 1]} · ${LEVELS[x.level]} · ${TYPES[x.type]}</small>${x.text && p.texts[x.text] ? `<small> · 지문 ‘${rich(p.texts[x.text].title)}’</small>` : ''}<p class="rq">${rich(x.q)}</p><p><b>정답</b> ${rich(answerOf(x))}</p><p><b>근거</b> ${rich(x.basis || '')}</p>${x.rubric ? `<p><b>서술형 인정 기준</b> ${x.rubric.map(r => rich(r.point) + (r.need ? ' (꼭)' : '')).join(' / ')}</p>` : ''}<p><b>힌트</b> ${(x.hints || []).map(rich).join(' → ')}</p>${x.options ? `<p><b>오답 피드백</b> ${x.options.filter(o => !o.ok).map(o => `${rich(o.t)}: ${rich(o.fb)}`).join(' / ')}</p>` : ''}</li>`).join('')
  openDialog(`<div class="row"><h2 class="topic">${esc(p.topic)}</h2>${btn('closeDialog', '닫기')}</div><p>${SUBJECTS[p.subject]} · 중1 · ${esc(p.major)} › ${esc(p.middle)} › ${esc(p.minor)}</p><dl class="planview">${FIELDS.filter(f => !['major', 'middle', 'minor', 'topic'].includes(f.key)).map(f => { const v = f.get(p).trim(); return v ? `<div><dt>${f.label}</dt><dd>${f.key === 'semester' ? `${p.semester}학기 (권장 순서)` : show(f)}</dd></div>` : '' }).join('')}${Object.keys(p.texts || {}).length ? `<div><dt>지문</dt><dd>${Object.values(p.texts).map(t => `<details><summary>${rich(t.title)} (${esc(t.kind)})</summary><p>${rich(t.body)}</p></details>`).join('')}</dd></div>` : ''}<div><dt>평가 문항 ${p.items.length}개</dt><dd><ol>${items}</ol></dd></div></dl><div class="actions">${btn('closeDialog', '닫기')}${btn('planEdit', '고치기', { a: p.id, cls: 'primary' })}</div>`, 'wide')
}

/* ---------- 동작 ---------- */
export function openUnits(id) { made = null; if (id) { pick.id = id; const p = plans?.find(x => x.id === id); if (p) { pick.subject = p.subject; pick.kind = 'common'; pick.semester = ''; pick.major = ''; pick.minor = '' } plan = null } go('units') }
export function useUpload(title, pairs) { pick.upload = planFromPairs(title, pairs); made = null; go('units') }
export async function editSet(l) {
  if (!l.src) return
  const s = l.src
  made = null
  pick.level = s.level; pick.opts = { ...s.opts }; pick.count = s.raws.length; pick.seed = s.seed; pick.upload = null
  let p = null
  try { if (s.planId && s.planId !== 'up') p = await getPlan(s.planId) } catch { /* 지도안을 못 불러와도 문항은 고칠 수 있다 */ }
  const up = s.raws.some(x => x.ref.startsWith('up/')) || !p ? planFromPairs(s.title, s.cards.length > 1 ? s.cards : [...s.cards, ['', '']]) : null
  if (p) { pick.id = p.id; pick.subject = p.subject; plan = p }
  made = { items: structuredClone(s.raws), log: [], short: 0, title: s.title, plan: p, upload: up, level: s.level, seed: s.seed, editing: l.id, note: '', meta: { subject: s.subject, planId: s.planId, cards: s.cards, goals: s.goals } }
  go('units')
}
on({
  openUnits: () => openUnits(),
  unitLeave: () => { made = null; go('teacher') },
  unitRetry: () => { failed = ''; loadUnits(true); render() },
  unitSet: a => {
    const [k, v] = a.split(',')
    if (k === 'subject' && pick.subject !== v) Object.assign(pick, { subject: v, kind: 'common', book: '', semester: '', major: '', minor: '', id: '' }), plan = null
    if (k === 'level') { pick.level = v; pick.opts = preset(v) }
    keep(); render()
  },
  unitFlag: k => { pick.opts = { ...pick.opts, [k]: !pick.opts[k] }; keep(); render() },
  unitType: k => { pick.types = pick.types.includes(k) ? pick.types.filter(t => t !== k) : [...pick.types, k]; keep(); render() },
  uploadPlan: (a, el) => { app.toUnits = true; go('plan') },
  uploadDrop: () => { pick.upload = null; render() },
  planView: id => openPlan(id),
  unitMake: () => { made = null; try { make(true) } catch (e) { console.error(e); failed = '활동을 만들지 못했어요. 다른 유형이나 수준을 골라 다시 눌러 주세요.' } render({ top: true }); say('문항을 만들고 자동으로 검수했어요.') },
  unitAgain: () => { const m = made; if (!plan && !pick.upload) { made.note = '지도안을 불러올 수 없어 새로 만들지 못했어요.'; return render() } make(true); made.editing = m.editing; render({ top: true }) },
  reviewBack: () => { made = null; render({ top: true }) },
  itemDrop: a => { made.items.splice(+a, 1); made.note = ''; render() },
  itemSwap: a => {
    const x = another(made.plan, made.items, +a, { level: made.level, types: pick.types, upload: made.upload, seed: Math.floor(Math.random() * 1e6) })
    if (x) { made.items[+a] = x; made.note = ''; say(`${+a + 1}번을 다른 문항으로 바꿨어요.`) } else made.note = '이 조건에 맞는 다른 문항이 더 없어요. 문항 유형을 더 고르거나 직접 고쳐 주세요.'
    render()
  },
  itemEdit: a => openDialog(itemForm(made.items[+a], 'itemSave', a), 'wide'),
  itemSave: a => {
    const y = readItem(made.items[+a]), bad = reviewItem(y, planFor(y), { level: made.level, before: made.items.filter((_, i) => i < +a) }).filter(c => !c.ok)
    if (bad.length) { const e = $('itemMsg'); e.hidden = false; e.textContent = bad.map(b => b.name + ': ' + b.msg).join(' '); return }
    made.items[+a] = y; closeDialog(); render(); say('고친 내용을 적용했어요.')
  },
  unitTry: () => { const l = lesson(); delete l.src; app.back = 'units'; app.tryLesson = l; document.dispatchEvent(new CustomEvent('trylesson')) },
  unitApprove: () => {
    const l = lesson()
    if (made.editing && made.editing !== l.id) dropLesson(made.editing)
    keepLesson(l); made = null; pick.upload = null
    app.note = lessonById(l.id) ? `‘${l.title}’ 수업을 저장했어요. 학생에게 보내거나 이 기기에서 시작해 보세요.` : '이 기기에 저장하지 못했어요. 쓰지 않는 수업을 지운 뒤 다시 해 주세요.'
    say(app.note); go('teacher')
  },
  aiMore: () => openDialog(`<div class="row"><h2>AI로 문항 더 만들기</h2>${btn('closeDialog', '닫기')}</div><p>지도안 내용만 보내고 학생 정보는 보내지 않아요. 만든 문항도 똑같이 자동 검수를 거쳐요. 사이트 주인의 AI 사용량이 들어요.</p><label>선생님 코드<input id="aiCode" type="password" autocomplete="off" data-enter="aiGo"></label><p id="aiMsg" role="status"></p><div class="actions">${btn('aiGo', '문항 3개 만들기', { cls: 'primary' })}</div>`, 'narrow'),
  aiGo: async (a, el) => {
    const code = $('aiCode').value.trim(), msg = $('aiMsg')
    if (!code) return $('aiCode').focus()
    if (el?.tagName === 'BUTTON') el.disabled = true
    msg.textContent = '만들고 있어요. 30초쯤 걸릴 수 있어요.'
    const r = await aiMake(made.plan || made.upload, { level: made.level, types: pick.types, code, have: made.items.map(x => x.q) })
    if (el?.tagName === 'BUTTON') el.disabled = false
    if (r.error) { if (msg.isConnected) msg.textContent = r.error; return }
    let added = 0
    for (const x of r.items) { const c = reviewItem(x, made.plan || made.upload, { level: made.level, before: made.items }); if (c.every(k => k.ok)) { made.items.push(x); added++ } else made.log.push({ q: x.q, why: c.filter(k => !k.ok).map(k => k.name + ': ' + k.msg) }) }
    made.items.sort((p, q) => p.stage - q.stage); made.note = added ? `AI가 만든 문항 ${added}개를 더했어요. 내용이 맞는지 꼭 읽어 봐 주세요.` : 'AI가 만든 문항이 검수를 통과하지 못했어요. 지금 문항은 그대로예요.'
    closeDialog(); render()
  },
})
onInput({
  unitTitle: el => { made.title = el.value },
  unitPick: el => {
    const f = el.dataset.f, v = el.value
    if (f === 'choices') pick.opts = { ...pick.opts, choices: +v }
    else if (f === 'count') pick.count = +v
    else if (f === 'source') { const b = v.startsWith('book:'); Object.assign(pick, { kind: b ? 'book' : 'common', book: b ? v.slice(5) : '', semester: '', major: '', minor: '', id: '' }); plan = null }
    else { pick[f] = v; if (f === 'semester') { pick.major = ''; pick.minor = '' } if (f === 'major') pick.minor = ''; if (f !== 'id') { pick.id = ''; plan = null } else { plan = null; const p = plans.find(x => x.id === v); if (p) { pick.major = p.major; pick.minor = p.middle + ' › ' + p.minor } } }
    keep(); render()
    document.querySelector(`[data-f="${f}"]`)?.focus()
  },
})
