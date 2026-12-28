// 수학 문항 생성기 검사. 정답은 생성기의 식을 쓰지 않고, 화면에 나오는 글과 그림만 읽어 다른 방법으로 다시 구한다.
import test from 'node:test'
import assert from 'node:assert/strict'
import { GENS, gensFor, makeFrom, rng, josa } from '../js/generators.js'

const N = 300
const TOPICS = Array.from({ length: 43 }, (_, i) => 'm' + String(i + 1).padStart(2, '0'))
const FIGS = ['numline', 'table', 'stem', 'bars', 'hist', 'plane', 'factor', 'dots', 'tiles', 'balance', 'segment', 'cross', 'parallel', 'poly', 'sector', 'solid', 'net', 'sets']
const items = Object.fromEntries(GENS.map(g => [g.id, Array.from({ length: N }, (_, s) => makeFrom(g.id, s))]))
const each = fn => { for (const g of GENS) items[g.id].forEach((x, s) => { try { fn(x, g) } catch (e) { e.message = `${g.id} #${s}: ${e.message}\n${JSON.stringify(x)}`; throw e } }) }

/* ── 글 → 값: 자바스크립트 식으로 바꾸어 계산한다(생성기의 해석기와 다른 방식) ── */
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const strip = t => t.replace(/ ?(cm[²³]?|m|℃|°|층|칸|원)$/, '')
const compile = t => {
  let s = t.replace(/\{([^{}/]+)\/([^{}/]+)\}/g, '(($1)/($2))').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, m => `**(${[...m].map(c => SUP.indexOf(c)).join('')})`)
  s = s.replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/').replace(/\s/g, '')
  if (!/^[\d.xyabπ+\-*/()]+$/.test(s)) return null
  s = s.replace(/([\dxyabπ)])(?=[xyabπ(])/g, '$1*').replace(/(^|\()([-+])/g, '$10$2')
  return new Function('x', 'y', 'a', 'b', 'π', `return ${s}`)
}
const ev = (t, v = {}) => { const f = compile(strip(t)); assert.ok(f, `읽을 수 없는 식: ${t}`); return f(v.x, v.y, v.a, v.b, Math.PI) }
const same = (p, q) => Math.abs(p - q) < 1e-7 * Math.max(1, Math.abs(p), Math.abs(q))
const PTS = [{ x: 1.37, y: 2.91, a: 0.83, b: 4.19 }, { x: -2.21, y: 0.57, a: 3.3, b: -1.7 }, { x: 5.03, y: -3.9, a: -2.6, b: 0.41 }]
const sameExpr = (s, t) => PTS.every(p => same(ev(s, p), ev(t, p)))
const holds = (eq, v) => { const [l, r] = eq.split('=').map(s => s.trim()); return same(ev(l, v), ev(r, v)) }
const root = eq => { const [l, r] = eq.split('=').map(s => s.trim()), f = x => ev(l, { x }) - ev(r, { x }); return f(0) / (f(0) - f(1)) }     // 일차식이므로 두 점이면 충분하다
const ints = t => [...t.matchAll(/−?\d+(\.\d+)?/g)].map(m => +m[0].replace('−', '-'))
const right = x => x.type === 'choice' ? x.options.find(o => o.ok).t : x.type === 'short' ? x.answers[0] : x.seq
const only = (x, ok) => { assert.deepEqual(x.options.map(o => !!ok(o.t)), x.options.map(o => !!o.ok), '조건에 맞는 보기가 정답 하나뿐이어야 한다') }
const is = (x, v) => assert.ok(same(ev(right(x)), v), `정답 ${right(x)} ≠ 다시 계산한 값 ${v}`)
const valueOf = (x, re) => ev(x.q.match(re)[1])

