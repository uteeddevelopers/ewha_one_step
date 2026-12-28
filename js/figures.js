// 지도안의 글과 그림을 화면용 HTML로 바꾼다. DOM을 쓰지 않는 순수 함수만 둔다.
// 표기와 그림 형식은 집필 규격(SPEC)을 따르고, 모양은 css/figures.css가 맡는다.

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const FRAC = /\{([^{}/]+)\/([^{}]+)\}/g
// 앞에 수나 문자가 있으면 빼기이므로 건드리지 않는다.
const minus = s => s.replace(/(^|[^0-9A-Za-z)\]²³⁴⁵⁶⁷⁸⁹%°])−(?=[0-9A-Za-zπ])/g, '$1마이너스 ')
const say = (a, b) => `${b.trim()}분의 ${a.trim()}`

/* ---------- 글 ---------- */
export function rich(text) {
  return esc(text)
    .replace(FRAC, (_, a, b) => `<span class="frac" role="img" aria-label="${minus(say(minus(a), minus(b)))}"><i>${a.trim()}</i><i>${b.trim()}</i></span>`)
    .replace(/\[\[([\s\S]+?)\]\]/g, '<u>$1</u>')
    .replace(/_{3,}/g, '<span class="blank"><span class="sr">빈칸</span></span>')
    .replace(/\r?\n/g, '<br>')
}

export function plain(text) {
  return minus(String(text ?? '')
    .replace(FRAC, (_, a, b) => say(minus(a), minus(b)))
    .replace(/\[\[([\s\S]+?)\]\]/g, '$1')
    .replace(/_{3,}/g, '빈칸')
    .replace(/\s*\r?\n\s*/g, ' '))
}

/* ---------- 수와 글자 크기 ---------- */
const INK = '#000', GRID = '#d2d2d2', KEY = '#00786a', TINT = '#e0efed', PALE = '#f3f3f3'
const W = 560, SIZE = 22, SMALL = 20
const RAD = Math.PI / 180, cos = d => Math.cos(d * RAD), sin = d => Math.sin(d * RAD)
const R = n => Math.round(n * 100) / 100
const near = (a, b) => Math.abs(a - b) < 1e-7 * Math.max(1, Math.abs(a), Math.abs(b))
const multiple = (v, step) => near(v / step, Math.round(v / step))
const arr = v => Array.isArray(v) ? v : []
const has = v => v !== undefined && v !== null && String(v).trim() !== ''

// 수, '−3', '{1/2}', '1/2', '5 cm'를 모두 수로 읽는다. 읽을 수 없으면 NaN.
function num(v) {
  if (typeof v === 'number') return v
  const m = String(v ?? '').replace(/[−–]/g, '-').replace(/[{},\s]/g, '').match(/^([+-]?\d*\.?\d+)(?:\/(\d*\.?\d+))?/)
  return m ? m[1] / (m[2] ?? 1) : NaN
}
const fmt = n => String(parseFloat((+n).toPrecision(10))).replace('-', '−')
const degree = s => { const m = String(s ?? '').match(/(\d+(?:\.\d+)?)\s*(?:°|도)/); return m ? +m[1] : NaN }

