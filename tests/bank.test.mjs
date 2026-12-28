import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { choose, build, metaOf, linkData, readSet, preset, planFromPairs, gradeShort, sameAnswer, share, resolve, another, TYPES, LEVELS } from '../js/bank.js'
import { reviewItem, similar } from '../js/review.js'
import { lessonCode, readLesson, recordCode, readRecord } from '../js/share.js'
import { fresh, summarize, reportLines, toCSV as recordsCSV, insight, firstTry } from '../js/summary.js'
import { FIELDS, toCSV, fromCSV, repair, missing, problem } from '../js/plan-fields.js'
import { qrMatrix } from '../js/qr.js'

const read = p => JSON.parse(readFileSync(new URL('../data/' + p, import.meta.url)))
const index = read('plans/index.json'), plan = id => read(`plans/${id}.json`), load = async id => plan(id)
const all = index.map(p => plan(p.id)), types = Object.keys(TYPES)
const make = (p, level = 'core', count = 6, seed = 7, opts = preset(level), upload = null) => { const r = choose(p, { level, count, types, seed, upload }); return { r, l: build({ title: p?.topic || upload.topic, ...metaOf(p, upload), level, opts, seed, raws: r.items }) } }

test('지도안: 모든 주제에 22개 항목이 채워져 있고 성취기준이 고시에 있다', () => {
  const std = read('standards.json').items, catalog = read('catalog.json')
  assert.equal(index.length, catalog.length)
  for (const p of all) {
    assert.deepEqual(missing(p), [], p.id); assert.equal(problem(p), '', p.id)
    assert.ok(p.standards.length && p.standards.every(s => std[s]?.subject === p.subject), p.id)
    assert.ok(p.items.length >= 10 && p.concepts.every(c => c.def && c.easy) && p.source.includes('제2022-33호'), p.id)
  }
})
test('지도안: 국어·영어 지문이 서로 다르다', () => {
  const t = all.flatMap(p => Object.values(p.texts || {}).map(x => [p.id, x.body]))
  for (let i = 0; i < t.length; i++) for (let j = 0; j < i; j++) assert.ok(similar(t[i][1], t[j][1]) < .8, `${t[i][0]} ${t[j][0]}`)
})
test('문항: 모든 주제, 세 수준에서 만들어지고 11가지 검수를 통과한다', () => {
  for (const p of all) for (const level of Object.keys(LEVELS)) for (const seed of [1, 22, 333]) {
    const { r, l } = make(p, level, 8, seed)
    assert.equal(r.items.length, 8, `${p.id} ${level}`)
    r.items.forEach((x, i) => assert.deepEqual(reviewItem(x, p, { level, before: r.items.slice(0, i) }).filter(c => !c.ok), [], `${p.id} ${x.ref}`))
    assert.deepEqual([...new Set(r.items.map(x => x.stage))], [1, 2, 3, 4], p.id)
    if (level === 'basic') assert.ok(r.items.every(x => x.level !== 'adv'))
    assert.equal(l.items.length, 8)
  }
})
test('문항: 지도안의 모든 문항이 검수를 통과한다', () => {
  const bad = []
  for (const p of all) for (const { id: ref } of p.items) { const x = resolve(p, ref); const f = reviewItem(x, p, { level: x.level }).filter(c => !c.ok); if (f.length) bad.push(`${p.id} ${ref} ${f.map(c => c.name + ' ' + c.msg).join(', ')}`) }
  assert.deepEqual(bad, [])
})
test('문항: 보기 수와 정답 위치', () => {
  const spot = [0, 0, 0, 0]
  for (const [i, p] of all.entries()) for (const n of [2, 3, 4]) {
    const { l } = make(p, 'core', 10, i * 7 + 3, { ...preset('core'), choices: n })
    for (const x of l.items) if (x.type === 'choice') { assert.equal(x.options.length, n); assert.equal(x.options.filter(o => o.ok).length, 1); if (n === 4) spot[x.options.findIndex(o => o.ok)]++ }
  }
  const sum = spot.reduce((a, b) => a + b)
  spot.forEach(v => assert.ok(v / sum > .2 && v / sum < .3, spot.join()))
})
test('문항 수를 4단계에 나눈다', () => { for (let n = 4; n <= 12; n++) { const s = share(n); assert.equal(s.reduce((a, b) => a + b), n); assert.ok(s.every(v => v >= 1)) } })
test('링크: 학생 기기에서 똑같은 수업이 되고 QR에 들어간다', async () => {
  for (const p of all) for (const level of Object.keys(LEVELS)) {
    const { l } = make(p, level, 8, 99), code = await lessonCode(l, load), got = await readLesson(code, load)
    assert.deepEqual(got.items, l.items, p.id); assert.equal(got.id, l.id)
    assert.ok(code.length < 600, `${p.id} ${code.length}`); assert.ok(qrMatrix('https://ewha-one-step.netlify.app/#l=' + code))
  }
})
test('링크: 올린 지도안과 교사가 고친 문항도 전달된다', async () => {
  const up = planFromPairs('물의 순환', [['증발', '물이 수증기로 바뀌는 것이에요.'], ['응결', '수증기가 물방울로 바뀌는 것이에요.'], ['강수', '비나 눈이 내리는 것이에요.']])
  const a = make(null, 'basic', 6, 3, preset('basic'), up)
  assert.ok(a.r.items.length >= 4); assert.deepEqual((await readLesson(await lessonCode(a.l, load), load)).items, a.l.items)
  const b = make(all[0], 'core', 6, 3, preset('core'), up)
  assert.ok(b.r.items.filter(x => x.ref.startsWith('up/')).length >= 3, '올린 내용을 먼저 쓴다'); assert.deepEqual((await readLesson(await lessonCode(b.l, load), load)).items, b.l.items)
  const raws = structuredClone(make(all[0]).r.items); raws[0].q = '선생님이 고친 문제예요?'; raws[0].eq = raws[0].q; raws[0].edited = true
  const l = build({ title: '고친 수업', ...metaOf(all[0]), level: 'core', opts: preset('core'), seed: 4, raws }), got = await readLesson(await lessonCode(l, load), load)
  assert.deepEqual(got.items, l.items); assert.equal(got.id, l.id); assert.equal(got.items[0].q, '선생님이 고친 문제예요?')
})
test('링크: 망가진 자료는 받지 않는다', async () => {
  await assert.rejects(readSet([3, '제목', 'math', 'm01', 1, [1, 4], 1, 0, 0, [['없는문항', 1]], 0], load))
  await assert.rejects(readSet([3, '', 'math', 'm01', 1, [1, 4], 1, 0, 0, [], 0], load))
  await assert.rejects(readSet([3, '제목', 'math', '', 1, [1, 4], 1, [['a', 'b']], 1, [{ type: 'choice', q: '문제예요?', options: [{ t: 'a' }] }], []], load))
})
test('검수: 잘못된 문항을 잡아낸다', () => {
  const p = all.find(x => x.subject === 'math'), good = resolve(p, p.items.find(x => x.type === 'choice').id), bad = (f, n) => { const x = structuredClone(good); f(x); assert.ok(reviewItem(x, p, { level: x.level, before: n ? [good] : [] }).some(c => !c.ok), f.toString()) }
  bad(x => { x.goal = 'zz' }); bad(x => { x.options[1].ok = true }); bad(x => { x.options[1].t = x.options[2].t }); bad(x => { x.explain = '' }); bad(x => { x.options[1].fb = '' }); bad(x => { x.q = '' }); bad(x => { x.fig = { type: 'bars', labels: ['a'], values: [1, 2], alt: '그림' } }); bad(x => { x.hints = [] }); bad(() => {}, true)
  const term = p.scope.outTerms.find(t => t.length > 1); if (term) bad(x => { x.q += ` ${term}도 써요?` })
  const calc = structuredClone(all.flatMap(q => q.items).find(x => x.type === 'short' && x.value)); assert.ok(reviewItem({ ...calc, answers: ['99999'], c: p.concepts[0].id, goal: p.goals[0].id }, p, {}).some(c => !c.ok && c.name === '정답이 정확한가'))
})
test('채점: 표기가 달라도 값이 같으면 맞다', () => {
  assert.ok(sameAnswer('-3', '−3') && sameAnswer('－3', '−3') && sameAnswer('3/4', '{3/4}') && sameAnswer('6/8', '{3/4}') && sameAnswer('0.75', '{3/4}') && sameAnswer(' 12 cm', '12', 'cm') && sameAnswer('1,000', '1000') && sameAnswer("Isn't", 'isn’t') && sameAnswer('+5', '5') && sameAnswer('2 x + 1', '2x+1') && sameAnswer('소 수', '소수'))
  assert.ok(!sameAnswer('3', '−3') && !sameAnswer('', '0') && !sameAnswer('12', '2') && !sameAnswer('2, 3', '23') && !sameAnswer('0, 5', '5'))
  for (const p of all) for (const x of p.items) if (x.type === 'short') { for (const a of x.answers) assert.ok(gradeShort({ ...x, unit: x.unit || '' }, a).ok, `${p.id} ${x.id}`); for (const n of x.near) assert.ok(!gradeShort({ ...x, unit: x.unit || '' }, n.t).ok, `${p.id} ${x.id} ${n.t}`) }
})
test('기록: 풀이가 요약, QR, PDF, CSV로 이어진다', async () => {
  const { l } = make(plan(index[0].id), 'core', 8, 5), d = fresh(l), e = (n, type, k) => d.events.push({ type, text: '', at: 1e12 + n * 1000, where: '', i: l.items[n].stage - 1, q: 'q' + n, k })
  d.s = {}
  l.items.forEach((x, n) => { if (x.type === 'essay') { d.s[n] = { ok: true, val: '내가 쓴 답', marks: [0] }; e(n, '정답', 0) } else if (n === 1) { e(n, '오답', l.qs[n][3] === 0 ? 1 : 0); e(n, '힌트'); e(n, '정답', l.qs[n][3]) } else e(n, '정답', l.qs[n][3]) })
  d.finished = true; d.thought = '재미있었어요'
  const r = summarize(d), got = await readRecord(await recordCode(r))
  assert.equal(got.lesson.kind, 'set'); assert.deepEqual(firstTry(got), firstTry(r)); assert.equal(firstTry(r).ok, firstTry(r).all - (l.items[1].type === 'essay' ? 0 : 1))
  assert.ok(reportLines(got, true).length > 8 && recordsCSV([got]).includes('재미있었어요') && insight([got, r]).length)
  assert.ok(qrMatrix('https://ewha-one-step.netlify.app/#r=' + await recordCode(r)), '기록 QR')
})
test('지도안 CSV: 저장했다 다시 읽어도 그대로다', () => {
  const some = all.slice(0, 20), back = fromCSV(toCSV(some))
  back.forEach((p, i) => { const a = repair(structuredClone(some[i])), b = p; delete a.v; delete b.v; assert.deepEqual(b, a, a.id) })
  const p = structuredClone(some[0]); FIELDS.find(f => f.key === 'goals').set(p, '첫째 목표를 말할 수 있다.\n둘째 목표를 쓸 수 있다.\n셋째 목표를 고를 수 있다.\n넷째'); assert.equal(p.goals.length, 4); assert.equal(new Set(p.goals.map(g => g.id)).size, 4)
})
test('다른 문항으로 바꾸기', () => { for (const p of all.slice(0, 12)) { const { r } = make(p), x = another(p, r.items, 2, { level: 'core', types, upload: null, seed: 8 }); assert.ok(x && !r.items.some(y => y.ref === x.ref)); assert.equal(x.stage, r.items[2].stage) } })
test('계산 문항: 생성 규칙마다 여러 숫자로 만들어도 검수를 통과한다', async () => {
  const { GENS } = await import('../js/generators.js'), bad = []
  for (const g of GENS) for (const t of g.topics) { const p = plan(t); for (let s = 1; s <= 40; s++) { const x = resolve(p, `g:${g.id}:${s * 7919}`), f = reviewItem(x, p, { level: x.level }).filter(c => !c.ok); if (f.length) { bad.push(`${t} ${g.id} ${s}: ${f.map(c => c.name + ' ' + c.msg)}`); break } } }
  assert.deepEqual(bad, [])
})