const sieve = Array(400).fill(true); sieve[0] = sieve[1] = false
for (let i = 2; i < 400; i++) if (sieve[i]) for (let j = i * i; j < 400; j += i) sieve[j] = false
const divisors = n => { let c = 0; for (let d = 1; d <= n; d++) if (n % d === 0) c++; return c }
const KO = { 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9, 십: 10, 십일: 11, 십이: 12 }
const sides = q => KO[q.match(/^정?([삼사오육칠팔구십일이]+)각/)[1]]
const polygon = n => Array.from({ length: n }, (_, i) => [Math.cos(2 * Math.PI * i / n), Math.sin(2 * Math.PI * i / n)])
const angleAt = (p, a, b) => { const u = [a[0] - p[0], a[1] - p[1]], v = [b[0] - p[0], b[1] - p[1]]; return Math.acos((u[0] * v[0] + u[1] * v[1]) / Math.hypot(...u) / Math.hypot(...v)) * 180 / Math.PI }
const inner = pts => pts.map((p, i) => angleAt(p, pts.at(i - 1), pts[(i + 1) % pts.length]))
const simpson = (f, a, b) => (b - a) / 6 * (f(a) + 4 * f((a + b) / 2) + f(b))        // 삼차식까지 정확하다
const dist2 = (q, re = /\((\d+), (−?\d+)\)/) => { const m = q.match(re); return [+m[1], +m[2].replace('−', '-')] }
const xy = q => [...q.matchAll(/([xy]) = (−?\d+)/g)].map(m => +m[2].replace('−', '-'))
const sectors = (t, k) => [t, 180 - t, t, 180 - t]['abcdefgh'.indexOf(k) % 4]              // 기울기 t°인 직선과 가로 직선이 만드는 네 각
const cross3 = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
const minus = (p, q) => p.map((v, i) => v - q[i])
const triArea = (p, q, s) => Math.hypot(...cross3(minus(q, p), minus(s, p))) / 2

const arith = x => is(x, valueOf(x, /^(.+)의 값은/))
const omit = x => { const e = x.q.match(/^(.+)에서 기호/)[1]; only(x, t => sameExpr(t, e)); assert.doesNotMatch(right(x), /[×÷]/) }
const hist = x => { const f = x.fig, B = ints(x.q)[0], up = x.q.includes('이상'); let n = 0; f.freq.forEach((v, i) => { const mid = f.start + (i + 0.5) * f.width; if (up ? mid > B : mid < B) n += v }); is(x, n); assert.equal((B - f.start) % f.width, 0); assert.equal(x.q.startsWith('도수분포다각형'), f.poly === 'only') }
const linear = x => { const e = x.q.match(/^(.+)[을를] 계산하면/)[1]; only(x, t => sameExpr(t, e)) }
const oneCount = (x, re) => { const [a, b] = x.q.match(re).slice(1).map(s => ev(s)); return [a, b] }
const gcdBy = (a, b) => { let d = Math.min(a, b); while (a % d || b % d) d--; return d }
const lcmBy = (a, b) => { let m = Math.max(a, b); const k = m; while (m % a || m % b) m += k; return m }
const TWO = /두 수 (.+), (.+)의 최/, PAIR = /^(\d+)[과와] (\d+)의/

