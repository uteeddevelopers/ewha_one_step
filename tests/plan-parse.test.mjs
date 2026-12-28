import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parse, suspect } from '../js/plan-parse.js'

// 기대값은 원본 사이트의 parse()를 한 번 돌려 고정한 결과다. 규칙을 옮기며 달라진 점이 없는지 본다.
const fixed = JSON.parse(readFileSync(new URL('./fixtures/plan-parse.json', import.meta.url), 'utf8'))

for (const c of fixed.parse) test('지도안 해석: ' + c.name, () => assert.deepEqual(parse(c.input), c.expected))

test('열팽창·바이메탈이 함께 있을 때만 전용 실험으로 안내한다', () => {
  assert.equal(parse('주제: 열 팽창\n활동: 바이메탈 관찰').thermal, true)
  assert.equal(parse('주제: 열팽창\n전도: 열이 물질을 따라 이동해요.\n대류: 물질이 움직이며 열을 옮겨요.').thermal, undefined)
})
test('낱말은 다섯 개까지만 쓴다', () => assert.equal(fixed.parse.find(c => c.name === '여섯 낱말').expected.pairs.length, 5))
test('제목이 잘린 옛 수업을 가려낸다', () => { for (const c of fixed.suspect) assert.equal(suspect(c.lesson), c.expected) })
test('실험 수업은 잘린 수업으로 보지 않는다', () => assert.equal(suspect({ kind: 'heat', title: '열 학습 주', pairs: [] }), false))
