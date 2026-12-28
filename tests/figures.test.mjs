import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { rich, plain, figure, figProblem, FIGURE_TYPES } from '../js/figures.js'

const alt = '그림 설명'
// 종류마다 올바른 예 두 개 이상
const good = {
  numline: [{ min: -5, max: 5, points: [{ v: -3, l: 'A' }, { v: '{5/2}', l: '{5/2}' }] }, { min: -4, max: 6, jumps: [{ from: 0, to: 5, l: '+5' }, { from: 5, to: -2, l: '−7' }] }],
  table: [{ head: ['x', '1', '2'], rows: [['y', '{1/2}', '____']] }, { rows: [['가', '나'], ['다', '라']] }],
  stem: [{ rows: [[1, [2, 3, 5]], [2, [0, 4]]], note: '1|2는 12' }, { rows: [['0', '5 8'], ['1', []]] }],
  bars: [{ labels: ['축구', '농구'], values: [8, 5], unit: '명' }, { labels: ['1월', '2월', '3월'], values: [120, 85, 0] }],
  hist: [{ start: 10, width: 5, freq: [2, 6, 9], x: '기록(초)' }, { start: 0, width: 10, freq: [.1, .5, .4], poly: 'only' }, { start: 40, width: 10, freq: [3, 7, 2], poly: true }],
  plane: [{ x: [-5, 5], y: [-5, 5], points: [{ x: 2, y: 3, l: 'A(2, 3)' }], lines: [{ a: 2 }, { inv: 6 }] }, { x: [0, 30], y: [0, 600], lines: [{ pts: [[0, 0], [10, 300], [30, 600]] }], xl: '시간(분)', yl: '거리(m)' }],
  factor: [{ n: 60 }, { n: [24, 36] }],
  dots: [{ rows: 3, cols: 4 }, { rows: 1, cols: 7 }],
  tiles: [{ pos: 3, neg: 2 }, { neg: 12 }],
  balance: [{ left: 'x + 3', right: '7' }, { left: '{1/2}x', right: '4' }],
  segment: [{ points: ['A', 'M', 'B'], marks: ['3 cm', '3 cm'] }, { points: ['A', 'B'], ends: 'ray' }, { points: ['A', 'B'], ends: 'line' }],
  cross: [{ labels: ['a', 'b', 'c', 'd'], value: '50°' }, { labels: ['', '130°', '', 'x'] }],
  parallel: [{ labels: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] }, { labels: ['65°', '', '', '', 'x'], l: 'l', m: 'm' }],
  poly: [{ n: 5, diag: true }, { pts: [[0, 0], [6, 0], [2, 4]], names: ['A', 'B', 'C'], angles: ['60°', '', 'x'], sides: ['6 cm'], ext: 'x' }],
  sector: [{ deg: 120, r: '6 cm', arc: 'l', angle: '120°' }, { deg: 270 }],
  solid: ['prism3', 'prism4', 'prism5', 'prism6', 'pyramid3', 'pyramid4', 'pyramid5', 'pyramid6', 'cuboid', 'cylinder', 'cone', 'sphere', 'hemisphere', 'frustum'].map(kind => ({ kind, labels: { h: '10 cm', r: '3 cm', l: '5 cm', a: '4 cm', b: '3 cm' } })),
  net: [{ kind: 'cylinder', labels: { r: '3 cm', h: '10 cm' } }, { kind: 'cone', labels: { l: '9 cm', r: '3 cm' } }, { kind: 'cuboid' }],
  sets: [{ sets: [{ t: '유리수', ex: '0.5' }, { t: '정수', ex: '−2' }, { t: '자연수', ex: '3' }] }, { sets: [{ t: '다각형' }] }],
  dialog: [{ lines: [['하나', '안녕?'], ['지우', '반가워.']] }, { lines: ['민준: 뭐 해?', '서연: 책 읽어.'] }],
  parts: [{ items: [{ t: '나는', tag: '주어' }, { t: '간다.', hi: true }] }, { items: [{ t: 'She' }, { t: 'is' }] }],
  compare: [{ left: { t: '품사', items: ['명사'] }, right: { t: '문장 성분', items: ['주어', '서술어'] } }, { left: { t: 'can', items: ['swim'] }, right: { t: 'can’t', items: ['fly'] } }],
  flow: [{ steps: ['읽기', '요약하기'] }, { steps: ['하나', '둘', '셋', '넷', '다섯'] }],
  timeline: [{ points: [{ t: '어제', l: 'played' }, { t: '지금' }], now: 1 }, { points: [{ t: '7:00', l: 'get up' }] }],
  clock: [{ time: '7:30' }, { time: '12:05' }],
  map: [{ grid: [['학교', '', '은행'], ['', '공원', '']], path: [[2, 1], [2, 0]] }, { grid: [['Bank', 'School']] }],
  poster: [{ title: '책 나눔', lines: [['언제', '금요일']] }, { title: 'Lost Cat', lines: [['Name', 'Coco'], 'Call us.'] }],
  place: ['in', 'on', 'under', 'behind', 'in front of', 'next to', 'between'].map(kind => ({ kind })),
}
const HTML_TYPES = ['table', 'stem', 'dialog', 'parts', 'compare', 'flow', 'poster']

