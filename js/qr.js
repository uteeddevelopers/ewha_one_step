// QR 코드 생성(바이트 모드). 외부 라이브러리 없이 ISO/IEC 18004 규칙대로 만든다.
const EC = {
  L: { bit: 1, len: [0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30], blocks: [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25] },
  M: { bit: 0, len: [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28], blocks: [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49] },
}
const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x, y) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2]

function rawBits(v) {
  let n = (16 * v + 128) * v + 64
  if (v >= 2) { const a = Math.floor(v / 7) + 2; n -= (25 * a - 10) * a - 55; if (v >= 7) n -= 36 }
  return n
}
const dataCount = (v, e) => Math.floor(rawBits(v) / 8) - EC[e].len[v] * EC[e].blocks[v]
const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x } return z }
function divisor(n) {
  const r = new Array(n).fill(0); r[n - 1] = 1
  let root = 1
  for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) { r[j] = mul(r[j], root); if (j + 1 < n) r[j] ^= r[j + 1] } root = mul(root, 2) }
  return r
}
function remainder(data, div) {
  const r = div.map(() => 0)
  for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= mul(c, f) }) }
  return r
}
function align(v) {
  if (v === 1) return []
  const n = Math.floor(v / 7) + 2, step = Math.floor((v * 8 + n * 3 + 5) / (n * 4 - 4)) * 2, out = [6]
  for (let p = v * 4 + 10; out.length < n; p -= step) out.splice(1, 0, p)
  return out
}

export function qrMatrix(text, level = 'L', maxVersion = 40) {
  const bytes = new TextEncoder().encode(text)
  let v = 1
  for (; ; v++) {
    if (v > maxVersion) return null
    if (4 + (v < 10 ? 8 : 16) + bytes.length * 8 <= dataCount(v, level) * 8) break
  }
  const bits = [], put = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1) }
  const cap = dataCount(v, level) * 8
  put(4, 4); put(bytes.length, v < 10 ? 8 : 16); for (const b of bytes) put(b, 8)
  put(0, Math.min(4, cap - bits.length)); put(0, (8 - bits.length % 8) % 8)
  for (let pad = 0xec; bits.length < cap; pad ^= 0xec ^ 0x11) put(pad, 8)
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2))

  const nb = EC[level].blocks[v], el = EC[level].len[v], raw = Math.floor(rawBits(v) / 8), short = nb - raw % nb, sl = Math.floor(raw / nb), div = divisor(el), blocks = []
  for (let i = 0, k = 0; i < nb; i++) { const d = data.slice(k, k + sl - el + (i < short ? 0 : 1)); k += d.length; const e = remainder(d, div); if (i < short) d.push(null); blocks.push(d.concat(e)) }
  const code = []; for (let i = 0; i < blocks[0].length; i++) for (const b of blocks) if (b[i] !== null) code.push(b[i])

  const size = v * 4 + 17, m = Array.from({ length: size }, () => new Uint8Array(size)), fixed = Array.from({ length: size }, () => new Uint8Array(size))
  const set = (x, y, on) => { m[y][x] = on ? 1 : 0; fixed[y][x] = 1 }
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0) }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const x = cx + dx, y = cy + dy, r = Math.max(Math.abs(dx), Math.abs(dy)); if (x >= 0 && y >= 0 && x < size && y < size) set(x, y, r !== 2 && r !== 4) }
  const al = align(v), last = al.length - 1
  al.forEach((cx, i) => al.forEach((cy, j) => { if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1) }))
  const format = mask => {
    const d = EC[level].bit << 3 | mask; let r = d
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537)
    const b = (d << 10 | r) ^ 0x5412, bit = i => (b >>> i) & 1
    for (let i = 0; i <= 5; i++) set(8, i, bit(i))
    set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8))
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i))
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i))
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i))
    set(8, size - 8, 1)
  }
  format(0)
  if (v >= 7) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25); const b = v << 12 | r; for (let i = 0; i < 18; i++) { const a = size - 11 + i % 3, c = Math.floor(i / 3); set(a, c, (b >>> i) & 1); set(c, a, (b >>> i) & 1) } }
  let n = 0
  for (let right = size - 1; right >= 1; right -= 2) { if (right === 6) right = 5; for (let k = 0; k < size; k++) for (let j = 0; j < 2; j++) { const x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - k : k; if (!fixed[y][x] && n < code.length * 8) { m[y][x] = (code[n >>> 3] >>> (7 - (n & 7))) & 1; n++ } } }

  const flip = k => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fixed[y][x] && MASKS[k](x, y) === 0) m[y][x] ^= 1 }
  let best = 0, low = Infinity
  for (let k = 0; k < 8; k++) { flip(k); format(k); const s = penalty(m, size); if (s < low) { low = s; best = k } flip(k) }
  flip(best); format(best)
  return m
}

function penalty(m, size) {
  let score = 0, dark = 0
  const like = (get) => { let run = 1; for (let i = 1; i <= size; i++) { if (i < size && get(i) === get(i - 1)) run++; else { if (run >= 5) score += run - 2; run = 1 } }
    for (let i = 0; i + 7 <= size; i++) if (get(i) && !get(i + 1) && get(i + 2) && get(i + 3) && get(i + 4) && !get(i + 5) && get(i + 6)) { const clear = (a, b) => { for (let k = a; k < b; k++) if (k >= 0 && k < size && get(k)) return false; return true }; if (clear(i - 4, i) || clear(i + 7, i + 11)) score += 40 } }
  for (let a = 0; a < size; a++) { like(i => m[a][i]); like(i => m[i][a]) }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { dark += m[y][x]; if (y + 1 < size && x + 1 < size && m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) score += 3 }
  return score + Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10
}

export function qrSVG(text, label) {
  const m = qrMatrix(text, 'M', 12) || qrMatrix(text, 'L', 25)
  if (!m) return ''
  const n = m.length + 8
  let d = ''
  m.forEach((row, y) => row.forEach((on, x) => { if (on) d += `M${x + 4} ${y + 4}h1v1h-1z` }))
  return `<svg class="qr" role="img" aria-label="${label}" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path fill="#000" d="${d}"/></svg>`
}
