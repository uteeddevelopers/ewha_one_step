// 활동 기록 → 문항별 요약. 화면에 의존하지 않는다.
import { questions, eventKey, eventChoice, steps, cases, BUILT_IN } from './lessons.js'

export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), b => b.toString(36).padStart(2, '0')).join('').slice(0, 9)

export const fresh = l => ({ id: newId(), l, i: 0, j: 0, events: [], thought: '', matches: [], finished: false, hints: 0, wrong: null, correct: false, pause: null, who: '', at: 0 })

export function summarize(d) {
  const l = d.l, q = {}
  for (const item of questions(l)) {
    const mine = d.events.filter(e => eventKey(e, l) === item.key)
    const entry = { w: [], a: null, h: mine.filter(e => e.type === '힌트').length }
    if (mine.some(e => e.type === '함께 풀이')) entry.g = 1
    if (item.type === 'essay') { const s = d.s?.[item.key.slice(1)]; if (s?.ok) { entry.a = 0; entry.t = String(s.val || '').slice(0, 600); entry.c = (s.marks || []).length } }
    let pick = null
    for (const e of mine) {
      if (item.predict) {
        if (e.type === '예측') pick = eventChoice(e, item, l)
        if (e.type === '실험 결과') entry.a = pick
      } else if (e.type === '오답') entry.w.push(eventChoice(e, item, l))
      else if (e.type === '정답' || e.type === '짝 완성') entry.a = item.right
    }
    q[item.key] = entry
  }
  const count = t => d.events.filter(e => e.type === t).length
  return {
    id: d.id, who: d.who || '',
    lesson: { id: l.id, kind: l.kind, title: l.title, words: l.kind === 'heat' ? [] : l.pairs.map(p => p[0]), ...(l.kind === 'set' ? { qs: l.qs } : {}) },
    start: d.events[0]?.at || d.at || 0, end: d.events.at(-1)?.at || d.at || 0,
    done: !!d.finished, step: d.i, q, hints: count('힌트'), rests: count('휴식 시작'),
    seen: (d.seen || []).filter(k => cases[k]), thought: d.thought || '',
  }
}

// 기록 하나만으로 문항을 다시 만들 수 있게 한다(교사 기기에 그 수업이 없어도 된다).
const builtIn = id => Object.hasOwn(BUILT_IN, id) ? BUILT_IN[id] : null
export const lessonOf = r => builtIn(r.lesson.id) || { ...r.lesson, pairs: r.lesson.words.map(w => [w, '']) }
export const questionsOf = r => questions(lessonOf(r))
export const stepText = r => r.done ? '마침' : steps(lessonOf(r))[r.step] + ' 하는 중'

export function firstTry(r) {
  const scored = questionsOf(r).filter(x => !x.predict && x.type !== 'essay')
  return { ok: scored.filter(x => r.q[x.key]?.a != null && !r.q[x.key].w.length && !r.q[x.key].g).length, all: scored.length }
}

export function resultText(item, e, student = false) {
  if (!e || (e.a == null && !e.w.length && !e.g)) return '아직 하지 않았어요'
  if (item.type === 'essay') return (e.t || '썼어요') + (student || !e.c ? '' : ` (스스로 확인한 기준 ${e.c}개)`)
  if (item.predict) return e.a === item.right ? '예상과 결과가 같았어요' : `예상과 결과가 달랐어요 (예상: ${item.opts[e.a] ?? '기록 없음'})`
  if (e.g) return '풀이를 함께 봤어요' + (student || !e.w.length ? '' : ` (먼저 고른 답: ${[...new Set(e.w.map(k => item.opts[k]).filter(Boolean))].join(', ')})`)
  if (e.a == null) return `${e.w.length}번 골랐고 아직 찾는 중이에요`
  if (!e.w.length) return '한 번에 맞혔어요'
  const names = [...new Set(e.w.map(k => item.opts[k]).filter(Boolean))].join(', ')
  return `${e.w.length + 1}번 만에 맞혔어요` + (student || !names ? '' : ` (먼저 고른 답: ${names})`)
}

// 학급 단위로 어느 문항을 다시 짚어야 하는지 계산한다.
export function insight(records) {
  if (!records.length) return []
  return questionsOf(records[0]).filter(x => x.type !== 'essay').map(item => {
    const tried = records.map(r => r.q[item.key]).filter(e => e && (e.a != null || e.w.length || e.g))
    const good = tried.filter(e => item.predict ? e.a === item.right : e.a != null && !e.w.length && !e.g).length
    const miss = {}
    for (const e of tried) for (const k of item.predict ? (e.a !== item.right ? [e.a] : []) : e.w.slice(0, 1)) if (item.opts[k]) miss[item.opts[k]] = (miss[item.opts[k]] || 0) + 1
    const top = Object.entries(miss).sort((a, b) => b[1] - a[1])[0]
    return { ...item, tried: tried.length, good, top: top ? { text: top[0], n: top[1] } : null }
  })
}

export const stamp = t => t ? new Date(t).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }) : '-'