// 여는 태그와 닫는 태그의 짝
function balanced(html) {
  const open = []
  for (const [, close, tag, self] of html.matchAll(/<(\/?)([a-z]+)(?:"[^"]*"|[^">])*?(\/?)>/g)) {
    if (close) assert.equal(open.pop(), tag, html.slice(0, 200)); else if (!self && tag !== 'br') open.push(tag)
  }
  assert.deepEqual(open, [])
}

test('rich는 HTML을 이스케이프하고 표기만 바꾼다', () => {
  assert.equal(rich(`<img src=x onerror="a('b')">&`), '&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;')
  assert.equal(rich('{2/3}'), '<span class="frac" role="img" aria-label="3분의 2"><i>2</i><i>3</i></span>')
  assert.match(rich('{x + 1/2}'), /aria-label="2분의 x \+ 1"><i>x \+ 1<\/i><i>2<\/i>/)
  assert.match(rich('{−2/3}'), /aria-label="3분의 마이너스 2"><i>−2<\/i>/)
  assert.equal(rich('[[밑줄]]과 ____\n끝'), '<u>밑줄</u>과 <span class="blank"><span class="sr">빈칸</span></span><br>끝')
  const evil = rich('{"><script>/<b>}[[<i>]]'); assert.ok(!/<script|<b>|<i><i>/.test(evil)); balanced(evil)
  assert.equal(rich(undefined), ''); assert.equal(rich(3), '3')
})

test('plain은 읽을 수 있는 글로 바꾼다', () => {
  assert.equal(plain('{2/3}'), '3분의 2')
  assert.equal(plain('−{2/3}'), '마이너스 3분의 2')
  assert.equal(plain('[[밑줄]] ____\n끝'), '밑줄 빈칸 끝')
  assert.equal(plain('−3은 (−x)보다'), '마이너스 3은 (마이너스 x)보다')
  assert.equal(plain('5 − 3, a−b, (+2)−(−3)'), '5 − 3, a−b, (+2)−(마이너스 3)')
  assert.equal(plain(null), '')
})

