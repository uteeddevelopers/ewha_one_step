import test from 'node:test'
import assert from 'node:assert/strict'
import { heatLesson, stateLesson, questions } from '../js/lessons.js'
import { fresh, summarize } from '../js/summary.js'
import { pack, unpack, makeLesson, lessonCode, readLesson, recordCode, readRecord } from '../js/share.js'

const minute = 6e4
const five = [['석영', '단단하고 투명한 광물이에요.', '유리를 떠올려 봐요.'], ['장석', '가장 흔한 광물이에요.'], ['흑운모', '얇게 쪼개지는 검은 광물이에요.'], ['각섬석', '길쭉한 기둥 모양이에요.'], ['휘석', '짧은 기둥 모양이에요 <b>&"\'😀']]
const recordOf = (l, thought) => {
  const r = summarize({ ...fresh(l), who: '12번', i: 3, finished: true, seen: l.kind === 'heat' ? [0, 3] : [], thought, at: 29000000 * minute })
  questions(l).forEach((x, n) => { r.q[x.key] = n % 2 ? { w: [0], a: x.right, h: 2 } : { w: [], a: n % 4 ? null : x.right, h: 0 } })
  return { ...r, hints: 4, rests: 1 }
}

test('기본 수업은 짧은 이름으로 보낸다', async () => {
  for (const l of [heatLesson, stateLesson]) { assert.equal(await lessonCode(l), l.id); assert.equal(await readLesson(l.id), l) }
})
test('교사가 만든 수업은 낱말 다섯 개와 힌트까지 그대로 전달된다', async () => {
  const l = makeLesson('광물의 특징', five), code = await lessonCode(l)
  assert.match(code, /^[zp][\w-]+$/)
  assert.deepEqual(await readLesson(code), l)
  assert.notEqual(makeLesson('광물의 특징', five.slice(1)).id, l.id)
})
test('활동 기록은 보내고 받아도 같다', async () => {
  for (const l of [heatLesson, stateLesson, makeLesson('광물의 특징', five)]) for (const thought of ['', '선로 틈이 좁아지는 게 신기했다. 😀\n더 궁금한 것은 “다리”예요.', '오늘 배운 내용을 길게 적어요. '.repeat(100)]) {
    const r = recordOf(l, thought)
    assert.deepEqual(await readRecord(await recordCode(r)), r)
  }
})
test('압축하지 않은 코드도 읽는다', async () => {
  const raw = 'p' + Buffer.from(JSON.stringify(['열', [['전도', '열이 물질을 따라 이동해요.'], ['대류', '물질이 움직이며 열을 옮겨요.']]])).toString('base64url')
  assert.equal((await readLesson(raw)).pairs[1][0], '대류')
})
test('잘리거나 엉뚱한 코드는 거절한다', async () => {
  const lesson = await lessonCode(makeLesson('광물의 특징', five)), record = await recordCode(recordOf(heatLesson, '생각'))
  for (const bad of ['', 'x', 'heat2', '__proto__', 'constructor', lesson.slice(0, -20), lesson.slice(0, 10), lesson + '!', record, 'z한글', 'p', null, undefined]) await assert.rejects(async () => readLesson(bad), undefined, String(bad))
  for (const bad of ['', 'heat', record.slice(0, -20), lesson, null]) await assert.rejects(async () => readRecord(bad), undefined, String(bad))
})
test('조건에 맞지 않는 수업·기록은 거절한다', async () => {
  for (const bad of [['', five], ['열', [five[0]]], ['열', [['', '뜻'], ['가', '나']]], ['열', 'x'], [{ a: 1 }, five], {}, null, 3]) await assert.rejects(async () => readLesson(await pack(bad)), undefined, JSON.stringify(bad))
  const base = [1, 'abcd1234', '1', 'heat', 1, 2, 1, 3, 0, 0, [], [], '']
  assert.equal((await readRecord(await pack(base))).lesson.id, 'heat')
  for (const [n, v] of [[0, 2], [1, '<script>'], [3, 'constructor'], [3, '없는수업'], [3, ['c', 't', ['하나']]], [3, null]]) { const x = [...base]; x[n] = v; await assert.rejects(async () => readRecord(await pack(x)), undefined, JSON.stringify(v)) }
})
test('작은 코드가 지나치게 크게 풀리면 멈춘다', async () => {
  const z = new Uint8Array(await new Response(new Blob(['"' + '0'.repeat(5e6) + '"']).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer())
  const code = 'z' + Buffer.from(z).toString('base64url')
  assert.ok(code.length < 20000)
  await assert.rejects(unpack(code), /too big/)
})
