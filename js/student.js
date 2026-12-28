// 학생 화면: 4단계 활동, 다시 보기, 힌트, 쉬기, 마무리
import { $, app, on, onInput, btn, esc, render, save, say, archive, started, startLesson, resetView, openDialog, confirmBox } from './core.js'
import { steps, cases, dirs, heatQuizzes, heatHints, labKey, LAB_PARTS, direction, questions } from './lessons.js'
import { summarize, resultText } from './summary.js'
import { icon, buddy, wordArt, rail, picture, strip } from './art.js'
import { stopVoice, endDictation, dictating } from './speech.js'
import { recordCode } from './share.js'
import { qrSVG } from './qr.js'
import { downloadPDF, exportJSON } from './report.js'
import { setPage, setHints, setWhere, setQuestion, setSubject, setGoal, setLine, slots } from './set.js'

const D = () => app.d
const pos = () => app.view || { i: D().i, j: D().j }
const isHeat = () => D().l.kind === 'heat'
const isSet = () => D().l.kind === 'set'
const pairs = () => app.english && D().l.en ? D().l.en : D().l.pairs
const lang = () => app.english && D().l.en ? 'lang="en"' : ''

/* ---------- 기록 ---------- */
function where() {
  const d = D(), s = steps(d.l)[d.i]
  if (isSet()) return setWhere()
  if (isHeat()) return s + ' · ' + ['선로의 틈', cases[d.case || 0][0], ['가열 예측', '냉각 예측', '온도 조절', '원리 확인', '생활에 적용'][d.j], '활동 소감'][d.i]
  if (d.i < 2) return s + ' · ' + d.l.pairs[d.j][0]
  return d.i === 2 && app.sel?.b === 0 ? s + ' · ' + d.l.pairs[app.sel.k][0] : s
}
function question() {
  const d = D()
  if (isSet()) return setQuestion()
  if (isHeat()) return d.i === 0 ? 'rail' : d.i === 2 ? labKey(d.j) : ''
  return d.i === 1 ? 'b' + d.j : d.i === 2 && app.sel?.b === 0 ? 'm' + app.sel.k : ''
}
export function log(type, text = '', more = {}) {
  const d = D()
  if (app.view) return
  d.at = Date.now()
  d.events.push({ type, text, at: d.at, where: where(), i: d.i, q: question(), ...more })
  save()
}

/* ---------- 공통 틀 ---------- */
function path(p) {
  const d = D()
  return `<nav aria-label="활동 단계"><ol class="path">${steps(d.l).map((v, k) => {
    const past = k < d.i || d.finished
    if (k === p.i) return `<li class="now" aria-current="step"><span>${past ? '✓' : k + 1}</span>${v}</li>`
    if (past) return `<li>${btn('look', `<span>✓</span>${v}<span class="sr"> 다시 보기</span>`, { a: k, cls: 'past' })}</li>`
    if (k === d.i) return `<li>${btn('back', `<span>${k + 1}</span>${v}<span class="sr"> 하던 활동으로 돌아가기</span>`, { cls: 'here' })}</li>`
    return `<li class="next"><span>${k + 1}</span>${v}</li>`
  }).join('')}</ol></nav>`
}
const banner = () => (app.preview ? `<div class="strip-note"><span><b>미리 해 보기</b> · 기록되지 않아요.</span>${btn('endPreview', '선생님 화면으로')}</div>` : '')
const reviewBar = () => app.view ? `<div class="strip-note"><span>끝낸 활동을 다시 보고 있어요.</span>${btn('back', D().finished ? '내 활동으로 돌아가기' : '하던 곳으로 돌아가기')}</div>` : ''