test('모든 종류를 그린다', () => {
  assert.deepEqual(Object.keys(good).sort(), [...FIGURE_TYPES].sort())
  for (const [type, list] of Object.entries(good)) {
    assert.ok(list.length >= 2, type)
    for (const s of list) {
      const spec = { type, alt, ...s }, frozen = JSON.stringify(spec), html = figure(spec)
      assert.equal(figProblem(spec), '', frozen)
      assert.match(html, new RegExp(`^<figure class="fig fig-${type}">`), frozen)
      assert.doesNotMatch(html, /NaN|undefined|Infinity|\[object|style=/, frozen)
      if (HTML_TYPES.includes(type)) { assert.doesNotMatch(html, /<svg/); assert.match(html, /<figcaption class="sr">그림 설명</) }
      else { assert.match(html, /<svg role="img" aria-label="그림 설명"/); for (const [, z] of html.matchAll(/font-size="([\d.]+)"/g)) assert.ok(+z >= 18.5, frozen) }
      balanced(html); assert.equal(JSON.stringify(spec), frozen, '자료를 바꾸면 안 됨')
    }
  }
})

test('그림 속 글도 이스케이프한다', () => {
  const x = '<q>"&'
  for (const s of [{ type: 'balance', left: x, right: x }, { type: 'table', head: [x], rows: [[x]] }, { type: 'dialog', lines: [[x, x]] }, { type: 'poly', n: 3, names: [x] }, { type: 'map', grid: [[x]] }]) {
    const html = figure({ ...s, alt: x }); assert.ok(html); assert.doesNotMatch(html, /<q>/); balanced(html)
  }
})

test('실제 모양대로 계산한다', () => {
  // 0에서 5까지는 수직선 길이의 반
  const xs = [...figure({ type: 'numline', alt, min: 0, max: 10, points: [{ v: 0 }, { v: 5 }, { v: 10 }] }).matchAll(/<circle cx="([\d.]+)"/g)].map(m => +m[1])
  assert.equal(xs[1] - xs[0], xs[2] - xs[1])
  // 각기둥·각뿔의 모서리 수와 보이지 않는 모서리(점선)
  const edges = kind => { const h = figure({ type: 'solid', alt, kind }); return [h.match(/<path/g).length, h.match(/dasharray/g).length] }
  assert.deepEqual(edges('cuboid'), [12, 3]); assert.deepEqual(edges('prism3'), [9, 3]); assert.equal(edges('pyramid4')[0], 8); assert.equal(edges('prism6')[0], 18)
  // 오각형의 대각선 5개 + 둘레 1개
  assert.equal(figure({ type: 'poly', alt, n: 5, diag: true }).match(/<path/g).length, 6)
  assert.equal(figure({ type: 'poly', alt, n: 6, diag: 'one' }).match(/<path/g).length, 4)
  // 소인수분해 60 = 2 × 2 × 3 × 5
  assert.deepEqual([...figure({ type: 'factor', alt, n: 60 }).matchAll(/>(\d+)<\/text>/g)].map(m => +m[1]), [2, 60, 2, 30, 3, 15, 5])
})

test('figProblem은 어긋난 자료의 까닭을 말하고 figure는 빈 문자열을 준다', () => {
  const wrong = [
    { type: 'nope' }, {}, null,
    { type: 'bars', labels: ['가'], values: [1, 2] }, { type: 'bars', labels: ['가'], values: ['많음'] },
    { type: 'hist', start: 0, width: 5, freq: [] }, { type: 'hist', start: NaN, width: 5, freq: [1] }, { type: 'hist', start: 0, width: 0, freq: [1] },
    { type: 'poly', pts: [[0, 0], [1, 1]] }, { type: 'poly', pts: [[0, 0], [1, 1], [2, 2]] }, { type: 'poly', pts: [[0, 0], [2, 2], [2, 0], [0, 2]] }, { type: 'poly', n: 2 },
    { type: 'plane', x: [-5, 5], y: [-5, 5], points: [{ x: 6, y: 0 }] }, { type: 'plane', x: [5, 0], y: [0, 5] }, { type: 'plane', x: [0, 5], y: [0, 5], lines: [{ pts: [[0, 0], [9, 9]] }] }, { type: 'plane', x: [0, 5], y: [0, 5], lines: [{}] },
    { type: 'numline', min: 5, max: 0 }, { type: 'numline', min: 0, max: 5, points: [{ v: 7 }] }, { type: 'numline', min: 0, max: 5, step: 0 },
    { type: 'table', head: ['가', '나'], rows: [['1']] }, { type: 'stem', rows: [] }, { type: 'factor', n: 1 }, { type: 'dots', rows: 0, cols: 3 }, { type: 'tiles' },
    { type: 'balance', left: 'x' }, { type: 'segment', points: ['A'] }, { type: 'cross' }, { type: 'sector', deg: 400 }, { type: 'solid', kind: 'torus' }, { type: 'net', kind: 'sphere' },
    { type: 'sets', sets: [] }, { type: 'dialog', lines: [] }, { type: 'parts' }, { type: 'compare', left: { t: '가', items: [] } }, { type: 'flow', steps: ['하나'] }, { type: 'timeline', points: [{ t: '어제' }], now: 3 },
    { type: 'clock', time: '25:70' }, { type: 'map', grid: [['가']], path: [[1, 0]] }, { type: 'poster', title: '' }, { type: 'place', kind: 'above' },
  ]
  for (const s of wrong) { assert.ok(figProblem(s && { alt, ...s }).length > 3, JSON.stringify(s)); assert.equal(figure(s), '', JSON.stringify(s)) }
  // 그릴 수는 있지만 고쳐야 할 것
  for (const s of [{ type: 'dots', rows: 2, cols: 2 }, { type: 'poly', alt, pts: [[0, 0], [4, 0], [0, 3]], angles: ['60°'] }, { type: 'poly', alt, pts: [[0, 0], [4, 0], [0, 3]], sides: ['4 cm', '', '9 cm'] }]) { assert.ok(figProblem(s)); assert.ok(figure(s)) }
})

test('지금 있는 지도안의 그림이 모두 그려진다', async () => {
  const dir = new URL('../content/', import.meta.url)
  let files = []; try { files = readdirSync(dir).filter(f => f.endsWith('.mjs')) } catch { return }
  for (const f of files) {
    const plan = (await import(new URL(f, dir))).default
    for (const [k, s] of Object.entries(plan.visual?.figs || {})) { assert.equal(figProblem(s), '', `${f} ${k}`); const html = figure(s); assert.ok(html, `${f} ${k}`); assert.doesNotMatch(html, /NaN|undefined|\[object/, `${f} ${k}`) }
  }
})