function charW(c) {
  if (/[\u1100-\u11ff\u3000-\u9fff\uac00-\ud7af\uff00-\uffef□○△]/.test(c)) return .9
  if (/[ .,:;'!|ilj()]/.test(c)) return .3
  if (/[ftr/\-[\]]/.test(c)) return .4
  if (/[mwMW%]/.test(c)) return .88
  if (/[A-Z]/.test(c)) return .7
  if (/[⁰¹²³⁴-⁹°]/.test(c)) return .42
  return .61
}
const rawW = (s, size) => [...String(s).replace(/\[\[|\]\]/g, '')].reduce((n, c) => n + charW(c), 0) * size
const fracSize = size => Math.max(18.5, size * .84)
function pieces(line) {
  const out = []; let at = 0
  for (const m of line.matchAll(FRAC)) { if (m.index > at) out.push({ t: line.slice(at, m.index) }); out.push({ a: m[1].trim(), b: m[2].trim() }); at = m.index + m[0].length }
  if (at < line.length || !out.length) out.push({ t: line.slice(at) })
  return out
}
const pieceW = (p, size) => 't' in p ? rawW(p.t, size) : Math.max(rawW(p.a, fracSize(size)), rawW(p.b, fracSize(size))) + 8
const lineW = (s, size) => pieces(s).reduce((n, p) => n + pieceW(p, size), 0)
const lineH = (s, size) => pieces(s).some(p => 'a' in p) ? fracSize(size) * 2.3 : size * 1.22
function measure(s, size = SIZE) {
  const lines = String(s).split('\n')
  return { w: Math.max(...lines.map(l => lineW(l, size))), h: lines.reduce((n, l) => n + lineH(l, size), 0) }
}
// 너비에 맞게 줄을 바꾸고, 그래도 넘치면 글자를 조금 줄인다.
function fit(s, max, size = SIZE, least = 19) {
  const words = l => l.match(/(?:\{[^{}]*\}|\[\[.*?\]\]|[^\s])+/g) || ['']
  for (let z = size; ; z -= 1) {
    const lines = String(s).split('\n').flatMap(l => words(l).reduce((a, w) => { const last = a.at(-1); if (last !== undefined && lineW(last + ' ' + w, z) <= max) a[a.length - 1] = last + ' ' + w; else a.push(w); return a }, []))
    if (lines.every(l => lineW(l, z) <= max)) return { s: lines.join('\n'), size: z }
    if (z > least) continue
    const cut = lines.flatMap(l => {
      if (lineW(l, z) <= max || /[{[]/.test(l)) return [l]
      const o = ['']; for (const c of l) { if (o.at(-1) && rawW(o.at(-1) + c, z) > max) o.push(''); o[o.length - 1] += c } return o
    })
    return { s: cut.join('\n'), size: z }
  }
}

/* ---------- 그림판: 그린 것의 범위를 재어 잘리지 않게 viewBox를 정한다 ---------- */
function board() {
  let html = '', x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  const boxes = [], dots = []
  const grow = (a, b, c, d) => { x0 = Math.min(x0, a); y0 = Math.min(y0, b); x1 = Math.max(x1, c); y1 = Math.max(y1, d) }
  const pen = ({ c = INK, w = 2, dash, fill = 'none' } = {}) => `fill="${fill}" stroke="${c}" stroke-width="${w}"${dash ? ` stroke-dasharray="${dash === true ? '7 6' : dash}"` : ''}`
  const b = {
    raw(s) { html += s },
    grow,
    // 글자가 피해야 할 선. 6씩 끊은 점으로 기억한다.
    avoid(ps) { for (let i = 1; i < ps.length; i++) { const [a, c] = [ps[i - 1], ps[i]], n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 6)); for (let k = 0; k <= n; k++) dots.push([a[0] + (c[0] - a[0]) * k / n, a[1] + (c[1] - a[1]) * k / n]) } },
    path(ps, o = {}) {
      for (const [x, y] of ps) grow(x - 2, y - 2, x + 2, y + 2)
      if (o.solid !== false) b.avoid(o.close ? [...ps, ps[0]] : ps)
      html += `<path d="M${ps.map(p => R(p[0]) + ' ' + R(p[1])).join('L')}${o.close ? 'Z' : ''}" stroke-linejoin="round" stroke-linecap="${o.dash ? 'butt' : 'round'}" ${pen(o)}/>`
    },
    line(a, c, d, e, o) { b.path([[a, c], [d, e]], o) },
    rect(x, y, w, h, o) { b.path([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], { ...o, close: true }) },
    circle(x, y, r, o = {}) { grow(x - r - 1, y - r - 1, x + r + 1, y + r + 1); if (r < 12) b.avoid([[x - r, y], [x + r, y]]); html += `<circle cx="${R(x)}" cy="${R(y)}" r="${R(r)}" ${pen(o)}/>` },
    dot(x, y, r = 7, c = KEY) { b.circle(x, y, r, { fill: c, c: '#fff', w: 1.5 }) },
    // 수학 각도(반시계, 도)로 그리는 호
    arc(x, y, rx, a, z, o = {}, ry = rx) {
      const n = Math.max(2, Math.ceil(Math.abs(z - a) / 6))
      b.path(Array.from({ length: n + 1 }, (_, i) => { const t = a + (z - a) * i / n; return [x + rx * cos(t), y - ry * sin(t)] }), o)
    },
    arrow(x, y, deg, c = INK, s = 13) {
      const p = [[x, y], [x - s * cos(deg - 24), y + s * sin(deg - 24)], [x - s * cos(deg + 24), y + s * sin(deg + 24)]]
      p.forEach(q => grow(q[0], q[1], q[0], q[1])); b.avoid([p[1], p[0], p[2]])
      html += `<path d="M${p.map(q => R(q[0]) + ' ' + R(q[1])).join('L')}Z" fill="${c}"/>`
    },
    // (x, y)는 글자 상자의 세로 가운데. anchor에 따라 왼쪽·가운데·오른쪽
    text(x, y, s, { size = SIZE, anchor = 'middle', fill = INK, weight = 700, halo = true } = {}) {
      const lines = String(s).split('\n'), m = measure(s, size), look = `font-size="${size}" font-weight="${weight}" fill="${fill}"${halo ? ' stroke="#fff" stroke-width="5" stroke-linejoin="round" paint-order="stroke"' : ''}`
      const left = anchor === 'middle' ? x - m.w / 2 : anchor === 'end' ? x - m.w : x
      const box = [left, y - m.h / 2, left + m.w, y + m.h / 2]
      boxes.push(box); grow(...box)
      const put = (px, py, t, a, z = size) => `<text x="${R(px)}" y="${R(py + z * .35)}" text-anchor="${a}" ${look.replace(/font-size="[^"]*"/, `font-size="${R(z)}"`)}>${esc(t).replace(/\[\[([\s\S]+?)\]\]/g, '<tspan text-decoration="underline">$1</tspan>')}</text>`
      let top = y - m.h / 2
      for (const l of lines) {
        const h = lineH(l, size), cy = top + h / 2, ps = pieces(l), total = lineW(l, size); top += h
        if (ps.length === 1 && 't' in ps[0]) { html += put(x, cy, l, anchor); continue }
        let at = anchor === 'middle' ? x - total / 2 : anchor === 'end' ? x - total : x
        ps.forEach((p, i) => {
          const w = pieceW(p, size), mid = at + w / 2, z = fracSize(size)
          if ('t' in p) {
            const [pre, post] = [/^\s/, /\s$/].map(q => q.test(p.t) ? .3 * size : 0), t = p.t.trim()
            html += i === 0 ? put(at + w - post, cy, t, 'end') : i === ps.length - 1 ? put(at + pre, cy, t, 'start') : put(mid + (pre - post) / 2, cy, t, 'middle')
          }
          else html += put(mid, cy - z * .62, p.a, 'middle', z) + put(mid, cy + z * .62, p.b, 'middle', z) + `<path d="M${R(at + 2)} ${R(cy)}H${R(at + w - 2)}" stroke="${fill}" stroke-width="2"/>`
          at += w
        })
      }
      return box
    },
    // 후보 자리 [x, y, anchor] 중 다른 글자·선과 가장 덜 겹치는 곳에 쓴다.
    pick(cands, s, o = {}) {
      const m = measure(s, o.size); let best = null, least = Infinity
      cands.forEach(([x, y, an = 'middle'], i) => {
        const l = an === 'middle' ? x - m.w / 2 : an === 'end' ? x - m.w : x, q = [l - 2, y - m.h * .42, l + m.w + 2, y + m.h * .42]
        let bad = i * .4
        for (const k of boxes) { const ox = Math.min(q[2], k[2]) - Math.max(q[0], k[0]), oy = Math.min(q[3], k[3]) - Math.max(q[1], k[1]); if (ox > 0 && oy > 0) bad += 20 + ox * oy / 20 }
        for (const [px, py] of dots) if (px > q[0] && px < q[2] && py > q[1] && py < q[3]) bad += 3
        if (o.within && (q[0] < o.within[0] || q[1] < o.within[1] || q[2] > o.within[2] || q[3] > o.within[3])) bad += 30
        if (bad < least) { least = bad; best = [x, y, an] }
      })
      return { at: best, cost: least }
    },
    place(cands, s, o = {}) { const [x, y, anchor] = b.pick(cands, s, o).at; return b.text(x, y, s, { ...o, anchor }) },
    // 꼭짓점 (x, y)에서 a1°~a2° 사이 각 안쪽에 글자를 넣는다. 두 변에 닿지 않는 가장 가까운 자리를 찾는다.
    wedge(x, y, a1, a2, s, { r = 26, mark = true, far = 260, size = SIZE, c = INK } = {}) {
      const half = (a2 - a1) / 2, mid = (a1 + a2) / 2, right = near(half, 45)
      if (mark && right) { const k = 17; b.path([[x + k * cos(a1), y - k * sin(a1)], [x + k * Math.SQRT2 * cos(mid), y - k * Math.SQRT2 * sin(mid)], [x + k * cos(a2), y - k * sin(a2)]], { c }) }
      else if (mark) b.arc(x, y, r, a1, a2, { c })
      if (!has(s)) return
      const m = measure(s, size), w = m.w / 2, h = m.h * .4, reach = Math.abs(cos(mid)) * w + Math.abs(sin(mid)) * h
      let d = (mark ? r : 0) + 6 + reach
      const clear = d => [[-w, -h], [w, -h], [w, h], [-w, h]].every(([p, q]) => { const px = d * cos(mid) + p, py = d * sin(mid) + q, u = px * cos(mid) + py * sin(mid), t = py * cos(mid) - px * sin(mid); return u * sin(half) - Math.abs(t) * cos(half) >= 6 })
      while (d < far && !clear(d)) d += 2
      b.text(x + d * cos(mid), y - d * sin(mid), s, { size })
    },
    done(spec, width = W) {
      const pad = 6, w = Math.max(width, x1 - x0 + pad * 2), cx = (x0 + x1) / 2
      return wrap(spec, `<svg role="img" aria-label="${esc(plain(spec.alt))}" viewBox="${R(cx - w / 2)} ${R(y0 - pad)} ${R(w)} ${R(y1 - y0 + pad * 2)}">${html}</svg>`)
    },
  }
  return b
}
const wrap = (spec, inner) => `<figure class="fig fig-${spec.type}">${inner}</figure>`
const block = (spec, inner) => wrap(spec, `<figcaption class="sr">${esc(plain(spec.alt))}</figcaption>${inner}`)

/* ---------- 눈금 ---------- */
const nice = raw => { const p = 10 ** Math.floor(Math.log10(raw) + 1e-9); return [1, 2, 5, 10].find(k => k * p >= raw - 1e-9 * p) * p }
const range = (a, z, step) => { const o = []; for (let i = Math.ceil(a / step - 1e-7); i * step <= z + step * 1e-7; i++) o.push(+(i * step).toPrecision(12)); return o }
// 세로축: 글자 눈금(step), 값이 모두 걸리는 보조선(grid), 못 거는 값이 있으면 show
function scale(values, count = 6) {
  const max = Math.max(...values), whole = values.every(Number.isInteger)
  if (!(max > 0)) return { top: 1, step: 1, grid: 1, show: false }
  let step = nice(max / count); if (whole) step = Math.max(1, step)
  const grid = [step, step / 2, step / 5, step / 10].find(g => (!whole || g >= 1) && max / g <= 24 && values.every(v => multiple(v, g)))
  return { top: Math.ceil(max / step - 1e-9) * step, step, grid: grid || step, show: !grid }
}

/* ---------- 그림마다 하나씩 ---------- */
const draw = {
  numline(s) {
    const b = board(), lo = num(s.min), hi = num(s.max), step = num(s.step ?? 1), L = 40, X = v => L + (v - lo) / (hi - lo) * (W - 80), y = 0
    const points = arr(s.points).map(p => typeof p === 'object' ? p : { v: p }), jumps = arr(s.jumps)
    const ticks = range(lo, hi, step), whole = step < 1 && hi - lo >= 2
    const shown = whole ? ticks.filter(t => multiple(t, 1)) : ticks
    const widest = Math.max(...shown.map(t => rawW(fmt(t), SMALL))) + 12, gap = (W - 80) / (hi - lo) * (whole ? 1 : step)
    const skip = [1, 2, 5, 10, 20, 50, 100].find(k => gap * k >= widest) || 100, unit = (whole ? 1 : step) * skip
    b.line(8, y, W - 8, y); b.arrow(W - 2, y, 0); b.arrow(2, y, 180)
    for (const t of ticks) { const big = !whole || multiple(t, 1); b.line(X(t), y - (big ? 9 : 5), X(t), y + (big ? 9 : 5), { w: t === 0 ? 3 : 2 }) }
    const labels = shown.filter(t => multiple(t, unit)); for (const t of labels.length > 1 ? labels : shown.filter((_, i) => i % skip === 0)) b.text(X(t), y + 28, fmt(t), { size: SMALL, weight: 600, halo: false })
    // 뛰어 세기: 짧은 것이 아래, 겹치는 긴 것이 위
    const done = []
    for (const j of jumps.map(j => ({ a: num(j.from), z: num(j.to), l: j.l })).sort((p, q) => Math.abs(p.z - p.a) - Math.abs(q.z - q.a))) {
      const [m, n] = [Math.min(j.a, j.z), Math.max(j.a, j.z)], under = done.filter(k => k.m < n - 1e-9 && k.n > m + 1e-9)
      const level = under.length ? Math.max(...under.map(k => k.level)) + 1 : 0, up = 42 + level * 50, x1 = X(j.a), x2 = X(j.z), base = y - 12
      const at = t => { const u = 1 - t, top = base - up * 4 / 3; return [x1 * (u ** 3 + 3 * u * u * t) + x2 * (3 * u * t * t + t ** 3), base * (u ** 3 + t ** 3) + top * 3 * u * t] }
      b.path(Array.from({ length: 33 }, (_, i) => at(i / 32 * .985)), { c: KEY, w: 3 }); b.arrow(x2, base + 3, 270, KEY, 15)
      if (has(j.l)) b.text((x1 + x2) / 2, base - up - 18, j.l, { fill: KEY })
      done.push({ m, n, level })
    }
    for (const p of points) b.dot(X(num(p.v)), y, 8)
    const side = jumps.length ? 1 : -1
    points.filter(p => has(p.l)).sort((p, q) => num(p.v) - num(q.v)).forEach(p => { const x = X(num(p.v)), h = measure(p.l).h / 2, f = side < 0 ? 16 : 46; b.place([0, 1, 2, 3].map(k => [x, y + side * (f + h + k * 28)]), p.l, { fill: KEY }) })
    return b.done(s)
  },

  table(s) {
    const head = arr(s.head), rows = arr(s.rows), cols = Math.max(head.length, ...rows.map(r => r.length))
    const side = cols > 1 && ((head.length && !has(head[0])) || (cols > 2 && rows.every(r => isNaN(num(r[0])))))
    // 수와 단위는 줄이 나뉘지 않게 붙인다
    const cell = (v, tag) => `<${tag}>${rich(String(v ?? '').replace(/(\d) (?=(?:°C|℃|[mck]?m|k?g|m?L)(?![A-Za-z]))/g, '$1\u2060\u00a0\u2060'))}</${tag.split(' ')[0]}>`
    return block(s, `<div class="fig-scroll${cols > 4 ? ' tight' : ''}"><table>${head.length ? `<thead><tr>${head.map(h => cell(h, has(h) ? 'th scope="col"' : 'td')).join('')}</tr></thead>` : ''}<tbody>${rows.map(r => `<tr>${r.map((c, i) => cell(c, side && !i ? 'th scope="row"' : 'td')).join('')}</tr>`).join('')}</tbody></table></div>${has(s.note) ? `<p class="fig-note">${rich(s.note)}</p>` : ''}`)
  },

  stem(s) {
    return block(s, `${has(s.note) ? `<p class="fig-note">${rich(s.note)}</p>` : ''}<table><thead><tr><th scope="col">줄기</th><th scope="col">잎</th></tr></thead><tbody>${s.rows.map(([k, v]) => `<tr><th scope="row">${rich(k)}</th><td>${leaves(v).map(x => `<span>${rich(x)}</span>`).join(' ')}</td></tr>`).join('')}</tbody></table>`)
  },

  bars(s) {
    const b = board(), v = s.values.map(num), k = scale(v), H = 260, L = 62, Y = n => H - n / k.top * H, slot = (W - L - 14) / v.length, w = Math.min(64, slot * .56)
    for (const t of range(0, k.top, k.grid)) b.line(L, Y(t), W - 8, Y(t), { c: GRID, w: multiple(t, k.step) ? 1.5 : 1, solid: false })
    for (const t of range(0, k.top, k.step)) b.text(L - 10, Y(t), fmt(t), { size: SMALL, weight: 600, anchor: 'end', halo: false })
    v.forEach((n, i) => {
      const x = L + slot * (i + .5)
      if (n > 0) b.rect(x - w / 2, Y(n), w, H - Y(n), { fill: TINT })
      if (k.show || s.show) b.text(x, Y(n) - 16, fmt(n), { size: SMALL })
      const f = fit(s.labels[i], slot - 6, SMALL); b.text(x, H + 12 + measure(f.s, f.size).h / 2, f.s, { size: f.size, weight: 600, halo: false })
    })
    b.path([[L, -14], [L, H], [W - 4, H]])
    if (has(s.unit)) b.text(L, -32, /^\(/.test(s.unit) ? s.unit : `(${s.unit})`, { size: SMALL, weight: 600, halo: false })
    return b.done(s)
  },

  hist(s) {
    const b = board(), f = s.freq.map(num), a = num(s.start), d = num(s.width), n = f.length, only = s.poly === 'only', line = only || s.poly === true, k = scale(f), H = 260, L = 66
    const y = has(s.y) ? s.y : f.some(v => !Number.isInteger(v)) ? '상대도수' : '도수(명)', extra = line ? 1 : 0, cut = a - extra * d > 1e-9, off = cut ? 34 : 0
    const slot = (W - L - off - 18) / (n + extra * 2), X = i => L + off + slot * (i + extra), Y = v => H - v / k.top * H
    for (const t of range(0, k.top, k.grid)) b.line(L, Y(t), W - 8, Y(t), { c: GRID, w: multiple(t, k.step) ? 1.5 : 1, solid: false })
    for (const t of range(0, k.top, k.step)) if (t) b.text(L - 10, Y(t), fmt(t), { size: SMALL, weight: 600, anchor: 'end', halo: false })
    b.text(L - 10, H + 14, '0', { size: SMALL, weight: 600, anchor: 'end', halo: false })
    if (!only) f.forEach((v, i) => { if (v > 0) b.rect(X(i), Y(v), slot, H - Y(v), { fill: TINT }) })
    if (cut) b.path([[L, H], [L + 8, H], [L + 13, H - 8], [L + 20, H + 8], [L + 25, H], [W - 4, H]]); else b.line(L, H, W - 4, H)
    b.line(L, -14, L, H)
    if (line) {
      const ps = [0, ...f, 0].map((v, i) => [X(i - .5), Y(v)])
      b.path(ps, { c: KEY, w: 3 }); ps.forEach(p => b.dot(...p, 6))
    }
    if (k.show || s.show) f.forEach((v, i) => b.text(X(i + .5), Y(v) - 18, fmt(v), { size: SMALL }))
    const labels = f.map((_, i) => fmt(a + d * i)).concat(fmt(a + d * n)), every = Math.max(...labels.map(t => rawW(t, SMALL))) + 6 > slot ? 2 : 1
    labels.forEach((t, i) => { b.line(X(i), H, X(i), H + 6); if (i % every === 0 && !(near(a, 0) && !i && !extra)) b.text(X(i), H + 22, t, { size: SMALL, weight: 600, halo: false }) })
    b.text(L - 50, -34, y, { size: SMALL, weight: 600, anchor: 'start', halo: false })
    if (has(s.x)) b.text(W - 8, H + 50, s.x, { size: SMALL, weight: 600, anchor: 'end', halo: false })
    return b.done(s)
  },

  plane(s) {
    const b = board(), [x0, x1] = s.x.map(num), [y0, y1] = s.y.map(num), rx = x1 - x0, ry = y1 - y0
    const same = Math.max(rx, ry) <= 24 && rx / ry < 2.6 && ry / rx < 2.6
    let ux = 430 / rx, uy = 300 / ry
    if (same) ux = uy = Math.min(430 / rx, 400 / ry, 60)
    const X = v => (v - x0) * ux, Y = v => (y1 - v) * uy, gx = rx <= 24 ? 1 : nice(rx / 12), gy = ry <= (same ? 24 : 12) ? 1 : nice(ry / 10)
    const right = X(x1), low = Y(y0), ax = X(Math.min(Math.max(0, x0), x1)), ay = Y(Math.min(Math.max(0, y0), y1))
    const fine = (r, g) => r < 3 ? nice(r / 6) : g, sx = fine(rx, gx), sy = fine(ry, gy)
    for (const t of range(x0, x1, sx)) b.line(X(t), 0, X(t), low, { c: GRID, w: 1.25, solid: false })
    for (const t of range(y0, y1, sy)) b.line(0, Y(t), right, Y(t), { c: GRID, w: 1.25, solid: false })
    b.line(Math.min(0, ax) - (x0 < 0 ? 14 : 0), ay, right + 22, ay); b.arrow(right + 28, ay, 0)
    b.line(ax, low + (y0 < 0 ? 14 : 0), ax, -22); b.arrow(ax, -28, 90)
    // 그래프
    const clip = (f, a, z) => { const run = [], n = 240; for (let i = 0; i <= n; i++) { const x = a + (z - a) * i / n, y = f(x); if (y >= y0 - 1e-9 && y <= y1 + 1e-9) run.push([X(x), Y(y)]) } return run }
    const lines = arr(s.lines).length ? s.lines : s.lines ? [s.lines] : [], ends = []
    lines.forEach((l, i) => {
      const o = { c: i % 2 ? INK : KEY, w: 3.5, dash: i > 1 }, runs = []
      if (l.pts) runs.push(l.pts.map(p => [X(num(p[0])), Y(num(p[1]))]))
      else if (l.inv !== undefined) { const a = num(l.inv), e = Math.min(rx, ry) / 400; if (x0 < 0) runs.push(clip(x => a / x, x0, -e)); if (x1 > 0) runs.push(clip(x => a / x, e, x1)) }
      else { const a = num(l.a), c = num(l.b ?? 0); let p = x0, q = x1; if (a) { const m = (y0 - c) / a, n = (y1 - c) / a; p = Math.max(p, Math.min(m, n)); q = Math.min(q, Math.max(m, n)) } if (p < q) runs.push([[X(p), Y(a * p + c)], [X(q), Y(a * q + c)]]) }
      for (const r of runs) if (r.length > 1) b.path(r, o)
      if (has(l.l)) ends.push([runs.filter(r => r.length > 1).at(-1)?.at(-1), l.l, o.c])
    })
    // 눈금 수. 축 가까이에 쓰고, 좁으면 건너뛴다.
    const wide = Math.max(rawW(fmt(x0), SMALL), rawW(fmt(x1), SMALL)) + 10, kx = [1, 2, 5, 10, 20].find(k => ux * sx * k >= wide) || 20, ky = [1, 2, 5, 10].find(k => uy * sy * k >= 27) || 10
    for (const t of range(x0, x1, sx * kx)) if (t) b.place([[X(t), ay + 17], ...(y0 < 0 ? [[X(t), ay - 15]] : [])], fmt(t), { size: SMALL, weight: 600 })
    for (const t of range(y0, y1, sy * ky)) if (t) b.place([[ax - 9, Y(t), 'end'], ...(x0 < 0 ? [[ax + 9, Y(t), 'start']] : [])], fmt(t), { size: SMALL, weight: 600 })
    if (x0 <= 0 && y0 <= 0) b.place([[ax - 8, ay + 17, 'end'], ...(x0 < 0 && y0 < 0 ? [[ax + 8, ay + 17, 'start'], [ax - 8, ay - 17, 'end']] : [])], 'O', { size: SMALL, weight: 600 })
    const xl = s.xl ?? 'x', yl = s.yl ?? 'y'
    if (rawW(xl, SIZE) < 30) b.text(right + 34, ay + 2, xl, { anchor: 'start' }); else b.text(right + 28, y0 < 0 ? ay - 22 : ay + 44, xl, { size: SMALL, anchor: 'end' })
    if (rawW(yl, SIZE) < 30) b.text(ax + 12, -22, yl, { anchor: 'start' }); else b.text(ax, -46, yl, { size: SMALL, anchor: x0 < 0 ? 'middle' : 'start' })
    const around = (x, y, l) => { const h = measure(l).h / 2 + 8; return [[x + 12, y - h, 'start'], [x - 12, y - h, 'end'], [x + 12, y + h, 'start'], [x - 12, y + h, 'end'], [x, y - h - 4], [x, y + h + 4], [x + 16, y, 'start'], [x - 16, y, 'end']] }
    const pts = arr(s.points).map(p => ({ x: X(num(p.x)), y: Y(num(p.y)), l: p.l })), within = [-60, -40, Math.max(right, 0) + 60, low + 40]
    for (const p of pts) b.dot(p.x, p.y, 8, INK)
    for (const p of pts) if (has(p.l)) b.place(around(p.x, p.y, p.l), p.l, { within })
    for (const [p, l, c] of ends) if (p) b.place(around(...p, l), l, { fill: c, within })
    return b.done(s)
  },

  factor(s) {
    const b = board(), many = Array.isArray(s.n), rows = []; let now = (many ? s.n : [s.n]).map(num)
    for (let p = 2; many ? p <= Math.min(...now) : now[0] > 1 && p <= now[0];) {
      if (!many && now[0] === p) break
      if (now.every(n => n % p === 0)) { rows.push([p, now]); now = now.map(n => n / p) } else p++
    }
    const cw = Math.max(...(many ? s.n : [s.n]).map(n => rawW(n, 28))) + 26, h = 46
    rows.forEach(([p, v], i) => {
      const y = i * h
      b.text(-20, y, p, { size: 28, anchor: 'end', fill: KEY, halo: false })
      v.forEach((n, k) => b.text(cw * (k + 1) - 8, y, n, { size: 28, anchor: 'end', halo: false }))
      b.path([[-8, y - 20], [-8, y + 21], [cw * v.length + 6, y + 21]])
    })
    now.forEach((n, k) => b.text(cw * (k + 1) - 8, rows.length * h + 2, n, { size: 28, anchor: 'end', fill: many ? INK : KEY, halo: false }))
    return b.done(s)
  },

  dots(s) {
    const b = board(), r = num(s.rows), c = num(s.cols), g = Math.min(46, 500 / c, 380 / r)
    for (let i = 0; i < r; i++) for (let k = 0; k < c; k++) b.circle(k * g, i * g, g * .3, { fill: KEY, w: 0 })
    return b.done(s)
  },

  tiles(s) {
    const b = board(), per = 9, g = 58; let y = 0
    for (const [n, t, fill, ink] of [[num(s.pos ?? 0), '+1', KEY, '#fff'], [num(s.neg ?? 0), '−1', '#fff', INK]]) {
      for (let i = 0; i < n; i++) { const x = i % per * g, cy = y + Math.floor(i / per) * g; b.circle(x, cy, 25, { fill, c: fill === KEY ? KEY : INK }); b.text(x, cy, t, { fill: ink, halo: false }) }
      y += Math.ceil(n / per) * g + (n ? 8 : 0)
    }
    return b.done(s)
  },

  balance(s) {
    const b = board(), tilt = s.tilt === 'left' ? 16 : s.tilt === 'right' ? -16 : 0
    b.path([[280, 30], [280, 214]], { w: 5 }); b.path([[210, 216], [350, 216]], { w: 5 })
    b.path([[120, 40 + tilt], [440, 40 - tilt]], { w: 5 }); b.circle(280, 40, 8, { fill: INK })
    for (const [x, y, t] of [[120, 40 + tilt, s.left], [440, 40 - tilt, s.right]]) {
      const f = fit(t, 190), m = measure(f.s, f.size), w = Math.max(84, m.w + 30), h = Math.max(48, m.h + 18), p = y + 140, half = Math.max(80, w / 2 + 14)
      b.path([[x - half + 8, p], [x, y], [x + half - 8, p]], { w: 1.5 }); b.path([[x - half, p], [x + half, p]], { w: 5 })
      b.rect(x - w / 2, p - h - 3, w, h, { fill: TINT }); b.text(x, p - h / 2 - 3, f.s, { size: f.size, halo: false })
    }
    return b.done(s)
  },

  segment(s) {
    const b = board(), p = s.points.map(q => typeof q === 'object' ? q.l ?? q.t : q), n = p.length, marks = arr(s.marks), ends = s.ends || 'segment', len = marks.slice(0, n - 1).map(num)
    const real = marks.length >= n - 1 && len.every(v => v > 0), total = real ? len.reduce((a, c) => a + c, 0) : n - 1, share = (real ? len : Array(n - 1).fill(1)).map(v => Math.max(v / total, .62 / (n - 1))), sum = share.reduce((a, c) => a + c, 0)
    const L = 70, X = [L]; share.forEach(v => X.push(X.at(-1) + v / sum * (W - 2 * L)))
    const back = ends === 'ray' && has(s.from) && s.from === p.at(-1), a = ends === 'line' || back ? 12 : L, z = ends === 'line' || (ends === 'ray' && !back) ? W - 12 : W - L
    b.line(a, 0, z, 0, { w: 3 }); if (a === 12) b.arrow(6, 0, 180, INK, 15); if (z === W - 12) b.arrow(W - 6, 0, 0, INK, 15)
    p.forEach((t, i) => { b.dot(X[i], 0, 7, INK); if (has(t)) b.text(X[i], -28, t) })
    const dim = (x1, x2, t, y) => { const c = (x1 + x2) / 2, w = measure(t).w / 2 + 8, h = 22; b.path(Array.from({ length: 21 }, (_, i) => { const u = i / 20; return [x1 + (x2 - x1) * u, y + h * 4 * u * (1 - u)] }), { w: 1.5, dash: '5 5', c: KEY }); b.text(c, y + h + Math.max(18, w > (x2 - x1) / 2 ? 20 : 18), t) }
    if (marks.length < n - 1 && marks.length === 1) dim(X[0], X.at(-1), marks[0], 10)
    else { marks.slice(0, n - 1).forEach((t, i) => { if (has(t)) dim(X[i], X[i + 1], t, 10) }); if (has(marks[n - 1])) dim(X[0], X.at(-1), marks[n - 1], marks.slice(0, n - 1).some(has) ? 62 : 10) }
    return b.done(s)
  },

  cross(s) {
    const b = board(), l = [0, 1, 2, 3].map(i => arr(s.labels)[i] ?? ''), at = l.findIndex(t => degree(t) > 0 && degree(t) < 180)
    let deg = has(s.value) ? degree(s.value) || num(s.value) : NaN
    if (has(s.value) && !l.some(t => t === s.value)) l[0] = has(l[0]) ? `${l[0]} = ${s.value}` : s.value
    else if (at >= 0) deg = at % 2 ? 180 - degree(l[at]) : degree(l[at])
    if (!(deg > 0 && deg < 180)) deg = 56
    const h = deg / 2, len = Math.min(230, 150 / sin(h))
    for (const a of [h, -h]) b.path([[len * cos(a), -len * sin(a)], [-len * cos(a), len * sin(a)]], { w: 2.5 })
    ;[[-h, h], [h, 180 - h], [180 - h, 180 + h], [180 + h, 360 - h]].forEach(([a, z], i) => { if (has(l[i])) b.wedge(0, 0, a, z, l[i], { r: i % 2 ? 30 : 38, c: KEY }) })
    b.circle(0, 0, 4, { fill: INK })
    arr(s.lines).slice(0, 2).forEach((t, i) => { const a = i ? -h : h; b.text((len + 16) * cos(a), -(len + 16) * sin(a), t) })
    return b.done(s)
  },

  parallel(s) {
    const b = board(), l = Array.from({ length: 8 }, (_, i) => arr(s.labels)[i] ?? '')
    // 왼쪽 위 각은 오른쪽 위 각의 이웃각이다. 적힌 각도가 있으면 그 크기로 그린다.
    const real = k => { for (let i = 0; i < 4; i++) { const d = degree(l[k + i]); if (d > 0 && d < 180) return i % 2 ? 180 - d : d } return NaN }
    let up = real(0), down = real(4); if (isNaN(up)) up = isNaN(down) ? 62 : down; if (isNaN(down)) down = up
    const t = Math.min(155, Math.max(25, up)), gap = 150, dx = gap / Math.tan(t * RAD), over = 86
    const top = [dx / 2, -gap / 2], low = [-dx / 2, gap / 2]
    b.path([[top[0] + over / Math.tan(t * RAD), top[1] - over], [low[0] - over / Math.tan(t * RAD), low[1] + over]], { w: 2.5 })
    for (const [p, lean, name, k] of [[top, t - up, s.l ?? 'l', 0], [low, t - down, s.m ?? 'm', 4]]) {
      const A = 215, g = v => [v, p[1] - (v - p[0]) * Math.tan(lean * RAD)]
      b.path([g(-A), g(A)], { w: 2.5 }); if (has(name)) b.text(A + 22, g(A)[1], name)
      ;[[lean, t], [t, 180 + lean], [180 + lean, 180 + t], [180 + t, 360 + lean]].forEach(([a, z], i) => { if (has(l[k + i])) b.wedge(...p, a, z, l[k + i], { r: 24, c: KEY, far: 130 }) })
      b.circle(...p, 4, { fill: INK })
    }
    if (has(s.n)) b.text(top[0] + (over + 16) / Math.tan(t * RAD), top[1] - over - 16, s.n)
    return b.done(s)
  },

  poly(s) {
    const b = board(), g = shape(s), n = g.length, xs = g.map(p => p[0]), ys = g.map(p => p[1]), wx = Math.max(...xs) - Math.min(...xs), wy = Math.max(...ys) - Math.min(...ys), k = Math.min(380 / wx, 270 / wy)
    const p = g.map(([x, y]) => [(x - Math.min(...xs)) * k, (Math.max(...ys) - y) * k]), turn = area(g) > 0 ? 1 : -1, dir = (a, c) => Math.atan2(a[1] - c[1], c[0] - a[0]) / RAD, mod = a => (a % 360 + 360) % 360
    if (s.diag) for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) if (!(i === 0 && j === n - 1) && (s.diag !== 'one' || i === 0)) b.path([p[i], p[j]], { c: KEY, w: 2 })
    b.path(p, { close: true, w: 2.5 })
    // 꼭짓점마다 안쪽 각의 시작과 끝(반시계)
    const inner = p.map((v, i) => { const f = dir(v, p[(i + 1) % n]), r = dir(v, p[(i + n - 1) % n]), a = turn > 0 ? f : r, z = turn > 0 ? r : f; return [a, a + mod(z - a)] })
    let extDir = null
    if (has(s.ext)) {
      const i = n - 1, v = p[i], a = p[i - 1], c = p[0], flat = q => Math.abs(sin(dir(v, q))), from = flat(c) < .05 && flat(a) >= .05 ? c : a, other = from === c ? a : c
      extDir = dir(from, v); const e = [v[0] + 110 * cos(extDir), v[1] - 110 * sin(extDir)]; b.path([v, e], { w: 2.5 })
      const o = dir(v, other), d = mod(o - extDir); if (d < 180) b.wedge(...v, extDir, extDir + d, s.ext, { c: KEY, r: 28 }); else b.wedge(...v, o, o + 360 - d, s.ext, { c: KEY, r: 28 })
    }
    inner.forEach(([a, z], i) => { const t = arr(s.angles)[i]; if (has(t)) b.wedge(...p[i], a, z, t === '∟' ? '' : t, { r: z - a < 40 ? 34 : 24, c: KEY, far: 200 }) })
    p.forEach((v, i) => {
      const t = arr(s.sides)[i]
      if (has(t)) { const w = p[(i + 1) % n], m = measure(t), a = dir(v, w) - 90 * turn, d = Math.abs(cos(a)) * m.w / 2 + Math.abs(sin(a)) * m.h * .4 + 10; b.text((v[0] + w[0]) / 2 + d * cos(a), (v[1] + w[1]) / 2 - d * sin(a), t) }
      const nm = arr(s.names)[i]
      if (has(nm)) { let a = (inner[i][0] + inner[i][1]) / 2 + 180; if (extDir !== null && i === n - 1) a = [extDir + 90, extDir - 90].find(q => cos(q - dir(v, p[0])) < 1e-6 && cos(q - dir(v, p[i - 1])) < 1e-6) ?? a; b.text(v[0] + 22 * cos(a), v[1] - 22 * sin(a), nm) }
    })
    if (s.dots || (!has(s.names?.[0]) && s.diag)) p.forEach(v => b.circle(...v, 4, { fill: INK }))
    return b.done(s)
  },

  sector(s) {
    const b = board(), deg = num(s.deg), r = deg > 180 ? 130 : 180, full = deg >= 360, a = 90 - deg / 2, z = 90 + deg / 2
    if (full) { b.arc(0, 0, r, 0, 360, { w: 2.5, fill: TINT, close: true }); b.line(0, 0, r, 0, { w: 2.5 }) }
    else { const n = Math.ceil(deg / 4); b.path([[0, 0], ...Array.from({ length: n + 1 }, (_, i) => [r * cos(a + deg * i / n), -r * sin(a + deg * i / n)])], { close: true, w: 2.5, fill: TINT }) }
    b.circle(0, 0, 4, { fill: INK })
    if (has(s.angle) && !full) b.wedge(0, 0, a, z, s.angle, { c: KEY, r: 28 })
    const label = arr([s.r]).filter(has)[0]
    if (label) {
      const m = measure(label)
      if (full) b.text(r / 2, 20, label, { halo: false })
      else { const q = a - 90, d = Math.abs(cos(q)) * m.w / 2 + Math.abs(sin(q)) * m.h * .4 + 10, f = deg > 180 ? .62 : .5; b.text(r * f * cos(a) + d * cos(q), -(r * f * sin(a) + d * sin(q)), label) }
    }
    if (has(s.arc)) b.text(0, -r - 22, s.arc)
    return b.done(s)
  },

  solid(s) {
    const l = s.labels || {}, kind = alias(s.kind)
    return /^(prism|pyramid|cuboid)/.test(kind) ? flatSolid(s, kind, l) : roundSolid(s, kind, l)
  },

  net(s) {
    const b = board(), l = s.labels || {}, fold = { dash: true, w: 2 }, kind = alias(s.kind), size = (k, d) => num(l[k]) > 0 ? num(l[k]) : d
    const radius = (x, y, r, t) => { b.circle(x, y, 4, { fill: INK }); if (!has(t)) return; b.line(x, y, x + r, y, { c: KEY, w: 2.5 }); if (measure(t).w < r - 6) b.text(x + r / 2, y - 16, t, { halo: false }); else b.text(x + r + 10, y, t, { anchor: 'start' }) }
    if (kind === 'cylinder') {
      let r = size('r', 3), h = size('h', 6); if (h / r > 5) h = r * 5; if (h / r < 1) h = r
      const k = Math.min(400 / (2 * Math.PI * r), 400 / (4 * r + h)), w = 2 * Math.PI * r * k; r *= k; h *= k
      b.rect(-w / 2, 0, w, h, { w: 2.5, fill: TINT }); b.circle(0, -r, r, { w: 2.5, fill: '#fff' }); b.circle(0, h + r, r, { w: 2.5, fill: '#fff' })
      radius(0, -r, r, l.r); if (has(l.h)) b.text(w / 2 + 12, h / 2, l.h, { anchor: 'start' })
      const c = l.c ?? l.l ?? l.a; if (has(c)) { const f = fit(c, w / 2 - 20, SMALL); b.text(-w / 4 - 6, h + 8 + measure(f.s, f.size).h / 2, f.s, { size: f.size }) }
    } else if (kind === 'cone') {
      const L = size('l', 9), r0 = Math.min(size('r', has(l.l) && num(l.l) > 0 ? L / 3 : 3), L * .95), deg = 360 * r0 / L, k = Math.min(210, 330 / (1 + 2 * r0 / L)), r = k * r0 / L, a = 270 - deg / 2, n = Math.ceil(deg / 4)
      b.path([[0, 0], ...Array.from({ length: n + 1 }, (_, i) => [k * cos(a + deg * i / n), -k * sin(a + deg * i / n)])], { close: true, w: 2.5, fill: TINT }); b.circle(0, k + r, r, { w: 2.5, fill: '#fff' })
      radius(0, k + r, r, l.r); const e = a + deg
      if (has(l.l)) { const m = measure(l.l), q = e + 90, d = Math.abs(cos(q)) * m.w / 2 + Math.abs(sin(q)) * m.h * .4 + 10; b.text(k / 2 * cos(e) + d * cos(q), -(k / 2 * sin(e) + d * sin(q)), l.l) }
      if (has(l.angle)) b.wedge(0, 0, a, e, l.angle, { c: KEY })
    } else {
      const cube = s.kind === 'cube', A0 = size('a', 4), B0 = cube ? A0 : size('b', 3), H0 = cube ? A0 : size('h', 5), top = Math.max(A0, B0, H0), [A, B, H] = [A0, B0, H0].map(v => Math.max(v, top * .28)), k = Math.min(470 / (2 * A + 2 * B), 380 / (H + 2 * B)), [w, d, h] = [A * k, B * k, H * k]
      b.path([[0, 0], [0, -d], [w, -d], [w, 0], [2 * w + d, 0].map((v, i) => i ? v : w + d + w), [w + d + w, h], [w, h], [w, h + d], [0, h + d], [0, h], [-d, h], [-d, 0]], { close: true, w: 2.5, fill: TINT })
      for (const x of [0, w, w + d]) b.line(x, 0, x, h, fold)
      b.line(0, 0, w, 0, fold); b.line(0, h, w, h, fold)
      if (has(l.a)) b.text(w / 2, h + d + 20, l.a); if (has(l.b)) b.text(w + 10, h + d / 2, l.b, { anchor: 'start' }); if (has(l.h)) b.text(-d - 10, h / 2, l.h, { anchor: 'end' })
    }
    return b.done(s)
  },

  sets(s) {
    const b = board(), n = s.sets.length, row = s.sets.map(q => { const t = fit(q.t, 210), left = measure(t.s, t.size).w; return { t, e: has(q.ex) ? fit(Array.isArray(q.ex) ? q.ex.join(', ') : q.ex, W - 24 * 2 - left - 60, SMALL) : null } })
    const h = row.map((r, i) => Math.max(52, measure(r.t.s, r.t.size).h + 22, r.e ? measure(r.e.s, r.e.size).h + 20 : 0) + (i === n - 1 ? 14 : 0)), pad = 14, inset = Math.min(22, 90 / n)
    let y = 0
    row.forEach((r, i) => {
      const x = i * inset, w = W - 12 - 2 * x, H = h.slice(i).reduce((a, c) => a + c, 0) + (n - 1 - i) * pad
      b.rect(x, y, w, H, { fill: i === n - 1 ? TINT : '#fff', solid: false }); const cy = y + h[i] / 2 + (i === n - 1 ? 0 : 3)
      b.text(x + 16, cy, r.t.s, { size: r.t.size, anchor: 'start', halo: false }); if (r.e) b.text(x + w - 16, cy, r.e.s, { size: r.e.size, anchor: 'end', weight: 600, halo: false })
      y += h[i]
    })
    return b.done(s)
  },

  dialog(s) {
    return block(s, `<ol class="fig-talk">${s.lines.map(speak).map(([a, t]) => `<li>${has(a) ? `<b>${rich(a)}</b>` : ''}<span>${rich(t)}</span></li>`).join('')}</ol>`)
  },

  parts(s) {
    const items = s.items.map(q => typeof q === 'string' ? { t: q } : q), tags = items.some(q => has(q.tag))
    return block(s, `<ol class="fig-parts">${items.map(q => `<li${q.hi ? ' class="hi"' : ''}><span>${rich(q.t)}</span>${tags ? `<small>${rich(q.tag ?? '')}</small>` : ''}</li>`).join('')}</ol>`)
  },

  compare(s) {
    const short = [s.left, s.right].flatMap(q => q.items).every(t => rawW(t, 1) < 3 && !/\s/.test(t))
    return block(s, `<div class="fig-compare">${[s.left, s.right].map(q => `<div><p>${rich(q.t)}</p><ul${short ? ' class="short-items"' : ''}>${[].concat(q.items).map(t => `<li><span>${rich(t)}</span></li>`).join('')}</ul></div>`).join('')}</div>`)
  },

  flow(s) {
    const steps = s.steps.map(q => typeof q === 'object' ? q.t : q)
    return block(s, `<ol class="fig-flow${steps.length <= 4 && steps.every(t => rawW(t, 1) < 24) ? ' across' : ''}">${steps.map(t => `<li><span>${rich(t)}</span></li>`).join('')}</ol>`)
  },

  timeline(s) {
    const b = board(), p = s.points.map(q => typeof q === 'object' ? q : { t: q }), n = p.length, slot = (W - 40) / n, X = i => 14 + slot * (i + .5)
    b.line(6, 0, W - 10, 0, { w: 3 }); b.arrow(W - 2, 0, 0, INK, 16)
    p.forEach((q, i) => {
      const now = s.now === i || q.now === true, c = now ? KEY : INK
      if (now) b.circle(X(i), 0, 13, { fill: KEY, c: KEY }); else b.circle(X(i), 0, 8, { fill: '#fff', w: 3 })
      if (has(q.l)) { const f = fit(q.l, slot - 10); b.text(X(i), -24 - measure(f.s, f.size).h / 2, f.s, { size: f.size, fill: c }) }
      if (has(q.t)) { const f = fit(q.t, slot - 10, SMALL); b.text(X(i), 24 + measure(f.s, f.size).h / 2, f.s, { size: f.size, fill: c, weight: now ? 700 : 600 }) }
    })
    return b.done(s)
  },

  clock(s) {
    const b = board(), [h, m] = clockTime(s.time), r = 150, hand = (a, l, w, c) => b.path([[-16 * sin(a), 16 * cos(a)], [l * sin(a), -l * cos(a)]], { w, c })
    b.circle(0, 0, r, { w: 4 })
    for (let i = 0; i < 60; i++) { const k = i % 5 ? 7 : 13; b.line((r - 4) * sin(i * 6), -(r - 4) * cos(i * 6), (r - 4 - k) * sin(i * 6), -(r - 4 - k) * cos(i * 6), { w: i % 5 ? 1.25 : 3 }) }
    for (let i = 1; i <= 12; i++) b.text(115 * sin(i * 30), -115 * cos(i * 30), i, { size: 26, halo: false })
    hand((h % 12) * 30 + m / 2, 58, 9, INK); hand(m * 6, 92, 5, KEY); b.circle(0, 0, 7, { fill: INK })
    return b.done(s)
  },

  map(s) {
    const b = board(), g = s.grid, rows = g.length, cols = Math.max(...g.map(r => r.length)), road = cols > 3 ? 16 : 28, cw = Math.min(170, (W - 12 - road * (cols + 1)) / cols), ch = Math.min(112, Math.max(92, cw * .8)), X = c => road + c * (cw + road), Y = r => road + r * (ch + road), path = arr(s.path).map(q => q.map(num))
    b.rect(0, 0, X(cols), Y(rows), { fill: PALE, c: GRID, w: 1.5, solid: false })
    const text = []
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const t = g[r][c]; b.rect(X(c), Y(r), cw, ch, { fill: '#fff', c: has(t) ? INK : GRID, w: has(t) ? 2 : 1.5, solid: false })
      if (!has(t)) continue
      const f = fit(t, cw - 8, SMALL, 18.5), h = measure(f.s, f.size).h / 2, i = path.findIndex(q => q[0] === c && q[1] === r)
      const above = i >= 0 && [path[i - 1], path[i + 1]].some(q => q && q[0] === c && q[1] < r), below = i >= 0 && [path[i - 1], path[i + 1]].some(q => q && q[0] === c && q[1] > r)
      text.push([X(c) + cw / 2, i < 0 ? Y(r) + ch / 2 : above && !below ? Y(r) + ch - h - 6 : Y(r) + h + 6, f])
    }
    if (path.length) {
      const p = path.map(([c, r]) => [X(c) + cw / 2, Y(r) + ch / 2]), [e, f] = [p.at(-2), p.at(-1)]
      if (e) { const a = Math.atan2(e[1] - f[1], f[0] - e[0]) / RAD, tip = [f[0] - 14 * cos(a), f[1] + 14 * sin(a)]; b.path([...p.slice(0, -1), tip], { c: KEY, w: 6, dash: '12 8' }); b.arrow(...f, a, KEY, 24) }
      b.circle(...p[0], 11, { fill: KEY, c: '#fff', w: 3 })
    }
    for (const [x, y, f] of text) b.text(x, y, f.s, { size: f.size })
    return b.done(s)
  },

  poster(s) {
    return block(s, `<div class="fig-poster"><p>${rich(s.title)}</p><dl>${arr(s.lines).map(speak).map(([k, v]) => `<div>${has(k) ? `<dt>${rich(k)}</dt>` : ''}<dd>${rich(v)}</dd></div>`).join('')}</dl></div>`)
  },

  place(s) {
    const b = board(), kind = String(s.kind).trim().toLowerCase(), G = 0, w = 150, h = 110, d = 38, r = 34
    const floor = () => b.line(-250, G, 250, G, { w: 2, solid: false }), ball = (x, y, k = r) => b.circle(x, y, k, { fill: KEY, c: INK, w: 2.5 })
    const box = (x, y, bw = w, bh = h) => { b.path([[x, y - bh], [x + d, y - bh - d * .7], [x + bw + d, y - bh - d * .7], [x + bw, y - bh]], { close: true, fill: PALE, w: 2.5 }); b.path([[x + bw, y - bh], [x + bw + d, y - bh - d * .7], [x + bw + d, y - d * .7], [x + bw, y]], { close: true, fill: GRID, w: 2.5 }); b.rect(x, y - bh, bw, bh, { fill: '#fff', w: 2.5 }) }
    if (kind === 'behind') { floor(); ball(w / 2 + 14, -98, 62); box(-w / 2, G) }
    else if (kind === 'in front of') { b.line(-250, -d * .7, 250, -d * .7, { w: 2, solid: false }); box(-w / 2, G); ball(-6, 14) }
    else if (kind === 'on') { floor(); box(-w / 2, G); ball(d / 2, -h - d * .35 - r + 2) }
    else if (kind === 'under') { floor(); for (const x of [-w / 2, w / 2 - 22]) box2(b, x, G, 22, 78, d); box(-w / 2, G - 78, w, 66); ball(0, -r - 1, 32) }
    else if (kind === 'next to') { floor(); box(-w / 2 - 60, G); ball(w / 2 + 40, -r - 1) }
    else if (kind === 'between') { floor(); box(-220, G, 120, 100); box(76, G, 120, 100); ball(8, -r - 1) }
    else { floor(); b.path([[-w / 2, -h], [-w / 2 + d, -h - d * .7], [w / 2 + d, -h - d * .7], [w / 2, -h]], { close: true, fill: GRID, w: 2.5 }); ball(d / 2, -h - 18, 38); b.path([[w / 2, -h], [w / 2 + d, -h - d * .7], [w / 2 + d, -d * .7], [w / 2, 0]], { close: true, fill: GRID, w: 2.5 }); b.rect(-w / 2, -h, w, h, { fill: '#fff', w: 2.5 }) }
    return b.done(s)
  },
}
function box2(b, x, y, w, h, d) { b.path([[x + w, y - h], [x + w + d * .5, y - h - d * .35], [x + w + d * .5, y - d * .35], [x + w, y]], { close: true, fill: GRID, w: 2.5 }); b.rect(x, y - h, w, h, { fill: '#fff', w: 2.5 }) }

/* ---------- 도형 계산 ---------- */
const area = p => p.reduce((n, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return n + x * v - u * y }, 0) / 2
// 정다각형은 밑변이 바닥에 오게, 맨 위(같으면 왼쪽) 꼭짓점부터 시계 반대 방향
function shape(s) {
  if (s.pts) return s.pts.map(p => Array.isArray(p) ? p.map(num) : [num(p.x), num(p.y)])
  const n = num(s.n), p = Array.from({ length: n }, (_, i) => { const a = 270 - 180 / n + 360 * i / n; return [cos(a), sin(a)] }), top = Math.max(...p.map(q => q[1])), first = p.reduce((b, q, i) => near(q[1], top) && (b < 0 || q[0] < p[b][0]) ? i : b, -1)
  return p.map((_, i) => p[(first + i) % n])
}
const leaves = v => Array.isArray(v) ? v : String(v ?? '').split(/[\s,]+/).filter(Boolean)
const speak = q => Array.isArray(q) ? q.length > 1 ? q : ['', q[0]] : typeof q === 'object' && q ? [q.who ?? q.name ?? q.k ?? '', q.t ?? q.text ?? q.v ?? ''] : (m => m ? [m[1], m[2]] : ['', q])(String(q).match(/^([^:：]{1,12})[:：]\s*([\s\S]+)$/))
const alias = k => ({ cube: 'cuboid', prism: 'prism3', pyramid: 'pyramid4', box: 'cuboid' })[k] || k
const clockTime = t => { const m = String(t ?? '').match(/(\d{1,2})\s*(?::|시)\s*(\d{1,2})?/); return m ? [+m[1], +(m[2] || 0)] : [NaN, NaN] }

function flatSolid(s, kind, l) {
  const b = board(), n = kind === 'cuboid' ? 4 : +kind.at(-1), pyramid = kind.startsWith('pyramid'), slanted = kind === 'cuboid' || kind === 'prism4', V = [], faces = []
  let project, eye
  if (slanted) {
    // 앞면이 반듯한 겨냥도
    const v = (k, d) => num(l[k]) > 0 ? num(l[k]) : d, side = v('a', kind === 'cuboid' ? 5 : 3), cube = s.kind === 'cube', A = side, B = cube || kind === 'prism4' ? side : v('b', 3), H = cube ? side : v('h', kind === 'cuboid' ? 3.4 : 5), top = Math.max(A, B, H), [a, d, h] = [A, B, H].map(q => Math.max(q / top, .34)), c = .5, e = .36
    V.push([0, 0, 0], [a, 0, 0], [a, d, 0], [0, d, 0], [0, 0, h], [a, 0, h], [a, d, h], [0, d, h])
    project = p => [p[0] + c * p[1], p[2] + e * p[1]]; eye = [c, -1, e]
  } else {
    const turn = { 3: 100, 4: 22, 5: 100, 6: 10 }[n], tilt = 19, h = pyramid ? 1.75 : 1.6, rot = pyramid && n === 3 ? 100 : turn
    for (const z of pyramid ? [0] : [0, h]) for (let i = 0; i < n; i++) { const a = rot + 360 * i / n; V.push([cos(a), sin(a), z]) }
    if (pyramid) V.push([0, 0, h])
    project = p => [p[0], p[2] * cos(tilt) + p[1] * sin(tilt)]; eye = [0, -cos(tilt), sin(tilt)]
  }
  const ring = Array.from({ length: n }, (_, i) => i); faces.push(ring)
  if (pyramid) ring.forEach(i => faces.push([i, (i + 1) % n, n])); else { faces.push(ring.map(i => i + n)); ring.forEach(i => faces.push([i, (i + 1) % n, (i + 1) % n + n, i + n])) }
  const flat = V.map(project), xs = flat.map(p => p[0]), ys = flat.map(p => p[1]), k = Math.min(300 / (Math.max(...xs) - Math.min(...xs)), 270 / (Math.max(...ys) - Math.min(...ys))), P = flat.map(p => [p[0] * k, -p[1] * k])
  const mid = V.reduce((a, v) => a.map((q, i) => q + v[i] / V.length), [0, 0, 0]), sub = (a, c) => a.map((q, i) => q - c[i]), dot = (a, c) => a.reduce((q, v, i) => q + v * c[i], 0), over = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]]
  const edges = new Map()
  for (const f of faces) {
    let q = over(sub(V[f[1]], V[f[0]]), sub(V[f[2]], V[f[0]])); if (dot(q, sub(V[f[0]], mid)) < 0) q = q.map(v => -v)
    const seen = dot(q, eye) > 1e-9
    f.forEach((v, i) => { const w = f[(i + 1) % f.length], key = Math.min(v, w) + '-' + Math.max(v, w); edges.set(key, edges.get(key) || seen) })
  }
  const all = [...edges].map(([key, seen]) => { const [i, j] = key.split('-').map(Number); return { i, j, seen, a: P[i], z: P[j] } }).sort((p, q) => p.seen - q.seen)
  for (const e of all) b.path([e.a, e.z], { w: e.seen ? 2.5 : 2, dash: !e.seen })
  const cx = (Math.min(...P.map(p => p[0])) + Math.max(...P.map(p => p[0]))) / 2
  const outside = (e, t, sx, sy) => { const m = measure(t), dx = e.z[0] - e.a[0], dy = e.z[1] - e.a[1], q = Math.hypot(dx, dy); let nx = dy / q, ny = -dx / q; if (nx * sx + ny * sy < 0) { nx = -nx; ny = -ny } const d = Math.abs(nx) * m.w / 2 + Math.abs(ny) * m.h * .4 + 9; b.text((e.a[0] + e.z[0]) / 2 + nx * d, (e.a[1] + e.z[1]) / 2 + ny * d, t) }
  const base = all.filter(e => e.seen && e.i < n && e.j < n).sort((p, q) => q.a[1] + q.z[1] - p.a[1] - p.z[1]), len = e => Math.abs(e.a[0] - e.z[0])
  const front = slanted ? base.find(e => near(e.a[1], e.z[1])) : [...base].sort((p, q) => len(q) - len(p))[0], next = base.filter(e => e !== front).sort((p, q) => q.a[0] + q.z[0] - p.a[0] - p.z[0])[0]
  if (has(l.a) && front) outside(front, l.a, 0, 1)
  if (has(l.b) && next) outside(next, l.b, next.a[0] + next.z[0] > 2 * cx ? 1 : -1, 1)
  if (pyramid) {
    const o = project([0, 0, 0]).map((v, i) => i ? -v * k : v * k), t = P[n], up = all.filter(e => e.seen && (e.i === n || e.j === n)).sort((p, q) => q.a[0] + q.z[0] - p.a[0] - p.z[0])[0]
    if (has(l.h)) { b.path([t, o], { c: KEY, w: 2.5, dash: true }); b.path([[o[0], o[1] - 14], [o[0] + 14, o[1] - 14], [o[0] + 14, o[1]]], { c: KEY, w: 1.5, solid: false }); const c = []; for (const f of [.6, .68, .76, .52, .84]) for (const d of [1, -1]) c.push([o[0] + d * 10, t[1] + (o[1] - t[1]) * f, d > 0 ? 'start' : 'end'])
      const best = b.pick(c, l.h)
      if (best.cost < 9) b.text(best.at[0], best.at[1], l.h, { anchor: best.at[2] })
      else { // 안에 자리가 없으면 밖에 쓰고 가는 선으로 잇는다
        const y = t[1] + (o[1] - t[1]) * .42, x = Math.min(...P.map(q => q[0])) + 26
        b.line(x, y, t[0], y, { c: KEY, w: 1.5, solid: false }); b.circle(t[0], y, 4, { fill: KEY, w: 0 }); b.text(x - 8, y, l.h, { anchor: 'end' })
      }
    }
    if (has(l.l) && up) outside(up, l.l, 1, -1)
  } else {
    const tall = all.filter(e => e.seen && Math.abs(e.i - e.j) === n).sort((p, q) => p.a[0] - q.a[0])
    if (has(l.h)) { const left = slanted; outside(left ? tall[0] : tall.at(-1), l.h, left ? -1 : 1, 0) }
  }
  return b.done(s)
}