export function layout(p, trail, body) {
  const d = D(), s = steps(d.l), heat = isHeat(), set = isSet(), has = k => !set || d.l.opts[k]
  return `${banner()}<div class="lesson-head"><h1 class="topic">${esc(d.l.title)}</h1><p>중학교 1학년 ${heat ? '과학, 열' : set ? setSubject() : '오늘의 복습'}</p><span class="sr">${p.i + 1} / 4 단계</span></div>${path(p)}
<div class="grid"><section id="lab">${reviewBar()}<div class="trail">${trail}</div>${body}<div id="hint">${app.hint ? hintBox() : ''}</div></section>
<div class="side"><aside class="helper" aria-label="도움"><div class="buddy">${buddy}<div><b>${heat ? '함께 탐구해요' : '천천히 해도 돼요'}</b><small>${tip(p)}</small></div></div>
<div class="helps">${!has('hint') ? '' : btn('hint', `<span class="icon">${icon(4)}</span><span class="long">${hintLabel()}</span><span class="short">${app.hint ? hintLabel().replace('가 필요해요', '') : '힌트'}</span>`, { cls: 'help' })}${!has('rest') ? '' : btn('pause', '<span class="icon" aria-hidden="true"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M8 5v14M16 5v14"/></svg></span><span class="long">잠시 쉬고 싶어요</span><span class="short">쉬기</span>', { cls: 'help' })}${!has('read') ? '' : btn('read', `<span class="icon">${icon(6)}</span>읽어 주세요`, { cls: 'help', more: 'aria-pressed="false"' })}</div><small id="audioStatus" role="status"></small></aside>
<div class="goal"><b>${heat || set ? '오늘의 목표' : '오늘의 낱말'}</b><p>${heat ? '온도가 달라지면 물질의 길이가 어떻게 변하는지 알아봐요.' : set ? setGoal() : d.l.pairs.map(x => esc(x[0])).join(' · ')}</p>${s[p.i + 1] ? `<small>다음 단계 · ${s[p.i + 1]}</small>` : ''}</div></div></div>`
}
const tip = p => isSet() && !D().l.opts.hint ? '하나씩 풀어 봐요.' : p.i === 3 ? '이제 마지막이에요.' : !isHeat() ? '모르면 힌트를 눌러요.' : p.i === 0 ? '노란 원 안을 살펴봐요.' : p.i === 1 ? '한 가지 이상 골라 봐요.' : '구리와 철을 비교해요.'
export const primary = (label, act, a = '') => btn(act, label, { a, cls: 'primary wide', more: 'data-next' })
// 시험지처럼 번호를 붙인 보기. 채점 표시는 번호 자리에 나온다.
export const option = (act, a, n, label, { right, wrong, picked, off, more = '', say = label }) => btn(act, `<span class="no" aria-hidden="true">${wrong ? '✕' : right ? '✓' : n + 1}</span><span>${label}${wrong ? '<span class="sr"> 맞지 않아요</span>' : right ? '<span class="sr"> 정답</span>' : ''}</span>`, { a, off, cls: wrong ? 'miss' : right ? 'hit' : picked ? 'picked' : '', more: `data-say="${say}" ${more}` })
export const title = t => `<h2 id="heading" tabindex="-1" data-say>${t}</h2>`
const wrongNote = t => `<div class="bad" role="status"><p data-say><b>다시 골라 봐요.</b> ${t}</p>${app.hint ? '' : btn('hint', '힌트 보기', { cls: 'small' })}</div>`
const rightNote = t => `<div class="note" data-say>${t}</div>`

