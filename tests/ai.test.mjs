import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import handler from '../netlify/functions/generate.mjs'
import { tidy, aiMake } from '../js/ai.js'
import { reviewItem } from '../js/review.js'
const plan = JSON.parse(readFileSync(new URL('../data/plans/m01.json', import.meta.url))), url = 'https://x.test/f', real = globalThis.fetch
const post = (code, body = plan) => handler(new Request(url, { method: 'POST', headers: { 'x-teacher-code': encodeURIComponent(code) }, body: JSON.stringify(body) }))
const item = { type: 'choice', stage: 2, level: 'core', c: 'c2', q: '다음 중 소수는 무엇일까요?', eq: '소수를 골라요. 무엇일까요?', options: [{ t: '19', ok: true }, { t: '21', fb: '3으로 나누어 봐요.' }, { t: '33', fb: '3으로 나누어 봐요.' }, { t: '39', fb: '3으로 나누어 봐요.' }], basis: '19의 약수는 1과 19뿐이다.', explain: '1과 자기 자신으로만 나누어떨어져요.', hints: ['3으로 나누어 봐요.', '약수가 두 개인 수를 찾아요.'] }
const reset = () => { globalThis.fetch = real; delete process.env.TEACHER_CODE; delete process.env.ANTHROPIC_API_KEY }

test('AI 함수: 코드를 정하기 전에는 꺼져 있고 부르지 않는다', async () => {
  globalThis.fetch = () => { throw Error('부르면 안 됨') }
  assert.deepEqual(await (await handler(new Request(url))).json(), { on: false }); assert.equal((await post('a')).status, 503)
  process.env.TEACHER_CODE = '우리반'; process.env.ANTHROPIC_API_KEY = 'test'
  assert.equal((await post('틀림')).status, 401); assert.equal((await handler(new Request(url, { method: 'PUT' }))).status, 405)
  assert.equal((await post('우리반', {})).status, 400); reset()
})
test('AI 함수: 정상, 사용량 초과, 오류, 시간 초과, 읽을 수 없는 답', async () => {
  process.env.TEACHER_CODE = '우리반'; process.env.ANTHROPIC_API_KEY = 'test'
  const reply = t => async () => new Response(JSON.stringify({ content: [{ type: 'text', text: t }] }))
  globalThis.fetch = reply('```json\n' + JSON.stringify({ items: [item] }) + '\n```'); const r = await post('우리반'); assert.equal(r.status, 200); assert.equal((await r.json()).items.length, 1)
  globalThis.fetch = async () => new Response('', { status: 429 }); assert.equal((await post('우리반')).status, 429)
  globalThis.fetch = async () => new Response('', { status: 500 }); assert.equal((await post('우리반')).status, 502)
  globalThis.fetch = async () => { throw new DOMException('t', 'TimeoutError') }; assert.equal((await post('우리반')).status, 504)
  globalThis.fetch = reply('죄송합니다'); assert.equal((await post('우리반')).status, 502); reset()
})
test('AI 문항도 같은 검수를 거친다', () => {
  const [x] = tidy([item], plan); assert.ok(reviewItem(x, plan, {}).every(c => c.ok), JSON.stringify(reviewItem(x, plan, {}).filter(c => !c.ok)))
  const [y] = tidy([{ ...item, options: item.options.map(o => ({ ...o, ok: true })) }], plan); assert.ok(reviewItem(y, plan, {}).some(c => !c.ok)); assert.throws(() => tidy([{ type: '이상함' }], plan))
})
test('AI 화면: 실패하면 까닭을 알리고 기존 문항을 지킨다', async () => {
  const run = () => aiMake(plan, { level: 'core', types: ['choice'], code: 'a', have: [] })
  for (const [f, say] of [[async () => { throw new TypeError('fetch failed') }, '연결하지 못했어요'], [async () => { throw new DOMException('t', 'TimeoutError') }, '제때'], [async () => new Response('', { status: 401 }), '코드'], [async () => new Response('', { status: 429 }), '사용량'], [async () => new Response('이상한 답'), '읽을 수 없']]) { globalThis.fetch = f; const r = await run(); assert.ok(r.error.includes(say) && r.error.includes('그대로'), r.error) }
  reset()
})