const VERIFY = {
  'prime-pick': x => only(x, t => sieve[+t]),
  'composite-pick': x => only(x, t => divisors(+t) >= 3),
  'power-write': x => { const v = valueOf(x, /^(.+)[을를] 거듭/); only(x, t => same(ev(t), v)); assert.match(right(x), /^\d+[²³⁴⁵]( × \d+[²³⁴⁵])?$/) },
  'power-value': x => { const m = x.q.match(/^(\d+)([²³⁴⁵⁶])/); let v = 1; for (let i = 0; i < SUP.indexOf(m[2]); i++) v *= +m[1]; is(x, v) },
  'factor-form': x => { only(x, t => same(ev(t), ints(x.q)[0])); const b = right(x).split(' × ').map(s => parseInt(s)); assert.ok(b.every((p, i) => sieve[p] && (!i || p > b[i - 1]))) },
  'prime-factors': x => { const n = ints(x.q)[0]; assert.equal(right(x), [...Array(n + 1).keys()].filter(d => sieve[d] && n % d === 0).join(', ')) },
  'gcd-factored': x => only(x, t => ev(t) === gcdBy(...oneCount(x, TWO))),
  'lcm-factored': x => only(x, t => ev(t) === lcmBy(...oneCount(x, TWO))),
  'gcd-num': x => is(x, gcdBy(...oneCount(x, PAIR))),
  'lcm-num': x => is(x, lcmBy(...oneCount(x, PAIR))),
  'rational-pick': x => only(x, t => !Number.isInteger(ev(t))),
  'sign-word': x => { const m = x.q.match(/때, (\D*)(\d+)( ?[℃층m원칸])/); assert.equal(right(x), `−${m[2]}${m[3]}`); assert.match(x.q, /영상.*영하|지상.*지하|해발.*해저|이익.*손해|오른쪽.*왼쪽/) },
  'abs-max': x => { const m = Math.max(...x.options.map(o => Math.abs(ev(o.t)))); only(x, t => Math.abs(ev(t)) === m) },
  'number-order': x => { const v = x.seq.map(t => ev(t)); assert.ok(v.every((n, i) => !i || n > v[i - 1])); assert.deepEqual(x.q.replace(/[을를] 작은.*/, '').split(', ').sort(), [...x.seq].sort()) },
  'int-add': arith, 'frac-add': arith, 'int-sub': arith, 'sub-chain': arith, 'int-mul': arith, 'neg-power': arith, 'int-div': arith, 'mixed-calc': arith,
  'omit-mul': omit, 'omit-div': omit,
  'expr-word': x => { const unit = 370; let cost = 0; const [, n] = x.q.match(/(\d+)(?:자루|권|개|장)[와과를]/); for (let i = 0; i < +n; i++) cost += unit; const m = x.q.match(/(\d+)원짜리/), back = x.q.match(/(\d+)원을 냈어요/); const v = m ? cost + +m[1] : +back[1] - cost; only(x, t => same(ev(t, { x: unit, a: unit }), v)) },
  'substitute': x => { const m = x.q.match(/^x = (−\d+)일 때, (.+)의 값/); is(x, ev(m[2], { x: ev(m[1]) })) },
  'substitute-square': x => { const m = x.q.match(/^x = (−\d+)일 때, (.+)의 값/); is(x, ev(m[2], { x: ev(m[1]) })) },
  'coef-pick': x => { const e = x.q.match(/^일차식 (.+?)에서 x/)[1]; is(x, ev(e, { x: 1 }) - ev(e, { x: 0 })) },
  'linear-scale': linear, 'linear-add': linear, 'linear-sub': linear,
  'solution-pick': x => only(x, t => holds(t, { x: xy(x.q)[0] })),
  'identity-pick': x => only(x, t => PTS.every(p => holds(t, p))),
  'eq-property': x => {
    const [l, r] = x.q.match(/^등식 (.+?)[을를] x = /)[1].split(' = '), op = (t, v) => { const n = ints(t)[0]; return /빼요/.test(t) ? v - n : /더해요/.test(t) ? v + n : /곱해요/.test(t) ? v * n : v / n }
    only(x, t => !t.includes('왼쪽') && PTS.every(p => same(op(t, ev(l, p)), p.x)))
    const v = op(right(x), ev(r)); assert.ok(x.calc.endsWith(`→ x = ${v}`)); assert.ok(holds(`${l} = ${r}`, { x: v })); assert.equal(x.options.filter(o => o.t.startsWith('왼쪽')).length, 1)
  },
  'transpose': x => { const v = root(x.q.match(/^방정식 (.+)에서/)[1]); only(x, t => same(root(t), v)) },
  'solve-linear': x => { const e = x.q.match(/^일차방정식 (.+)[을를] 풀면/)[1]; assert.ok(holds(e, { x: ev(right(x)) })); assert.ok(!holds(e, { x: ev(right(x)) + 1 })) },
  'solve-order': x => { assert.ok(x.q.includes(x.seq[0])); const v = ev(x.seq.at(-1).replace('x = ', '')); x.seq.forEach(e => { assert.ok(holds(e, { x: v })); assert.ok(!holds(e, { x: v + 1 })) }); const n = e => (e.match(/x/g) || []).length; assert.deepEqual(x.seq.map(n), [2, 2, 1, 1]); assert.ok(/x.*=.*x/.test(x.seq[0]) && !/=.*x/.test(x.seq[1])) },
  'word-number': x => { const [k, b, c] = ints(x.q), v = ev(right(x)) * k; assert.equal(x.q.includes('뺐더니') ? v - b : v + b, c) },
  'word-buy': x => { const [p, q, T] = ints(x.q); let n = 0, t = q; while (t < T) { t += p; n++ } assert.equal(t, T); is(x, n) },
  'quadrant': x => { const [a, b] = ints(x.q), d = (Math.atan2(b, a) * 180 / Math.PI + 360) % 360; assert.equal(right(x), `제${Math.ceil(d / 90)}사분면`) },
  'coord-read': x => { const p = x.fig.points[0]; assert.deepEqual(ints(right(x)), [p.x, p.y]); assert.ok(x.q.includes(`점 ${p.l}의`)) },
  'graph-rest': x => { const p = x.fig.lines[0].pts, flat = p.slice(1).filter((q, i) => q[1] === p[i][1]).map(q => q[0] - p[p.indexOf(q) - 1][0]); assert.equal(flat.length, 1); is(x, flat[0]); assert.ok(p.every(q => q[0] <= x.fig.x[1] && q[1] <= x.fig.y[1])) },
  'prop-value': x => { const [a, b, c] = xy(x.q); assert.equal(ev(right(x)) * a, b * c) },
  'prop-graph': x => { const [a, b] = dist2(x.q); only(x, t => same(ev(t.slice(4), { x: a }), b) && same(ev(t.slice(4), { x: 0 }), 0)); assert.deepEqual([x.fig.points[0].x, x.fig.points[0].y], [a, b]); assert.ok(Math.abs(x.fig.lines[0].a * a - b) < 1e-3) },
  'inv-value': x => { const [a, b, c] = xy(x.q); assert.equal(ev(right(x)) * c, a * b) },
  'inv-form': x => { const [a, b] = xy(x.q); only(x, t => [1, 2.5, -4].every(v => same(v * ev(t.slice(4), { x: v }), a * b))) },
  'midpoint': x => { const [, X, g, Y] = x.q.match(/선분 (..)의 길이가 (\d+) cm일 때, 선분 (..)의/), at = { [x.fig.points[0]]: 0, [x.fig.points[1]]: 1, [x.fig.points[2]]: 2 }, len = s => at[s[1]] - at[s[0]]; is(x, g / len(X) * len(Y)) },
  'cross-angle': x => { const m = x.q.match(/∠a의 크기가 (\d+)°.*∠(.)의/); is(x, sectors(+m[1], m[2])) },
  'parallel-angle': x => { const m = x.q.match(/∠(.)의 크기가 (\d+)°.*∠(.)의/); is(x, sectors(sectors(+m[2], m[1]), m[3])) },
  'skew-edge': x => {
    const V = {}; [...'ABCD'].forEach((c, i) => { const p = [[0, 0], [3, 0], [3, 2], [0, 2]][i]; V[c] = [...p, 4]; V['EFGH'[i]] = [...p, 0] })
    const d = e => minus(V[e[1]], V[e[0]]), e = x.q.match(/모서리 (..)[과와] 꼬인/)[1]
    only(x, t => { const f = t.slice(-2), n = cross3(d(e), d(f)); return n.reduce((s, v, i) => s + v * (V[f[0]][i] - V[e[0]][i]), 0) !== 0 })
  },
  'triangle-sides': x => only(x, t => { const [a, b, c] = ints(t); return a + b > c && b + c > a && c + a > b }),
  'congruence': x => {
    const S = [...x.q.matchAll(/([A-C]{2}) = ([D-F]{2}) = (\d+) cm/g)].map(m => [m[1], +m[3], m[2]]), A = [...x.q.matchAll(/∠([A-C]) = ∠([D-F]) = (\d+)°/g)].map(m => [m[1], +m[3], m[2]])
    for (const [p, , q] of [...S, ...A]) assert.equal([...p].map(c => 'DEF'['ABC'.indexOf(c)]).join(''), q)
    let v = '합동인지 알 수 없어요'
    if (S.length === 3) { v = 'SSS 합동이에요'; const [a, b, c] = S.map(s => s[1]); assert.ok(a + b > c && b + c > a && c + a > b) }
    if (S.length === 2 && S.every(s => s[0].includes(A[0][0]))) v = 'SAS 합동이에요'
    else if (S.length === 2) { const adj = S.find(s => s[0].includes(A[0][0]))[1], opp = S.find(s => !s[0].includes(A[0][0]))[1]; assert.ok(adj * Math.sin(A[0][1] * Math.PI / 180) < opp && opp < adj, '삼각형이 정말 두 개 생겨야 한다') }
    if (S.length === 1) { assert.equal(A.map(a => a[0]).sort().join(''), S[0][0]); assert.ok(A[0][1] + A[1][1] < 180); v = 'ASA 합동이에요' }
    if (!S.length) assert.equal(A.reduce((s, a) => s + a[1], 0), 180)
    assert.equal(right(x), v)
  },
  'diagonals': x => { const n = sides(x.q); let c = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (j - i !== 1 && j - i !== n - 1) c++; is(x, c) },
  'tri-exterior': x => { const a = inner(x.fig.pts), [A, B] = ints(x.q); assert.ok(Math.abs(a[0] - A) < 0.3 && Math.abs(a[1] - B) < 0.3); assert.ok(Math.abs(180 - a[2] - ev(right(x))) < 0.5) },
  'poly-angle-sum': x => is(x, Math.round(inner(polygon(sides(x.q))).reduce((s, v) => s + v, 0) * 1e6) / 1e6),
  'regular-interior': x => is(x, inner(polygon(sides(x.q)))[0]),
  'arc-ratio': x => { const [p, l, q] = ints(x.q); assert.equal(ev(right(x)) * p, l * q) },
  'arc-length': x => { const [R, d] = ints(x.q); is(x, R * d * Math.PI / 180); assert.equal(x.fig.deg, d) },
  'sector-area': x => { const [R, d] = ints(x.q); is(x, simpson(t => t * d * Math.PI / 180, 0, R)); assert.equal(x.fig.deg, d) },
  'polyhedron-count': x => {
    const n = sides(x.q), one = /각뿔의/.test(x.q), V = [], E = [], F = [], k = [...Array(n).keys()]
    k.forEach(i => { V.push('b' + i); E.push(`b${i}b${(i + 1) % n}`); F.push('side' + i) }); F.push('base')
    if (one) { V.push('top'); k.forEach(i => E.push('top' + i)) } else { k.forEach(i => { V.push('t' + i); E.push('t' + i, 'v' + i) }); F.push('lid') }
    assert.equal(V.length - E.length + F.length, 2)
    is(x, (/의 면은/.test(x.q) ? F : /모서리는/.test(x.q) ? E : V).length)
  },
  'revolution': x => {
    const T = [[/^직사각형을/, '원기둥'], [/^직각삼각형을/, '원뿔'], [/^반원을/, '구'], [/^사다리꼴을/, '원뿔대'], [/수직인 평면/, '원'], [/^원기둥을/, '직사각형'], [/^원뿔을/, '이등변삼각형'], [/^원뿔대를/, '사다리꼴'], [/^구를/, '원']]
    assert.equal(right(x), T.find(([re]) => re.test(x.q))[1])
  },
  'prism-volume': x => { const [a, b, h] = ints(x.q); is(x, simpson(t => a * (1 - t / b) * h, 0, b)) },
  'cylinder-volume': x => { const [R, h] = ints(x.q); is(x, simpson(t => 2 * Math.PI * t * h, 0, R)) },
  'cuboid-surface': x => { const [a, b, h] = ints(x.q); is(x, [[a, b], [b, h], [a, h]].reduce((s, [p, q]) => s + p * q + p * q, 0)) },
  'cone-volume': x => { const [R, h] = ints(x.q); is(x, simpson(t => Math.PI * (R * t / h) ** 2, 0, h)) },
  'pyramid-surface': x => { const [a, l] = ints(x.q), H = Math.sqrt(l * l - a * a / 4), B = [[0, 0, 0], [a, 0, 0], [a, a, 0], [0, a, 0]], top = [a / 2, a / 2, H]; is(x, B.reduce((s, p, i) => s + triArea(p, B[(i + 1) % 4], top), triArea(B[0], B[1], B[2]) + triArea(B[0], B[2], B[3]))) },
  'sphere-surface': x => { const n = ints(x.q)[0], R = x.q.startsWith('지름') ? n / 2 : n; is(x, simpson(() => 2 * Math.PI * R, -R, R)) },   // 높이마다 띠의 넓이가 같다
  'sphere-volume': x => { const R = ints(x.q)[0]; is(x, simpson(t => Math.PI * (R * R - t * t), -R, R)) },
  'mean': x => { const d = ints(x.q).slice(1); assert.equal(d.length, 5); assert.equal(d.reduce((s, v) => s + v - ev(right(x)), 0), 0) },
  'median': x => { let d = ints(x.q); while (d.length > 2) { d.splice(d.indexOf(Math.max(...d)), 1); d.splice(d.indexOf(Math.min(...d)), 1) } is(x, (Math.max(...d) + Math.min(...d)) / 2) },
  'mode': x => { const d = ints(x.q).slice(1), c = n => d.filter(v => v === n).length; assert.equal(d.length, ints(x.q)[0]); only(x, t => d.every(v => v === +t || c(v) < c(+t))) },
  'stem-count': x => { const cut = ints(x.q)[0]; let n = 0; for (const [s, l] of x.fig.rows) for (const f of l) if (+`${s}${f}` >= cut) n++; is(x, n) },
  'freq-missing': x => { const c = x.fig.rows.map(r => r[1]), t = +c.pop(); assert.equal(c.filter(v => v === 'A').length, 1); assert.equal(c.reduce((s, v) => s + (v === 'A' ? ev(right(x)) : +v), 0), t); assert.equal(ints(x.q)[0], t) },
  'hist-count': hist, 'freq-polygon-count': hist,
  'rel-freq': x => { const [n, f] = ints(x.q); assert.ok(same(ev(right(x)) * n, f)) },
  'rel-to-count': x => { const n = ints(x.q)[0], p = +x.q.match(/상대도수가 ([\d.]+)[이예]/)[1].replace(/\.$/, ''); assert.ok(same(ev(right(x)) / n, p)); assert.ok(Number.isInteger(ev(right(x)))) },
  'survey-read': x => {
    const c = Object.fromEntries(x.fig.rows.map(([k, v]) => [k, +v])), total = Object.values(c).reduce((s, v) => s + v, 0); assert.equal(ints(x.q)[0], total)
    only(x, t => { const m = t.match(/^(.+)[을를] 고른 학생이 (.+)보다 (\d+)명/); if (m) { assert.ok(m[1] in c && m[2] in c); return c[m[1]] - c[m[2]] === +m[3] } return c[t.match(/^(.+)[을를] 고른/)[1]] > total / 2 })
  },
  'survey-order': x => assert.deepEqual(x.seq.map(t => [/문제를 정해요/, /자료를 모아요/, /정리해요/, /답을 말해요/].findIndex(re => re.test(t))), [0, 1, 2, 3]),
}