// 인쇄·PDF용 줄 목록. [글, 제목 여부]
export function reportLines(r, teacher, events = []) {
  const out = [[r.lesson.title, true], ['중학교 1학년' + (r.who ? ' · ' + r.who : '') + ' · ' + stepText(r) + ' · ' + stamp(r.end), false]]
  const names = steps(lessonOf(r)), qs = questionsOf(r)
  names.forEach((name, i) => {
    out.push([`${i + 1}. ${name}`, true])
    if (r.lesson.kind === 'set') { for (const x of qs.filter(x => x.step === i)) out.push([x.label + ' : ' + resultText(x, r.q[x.key], !teacher), false]); if (i === 3) out.push(['내 생각 : ' + (r.thought || '아직 쓰지 않았어요'), false]) }
    else if (i === 3) out.push([r.thought || '아직 쓰지 않았어요', false])
    else if (r.lesson.kind === 'heat' && i === 1) out.push(...(r.seen.length ? r.seen.map(k => [cases[k][0] + ' · ' + cases[k][2], false]) : [['아직 살펴보지 않았어요', false]]))
    else if (r.lesson.kind !== 'heat' && i === 0) out.push([r.lesson.words.join(', '), false])
    else for (const x of qs.filter(x => x.step === i)) out.push([x.label + ' — ' + resultText(x, r.q[x.key], !teacher), false])
  })
  if (teacher) {
    out.push(['도움 사용 (평가에 넣지 않아요)', true], [`힌트 ${r.hints}번 · 쉬기 ${r.rests}번`, false])
    if (events.length) out.push(['상세 기록', true], ...events.map(e => [stamp(e.at) + ' · ' + e.where + ' · ' + e.type + (e.text ? ' · ' + e.text : ''), false]))
  }
  return out
}

export function toCSV(records) {
  const cell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replaceAll('"', '""') + '"' }
  if (!records.length) return ''
  const qs = questionsOf(records[0])
  const rows = [['번호·별명', '수업', '시작', '마지막 활동', '진행', ...qs.map(x => x.label), '힌트', '쉬기', '내 생각']]
  for (const r of records) rows.push([r.who || '이름 없음', r.lesson.title, stamp(r.start), stamp(r.end), stepText(r), ...qs.map(x => resultText(x, r.q[x.key])), r.hints, r.rests, r.thought])
  return '\ufeff' + rows.map(x => x.map(cell).join(',')).join('\r\n')
}

// 밖에서 들어온 기록(링크·파일)은 형태와 길이를 다시 확인한다.
export function cleanRecord(x) {
  const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', num = (v, max = 9999) => Number.isFinite(v) && v >= 0 ? Math.min(v, max) : 0
  if (!x || typeof x !== 'object' || !/^[a-z0-9]{4,20}$/i.test(x.id || '') || !x.lesson || !['heat', 'words', 'set'].includes(x.lesson.kind)) return null
  const built = builtIn(x.lesson.id)
  const words = Array.isArray(x.lesson.words) ? x.lesson.words.slice(0, 5).map(w => str(w, 24)).filter(Boolean) : []
  const set = x.lesson.kind === 'set' && !built, qs = set ? cleanQs(x.lesson.qs) : null
  if (set ? !qs : !built && (x.lesson.kind === 'heat' || words.length < 2)) return null
  const r = {
    id: x.id, who: str(x.who, 12),
    lesson: built ? { id: built.id, kind: built.kind, title: built.title, words: built.kind === 'heat' ? [] : built.pairs.map(p => p[0]) } : { id: str(x.lesson.id, 24) || 'c', kind: set ? 'set' : 'words', title: str(x.lesson.title, 80) || '낱말 복습', words, ...(set ? { qs } : {}) },
    start: num(x.start, 9e12), end: num(x.end, 9e12), done: !!x.done, step: Math.floor(num(x.step, 3)), q: {},
    hints: num(x.hints), rests: num(x.rests), seen: (Array.isArray(x.seen) ? x.seen : []).filter(k => Number.isInteger(k) && cases[k]).slice(0, 4), thought: str(x.thought, 3000),
  }
  for (const item of questionsOf(r)) {
    const e = x.q?.[item.key] || {}, ok = k => Number.isInteger(k) && k >= 0 && k < item.opts.length
    r.q[item.key] = { w: (Array.isArray(e.w) ? e.w : []).filter(ok).slice(0, 30), a: ok(e.a) ? e.a : null, h: num(e.h, 99), ...(set && e.g ? { g: 1 } : {}), ...(set && item.type === 'essay' ? { t: str(e.t, 600), c: num(e.c, 9) } : {}) }
  }
  return r
}

const TYPE = ['choice', 'ox', 'short', 'order', 'essay']
// 맞춤 활동의 문항 목록: [이름, 단계, 보기, 정답 번호, 유형]
export function cleanQs(a) {
  if (!Array.isArray(a) || !a.length || a.length > 20) return null
  const out = a.map(x => Array.isArray(x) && Array.isArray(x[2]) && x[2].length && TYPE.includes(x[4]) ? [String(x[0]).slice(0, 40), Math.min(3, Math.max(0, x[1] | 0)), x[2].slice(0, 8).map(o => String(o).slice(0, 60)), Math.min(x[2].length - 1, Math.max(0, x[3] | 0)), x[4]] : null)
  return out.every(Boolean) ? out : null
}
export const slimQs = qs => qs.map(x => [x[0], x[1], x[2].length, x[3], TYPE.indexOf(x[4])])
export const fatQs = qs => qs.map(x => [x[0], x[1], Array.from({ length: Math.min(8, Math.max(1, x[2] | 0)) }, (_, i) => TYPE[x[4]] === 'ox' ? ['맞아요', '아니에요'][i] : `${i + 1}번 보기`), x[3], TYPE[x[4]]])