function roundSolid(s, kind, l) {
  const b = board(), solid = { w: 2.5 }, hid = { w: 2, dash: true }, r = 120, e = 42, H = 200
  const ring = (y, q, k = e * q / r, back = true) => { b.arc(0, y, q, 180, 360, solid, k); b.arc(0, y, q, 0, 180, back ? hid : solid, k) }
  const radius = (y, q, t, below) => { b.circle(0, y, 3.5, { fill: INK }); if (!has(t)) return; b.line(0, y, q, y, { c: KEY, w: 2.5 }); b.text(8, y + (below ? 17 : -16), t, { size: SMALL, anchor: 'start' }) }
  const height = (top, low, t, f = .6) => { if (!has(t)) return; b.line(0, top, 0, low, { c: KEY, w: 2.5, dash: true }); b.path([[-13, low], [-13, low - 13], [0, low - 13]], { c: KEY, w: 1.5, solid: false }); b.text(-10, top + (low - top) * f, t, { anchor: 'end' }) }
  const slant = (x1, y1, x2, y2, t) => { if (!has(t)) return; const m = measure(t), dx = x2 - x1, dy = y2 - y1, q = Math.hypot(dx, dy), nx = dy / q, ny = -dx / q, d = Math.abs(nx) * m.w / 2 + Math.abs(ny) * m.h * .4 + 10; b.text((x1 + x2) / 2 + nx * d, (y1 + y2) / 2 + ny * d, t) }
  if (kind === 'cylinder') { ring(0, r, e, false); ring(H, r); b.line(-r, 0, -r, H, solid); b.line(r, 0, r, H, solid); radius(0, r, l.r); if (has(l.h)) b.text(r + 12, H / 2, l.h, { anchor: 'start' }) }
  else if (kind === 'cone') { const h = 230, t = Math.asin(e / h) / RAD, x = r * cos(t), y = h - e * sin(t); b.arc(0, h, r, t, 180 - t, hid, e); b.arc(0, h, r, 180 - t, 360 + t, solid, e); b.path([[-x, y], [0, 0], [x, y]], solid); height(0, h, l.h, Math.min(.76, Math.max(.55, has(l.h) ? (measure(l.h).w + 22) / r : 0))); radius(h, r, l.r, true); slant(0, 0, x, y, l.l) }
  else if (kind === 'frustum') { const q = 66; ring(0, q, 23, false); ring(H, r); b.line(-q, 0, -r, H, solid); b.line(q, 0, r, H, solid); height(0, H, l.h); radius(H, r, l.r ?? l.R, true); if (has(l.a)) { b.line(0, 0, q, 0, { c: KEY, w: 2.5 }); b.text(0, -41, l.a, { size: SMALL }) } b.circle(0, 0, 3.5, { fill: INK }); slant(q, 0, r, H, l.l) }
  else if (kind === 'sphere') { const q = 135; b.circle(0, 0, q, solid); ring(0, q, 44); radius(0, q, l.r) }
  else { const q = 150; b.arc(0, 0, q, 0, 180, solid); ring(0, q, 46); radius(0, q, l.r, true) }
  return b.done(s)
}