/* ---------- 낱말 복습 ---------- */
function wordPage(p) {
  const d = D(), w = pairs(), n = w.length, { i, j } = p, rev = !!app.view
  const en = d.l.en && i < 3 ? btn('english', app.english ? '한글로 보기' : '영어로 보기', { cls: 'plain', more: `aria-pressed="${app.english}"` }) : ''
  const trail = t => `<span>${t}</span>${en}`
  if (i === 0) return layout(p, trail(`개념 카드 ${j + 1} / ${n}`), `${title('낱말과 뜻을 함께 읽어 봐요.')}${d.l.en && wordArt[j] ? wordArt[j]() : ''}
<div class="deck">${w.map((a, k) => `<div class="card" ${k === j ? '' : 'aria-hidden="true"'} ${lang()} data-say><strong>${esc(a[0])}</strong>${esc(a[1])}</div>`).join('')}</div>
<div class="row pair">${btn('card', '이전 카드', { a: -1, off: !j })}${j + 1 < n ? btn('card', '다음 카드', { a: 1, cls: 'primary' }) : rev ? btn('back', '돌아가기', { cls: 'primary' }) : btn('advance', '빈칸 채우러 가기', { cls: 'primary' })}</div>`)

  if (i === 1) {
    const a = w[j], solved = rev || d.correct
    const slot = `<span class="slot ${solved ? 'full' : ''}">${solved ? esc(a[0]) : '<span class="sr">빈칸</span>'}</span>`
    const parts = a[1].split(a[0]).map(esc), clue = parts.length > 1 ? parts.join(slot) : slot + ' ' + parts[0]
    return layout(p, trail(`빈칸 채우기 ${j + 1} / ${n}`), `${title('빈칸에 들어갈 낱말을 골라요.')}<div class="card" ${lang()} data-say>${clue}</div>
<div class="opts">${w.map((_, k) => (k + 1) % n).map((k, at) => option('answer', k, at, esc(w[k][0]), { off: solved, wrong: d.wrong === k, right: solved && j === k, more: lang() })).join('')}</div>
${rev ? `<div class="row pair">${btn('card', '이전 문제', { a: -1, off: !j })}${j + 1 < n ? btn('card', '다음 문제', { a: 1, cls: 'primary' }) : btn('back', '돌아가기', { cls: 'primary' })}</div>`
    : d.correct ? rightNote(`<b>맞았어요!</b> ${esc(a[0])}`) + primary(j + 1 === n ? '짝 맞추러 가기' : '다음 문제', 'advance')
    : d.wrong != null ? wrongNote(`‘${esc(w[d.wrong][0])}’의 뜻은 “${esc(w[d.wrong][1])}” 문제와 비교해 봐요.`) : ''}`)
  }
  if (i === 2) {
    const all = rev || d.matches.length === n, s = app.sel
    const ask = all ? '모두 연결했어요. 같은 번호끼리 짝이에요.' : !s ? '낱말이나 뜻을 하나 눌러요.' : s.b ? '이 뜻에 맞는 낱말을 눌러요.' : `‘${esc(w[s.k][0])}’에 맞는 뜻을 눌러요.`
    return layout(p, trail(`짝 맞추기 ${rev ? n : d.matches.length} / ${n}`), `${title('낱말과 뜻을 연결해요.')}<p class="live" data-say>${ask}</p>
<div class="pairs">${[0, 1].map(b => '<div>' + w.map((_, k) => (k + b) % n).map(k => {
      const ok = rev || d.matches.includes(k), hit = s?.b === b && s.k === k, no = d.wrong?.b === b && d.wrong.k === k
      return btn('match', (ok ? `<span class="num">${k + 1}</span>` : no ? '<span class="num">✕</span>' : '') + `<span>${esc(b ? w[k][1].replaceAll(w[k][0], '___') : w[k][0])}</span>`, { a: b + ',' + k, off: ok, cls: ok ? 'linked' : no ? 'miss' : hit ? 'picked' : '', more: `data-say ${lang()} aria-pressed="${hit}"` })
    }).join('') + '</div>').join('')}</div>
${rev ? primary('돌아가기', 'back') : all ? primary('내 생각 쓰러 가기', 'advance') : d.wrong ? wrongNote('뜻을 천천히 읽고 다시 골라요.') : ''}`)
  }
  return thoughtPage(p)
}