test('43개 주제가 모두 덮이고 id가 겹치지 않는다', () => {
  for (const t of TOPICS) assert.ok(gensFor(t).length >= 1, t)
  assert.equal(new Set(GENS.map(g => g.id)).size, GENS.length)
  for (const g of GENS) {
    assert.ok(g.topics.length && g.topics.every(t => TOPICS.includes(t)), g.id)
    assert.ok(g.key && ['basic', 'core', 'adv'].includes(g.level) && [2, 3, 4].includes(g.stage), g.id)
  }
  assert.throws(() => makeFrom('없는-것', 1))
})

test('문항의 모양이 규격과 맞다', () => each(x => {
  const str = (v, k, n = 1) => assert.ok(typeof v === 'string' && v.trim().length >= n, k)
  for (const k of ['q', 'eq', 'basis', 'explain']) str(x[k], k, 5)
  str(x.calc, 'calc'); assert.equal(x.value, x.type === 'order' ? x.seq.join(' → ') : right(x))
  assert.ok(x.hints.length >= 2 && x.hints.length <= 3); x.hints.forEach(h => str(h, 'hint', 5))
  if (x.type === 'choice') {
    assert.equal(x.options.length, 4); assert.equal(x.options.filter(o => o.ok).length, 1); assert.ok(x.options[0].ok)
    x.options.forEach(o => { str(o.t, '보기'); if (!o.ok) str(o.fb, 'fb', 5) })
    const L = x.options.map(o => o.t.length); assert.ok(L[0] <= 12 || L[0] <= Math.max(...L.slice(1)) * 1.35, '정답만 길다')
  } else if (x.type === 'short') {
    str(x.answers[0], '답'); assert.ok(x.answers[0].length <= 20); str(x.fb, 'fb', 5); assert.ok(x.near.length >= 2)
    x.near.forEach(o => { str(o.t, 'near'); str(o.fb, 'near.fb', 5); assert.ok(!x.answers.includes(o.t)) })
  } else if (x.type === 'order') { assert.ok(x.seq.length >= 3 && x.seq.length <= 5); assert.equal(new Set(x.seq).size, x.seq.length); str(x.fb, 'fb', 5) }
  else assert.fail(x.type)
  for (const k of ['id', 'goal', 'c']) assert.ok(!(k in x), k)
  if ('fig' in x) { assert.ok(FIGS.includes(x.fig.type)); str(x.fig.alt, 'alt', 5) }
}))