/* ---------- 자료 점검 ---------- */
const TYPE = { numberline: 'numline', bar: 'bars', histogram: 'hist', graph: 'plane', coordinate: 'plane', polygon: 'poly', dialogue: 'dialog', comparison: 'compare' }
const SOLIDS = /^(prism[3-6]|pyramid[3-6]|cuboid|cylinder|cone|sphere|hemisphere|frustum)$/
const PLACES = ['in', 'on', 'under', 'behind', 'in front of', 'next to', 'between']
const bad = (...v) => v.some(x => !Number.isFinite(num(x)))
const full = v => Array.isArray(v) && v.length > 0
const labels = (v, n, name) => v !== undefined && (!Array.isArray(v) || v.length > n) ? `${name}은(는) ${n}개까지인 목록이어야 함` : ''

const verify = {
  numline(s) {
    if (bad(s.min, s.max, s.step ?? 1)) return 'min, max, step이 수가 아님'
    const a = num(s.min), z = num(s.max), step = num(s.step ?? 1), out = v => num(v) < a - 1e-9 || num(v) > z + 1e-9
    if (a >= z) return 'min이 max보다 작아야 함'
    if (!(step > 0) || (z - a) / step > 200) return 'step이 0 이하이거나 너무 촘촘함'
    for (const p of arr(s.points)) { const v = typeof p === 'object' && p ? p.v : p; if (bad(v)) return 'points의 v가 수가 아님'; if (out(v)) return `점 ${v}이(가) 수직선 밖에 있음` }
    for (const j of arr(s.jumps)) { if (bad(j?.from, j?.to)) return 'jumps의 from, to가 수가 아님'; if (out(j.from) || out(j.to)) return '뛰어 세기가 수직선 밖으로 나감'; if (num(j.from) === num(j.to)) return '뛰어 세기의 시작과 끝이 같음' }
  },
  table(s) {
    if (!full(s.rows) || !s.rows.every(full)) return 'rows가 비었음'
    const n = full(s.head) ? s.head.length : s.rows[0].length
    if (s.rows.some(r => r.length !== n)) return '표의 칸 수가 줄마다 다름'
  },
  stem(s) { if (!full(s.rows)) return 'rows가 비었음'; if (!s.rows.every(r => Array.isArray(r) && r.length === 2 && has(r[0]))) return '줄은 [줄기, [잎…]] 꼴이어야 함'; if (s.rows.some(r => leaves(r[1]).some(v => bad(v)))) return '잎이 수가 아님' },
  bars(s) { if (!full(s.values) || !full(s.labels)) return 'labels나 values가 비었음'; if (s.labels.length !== s.values.length) return 'labels와 values의 개수가 다름'; if (bad(...s.values)) return 'values에 수가 아닌 것이 있음'; if (s.values.some(v => num(v) < 0)) return '음수 막대는 그릴 수 없음'; if (s.values.length > 12) return '막대는 12개까지' },
  hist(s) { if (!full(s.freq)) return 'freq가 비었음'; if (bad(...s.freq, s.start, s.width)) return 'start, width, freq에 수가 아닌 것이 있음'; if (!(num(s.width) > 0)) return 'width는 0보다 커야 함'; if (s.freq.some(v => num(v) < 0)) return '도수가 음수임'; if (!s.freq.some(v => num(v) > 0)) return '도수가 모두 0임'; if (s.freq.length > 12) return '계급은 12개까지' },
  plane(s) {
    if (!full(s.x) || !full(s.y) || s.x.length !== 2 || s.y.length !== 2 || bad(...s.x, ...s.y)) return 'x, y는 [최소, 최대] 꼴이어야 함'
    const [a, z] = s.x.map(num), [c, d] = s.y.map(num), out = (x, y) => num(x) < a - 1e-9 || num(x) > z + 1e-9 || num(y) < c - 1e-9 || num(y) > d + 1e-9
    if (a >= z || c >= d) return '축의 최소가 최대보다 작아야 함'
    for (const p of arr(s.points)) { if (bad(p?.x, p?.y)) return 'points의 x, y가 수가 아님'; if (out(p.x, p.y)) return `점 (${p.x}, ${p.y})이(가) 범위 밖에 있음` }
    for (const l of [].concat(s.lines ?? [])) {
      if (l?.pts) { if (!Array.isArray(l.pts) || l.pts.length < 2 || l.pts.some(p => !Array.isArray(p) || bad(p[0], p[1]))) return '꺾은선 pts가 어긋남'; const q = l.pts.find(p => out(...p)); if (q) return `꺾은선의 점 (${q.join(', ')})이(가) 범위 밖에 있음` }
      else if (l?.inv !== undefined) { if (bad(l.inv) || !num(l.inv)) return 'inv는 0이 아닌 수여야 함' }
      else if (bad(l?.a, l?.b ?? 0)) return 'lines에는 a, inv, pts 중 하나가 있어야 함'
    }
  },
  factor(s) { const n = [].concat(s.n ?? NaN).map(num); if (!n.every(v => Number.isInteger(v) && v > 1 && v < 1e6)) return 'n은 2 이상인 자연수여야 함' },
  dots(s) { const r = num(s.rows), c = num(s.cols); if (![r, c].every(v => Number.isInteger(v) && v > 0 && v <= 20)) return 'rows, cols는 1~20인 자연수여야 함' },
  tiles(s) { const p = num(s.pos ?? 0), n = num(s.neg ?? 0); if (![p, n].every(v => Number.isInteger(v) && v >= 0 && v <= 27)) return 'pos, neg는 0~27인 수여야 함'; if (!p && !n) return '셈돌이 하나도 없음' },
  balance(s) { if (!has(s.left) || !has(s.right)) return 'left나 right가 비었음' },
  segment(s) { if (!Array.isArray(s.points) || s.points.length < 2 || s.points.length > 7) return '점은 2~7개여야 함'; if (s.ends && !['segment', 'ray', 'line'].includes(s.ends)) return `모르는 ends: ${s.ends}`; const m = arr(s.marks).length; if (m > s.points.length || (m > 1 && m < s.points.length - 1)) return 'marks의 개수가 점 사이 칸의 개수와 다름' },
  cross(s) { return labels(s.labels, 4, 'labels') || (!arr(s.labels).some(has) && !has(s.value) ? '표시할 각이 없음' : '') || (has(s.value) && !((degree(s.value) || num(s.value)) > 0 && (degree(s.value) || num(s.value)) < 180) && /\d/.test(s.value) ? 'value는 0°보다 크고 180°보다 작아야 함' : '') },
  parallel(s) { return labels(s.labels, 8, 'labels') },
  poly(s) {
    if (s.pts) { if (!Array.isArray(s.pts) || s.pts.length < 3) return '꼭짓점이 3개 미만임'; if (shape(s).some(p => p.length < 2 || bad(p[0], p[1]))) return 'pts에 수가 아닌 것이 있음' }
    else if (!Number.isInteger(num(s.n)) || num(s.n) < 3 || num(s.n) > 20) return 'n은 3~20인 자연수여야 함'
    const p = shape(s), n = p.length, box = Math.max(...p.map(q => q[0])) - Math.min(...p.map(q => q[0]) ), tall = Math.max(...p.map(q => q[1])) - Math.min(...p.map(q => q[1]))
    if (!(Math.abs(area(p)) > 1e-3 * box * tall) || !(box > 0 && tall > 0)) return '꼭짓점이 한 직선 위에 있음'
    const side = (a, c, q) => Math.sign((c[0] - a[0]) * (q[1] - a[1]) - (c[1] - a[1]) * (q[0] - a[0]))
    for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { if (!i && j === n - 1) continue; const [a, c, u, v] = [p[i], p[i + 1], p[j], p[(j + 1) % n]]; if (side(a, c, u) * side(a, c, v) < 0 && side(u, v, a) * side(u, v, c) < 0) return '변이 서로 엇갈림' }
    return labels(s.names, n, 'names') || labels(s.sides, n, 'sides') || labels(s.angles, n, 'angles')
  },
  sector(s) { if (bad(s.deg) || !(num(s.deg) > 0 && num(s.deg) <= 360)) return 'deg는 0보다 크고 360 이하여야 함' },
  solid(s) { if (!SOLIDS.test(alias(s.kind))) return `모르는 입체도형: ${s.kind}` },
  net(s) { if (!['cylinder', 'cone', 'cuboid'].includes(alias(s.kind))) return `모르는 전개도: ${s.kind}`; if (s.kind === 'cone' && num(s.labels?.r) >= num(s.labels?.l)) return '원뿔의 모선은 밑면의 반지름보다 길어야 함' },
  sets(s) { if (!full(s.sets) || !s.sets.every(q => has(q?.t))) return 'sets가 비었거나 이름이 없음'; if (s.sets.length > 5) return '겹치는 묶음은 5개까지' },
  dialog(s) { if (!full(s.lines) || !s.lines.map(speak).every(q => has(q[1]))) return '대화가 비었음' },
  parts(s) { if (!full(s.items) || !s.items.every(q => has(q?.t ?? (typeof q === 'string' ? q : '')))) return 'items가 비었음' },
  compare(s) { if (![s.left, s.right].every(q => q && has(q.t) && [].concat(q.items ?? []).some(has))) return 'left, right에 t와 items가 필요함' },
  flow(s) { if (!full(s.steps) || s.steps.length < 2 || !s.steps.every(q => has(q?.t ?? q))) return 'steps가 2개 미만이거나 비었음' },
  timeline(s) { if (!full(s.points) || s.points.length > 6) return 'points는 1~6개여야 함'; if (s.now !== undefined && !(Number.isInteger(s.now) && s.now >= 0 && s.now < s.points.length)) return 'now는 points의 순서(0부터)여야 함' },
  clock(s) { const [h, m] = clockTime(s.time); if (!(h >= 0 && h <= 24 && m >= 0 && m < 60)) return `시각을 읽을 수 없음: ${s.time}` },
  map(s) {
    if (!full(s.grid) || !s.grid.every(full)) return 'grid가 비었음'
    const c = s.grid[0].length; if (s.grid.some(r => r.length !== c)) return '지도의 칸 수가 줄마다 다름'; if (c > 5 || s.grid.length > 6) return '지도는 가로 5칸, 세로 6칸까지'
    for (const p of arr(s.path)) if (!Array.isArray(p) || bad(p[0], p[1]) || !(p[0] >= 0 && p[0] < c && p[1] >= 0 && p[1] < s.grid.length)) return `길의 칸 [${p}]이(가) 지도 밖에 있음. [가로 칸, 세로 칸], 0부터`
  },
  poster(s) { if (!has(s.title)) return 'title이 비었음'; if (!full(s.lines) || !s.lines.map(speak).every(q => has(q[1]))) return 'lines가 비었음' },
  place(s) { if (!PLACES.includes(String(s.kind ?? '').trim().toLowerCase())) return `모르는 위치: ${s.kind}` },
}

