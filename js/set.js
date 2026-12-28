// 맞춤 활동: 지도안에서 만든 문항을 4단계로 푼다.
import { $, app, on, onInput, btn, esc, render, save, say } from './core.js'
import { SET_STEPS } from './lessons.js'
import { SUBJECTS, gradeShort } from './bank.js'
import { rich, plain, figure } from './figures.js'
import { dictating, endDictation } from './speech.js'
import { layout, title, option, primary, log, step, thoughtPage, showNext, micBox } from './student.js'

const D = () => app.d
const O = () => D().l.opts
const pos = () => app.view || { i: D().i, j: D().j }
const GOOD = ['맞았어요!', '잘 찾았어요!', '바로 그거예요!', '차근차근 잘 풀었어요!']

/* ---------- 순서: 단계마다 보여 줄 쪽 ---------- */
export function slots(d, i) {
  const items = d.l.items.map((x, n) => [x, n]).filter(([x]) => x.stage === i + 1).map(([, n]) => ({ n })), out = []
  if (i === 1) out.push(...d.l.pairs.map((_, k) => ({ card: k })))
  if (d.l.opts.one) out.push(...items); else if (items.length) out.push({ all: items.map(x => x.n) })
  if (i === 3) out.push(...(d.again || []).map(n => ({ n, again: true })), { thought: true })
  return out
}
const at = p => slots(D(), p.i)[p.j] || slots(D(), p.i)[0]
const keyOf = s => s.again ? 'r' + s.n : String(s.n)
const st = k => { const d = D(); d.s = d.s || {}; return d.s[k] = d.s[k] || { w: [] } }
const settled = k => !!(st(k).ok || st(k).together)
// 힌트가 가리킬 문항
const target = () => { const s = at(pos()); if (!s || s.card !== undefined || s.thought) return null; if (s.all) { const open = s.all.filter(n => !settled(String(n))); return open.includes(D().cur) ? String(D().cur) : open.length ? String(open[0]) : null } return keyOf(s) }
const itemOf = k => D().l.items[Number(String(k).replace('r', ''))]

export const setQuestion = () => { const k = app.touch ?? target(); return k == null ? '' : k[0] === 'r' ? k : 'q' + k }
export function setWhere() {
  const d = D(), s = at({ i: d.i, j: d.j }), k = app.touch ?? target()
  return SET_STEPS[d.i] + (s?.card !== undefined ? ' · 개념 카드 ' + d.l.pairs[s.card][0] : s?.thought ? ' · 활동 소감' : k != null ? ` · ${k[0] === 'r' ? '다시 풀기 ' : ''}${Number(k.replace('r', '')) + 1}번 ${itemOf(k).term || ''}` : '')
}
export function setHints() {
  const s = at(pos()), k = target()
  if (s?.card !== undefined) return ['낱말을 먼저 읽어요. 그다음 뜻을 소리 내어 읽어 봐요.']
  if (s?.thought) return ['“오늘 배운 ___은 ___이라는 뜻이에요.” 또는 “더 알고 싶은 것은 ___예요.”']
  return k == null ? ['다 풀었어요. 다음으로 넘어가요.'] : itemOf(k).hints.map(plain).filter(Boolean)
}
export const setSubject = () => SUBJECTS[D().l.subject] === '올린 지도안' ? '오늘의 복습' : SUBJECTS[D().l.subject]
export const setGoal = () => D().l.goals?.length ? D().l.goals.map(g => esc(plain(g)).replace(/할 수 있다\.?$/, '할 수 있어요.').replace(/수 있다\.?$/, '수 있어요.')).join('<br>') : D().l.pairs.map(p => esc(p[0])).join(', ')

