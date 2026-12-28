import test from 'node:test'
import assert from 'node:assert/strict'
import { heatLesson, stateLesson, questions } from '../js/lessons.js'
import { fresh, summarize, resultText, firstTry, insight, toCSV, cleanRecord, reportLines, questionsOf, stepText } from '../js/summary.js'

const at = Date.UTC(2026, 11, 28, 3, 0)
const session = (l, events, more = {}) => ({ ...fresh(l), events: events.map((e, n) => ({ at: at + n * 1000, text: '', where: '', ...e })), ...more })
const text = (r, key, student) => resultText(questionsOf(r).find(x => x.key === key), r.q[key], student)

test('처음에 맞힌 문항, 다시 맞힌 문항, 아직 안 한 문항을 구분한다', () => {
  const r = summarize(session(stateLesson, [
    { type: '정답', i: 1, q: 'b0', k: 0 },
    { type: '힌트', i: 1, q: 'b1' }, { type: '오답', i: 1, q: 'b1', k: 2 }, { type: '오답', i: 1, q: 'b1', k: 0 }, { type: '정답', i: 1, q: 'b1', k: 1 },
    { type: '오답', i: 1, q: 'b2', k: 0 },
  ]))
  assert.deepEqual(r.q.b1, { w: [2, 0], a: 1, h: 1 })
  assert.equal(text(r, 'b0'), '한 번에 맞혔어요')
  assert.equal(text(r, 'b1'), '3번 만에 맞혔어요 (먼저 고른 답: 기화, 융해)')
  assert.equal(text(r, 'b1', true), '3번 만에 맞혔어요')
  assert.equal(text(r, 'b2'), '1번 골랐고 아직 찾는 중이에요')
  assert.equal(text(r, 'm0'), '아직 하지 않았어요')
  assert.deepEqual(firstTry(r), { ok: 1, all: 6 })
  assert.equal(r.hints, 1)
})

test('예상은 결과를 확인한 뒤에만, 마지막에 고른 것으로 기록한다', () => {
  const pick = { type: '예측', i: 2, q: 'heat', k: 0 }
  assert.equal(summarize(session(heatLesson, [pick])).q.heat.a, null)
  const r = summarize(session(heatLesson, [pick, { ...pick, k: 1 }, { type: '실험 결과', i: 2, q: 'heat' }, { type: '예측', i: 2, q: 'cool', k: 2 }, { type: '실험 결과', i: 2, q: 'cool' }]))
  assert.equal(text(r, 'heat'), '예상과 결과가 같았어요')
  assert.equal(text(r, 'cool'), '예상과 결과가 달랐어요 (예상: 그대로예요)')
  assert.equal(firstTry(r).all, 3, '예상은 맞힌 문항 수에 넣지 않는다')
})

test('이전 버전 기록(문항 키 없음)도 같은 문항으로 읽는다', () => {
  const heat = summarize(session(heatLesson, [
    { type: '오답', i: 0, where: '선로 살펴보기 · 선로의 틈', text: '그대로예요' }, { type: '정답', i: 0, where: '선로 살펴보기 · 선로의 틈', text: '좁아져요' },
    { type: '예측', i: 2, where: '바이메탈 실험 · 가열 예측', text: '아래쪽 철' }, { type: '실험 결과', i: 2, where: '바이메탈 실험 · 가열 예측', text: '60℃ · 아래로 휘어요. 철이 안쪽에 있어요.' },
    { type: '예측', i: 2, where: '바이메탈 실험 · 냉각 예측', text: '아래쪽 철' }, { type: '실험 결과', i: 2, where: '바이메탈 실험 · 냉각 예측', text: '-20℃' },
    { type: '정답', i: 2, where: '바이메탈 실험 · 원리 확인', text: '구리' }, { type: '오답', i: 2, where: '바이메탈 실험 · 생활에 적용', text: '다리미를 더 뜨겁게 해요' },
  ]))
  assert.deepEqual(heat.q, { rail: { w: [2], a: 0, h: 0 }, heat: { w: [], a: 1, h: 0 }, cool: { w: [], a: 1, h: 0 }, grow: { w: [], a: 1, h: 0 }, iron: { w: [1], a: null, h: 0 } })
  assert.equal(text(heat, 'cool'), '예상과 결과가 달랐어요 (예상: 아래로 휘어요)')

  const words = summarize(session(stateLesson, [
    { type: '오답', i: 1, where: '빈칸 채우기 · 융해', text: '응고' }, { type: '정답', i: 1, where: '빈칸 채우기 · 융해', text: '융해' },
    { type: '오답', i: 2, where: '짝 맞추기 · 응고', text: '선택한 뜻 · 젖은 빨래가 말라요. 액체가 기체로 바뀌어요.' }, { type: '짝 완성', i: 2, where: '짝 맞추기 · 응고', text: '응고' },
  ]))
  assert.deepEqual(words.q.b0, { w: [1], a: 0, h: 0 })
  assert.deepEqual(words.q.m1, { w: [2], a: 1, h: 0 })
})