/* ---------- 열팽창 실험 ---------- */
const fig = svg => `<div id="fig">${svg}</div>`
const quizArt = (n, h) => n === 0 ? rail(h) : n === 1 ? strip(60) : picture(3, h)
function quiz(n) {
  const d = D(), q = heatQuizzes[n], rev = !!app.view, solved = rev || d.correct
  return `${title(q.q)}${fig(quizArt(n, solved ? 1 : 0))}<div class="opts">${q.opts.map((o, k) => option('heatAnswer', n + ',' + k, k, o, { off: solved, wrong: d.wrong === k, right: solved && q.right === k })).join('')}</div>
${solved ? rightNote((rev ? '' : '<b>맞았어요!</b> ') + q.info) + (rev ? primary('돌아가기', 'back') : primary(['생활 속 사례 찾기', '다리미 문제 풀기', '내 생각 쓰러 가기'][n], 'heatNext', ['1,0', '2,4', '3,0'][n])) : d.wrong != null ? wrongNote(q.why[d.wrong]) : ''}`
}
function casesPage() {
  const d = D(), k = d.case || 0, a = cases[k], seen = d.seen || []
  return `${title('어떤 물건을 살펴볼까요?')}<div class="optbar">${cases.map((c, i) => btn('explore', (seen.includes(i) ? '✓ ' : '') + c[0], { a: i, cls: k === i ? 'on' : '', more: `aria-pressed="${k === i}"` })).join('')}</div>${fig(picture(k, d.hot ? 1 : 0))}
<div class="controls">${btn('warm', '처음 모습', { a: 0, cls: d.hot ? '' : 'on', more: `aria-pressed="${!d.hot}"` })}${btn('warm', '온도를 높여요', { a: 1, cls: d.hot ? 'on' : '', more: `aria-pressed="${!!d.hot}"` })}</div>
<p class="result" data-say>${a[d.hot ? 2 : 1]}</p>${app.view ? primary('돌아가기', 'back') : seen.length ? `<p class="muted">살펴본 물건 ${seen.length} / 4 · 다른 물건도 골라 볼 수 있어요.</p>` + primary('바이메탈 실험하기', 'heatNext', '2,0') : '<p class="live" data-say>‘온도를 높여요’를 눌러 달라진 점을 찾아봐요.</p>'}`
}
function experiment(j) {
  const d = D(), rev = !!app.view, hot = j === 0, goal = hot ? 60 : -20, right = hot ? 1 : 0, name = goal < 0 ? '−20℃' : '60℃'
  if (j === 2) {
    const t = d.temp ?? 20
    return `${title('온도를 직접 바꿔 보세요.')}<p data-say>20℃에서는 판이 곧아요. 동그란 손잡이를 좌우로 움직여 보세요.</p>${fig(strip(t))}<p class="railnote">변화를 잘 볼 수 있게 휘어짐을 크게 나타낸 모형이에요.</p>
<div class="row"><b>판의 온도</b><output id="tempValue" class="readout">${deg(t)}</output></div><input id="thermo" class="thermo" type="range" aria-label="판의 온도" aria-valuetext="${deg(t)}" min="-20" max="60" step="5" value="${t}" data-in="thermo" data-change="thermoDone"><div class="legend"><span>−20℃</span><span>20℃</span><span>60℃</span></div>
<div class="actions">${[[-20, '식혀요'], [20, '처음 온도'], [60, '데워요']].map(([x, v]) => btn('setTemp', v, { a: x })).join('')}</div><div class="note" id="result" aria-live="polite" data-say>${direction(t)}</div>${rev ? primary('돌아가기', 'back') : primary('배운 내용 확인하기', 'heatNext', '2,3')}`
  }
  const run = rev || d.moved, last = d.events.findLast(e => e.type === '예측' && e.q === labKey(j)), pick = rev ? last?.k : d.pick
  return `${title(`20℃에서 ${name}로 ${hot ? '데우면' : '식히면'} 어디로 휠까요?`)}<p data-say>구리와 철을 붙인 판을 바이메탈이라고 해요. 위는 구리, 아래는 철이에요. 구리는 철보다 길이가 더 많이 변해요.</p>
${fig(strip(run ? goal : 20))}<p class="railnote">변화를 잘 볼 수 있게 휘어짐을 크게 나타낸 모형이에요.</p>
${run ? `${dirs[pick] ? `<p>내 예상 · <b>${dirs[pick][0]}</b></p>` : ''}<div class="note" data-say><b>${dirs[pick] ? (pick === right ? '예상과 같아요!' : '예상과 다르게 움직였어요.') : ''} ${name}에서 ${direction(goal)}</b><br>${hot ? '구리가 철보다 더 많이 늘어나서 바깥쪽이 돼요.' : '구리가 철보다 더 많이 줄어들어서 안쪽이 돼요.'}</div>${btn('replay', '움직임 다시 보기', { a: goal, cls: 'wide again' })}${rev ? primary('돌아가기', 'back') : primary(hot ? '식힐 때 예상하기' : '내가 온도 조절하기', 'heatNext', '2,' + (j + 1))}`
    : `<div class="opts">${dirs.map((o, k) => option('predict', k, k, `${o[0]} <small>${o[1]}</small>`, { picked: d.pick === k, say: o[0] + ', ' + o[1], more: `aria-pressed="${d.pick === k}"` })).join('')}</div>${d.pick == null ? '<p class="live" data-say>먼저 내 생각을 골라요. 틀려도 괜찮아요.</p>' : primary(`${name}로 ${hot ? '데워서' : '식혀서'} 확인하기`, 'runTest')}`}`
}
const deg = t => String(t).replace('-', '−') + '℃'
function subs(p) {
  const d = D(), end = d.finished || d.i > 2 ? 5 : d.j
  return `<ol class="subs" aria-label="바이메탈 실험 순서">${LAB_PARTS.map((v, k) => k === p.j ? `<li class="on" aria-current="step">${v}</li>` : k < end || (k === d.j && d.i === 2) ? `<li>${btn('part', (k < end ? '✓ ' : '') + v, { a: k })}</li>` : `<li>${v}</li>`).join('')}</ol>`
}
function heatPage(p) {
  if (p.i === 3) return thoughtPage(p)
  const trail = ['선로의 틈 관찰하기', '처음과 나중 모습 비교하기', subs(p)][p.i]
  return layout(p, p.i === 2 ? trail : `<span>${trail}</span>`, p.i === 0 ? quiz(0) : p.i === 1 ? casesPage() : p.j < 3 ? experiment(p.j) : quiz(p.j - 2))
}