test('정답을 다른 방법으로 다시 계산해도 같다', () => {
  assert.deepEqual(Object.keys(VERIFY).sort(), GENS.map(g => g.id).sort())
  each((x, g) => VERIFY[g.id](x))
})

test('정답 자리에 틀린 답을 넣으면 검산이 잡아낸다', () => {
  for (const g of GENS) for (const x of items[g.id].slice(0, 30)) {
    const bad = x.type === 'choice' ? x.options.slice(1).map(w => ({ ...x, options: x.options.map(o => ({ ...o, ok: o === w })) }))
      : x.type === 'short' ? x.near.map(o => ({ ...x, answers: [o.t] })) : [{ ...x, seq: [x.seq[1], x.seq[0], ...x.seq.slice(2)] }]
    for (const y of bad) assert.throws(() => VERIFY[g.id](y), undefined, `${g.id}: ${JSON.stringify(right(y))}`)
  }
})

test('보기와 예상 오답의 값이 모두 다르다', () => each(x => {
  const L = x.type === 'choice' ? x.options.map(o => o.t) : x.type === 'short' ? [x.answers[0], ...x.near.map(o => o.t)] : x.seq
  for (let i = 0; i < L.length; i++) for (let j = 0; j < i; j++) {
    assert.notEqual(L[i].replace(/\s/g, ''), L[j].replace(/\s/g, ''))
    const [p, q] = [L[i], L[j]].map(t => strip(t.replace(/^y = /, '')))
    if (compile(p) && compile(q)) assert.ok(!sameExpr(p, q), `${L[i]} = ${L[j]}`)
  }
}))