test('학급 요약은 처음에 맞힌 수와 자주 고른 답을 센다', () => {
  const one = (...w) => { const r = summarize(session(stateLesson, [])); r.q.b0 = { w, a: 0, h: 0 }; return r }
  const none = summarize(session(stateLesson, []))
  const b0 = insight([one(), one(1), one(1, 2), one(2), none]).find(x => x.key === 'b0')
  assert.deepEqual([b0.tried, b0.good, b0.top], [4, 1, { text: '응고', n: 2 }])
  assert.deepEqual(insight([]), [])
})

test('표 저장: 수식으로 읽힐 글과 따옴표·줄바꿈을 안전하게 바꾼다', () => {
  const r = summarize(session(stateLesson, [], { who: '=1+1', thought: '@SUM(A1)\n그는 "융해"라고 했다' }))
  const csv = toCSV([r])
  assert.ok(csv.startsWith('\ufeff"번호·별명"'))
  assert.ok(csv.includes(`"'=1+1"`))
  assert.ok(csv.includes(`"'@SUM(A1)\n그는 ""융해""라고 했다"`))
  for (const x of ['+1', '-1', '\t1']) assert.ok(toCSV([{ ...r, who: x }]).includes(`"'${x}"`))
  assert.equal(toCSV([]), '')
})

test('인쇄용 줄에는 네 단계가 모두 있고, 도움 기록은 교사용에만 있다', () => {
  const d = session(heatLesson, [{ type: '사례 선택', i: 1, text: '전깃줄' }], { seen: [1], thought: '틈이 신기했다', finished: true, i: 3 }), r = summarize(d)
  const student = reportLines(r, false).map(x => x[0]), teacher = reportLines(r, true, d.events).map(x => x[0])
  assert.equal(stepText(r), '마침')
  assert.equal(student.filter(x => /^\d\. /.test(x)).length, 4)
  assert.ok(student.includes('틈이 신기했다') && student.some(x => x.startsWith('전깃줄 · ')))
  assert.ok(!student.some(x => x.includes('도움 사용')) && teacher.some(x => x.includes('도움 사용')) && teacher.includes('상세 기록'))
})

test('밖에서 온 기록은 형태가 틀리면 버리고, 넘치는 값은 줄인다', () => {
  const good = summarize(session(stateLesson, []))
  assert.deepEqual(cleanRecord(good), good)
  for (const bad of [null, 'x', {}, { ...good, id: '<img src=x>' }, { ...good, lesson: null }, { ...good, lesson: { id: 'c1', kind: 'other', words: ['가', '나'] } }, { ...good, lesson: { id: 'c1', kind: 'words', title: 't', words: ['하나'] } }, { ...good, lesson: { id: 'c1', kind: 'heat', words: [] } }]) assert.equal(cleanRecord(bad), null)
  const r = cleanRecord({ ...good, who: '가'.repeat(99), step: 99, hints: -5, rests: 'x', thought: { a: 1 }, seen: [0, 9, 'x'], q: { b0: { w: [0, 9, -1, '1'], a: 7, h: 1e9 }, 엉뚱한키: 1 } })
  assert.equal(r.who.length, 12)
  assert.deepEqual([r.step, r.hints, r.rests, r.thought, r.seen], [3, 0, 0, '', [0]])
  assert.deepEqual(r.q.b0, { w: [0], a: null, h: 99 })
  assert.deepEqual(Object.keys(r.q), questions(stateLesson).map(x => x.key))
})

test('객체에 원래 있는 이름을 이용한 기록에도 멈추지 않는다', () => {
  const good = summarize(session(stateLesson, []))
  for (const id of ['__proto__', 'constructor', 'toString']) assert.doesNotThrow(() => cleanRecord({ ...good, lesson: { ...good.lesson, id } }), id)
  assert.deepEqual(cleanRecord({ ...good, seen: ['length', 'map', 1] }).seen, [1])
})