/* ---------- 글 보여 주기 ---------- */
const english = t => { const s = String(t).replace(/[\s\d\p{P}\p{S}]/gu, ''); return s.length > 1 && (s.match(/[A-Za-z]/g) || []).length / s.length > .7 }
const lang = t => english(t) ? 'lang="en"' : ''
const spoken = t => esc(plain(t))
// ‘한 줄에 한 문장’을 켜면 문장마다 줄을 바꾼다.
const split = t => O().short ? String(t).replace(/([.?!]["”’]?) +(?=\S)/g, '$1\n') : String(t)
const lines = t => split(t).split('\n').filter(s => s.trim()).map(s => `<span class="line" data-say="${spoken(s)}" ${lang(s)}>${rich(s)}</span>`).join('')
function passage(t) {
  if (!t) return ''
  const verse = t.kind === '시', talk = t.kind === '대화'
  const rows = (verse || talk ? t.body : split(t.body)).split('\n')
  return `<div class="passage ${verse ? 'verse' : ''}"><b class="ptitle" data-say="${spoken(t.title)}" ${lang(t.title)}>${rich(t.title)}</b>${rows.map(r => { const m = talk && r.match(/^([^:：]{1,14})[:：]\s*(.+)$/); return !r.trim() ? '<span class="gap"></span>' : m ? `<p class="turn" data-say="${spoken(m[2])}" ${lang(m[2])}><b>${esc(m[1])}</b><span>${rich(m[2])}</span></p>` : `<p data-say="${spoken(r)}" ${lang(r)}>${rich(r)}</p>` }).join('')}</div>`
}

/* ---------- 문항 ---------- */
function note(x, s, k, reveal) {
  if (s.together) return `<div class="note" data-say><b>함께 풀어 봐요.</b> ${answerLine(x)}<br>${rich(x.explain)}</div>`
  if (s.ok) return `<div class="note ok" data-say>${reveal ? '' : `<b>${O().praise ? GOOD[(Number(k.replace('r', '')) + s.w.length) % GOOD.length] : '맞았어요.'}</b> `}${s.w.length && O().praise && !reveal ? '끝까지 해냈어요. ' : ''}${rich(x.explain)}</div>`
  if (s.msg) return `<div class="bad" role="status"><p data-say><b>${x.type === 'short' || x.type === 'order' ? '다시 해 봐요.' : '다시 골라 봐요.'}</b> ${O().fix ? rich(s.msg) : '문제를 한 번 더 천천히 읽어 봐요.'}</p>${O().hint && !app.hint ? btn('setHint', '힌트 보기', { a: k, cls: 'small' }) : ''}</div>${stuck(x, s) ? `<p>${btn('together', '풀이를 함께 볼래요', { a: k })}</p>` : ''}`
  return ''
}
// 여러 번 막히면 풀이를 함께 볼 수 있게 한다. 막다른 길을 만들지 않는다.
const stuck = (x, s) => (x.type === 'short' || x.type === 'order') && s.w.length >= 2
const answerLine = x => x.type === 'short' ? `답은 <b>${rich(x.answers[0])}${x.unit ? ' ' + esc(x.unit) : ''}</b>${/[가-힣]$/.test(x.answers[0]) || x.unit ? '이에요.' : '예요.'}` : `<b>${x.seq.map(rich).join(x.inline ? ' ' : ' → ')}</b>`

function body(x, k, done) {
  const s = st(k), off = done || settled(k)
  if (x.type === 'choice') return `<div class="opts ${x.options.some(o => o.t.length > 14) ? 'tall' : ''}">${x.options.map((o, i) => option('pick', k + ',' + i, i, rich(o.t), { off, wrong: !off && s.last === i, right: off && !!o.ok, more: lang(o.t), say: spoken(o.t) })).join('')}</div>`
  if (x.type === 'ox') return `<div class="opts two">${['맞아요', '아니에요'].map((t, i) => option('pick', k + ',' + i, i, t, { off, wrong: !off && s.last === i, right: off && i === +!x.answer })).join('')}</div>`
  if (x.type === 'short') return off ? `<div class="answer"><output>${rich(s.ok && s.val ? s.val : x.answers[0])}</output>${esc(x.unit)}</div>`
    : `<div class="answer"><label class="sr" for="a${k}">답 쓰는 칸</label><input id="a${k}" data-in="shortText" data-a="${k}" data-enter="shortCheck" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="40" ${/^[−\-\d./{}π]+$/.test(x.answers[0]) ? 'inputmode="text"' : ''} value="${esc(s.val || '')}">${x.unit ? `<span>${esc(x.unit)}</span>` : ''}${btn('shortCheck', '확인', { a: k, cls: 'primary' })}</div>`
  if (x.type === 'order') {
    const got = off ? x.seq.map((_, i) => i) : s.order || [], left = x.mix.filter(i => !got.includes(i))
    const chip = (i, act, label, more = '') => btn(act, rich(x.seq[i]), { a: k + ',' + i, off, cls: 'chip', more: `data-say="${spoken(x.seq[i])}" ${lang(x.seq[i])} ${more}` })
    return `<div class="order ${x.inline ? 'inline' : ''}"><ol class="placed" aria-label="내가 놓은 순서">${got.map(i => `<li>${chip(i, 'orderOut', '', 'title="눌러서 빼기"')}</li>`).join('')}${off ? '' : left.map((_, i) => `<li class="hole" ${i ? 'aria-hidden="true"' : ''}>${i ? '' : '<span>여기에 놓여요</span>'}</li>`).join('')}</ol>${left.length ? `<p class="live">${got.length ? '다음에 올 것을 눌러요.' : '맨 처음에 올 것을 눌러요.'}</p><div class="left">${left.map(i => chip(i, 'orderIn')).join('')}</div>` : off ? '' : `<div class="actions">${btn('orderCheck', '확인', { a: k, cls: 'primary' })}${btn('orderClear', '다시 놓기', { a: k })}</div>`}</div>`
  }
  // 서술형: 먼저 쓰고, 모범 답과 비교해 스스로 확인한다.
  if (!s.ok || (s.redo && !done)) return `${x.starter ? `<div class="actions starters">${btn('essayStart', rich(x.starter), { a: k })}</div>` : ''}<label for="essay">글로 쓰거나 말해 주세요.</label><textarea id="essay" rows="4" maxlength="800" data-in="essay" data-a="${k}" data-dictate data-say="">${esc(s.val || '')}</textarea><div id="partial"></div>${s.blank ? '<div class="note warn" role="status">한 문장만 써 볼까요? 어려우면 힌트를 봐도 좋아요.</div>' : ''}<div class="actions">${micBox()}${btn('essayDone', '다 썼어요', { a: k, cls: 'primary' })}${s.blank ? btn('essaySkip', '모범 답 먼저 볼게요', { a: k }) : ''}</div><small id="voiceMsg" role="status"></small>`
  return `<p class="mine">${esc(s.val || '아직 쓰지 않았어요.')}</p><div class="note" data-say="${spoken('모범 답. ' + x.model)}"><b>모범 답</b> ${rich(x.model)}</div><p>내 답에 들어 있는 것을 눌러 봐요.</p><div class="checks">${x.rubric.map((r, i) => btn('mark', `<span class="tick" aria-hidden="true">${s.marks?.includes(i) ? '✓' : ''}</span><span>${rich(r.point)}</span>`, { a: k + ',' + i, off: done, cls: s.marks?.includes(i) ? 'picked' : '', more: `data-say="${spoken(r.point)}" aria-pressed="${!!s.marks?.includes(i)}"` })).join('')}</div>${done ? '' : btn('essayEdit', '내 답 고치기', { a: k, cls: 'plain' })}`
}
function question(k, done, head) {
  const x = itemOf(k), s = st(k)
  return `${passage(x.text)}${x.type === 'ox' ? '<p class="live" data-say>이 말이 맞나요?</p>' : ''}${head ? `<h3 class="qh"><span class="qn">${Number(k) + 1}</span><span>${lines(x.q)}</span></h3>` : title(lines(x.q)).replace(' data-say', '')}${O().fig && x.fig ? figure(x.fig) : ''}${body(x, k, done)}${x.type === 'essay' ? '' : note(x, s, k, done)}`
}

export function setPage(p) {
  const d = D(), list = slots(d, p.i), s = at(p), rev = !!app.view, last = p.j + 1 >= list.length
  if (s.thought) return thoughtPage(p)
  const nextLabel = last ? ['개념 익히러 가기', '생활에 써 보기', '정리하러 가기', '내 생각 쓰러 가기'][p.i] : list[p.j + 1].thought ? '내 생각 쓰러 가기' : s.card !== undefined ? (list[p.j + 1].card !== undefined ? '다음 카드' : '문제 풀러 가기') : list[p.j + 1].again && !s.again ? '틀린 문제 다시 풀기' : '다음 문제'
  const move = ok => rev ? `<div class="row pair">${btn('setLook', '이전', { a: p.j - 1, off: !p.j })}${last || list[p.j + 1]?.thought ? btn('back', '돌아가기', { cls: 'primary' }) : btn('setLook', '다음', { a: p.j + 1, cls: 'primary' })}</div>` : ok ? primary(nextLabel, 'setNext') : ''
  if (s.card !== undefined) {
    const c = d.l.pairs[s.card]
    return layout(p, `<span>개념 카드 ${s.card + 1} / ${d.l.pairs.length}</span>`, `${title('낱말과 뜻을 함께 읽어 봐요.')}<div class="card concept"><strong data-say="${spoken(c[0])}" ${lang(c[0])}>${rich(c[0])}</strong>${lines(c[1])}${c[2] ? `<p class="eg"><b>예</b> <span data-say="${spoken('예. ' + c[2])}" ${lang(c[2])}>${rich(c[2])}</span></p>` : ''}</div>${rev ? move() : `<div class="row pair">${btn('setPrev', '이전 카드', { off: !s.card })}${btn('setNext', nextLabel, { cls: 'primary', more: 'data-next' })}</div>`}`)
  }
  const nums = list.filter(x => x.n !== undefined && !x.again), done = rev || (d.finished && !!app.view)
  if (s.all) return layout(p, `<span>문제 ${s.all.length}개</span>`, `<h2 id="heading" tabindex="-1" class="sr">${SET_STEPS[p.i]} 문제</h2>${s.all.map(n => `<div class="qblock" id="q${n}">${question(String(n), done, true)}</div>`).join('')}${move(s.all.every(n => settled(String(n))))}`)
  const k = keyOf(s)
  return layout(p, `<span>${s.again ? '다시 풀어 보기' : `문제 ${nums.findIndex(x => x.n === s.n) + 1} / ${nums.length}`}</span>`, question(k, done) + move(settled(k)))
}

/* ---------- 마무리 화면 ---------- */
export const setLine = (i, r, qs, resultText) => {
  const d = D(), list = qs.filter(q => q.step === i).map(q => `<li><b>${esc(q.label)}</b> ${esc(resultText(q, r.q[q.key], true))}</li>`)
  if (i === 1) list.unshift(...d.l.pairs.map(p => `<li><b>${rich(p[0])}</b> ${rich(p[1])}</li>`))
  return (list.length ? `<ul>${list.join('')}</ul>` : '') + (i === 3 ? `<p class="mine">${esc(d.thought || '아직 쓰지 않았어요.')}</p>` : '')
}

/* ---------- 동작 ---------- */
function act(k, f) { app.touch = k; D().cur = Number(k.replace('r', '')); try { return f(itemOf(k), st(k)) } finally { app.touch = null } }
const kind = (k, t) => k[0] === 'r' ? '다시 풀기 ' + t : t
function right(k, x, s, text, i) {
  s.ok = true; s.msg = ''; s.last = null; app.hint = false; D().hints = 0
  log(kind(k, '정답'), text, { k: i }); render(); say('맞았어요! ' + plain(x.explain)); showNext()
}
function wrong(k, x, s, text, i, msg) {
  s.w.push(i); s.last = i; s.msg = msg || '문제를 한 번 더 천천히 읽어 봐요.'
  log(kind(k, '오답'), text, { k: i }); render(); say(O().fix ? '다시 해 봐요. ' + plain(s.msg) : '다시 해 봐요.')
}
on({
  pick: a => { const [k, n] = a.split(','), i = +n; act(k, (x, s) => {
    if (settled(k)) return
    const ok = x.type === 'ox' ? i === +!x.answer : !!x.options[i].ok, text = x.type === 'ox' ? ['맞아요', '아니에요'][i] : plain(x.options[i].t)
    ok ? right(k, x, s, text, i) : wrong(k, x, s, text, i, x.type === 'ox' ? x.fb : x.options[i].fb)
  }) },
  shortCheck: k => act(k, (x, s) => {
    const v = ($('a' + k)?.value || '').trim()
    if (settled(k)) return
    if (!v) { s.msg = ''; $('a' + k)?.focus(); say('답을 먼저 써 주세요.'); return }
    s.val = v
    const g = gradeShort(x, v)
    g.ok ? right(k, x, s, v, 0) : wrong(k, x, s, v, g.k, g.fb)
  }),
  orderIn: a => { const [k, i] = a.split(','); act(k, (x, s) => { s.order = [...(s.order || []), +i]; s.msg = ''; save(); render(); say(`${s.order.length}번째에 놓았어요.`) }) },
  orderOut: a => { const [k, i] = a.split(','); act(k, (x, s) => { s.order = (s.order || []).filter(v => v !== +i); s.msg = ''; save(); render() }) },
  orderClear: k => act(k, (x, s) => { s.order = []; s.msg = ''; render() }),
  orderCheck: k => act(k, (x, s) => {
    const got = s.order || [], n = got.findIndex((v, i) => x.seq[v] !== x.seq[i])
    if (n < 0) return right(k, x, s, x.seq.map(plain).join(x.inline ? ' ' : ' → '), 0)
    const text = got.map(v => plain(x.seq[v])).join(x.inline ? ' ' : ' → ')
    s.order = got.slice(0, n) // 맞게 놓은 앞부분은 남겨 둔다
    wrong(k, x, s, text, 1, (n ? `${n}번째까지는 맞아요. ` : '') + x.fb)
  }),
  together: k => act(k, (x, s) => { s.together = true; s.msg = ''; app.hint = false; log(kind(k, '함께 풀이')); render(); say(plain(x.explain)) }),
  setHint: k => { D().cur = Number(k.replace('r', '')); document.querySelector('[data-act=hint]')?.click() },
  essayStart: (k, el) => { const s = st(k), box = $('essay'); s.val = box.value = (box.value ? box.value.replace(/\s*$/, ' ') : '') + plain(itemOf(k).starter).replace(/[….]+\s*$/, '').replace(/…/g, '') + ' '; save(); box.focus(); box.setSelectionRange(box.value.length, box.value.length) },
  essayDone: k => act(k, (x, s) => { if (dictating()) { endDictation(); $('voiceMsg').textContent = '말한 내용이 입력되면 다시 눌러 주세요.'; return } if (!String(s.val || '').trim()) { s.blank = true; render(); $('essay')?.focus(); return } s.ok = true; s.redo = false; s.blank = false; app.hint = false; log(kind(k, '정답'), s.val.slice(0, 300), { k: 0 }); render(); say('모범 답과 비교해 봐요.') }),
  essaySkip: k => act(k, (x, s) => { s.ok = true; s.blank = false; app.hint = false; log(kind(k, '함께 풀이'), '모범 답 먼저 보기'); render() }),
  essayEdit: k => { st(k).redo = true; render(); $('essay')?.focus() },
  mark: a => { const [k, i] = a.split(','); act(k, (x, s) => { const m = s.marks || [], has = m.includes(+i); s.marks = has ? m.filter(v => v !== +i) : [...m, +i].sort(); log(kind(k, '스스로 확인'), (has ? '취소: ' : '') + plain(x.rubric[i].point)); render() }) },
  setPrev: () => { const d = D(); if (d.j) step(d.i, d.j - 1) },
  setLook: a => { app.view = { i: pos().i, j: +a }; app.hint = false; render({ heading: true }) },
  setNext: () => {
    const d = D()
    // 마지막 단계의 문제를 다 풀면 틀렸던 문항을 한 번 더 낸다(최대 3개).
    if (d.i === 3 && !d.again && slots(d, 3)[d.j + 1]?.thought) { d.again = O().repeat ? d.l.items.map((x, n) => [x, n]).filter(([x, n]) => x.type !== 'essay' && (st(String(n)).w.length || st(String(n)).together)).map(([, n]) => n).slice(0, 3) : [] }
    if (d.j + 1 < slots(d, d.i).length) return step(d.i, d.j + 1)
    if (d.i === 2 && !d.l.items.some(x => x.stage === 4)) d.again = []
    step(d.i + 1, 0)
  },
})
onInput({
  shortText: el => { st(el.dataset.a).val = el.value; D().at = Date.now(); save() },
  essay: el => { const s = st(el.dataset.a); s.val = el.value; D().at = Date.now(); save() },
})