/* ---------- 생각 쓰기 ---------- */
const STARTERS = [['나는 오늘 ', '나는 오늘 …'], ['가장 기억에 남는 것은 ', '가장 기억에 남는 것은 …'], ['더 궁금한 것은 ', '더 궁금한 것은 …']]
export const micBox = () => `<button type="button" id="mic" data-act="voice"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8"/></svg>말로 입력하기</button><button type="button" id="stopMic" data-act="endDictation" class="wrong" hidden>■ 음성 입력 멈추기</button>`
export function thoughtPage(p) {
  const d = D()
  return layout(p, '<span>마지막 단계</span>', `${title(isHeat() ? '오늘 관찰한 것 중 무엇이 기억에 남나요?' : '오늘 배운 것 중 무엇이 기억에 남나요?')}<p data-say>${d.l.pairs.map(x => esc(x[0])).join(' · ')}</p>
<p class="muted">문장 첫 부분을 골라 이어 써도 좋아요.</p><div class="actions starters">${STARTERS.map(s => btn('starter', s[1], { a: s[0] })).join('')}</div>
<label for="thought">글로 쓰거나 말해 주세요.</label><textarea id="thought" rows="5" maxlength="1500" data-in="thought" data-dictate data-say="" placeholder="오늘 나는 …을 배웠어요.">${esc(d.thought)}</textarea><div id="partial"></div>
${app.empty ? `<div class="note warn" role="status"><p>아직 쓴 내용이 없어요. 한 문장만 써 볼까요?</p><div class="actions">${btn('writeNow', '써 볼게요', { cls: 'primary' })}${btn('finishAnyway', '이대로 마칠게요')}</div></div>` : ''}
<div class="actions">${micBox()}${btn('finish', '활동 마치기', { cls: 'primary' })}</div>
<small id="voiceMsg" role="status">말로 입력하려면 마이크 권한이 필요해요. 음성이 브라우저의 인식 서비스로 전송될 수 있어요.</small>`)
}

/* ---------- 힌트 ---------- */
function hints() {
  const d = D(), p = pos()
  if (isSet()) return setHints()
  if (p.i === 3) return ['“오늘 배운 ___은 ___이라는 뜻이에요.” 또는 “더 알고 싶은 것은 ___예요.”']
  if (isHeat()) return p.i === 0 ? heatHints.rail : p.i === 1 ? [cases[d.case || 0][3], cases[d.case || 0][2]] : heatHints[labKey(p.j)]
  const w = pairs(), own = k => app.english ? '' : d.l.pairs[k][2]
  if (p.i === 0) return ['낱말을 먼저 읽어요. 그다음 뜻을 소리 내어 읽어 봐요.']
  if (p.i === 1) {
    const other = w[(p.j + 1) % w.length]
    return [own(p.j), `‘${other[0]}’의 뜻은 “${other[1]}” 이 낱말은 답이 아니에요.`, `카드를 다시 볼까요? ${w[p.j][0]} · ${w[p.j][1]}`].filter(Boolean)
  }
  const s = app.sel
  if (!s) return ['아직 짝이 없는 낱말 하나를 골라요. 그다음 뜻을 하나씩 읽어 봐요.']
  if (s.b) return ['이 뜻을 카드에서 본 적이 있어요. 어떤 낱말 아래에 있었나요?']
  const text = w[s.k][1].replaceAll(w[s.k][0], '___')
  return [own(s.k), `이렇게 시작하는 뜻을 찾아봐요. “${text.slice(0, 9)}…”`, `이렇게 시작하는 뜻을 찾아봐요. “${text.slice(0, 40)}…”`].filter(Boolean)
}
const level = () => Math.min(D().hints, hints().length)
const hintLabel = () => app.hint && level() < hints().length ? '힌트 하나 더' : '힌트가 필요해요'
const hintBox = () => `<div class="note warn" data-say><b>힌트</b> ${esc(hints()[Math.max(0, level() - 1)])}</div>`