export const FIGURE_TYPES = Object.keys(draw)
const tidy = spec => spec && typeof spec === 'object' ? { ...spec, type: TYPE[spec.type] || spec.type } : {}
const known = s => Object.hasOwn(draw, s.type)
function dataProblem(s) {
  if (!known(s)) return `모르는 그림 종류: ${s.type}`
  try { return verify[s.type](s) || '' } catch (e) { return `자료를 읽을 수 없음: ${e.message}` }
}

// 그림은 그려지지만 적힌 값과 모양이 많이 다른 경우
function mismatch(s) {
  if (s.type !== 'poly') return ''
  const p = shape(s), n = p.length, turn = Math.sign(area(p)), dir = (a, c) => Math.atan2(c[1] - a[1], c[0] - a[0]) / RAD
  for (let i = 0; i < n; i++) {
    const want = degree(arr(s.angles)[i]), real = ((turn * (dir(p[i], p[(i + n - 1) % n]) - dir(p[i], p[(i + 1) % n]))) % 360 + 360) % 360
    if (/^\s*[\d.]+\s*°\s*$/.test(arr(s.angles)[i] ?? '') && Math.abs(want - real) > 10) return `${i + 1}번째 각은 ${want}°라고 적혔지만 그림은 약 ${Math.round(real)}°임`
  }
  const k = arr(s.sides).map((t, i) => /^\s*[\d.]+\s*(mm|cm|m|km)?\s*$/.test(t ?? '') ? Math.hypot(p[(i + 1) % n][0] - p[i][0], p[(i + 1) % n][1] - p[i][1]) / num(t) : NaN).filter(v => v > 0)
  return k.length > 1 && Math.max(...k) / Math.min(...k) > 1.3 ? '변에 적힌 길이의 비가 그림과 많이 다름' : ''
}

// 그릴 수 없거나 자료가 어긋난 까닭. 괜찮으면 빈 문자열
export function figProblem(spec) {
  const s = tidy(spec)
  return dataProblem(s) || (has(s.alt) ? mismatch(s) : '그림 설명(alt)이 없음')
}

// 모르는 종류이거나 자료가 어긋나면 틀린 그림 대신 빈 문자열을 돌려준다.
export function figure(spec) {
  const s = tidy(spec)
  if (dataProblem(s)) return ''
  try { return draw[s.type](s) } catch { return '' }
}
