import test from 'node:test'
import assert from 'node:assert/strict'
import { qrMatrix, qrSVG } from '../js/qr.js'

const link = n => ('https://example.kr/#r=' + 'Ab3-_xYz9'.repeat(400)).slice(0, n)
const finder = ['1111111', '1000001', '1011101', '1011101', '1011101', '1000001', '1111111']
const part = (m, x, y) => finder.map((_, i) => [...m[y + i].slice(x, x + 7)].join(''))

test('길이에 맞는 크기로 만들고 세 모서리의 위치 표시가 맞다', () => {
  // 바이트 모드 용량: 1-L 17자, 2-L 32자, 25-L 1273자, 40-L 2953자
  for (const [len, version] of [[17, 1], [18, 2], [32, 2], [33, 3], [1273, 25], [1274, 26], [2953, 40]]) {
    const m = qrMatrix(link(len), 'L'), n = version * 4 + 17
    assert.equal(m.length, n, len + '자')
    assert.ok(m.every(r => r.length === n && r.every(v => v === 0 || v === 1)))
    for (const [x, y] of [[0, 0], [n - 7, 0], [0, n - 7]]) assert.deepEqual(part(m, x, y), finder)
    for (let i = 8; i < n - 8; i++) assert.deepEqual([m[6][i], m[i][6]], [1 - i % 2, 1 - i % 2])
    assert.equal(m[n - 8][8], 1)
  }
})
test('두 곳에 적는 형식 정보가 서로 같다', () => {
  for (const level of ['L', 'M']) {
    const m = qrMatrix(link(120), level), n = m.length, a = [], b = []
    for (let i = 0; i <= 5; i++) a.push(m[i][8])
    a.push(m[7][8], m[8][8], m[8][7]); for (let i = 9; i < 15; i++) a.push(m[8][14 - i])
    for (let i = 0; i < 8; i++) b.push(m[8][n - 1 - i])
    for (let i = 8; i < 15; i++) b.push(m[n - 15 + i][8])
    assert.deepEqual(a, b)
    const bits = a.reduce((s, v, i) => s | v << i, 0) ^ 0x5412
    assert.equal(bits >>> 13, level === 'L' ? 1 : 0)
  }
})
test('너무 긴 글은 만들지 않는다', () => {
  assert.equal(qrMatrix(link(2954), 'L'), null)
  assert.equal(qrMatrix(link(400), 'L', 5), null)
  assert.equal(qrSVG(link(1274), 'QR'), '')
  assert.match(qrSVG(link(1273), 'QR'), /^<svg class="qr" role="img" aria-label="QR"/)
})