/* ---------- 쉬기 · 이어 하기 · 마무리 ---------- */
export const clock = ms => `쉰 시간 ${Math.floor(ms / 60000)}분 ${Math.floor(ms / 1000) % 60}초`
const restPage = () => `<section class="rest">${buddy}<h1 id="heading" tabindex="-1">잠시 쉬는 중이에요</h1><p>${steps(D().l)[D().i]}에서 멈췄어요. 준비되면 이어서 해요.</p><p id="clock" class="muted">${clock(Date.now() - D().pause)}</p>${btn('resume', '다시 시작하기', { cls: 'primary' })}</section>`
function askPage() {
  const d = D()
  return `<section class="rest">${buddy}<h1 id="heading" tabindex="-1">${d.finished ? '지난 활동이 끝나 있어요' : '하던 활동이 있어요'}</h1><p><b>${esc(d.l.title)}</b><br>${d.finished ? '4단계를 모두 마쳤어요.' : steps(d.l)[d.i] + '까지 했어요.'}</p><div class="actions stack">${d.finished ? btn('freshStart', '새로 시작하기', { cls: 'primary' }) + btn('keepGoing', '지난 활동 보기') : btn('keepGoing', '이어서 하기', { cls: 'primary' }) + btn('freshStart', '새로 시작하기')}</div><small>다른 친구가 하던 활동이면 ‘새로 시작하기’를 눌러요. 하던 기록은 선생님 화면에 남아요.</small></section>`
}
function finishPage() {
  const d = D(), r = summarize(d), names = steps(d.l), qs = questions(d.l)
  const line = i => isSet() ? setLine(i, r, qs, resultText) : i === 3 ? `<p class="mine">${esc(d.thought || '아직 쓰지 않았어요.')}</p>`
    : isHeat() && i === 1 ? `<ul>${r.seen.map(k => `<li><b>${cases[k][0]}</b> ${cases[k][2]}</li>`).join('')}</ul>`
    : !isHeat() && i === 0 ? `<ul>${d.l.pairs.map(p => `<li><b>${esc(p[0])}</b> ${esc(p[1])}</li>`).join('')}</ul>`
    : `<ul>${qs.filter(q => q.step === i).map(q => `<li><b>${esc(q.label)}</b> ${esc(resultText(q, r.q[q.key], true))}</li>`).join('')}</ul>`
  return `${banner()}<section class="done"><div class="buddy">${buddy}<div><h1 id="heading" tabindex="-1">오늘 활동을 모두 마쳤어요!</h1><p>${esc(d.l.title)}</p><small>${app.preview ? '수고했어요. 미리 해 보기라서 기록은 남지 않아요.' : '수고했어요. 선생님께 화면을 보여 주면 기록이 전달돼요.'}</small></div></div>
<div class="actions">${app.preview ? '' : btn('handIn', '선생님께 보여 주기', { cls: 'primary' })}${btn('pdf', 'PDF 저장')}${btn('print', '인쇄')}</div>
${names.map((v, i) => `<div class="log"><h2>${v}</h2><div>${line(i)}</div><div class="noprint">${i === 3 ? btn('rethink', '내 생각 고치기', { cls: 'plain' }) : btn('look', '다시 보기', { a: i, cls: 'plain', more: `aria-label="${v} 다시 보기"` })}</div></div>`).join('')}
<div class="actions">${btn('restart', '처음부터 다시 하기')}</div></section>`
}

async function handInQR() {
  const url = location.origin + location.pathname + '#r=' + await recordCode(summarize(D())), box = $('handQR')
  if (!box) return
  box.innerHTML = qrSVG(url, '선생님께 보낼 활동 기록 QR 코드') || '<p class="note warn">쓴 글이 길어서 QR 코드로 만들 수 없어요. 아래 ‘파일로 저장’을 눌러 선생님께 보내 주세요.</p>'
}
let typing
onInput({
  thought: el => { D().thought = el.value; D().at = Date.now(); save(); if (app.empty && el.value.trim()) { app.empty = false; document.querySelector('.note.warn')?.remove() } },
  who: el => { D().who = el.value.trim().slice(0, 12); save(); if (D().finished) archive(D()); clearTimeout(typing); typing = setTimeout(handInQR, 250) },
  thermo: el => temperature(+el.value),
  thermoDone: el => watched(+el.value),
})
function temperature(t) {
  D().temp = t
  $('fig').innerHTML = strip(t); $('tempValue').textContent = deg(t); $('thermo').setAttribute('aria-valuetext', deg(t))
  if ($('result').textContent !== direction(t)) $('result').textContent = direction(t)
}
function watched(t) {
  const text = deg(t) + ' · ' + direction(t)
  if (D().events.at(-1)?.text !== text) log('온도 관찰', text)
}