test('힌트와 오답 피드백에 정답이 그대로 나오지 않는다', () => {
  const flat = s => s.normalize('NFKC').replace(/[\s.,?!'"‘’“”·]/g, '').toLowerCase()
  const has = (a, t) => {
    if (flat(a).length > 1) return flat(t).includes(flat(a))
    const words = t.split(/[^\d.−가-힣A-Za-z]+/).map(w => w.replace(/\.$/, ''))
    return words.some(w => /\d/.test(a) ? new RegExp(`^${a}(?![\\d.])`).test(w) : new RegExp(`^${a}(은|는|이|가|을|를|과|와|의|으로|로|예요|이에요)?$`).test(w))
  }
  assert.ok(has('3', '3은 소수예요.') && has('3', '1과 3이에요.') && !has('3', '−3과 13, 0.3') && has('원', '원은 둥글어요.') && !has('원', '원뿔이에요.'))
  each(x => {
    const a = x.type === 'order' ? x.seq.join(' ') : right(x)
    for (const t of [...x.hints, x.fb, ...(x.options || x.near || []).map(o => o.fb)]) if (t) assert.ok(!has(a, t), `“${a}” ← ${t}`)
  })
})

test('같은 seed는 같은 결과, 다른 seed는 여러 가지 결과를 낸다', () => {
  for (const g of GENS) {
    for (const s of [0, 7, '학생-12', 'm01/3']) assert.deepEqual(makeFrom(g.id, s), makeFrom(g.id, s))
    assert.deepEqual(g.make(rng('가')), g.make(rng('가')))
    assert.ok(new Set(items[g.id].map(x => JSON.stringify(x))).size >= 6, g.id)
  }
  const a = rng('x'), b = rng('x'); for (let i = 0; i < 50; i++) { const v = a(); assert.equal(v, b()); assert.ok(v >= 0 && v < 1) }
})

test('표기와 조사가 바르다', () => {
  assert.equal(josa('3~은 4~은 {2/3}~이 2³~을 (−7)~으로 6~으로 5 cm~이에요 10~이에요 M~과 x~과'), '3은 4는 {2/3}가 2³을 (−7)로 6으로 5 cm예요 10이에요 M과 x와')
  const read = { 0: 1, 1: 1, 2: 0, 3: 1, 4: 0, 5: 0, 6: 1, 7: 1, 8: 1, 9: 0 }
  each(x => {
    const all = []; (function walk(v) { if (typeof v === 'string') all.push(v); else if (v && typeof v === 'object') Object.values(v).forEach(walk) })(x)
    for (const t of all) {
      assert.doesNotMatch(t, /~|undefined|NaN|null|Infinity|—|<\/?[a-z]+>|함수|추후|\.\d{7}/, t)
      assert.doesNotMatch(t, /(^|[\s(=×÷+,“‘:{])-\d/, `하이픈 음수: ${t}`)
      assert.doesNotMatch(t, /(^|[^\d.])0\d|\+ −|− −|\+ \+/, t)
      for (const [, d, j] of t.matchAll(/(\d)\)?(은|는|이에요|예요|이|가|을|를|과|와)(?=[\s,.]|$)/g)) assert.equal(['은', '이에요', '이', '을', '과'].includes(j) ? 1 : 0, read[d], `조사: ${t}`)
      for (const [, n, j] of t.matchAll(/\{[^{}/]*?(\d)\/\d+\}\)?(은|는|이에요|예요|이|가|을|를|과|와|으로|로)(?=[\s,.]|$)/g)) if (j !== '로') assert.equal(['은', '이에요', '이', '을', '과', '으로'].includes(j) ? 1 : 0, read[n], `조사: ${t}`)
      for (const [, d, j] of t.matchAll(/(\d)\)?(으로|로)(?=[\s,.]|$)/g)) assert.equal(j, '036'.includes(d) ? '으로' : '로', `조사: ${t}`)
      for (const [, c, j] of t.matchAll(/(?!그을|모을)([가-힣])(을|를|이에요|예요)(?=[\s,.]|$)/g)) assert.equal((c.charCodeAt(0) - 0xAC00) % 28 > 0, ['을', '이에요'].includes(j), `조사: ${c}${j} ← ${t}`)
    }
  })
})

test('쉬운 말로 바꾼 문제에도 문제의 수가 빠짐없이 들어 있다', () => each((x, g) => {
  const q = ['mean', 'mode'].includes(g.id) ? x.q.replace(/^학생 \d+명/, '') : x.q      // 자료의 개수는 늘어놓은 수에서 보인다
  const have = ints(x.eq); for (const n of ints(q)) assert.ok(have.includes(n), `${n}이(가) eq에 없음`)
}))