/* ---------- 움직임 ---------- */
let motion = 0
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
function animate(from, to, ms, paint, done = () => {}) {
  const id = ++motion, box = $('fig')
  if (still() || document.hidden || !box) { if (box) box.innerHTML = paint(to); return done() }
  const t0 = performance.now()
  const tick = now => {
    if (id !== motion || !box.isConnected) return
    const p = Math.min(1, Math.max(0, now - t0) / ms), e = p < .5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2
    box.innerHTML = paint(from + (to - from) * e)
    if (p < 1) requestAnimationFrame(tick); else done()
  }
  box.innerHTML = paint(from)
  requestAnimationFrame(tick)
}
export const showNext = () => document.querySelector('[data-next]')?.scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' })

/* ---------- 동작 ---------- */
export function step(i, j) { log('활동 완료'); const d = D(); d.i = i; d.j = j; resetView(); d.temp = 20; d.moved = false; d.pick = null; render({ top: true }) }
on({
  look: a => { app.view = { i: +a, j: 0 }; app.hint = false; app.sel = null; render({ top: true }) },
  part: a => { const d = D(); app.view = d.i === 2 && +a === d.j && !d.finished ? null : { i: 2, j: +a }; app.hint = false; render({ heading: true }) },
  back: () => { app.view = null; app.hint = false; app.sel = null; render({ top: true }) },
  english: () => { app.english = !app.english; render() },
  card: a => { const p = app.view || D(); p.j += +a; if (!app.view) resetView(); app.hint = false; render() },
  advance: () => { const d = D(); if (d.i < 2 && d.j + 1 < d.l.pairs.length) step(d.i, d.j + 1); else step(d.i + 1, 0) },
  answer: a => {
    const d = D(), k = +a
    if (d.correct) return
    d.correct = k === d.j; d.wrong = d.correct ? null : k
    log(d.correct ? '정답' : '오답', d.l.pairs[k][0], { k })
    if (d.correct) app.hint = false
    render(); say(d.correct ? '맞았어요!' : '다시 골라 봐요.'); showNext()
  },
  match: a => {
    const d = D(), [b, k] = a.split(',').map(Number), s = app.sel
    if (!s || s.b === b) { app.sel = { b, k }; d.wrong = null; app.hint = false; d.hints = 0; return render() }
    const left = b ? s.k : k, right = b ? k : s.k, keep = s
    app.sel = { b: 0, k: left }
    if (left === right) { log('짝 완성', d.l.pairs[left][0], { k: right }); d.matches.push(left); resetView(); render(); say('맞았어요!'); showNext() }
    else { log('오답', '선택한 뜻 · ' + d.l.pairs[right][1], { k: right }); d.wrong = { b, k }; app.sel = keep; render(); say('다시 골라 봐요.') }
  },
  heatAnswer: a => {
    const d = D(), [n, k] = a.split(',').map(Number), q = heatQuizzes[n]
    if (d.correct) return
    d.correct = k === q.right; d.wrong = d.correct ? null : k
    log(d.correct ? '정답' : '오답', q.opts[k], { k })
    if (d.correct) app.hint = false
    render(); say(d.correct ? '맞았어요!' : '다시 골라 봐요.')
    if (d.correct && n !== 1) animate(0, 1, 1100, t => quizArt(n, t), showNext); else showNext()
  },
  heatNext: a => step(...a.split(',').map(Number)),
  explore: a => { const d = D(); d.case = +a; d.hot = false; app.hint = false; d.hints = 0; log('사례 선택', cases[+a][0]); render() },
  warm: a => {
    const d = D(), h = a === '1', was = !!d.hot, k = d.case || 0
    d.hot = h; d.seen = d.seen || []
    if (h && !d.seen.includes(k)) d.seen.push(k)
    if (h !== was) log('관찰', h ? '온도를 높인 뒤' : '처음 모습')
    render(); say(cases[k][h ? 2 : 1])
    if (h !== was) animate(h ? 0 : 1, h ? 1 : 0, 900, t => picture(k, t), showNext)
  },
  predict: a => { const d = D(); if (d.pick === +a) return; d.pick = +a; d.temp = 20; d.moved = false; log('예측', dirs[+a][0], { k: +a }); render(); showNext() },
  runTest: (_, el) => {
    const d = D(), goal = d.j ? -20 : 60
    if (d.moved) return
    d.moved = true; d.temp = goal; app.hint = false
    log('실험 결과', deg(goal) + ' · ' + direction(goal))
    el.disabled = true
    $('fig').scrollIntoView({ block: 'nearest' })
    animate(20, goal, 1600, t => { el.textContent = deg(Math.round(t)); return strip(t) }, () => { render(); say(direction(goal)); showNext() })
  },
  replay: a => { $('fig').scrollIntoView({ block: 'center' }); animate(20, +a, 1600, strip) },
  setTemp: a => { const from = D().temp ?? 20, to = +a; $('thermo').value = to; temperature(to); watched(to); animate(from, to, 700, strip) },
  hint: () => {
    const d = D()
    if (!app.hint) { app.hint = true; d.hints = 1; log('힌트') } else if (d.hints < hints().length) { d.hints++; log('힌트') }
    render(); say(hints()[level() - 1]); $('hint').scrollIntoView({ block: 'nearest' })
  },
  pause: () => { stopVoice(); app.view = null; D().pause = Date.now(); log('휴식 시작'); render({ top: true }) },
  resume: () => { const d = D(); log('휴식 끝', clock(Date.now() - d.pause).replace('쉰 시간 ', '')); d.pause = null; save(); render({ top: true }) },
  starter: s => { const d = D(), box = $('thought'); d.thought = box.value = (box.value ? box.value.replace(/\s*$/, '\n') : '') + s; app.empty = false; save(); box.focus(); box.setSelectionRange(box.value.length, box.value.length) },
  writeNow: () => { app.empty = false; render(); $('thought').focus() },
  finish: () => {
    if (dictating()) { endDictation(); $('voiceMsg').textContent = '말한 내용이 입력되면 다시 눌러 주세요.'; return }
    if (!D().thought.trim()) { app.empty = true; render(); document.querySelector('.note.warn')?.scrollIntoView({ block: 'nearest' }); return }
    done()
  },
  finishAnyway: () => done(),
  rethink: () => { D().finished = false; D().i = 3; D().j = isSet() ? slots(D(), 3).length - 1 : 0; app.view = null; render({ top: true }) },
  keepGoing: () => { app.ask = false; render({ top: true }) },
  freshStart: () => { archive(D()); app.ask = false; app.english = false; startLesson(D().l, true); render({ top: true }) },
  restart: async () => {
    if (!await confirmBox({ title: '처음부터 다시 할까요?', body: '지금까지 한 활동은 선생님 화면에 남고, 1단계부터 새로 시작해요.', ok: '다시 시작하기', cancel: '아니요' })) return
    if (!app.preview) archive(D())
    startLesson(D().l, true); render({ top: true })
  },
  handIn: () => {
    openDialog(`<h2>선생님께 보여 주기</h2><p>선생님이 휴대폰이나 태블릿 카메라로 이 그림을 찍으면 기록이 전달돼요.</p><label>번호나 별명 <small>(이름은 쓰지 않아도 돼요)</small><input id="who" data-in="who" maxlength="12" autocomplete="off" placeholder="예: 12번" value="${esc(D().who)}"></label><div id="handQR" class="qrbox"></div><div class="actions">${btn('handFile', '파일로 저장')}${btn('closeDialog', '닫기', { cls: 'primary' })}</div>`, 'narrow')
    handInQR()
  },
  handFile: () => exportJSON([summarize(D())], '이해톡톡_' + (D().who || '내 활동')),
  pdf: () => downloadPDF(summarize(D()), false),
  print: () => window.print(),
})
function done() { const d = D(); app.empty = false; d.finished = true; log('복습 완료'); if (!app.preview) archive(d); render({ top: true }) }

export function studentPage() {
  const d = D()
  if (app.ask && started(d)) return askPage()
  app.ask = false
  if (d.pause) return restPage()
  if (d.finished && !app.view) return finishPage()
  const p = pos()
  return isSet() ? setPage(p) : isHeat() ? heatPage(p) : wordPage(p)
}
