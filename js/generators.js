// 숫자가 바뀌는 수학 문항 생성기. 정답은 언제나 계산으로 나온다. 화면(DOM)에 의존하지 않는다.
// 문장 속 ‘~은 ~이 ~을 ~과 ~으로 ~이에요’는 앞말에 맞는 조사로 바뀐다(3은, 4는).

/* ── 난수 ── */
export function rng(seed) {
  let h = 2166136261
  for (const c of String(seed)) h = Math.imul(h ^ c.codePointAt(0), 16777619)
  h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); h ^= h >>> 16
  return () => {
    h = h + 0x6D2B79F5 | 0
    let t = Math.imul(h ^ h >>> 15, 1 | h)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}
const int = (r, a, b) => a + Math.floor(r() * (b - a + 1))
const pick = (r, a) => a[Math.floor(r() * a.length)]
const shuffle = (r, a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = int(r, 0, i);[b[i], b[j]] = [b[j], b[i]] } return b }
const sign = r => r() < 0.5 ? -1 : 1

/* ── 수와 식의 표기 ── */
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const isSup = c => !!c && SUP.includes(c)
const sup = n => [...String(n)].map(d => SUP[d]).join('')
const num = n => n < 0 ? '−' + -n : String(n)
const P = n => n < 0 ? `(−${-n})` : `(+${n})`
const par = n => n < 0 ? `(−${-n})` : String(n)        // 음수만 괄호
const gcd = (a, b) => b ? gcd(b, a % b) : Math.abs(a)
const lcm = (a, b) => a * b / gcd(a, b)
const fr = (n, d, t = '') => {                          // 약분한 분수. t는 뒤에 붙는 문자(π, x)
  if (d < 0) { n = -n; d = -d }
  const g = gcd(n, d); n /= g; d /= g
  const s = n < 0 ? '−' : '', a = Math.abs(n)
  if (n === 0) return '0'
  return d === 1 ? s + (t && a === 1 ? '' : a) + t : `${s}{${a}/${d}}${t}`
}
const pi = (n, d = 1) => fr(n, d, 'π')
const plus = (n, t = '') => `${n < 0 ? '−' : '+'} ${t && Math.abs(n) === 1 ? '' : Math.abs(n)}${t}`   // 뒤에 이어 쓰는 항
const lin = (a, b, v = 'x') => a === 0 ? num(b) : fr(a, 1, v) + (b ? ' ' + plus(b) : '')
const primes = n => { const f = []; for (let p = 2; n > 1; p++) { let e = 0; while (n % p === 0) { n /= p; e++ } if (e) f.push([p, e]) } return f }
const fac = f => f.filter(x => x[1]).map(([p, e]) => p + (e > 1 ? sup(e) : '')).join(' × ')
const mul = f => f.reduce((s, [p, e]) => s * p ** e, 1)
const spread = f => f.flatMap(([p, e]) => Array(e).fill(p)).join(' × ')
const sum = a => a.reduce((s, x) => s + x, 0)
const asc = a => [...a].sort((x, y) => x - y)
const dec = n => String(Math.round(n * 1e6) / 1e6)

/* ── 조사 ── */
const FINAL = { 0: 1, 1: 'ㄹ', 2: 0, 3: 1, 4: 0, 5: 0, 6: 1, 7: 'ㄹ', 8: 'ㄹ', 9: 0, l: 'ㄹ', L: 'ㄹ', m: 1, M: 1, n: 1, N: 1, r: 'ㄹ', R: 'ㄹ' }
function final(word) {                                  // 읽었을 때 마지막 소리의 받침: 0 없음, 1 있음, 'ㄹ'
  let w = word.replace(/[\s)’”'"]+$/, '')
  if (/[\d}π] ?(cm|m)[²³]?$/.test(w)) return 0          // …미터
  const f = w.match(/\{([^{}/]+)\/[^{}]+\}$/); if (f) w = f[1]        // 분수는 분자를 마지막에 읽는다
  const c = w.at(-1) || ''
  if (isSup(c)) return 1                                // …제곱
  if (c >= '가' && c <= '힣') { const k = (c.charCodeAt(0) - 0xAC00) % 28; return k === 8 ? 'ㄹ' : k ? 1 : 0 }
  return FINAL[c] ?? 0
}
const PAIR = { 은: '는', 이: '가', 을: '를', 과: '와', 으로: '로', 이에요: '예요' }
export const josa = s => s.replace(/([^~]*)~(이에요|으로|은|이|을|과)/g, (_, w, j) => {
  const t = final(w); return w + (t && !(j === '으로' && t === 'ㄹ') ? j : PAIR[j])
})

/* ── 보기 값 비교: 식이면 계산해서, 아니면 글자로 ── */
const AT = { x: 1.7320508, y: 2.2360679, a: 1.259921, b: 3.3166247, 'π': Math.PI }
export function valueKey(text) {
  const s = text.replace(/^y = /, '').replace(/ ?(cm[²³]?|m|℃|°|층|칸|원)$/, '').replace(/\s/g, '')
  let i = 0
  const fail = () => { throw 0 }
  const expr = () => {
    let v = 0, g = 1
    if (s[i] === '−' || s[i] === '+') g = s[i++] === '−' ? -1 : 1
    for (; ;) { v += g * term(); if (s[i] === '+') g = 1; else if (s[i] === '−') g = -1; else return v; i++ }
  }
  const term = () => { let v = factor(); while (i < s.length && !'+−)}/'.includes(s[i])) { if (s[i] === '÷') { i++; v /= factor() } else { if (s[i] === '×') i++; v *= factor() } } return v }
  const factor = () => { const v = atom(); let e = ''; while (isSup(s[i])) e += SUP.indexOf(s[i++]); return e ? v ** e : v }
  const atom = () => {
    const c = s[i]
    if (c === '(') { i++; const v = expr(); return s[i++] === ')' ? v : fail() }
    if (c === '{') { i++; const n = expr(); if (s[i++] !== '/') fail(); const d = expr(); return s[i++] === '}' ? n / d : fail() }
    const m = s.slice(i).match(/^\d+(\.\d+)?/); if (m) { i += m[0].length; return +m[0] }
    if (c in AT) { i++; return AT[c] }
    return fail()
  }
  try { const v = expr(); if (i < s.length) fail(); return 'v' + (Math.abs(v) < 1e-9 ? 0 : v).toPrecision(9) } catch { return 't' + text.replace(/\s/g, '') }
}

/* ── 힌트와 피드백에 정답이 새는지 ── */
const squash = s => String(s).normalize('NFKC').replace(/[\s.,?!'"‘’“”·]/g, '').toLowerCase()
export function leaks(answer, text) {
  const a = squash(answer)
  if (a.length > 1) return squash(text).includes(a)
  if (/\d/.test(a)) return new RegExp(`(?<![\\d.−])${a}(?![\\d.])`).test(text)
  return new RegExp(`(?<![가-힣A-Za-z])${a}(?=$|[^가-힣A-Za-z]|(은|는|이|가|을|를|과|와|의|으로|로|예요|이에요)(?![가-힣]))`).test(text)
}

/* ── 문항 조립 ── */
// wrongs·near: [글, 피드백] 후보 목록. 흔한 오개념부터 적고, 값이 겹치는 후보는 건너뛴다.
const distinct = (first, list, need, max) => {
  const seen = new Set([valueKey(first)]), out = []
  for (const [t, fb] of list) { const k = valueKey(t); if (out.length < max && !seen.has(k)) { seen.add(k); out.push({ t, fb }) } }
  return out.length >= need ? out : null
}
const choice = ({ right, wrongs, ...o }) => {
  const w = distinct(right, wrongs, 3, 3)
  return w && { type: 'choice', ...o, options: [{ t: right, ok: true }, ...w], value: o.value ?? right }
}
const short = ({ ans, near, also = [], ...o }) => {
  const n = distinct(ans, near, 2, 3)
  return n && { type: 'short', ...o, answers: [ans, ...also], near: n, value: o.value ?? ans }
}
const order = ({ seq, ...o }) => ({ type: 'order', ...o, seq, value: seq.join(' → ') })

const deep = x => typeof x === 'string' ? josa(x) : Array.isArray(x) ? x.map(deep) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, deep(v)])) : x
const answerOf = x => x.type === 'choice' ? x.options[0].t : x.type === 'short' ? x.answers[0] : x.seq.join(' ')
const clean = x => ![...x.hints, x.fb, ...(x.options || x.near || []).map(o => o.fb)].some(t => t && leaks(answerOf(x), t))

export const GENS = []
const gen = (id, topic, key, level, stage, raw) => GENS.push({
  id, topics: [topic], key, level, stage,                // key는 지도안(content)의 개념 이름과 같다
  make(r) {                                             // 조건에 맞지 않으면(값이 겹침, 정답이 샘) 다시 뽑는다
    for (let n = 0; n < 500; n++) { const x = raw(r); if (x) { const y = deep(x); if (clean(y)) return y } }
    throw new Error(`${id}: 조건에 맞는 문항을 만들지 못함`)
  },
})
export const gensFor = topicId => GENS.filter(g => g.topics.includes(topicId))
export function makeFrom(genId, seed) {
  const g = GENS.find(x => x.id === genId)
  if (!g) throw new Error(`없는 생성기: ${genId}`)
  return g.make(rng(`${genId}:${seed}`))
}

/* ════════ Ⅰ. 수와 연산 ════════ */
const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47]
const ODD_COMP = [9, 15, 21, 25, 27, 33, 35, 39, 49, 51, 57]

gen('prime-pick', 'm01', '소수', 'basic', 2, r => {
  const p = pick(r, PRIMES), c = pick(r, ODD_COMP), e = 2 * int(r, 2, 20)
  const why = n => `${n}~은 ${primes(n)[0][0]}~으로도 나누어떨어져요. 약수가 3개 이상이에요.`
  return choice({
    q: '다음 중 소수는 무엇일까요?', eq: '약수가 2개뿐인 수를 소수라고 해요. 소수는 어느 것일까요?',
    right: String(p), wrongs: [[String(c), why(c)], ['1', '1의 약수는 1 하나뿐이에요. 소수는 약수가 몇 개인지 다시 봐요.'], [String(e), why(e)]],
    basis: `${p}의 약수는 1과 ${p}뿐이므로 소수이다. 1은 소수도 합성수도 아니다.`, explain: `${p}의 약수는 1과 ${p}, 두 개뿐이에요. 그래서 소수예요.`,
    hints: ['수마다 약수를 적어 봐요.', '1과 자기 자신 말고 다른 약수가 있으면 소수가 아니에요.'], calc: `${p} = 1 × ${p}`,
  })
})

gen('composite-pick', 'm01', '합성수', 'basic', 2, r => {
  const c = pick(r, ODD_COMP), [p, q] = shuffle(r, PRIMES.slice(3)), d = primes(c)[0][0]
  const fb = n => `${n}의 약수는 1과 ${n}뿐이에요. 약수가 더 많은 수를 찾아봐요.`
  return choice({
    q: '다음 중 합성수는 무엇일까요?', eq: '약수가 3개 이상인 수를 합성수라고 해요. 합성수는 어느 것일까요?',
    right: String(c), wrongs: [[String(p), fb(p)], ['1', '1은 약수가 하나뿐이에요. 소수도 합성수도 아니에요.'], [String(q), fb(q)]],
    basis: `${c}~은 ${d}~으로 나누어떨어져 약수가 3개 이상이므로 합성수이다.`, explain: `${c} = ${d} × ${c / d}~이에요. 1과 자기 자신 말고 다른 약수가 있어요.`,
    hints: ['3, 5, 7로 나누어떨어지는지 차례로 살펴봐요.', '홀수라고 모두 소수인 것은 아니에요.'], calc: `${c} = ${d} × ${c / d}`,
  })
})

gen('power-write', 'm02', '거듭제곱', 'basic', 2, r => {
  if (r() < 0.4) {                                      // 밑이 두 가지인 곱
    const [a, b] = asc(shuffle(r, [2, 3, 5, 7]).slice(0, 2)), m = int(r, 2, 4), n = int(r, 2, 3), e = `${Array(m).fill(a).join(' × ')} × ${Array(n).fill(b).join(' × ')}`, F = (i, j) => `${a}${sup(i)} × ${b}${sup(j)}`
    return m !== n && choice({
      q: `${e}~을 거듭제곱으로 나타내면 무엇일까요?`, eq: `${e}에는 두 가지 수가 여러 번 곱해져 있어요. 짧게 쓰면 어느 것일까요?`,
      right: F(m, n), wrongs: [[F(n, m), `지수의 자리가 바뀌었어요. ${a}~과 ${b}~을 따로 세어 봐요.`], [`${a * b}${sup(m + n)}`, '밑이 다른 수는 하나의 거듭제곱으로 묶을 수 없어요. 따로 써요.'], [`${a * m} × ${b * n}`, '밑과 지수를 곱했어요. 곱한 횟수는 오른쪽 위에 작게 써요.']],
      basis: `${a}~을 ${m}번, ${b}~을 ${n}번 곱했으므로 ${F(m, n)}이다.`, explain: `${a}~을 ${m}번, ${b}~을 ${n}번 곱했어요. 같은 수끼리 모아 거듭제곱으로 써요.`,
      hints: ['같은 수끼리 모아 봐요.', '수마다 곱한 횟수를 따로 세어 오른쪽 위에 작게 써요.'], calc: `${e} = ${F(m, n)} = ${a ** m * b ** n}`,
    })
  }
  const a = pick(r, [2, 3, 5, 6, 7]), n = int(r, 3, 5), e = Array(n).fill(a).join(' × ')
  return choice({
    q: `${e}~을 거듭제곱으로 나타내면 무엇일까요?`, eq: `${e}~은 같은 수를 여러 번 곱한 식이에요. 짧게 쓰면 어느 것일까요?`,
    right: a + sup(n), wrongs: [[`${a} × ${n}`, '곱한 횟수를 그대로 곱하면 다른 수가 돼요. 횟수는 오른쪽 위에 작게 써요.'], [n + sup(a), '밑과 지수가 바뀌었어요. 여러 번 곱한 수를 크게 써요.'], [a + sup(n - 1), '곱한 횟수를 하나씩 짚으며 다시 세어 봐요.'], [a + sup(n + 1), '곱한 횟수를 하나씩 짚으며 다시 세어 봐요.']],
    basis: `${a}~을 ${n}번 곱했으므로 밑은 ${a}, 지수는 ${n}이다.`, explain: `${a}~을 ${n}번 곱했어요. 곱한 횟수 ${n}~을 오른쪽 위에 작게 써요.`,
    hints: ['여러 번 곱한 수가 밑이에요.', '곱한 횟수를 세어 오른쪽 위에 작게 써요.'], calc: `${e} = ${a}${sup(n)} = ${a ** n}`,
  })
})

gen('power-value', 'm02', '거듭제곱', 'core', 2, r => {
  const [a, n] = pick(r, [[2, 3], [2, 4], [2, 5], [2, 6], [3, 2], [3, 3], [3, 4], [4, 2], [4, 3], [5, 2], [5, 3], [6, 2], [7, 2], [8, 2], [9, 2], [10, 2], [10, 3]]), v = a ** n, e = Array(n).fill(a).join(' × ')
  return short({
    q: `${a}${sup(n)}의 값은 얼마일까요?`, eq: `${a}${sup(n)}~을 계산해요. 얼마일까요?`, ans: String(v),
    near: [[String(a * n), '밑과 지수를 곱했어요. 지수는 밑을 몇 번 곱하는지 알려 주는 수예요.'], [String(a + n), '밑과 지수를 더했어요. 밑을 지수만큼 여러 번 곱해요.'], [String(a ** (n - 1)), '한 번 덜 곱했어요. 곱한 횟수를 다시 세어 봐요.'], [String(a ** (n + 1)), '한 번 더 곱했어요. 곱한 횟수를 다시 세어 봐요.']],
    fb: '밑을 지수만큼 줄지어 쓰고 앞에서부터 차례로 곱해 봐요.',
    basis: `${a}${sup(n)} = ${e} = ${v}이다.`, explain: `${a}~을 ${n}번 곱해요. ${e} = ${v}~이에요.`, hints: [`${a}~을 몇 번 곱하라는 뜻인지 지수를 봐요.`, `${e}~을 차례로 계산해요.`], calc: `${a}${sup(n)} = ${e} = ${v}`,
  })
})

const facNumber = (r, max = 180) => { for (; ;) { const ps = asc([2, ...shuffle(r, [3, 5, 7]).slice(0, int(r, 1, 2))]), f = ps.map((p, i) => [p, int(r, 1, i ? 2 : 3)]); if (mul(f) <= max) return f } }

gen('factor-form', 'm03', '소인수분해', 'core', 2, r => {
  const f = facNumber(r), N = mul(f), i = f.findIndex(x => x[1] > 1); if (i < 0) return null
  const alt = g => [fac(g), `다시 곱하면 ${mul(g)}~이에요. ${N}~이 되는지 확인해 봐요.`], bump = (j, k) => f.map((x, m) => m === j ? [x[0], x[1] + k] : x)
  const swap = f.map((x, j) => [x[0], f[[1, 0, 2][j]][1]])
  return choice({
    q: `${N}~을 소인수분해한 것은 무엇일까요?`, eq: `${N}~을 소수만의 곱으로 나타내요. 바르게 나타낸 것은 어느 것일까요?`,
    right: fac(f), wrongs: [[fac(f.map(x => [x[0], 1])), '같은 소수를 몇 번 곱했는지 지수로 나타내야 해요.'], alt(swap), alt(bump(i, 1)), alt(bump(i ? 0 : 1, 1)), alt(bump(i, -1))],
    basis: `${N}~을 소수로 차례로 나누면 ${spread(f)}이므로 ${fac(f)}이다.`, explain: `${N} = ${spread(f)}~이에요. 같은 소수의 곱은 거듭제곱으로 써요.`,
    hints: ['가장 작은 소수부터 차례로 나누어 봐요.', '몫이 소수가 될 때까지 나눈 뒤, 나눈 소수와 마지막 몫을 모두 곱해요.'], calc: `${N} = ${fac(f)}`,
  })
})

gen('prime-factors', 'm03', '소인수', 'core', 2, r => {
  const f = facNumber(r), N = mul(f), ps = f.map(x => x[0]), c = 2 * ps[1]
  return choice({
    q: `${N}의 소인수를 모두 찾은 것은 무엇일까요?`, eq: `${N}의 약수 중에서 소수를 소인수라고 해요. 모두 찾은 것은 어느 것일까요?`,
    right: ps.join(', '), wrongs: [[[1, ...ps].join(', '), '1은 소수가 아니에요. 소수인 약수만 골라요.'], [asc([...ps, c]).join(', '), `${c}~은 약수이지만 소수가 아니에요. 소수인 약수만 골라요.`], [[...ps.slice(0, -1), c].join(', '), `${c}~은 소수가 아니에요. 더 작은 소수의 곱으로 나누어 봐요.`]],
    basis: `${N} = ${fac(f)}이므로 소인수는 ${ps.join(', ')}이다.`, explain: `${N} = ${fac(f)}~이에요. 곱에 나온 소수가 소인수예요.`,
    hints: [`${N}~을 먼저 소인수분해해 봐요.`, '곱에 나온 소수를 한 번씩만 적어요. 지수는 적지 않아요.'], calc: `${N} = ${fac(f)}`,
  })
})

const facPair = r => {                                  // 공통 소인수 두 개, 한쪽에만 있는 소인수 하나
  const [p, q] = pick(r, [[2, 3], [2, 5], [3, 5]]), z = pick(r, [5, 7].filter(x => x !== q))
  const a = [[p, int(r, 1, 3)], [q, int(r, 1, 2)]], b = [[p, int(r, 1, 3)], [q, int(r, 1, 2)], [z, 1]]
  if (a[0][1] === b[0][1] && a[1][1] === b[1][1] || mul(a) > 200 || mul(b) > 200) return null
  const both = fn => a.map(([x, e], i) => [x, fn(e, b[i][1])])
  return { a, b, z, lo: both(Math.min), hi: both(Math.max), add: both((x, y) => x + y) }
}
gen('gcd-factored', 'm04', '최대공약수', 'core', 2, r => {
  const t = facPair(r); if (!t) return null
  const A = fac(t.a), B = fac(t.b), Z = [t.z, 1]
  return choice({
    q: `두 수 ${A}, ${B}의 최대공약수는 무엇일까요?`, eq: `두 수는 ${A}~과 ${B}~이에요. 두 수의 공약수 중에서 가장 큰 수는 어느 것일까요?`,
    right: fac(t.lo), wrongs: [[fac(t.hi), '공통인 소인수에서 지수가 큰 쪽을 골랐어요. 두 수를 모두 나눌 수 있어야 해요.'], [fac([...t.lo, Z]), `${t.z}~은 한쪽 수에만 있어요. 공통인 소인수만 골라요.`], [fac([...t.hi, Z]), '두 수의 공배수예요. 약수를 찾아야 해요.']],
    basis: `공통인 소인수의 거듭제곱에서 지수가 같거나 작은 것을 곱하면 ${fac(t.lo)}이다.`, explain: '두 수에 모두 있는 소인수만 골라요. 지수가 다르면 작은 쪽을 골라 곱해요.',
    hints: ['두 수에 모두 들어 있는 소인수를 찾아요.', '지수가 다르면 작은 쪽을 골라요. 같으면 그대로 써요.'], calc: `최대공약수 ${fac(t.lo)} = ${mul(t.lo)} (두 수는 ${mul(t.a)}, ${mul(t.b)})`,
  })
})
gen('gcd-num', 'm04', '최대공약수', 'core', 2, r => {
  const g = pick(r, [4, 6, 8, 9, 10, 12, 14, 15]), m = int(r, 2, 5), n = int(r, 2, 7); if (gcd(m, n) > 1 || g * Math.max(m, n) > 72) return null
  const a = g * m, b = g * n, p = primes(g)[0][0], G = primes(g), show = g === mul(G) && fac(G) !== String(g) ? `${fac(G)} = ${g}` : String(g)
  return short({
    q: `${a}~과 ${b}의 최대공약수는 얼마일까요?`, eq: `${a}~과 ${b}의 공약수를 찾아요. 그중에서 가장 큰 수는 얼마일까요?`, ans: String(g),
    near: [[String(g / p), '공약수이지만 더 큰 공약수가 있어요. 공통인 소인수를 빠짐없이 곱해 봐요.'], [String(lcm(a, b)), '두 수의 공배수예요. 두 수를 나누는 수를 찾아요.'], [String(p), '공통인 소인수 하나만 골랐어요. 공통인 소인수를 모두 곱해요.']],
    fb: '두 수를 각각 소인수분해하고, 공통인 소인수에 표시해 봐요.', basis: `${a} = ${fac(primes(a))}, ${b} = ${fac(primes(b))}이므로 최대공약수는 ${show}이다.`,
    explain: `공통인 소인수를 골라 곱하면 ${show}~이에요.`, hints: ['두 수를 각각 소인수분해해요.', '공통인 소인수만 골라 곱해요. 지수가 다르면 작은 쪽을 써요.'], calc: `${a} = ${fac(primes(a))}, ${b} = ${fac(primes(b))} → ${g}`,
  })
})
gen('lcm-factored', 'm05', '최소공배수', 'core', 2, r => {
  const t = facPair(r); if (!t) return null
  const A = fac(t.a), B = fac(t.b), Z = [t.z, 1], v = [...t.hi, Z]
  return choice({
    q: `두 수 ${A}, ${B}의 최소공배수는 무엇일까요?`, eq: `두 수는 ${A}~과 ${B}~이에요. 두 수의 공배수 중에서 가장 작은 수는 어느 것일까요?`,
    right: fac(v), wrongs: [[fac(t.hi), `${t.z}~이 빠졌어요. 한쪽에만 있는 소인수도 곱해야 해요.`], [fac(t.lo), '두 수의 공약수예요. 배수를 찾아야 해요.'], [fac([...t.add, Z]), '지수를 더했어요. 공배수이지만 더 작은 공배수가 있어요.']],
    basis: `공통인 소인수는 지수가 같거나 큰 것을, 공통이 아닌 소인수는 모두 곱하면 ${fac(v)}이다.`, explain: '공통인 소인수는 지수가 큰 쪽을 골라요. 한쪽에만 있는 소인수도 모두 곱해요.',
    hints: ['한쪽에만 있는 소인수도 빠뜨리지 않아요.', '공통인 소인수는 지수가 큰 쪽을 골라요. 같으면 그대로 써요.'], calc: `최소공배수 ${fac(v)} = ${mul(v)} (두 수는 ${mul(t.a)}, ${mul(t.b)})`,
  })
})
gen('lcm-num', 'm05', '최소공배수', 'core', 2, r => {
  const a = int(r, 4, 30), b = int(r, 4, 30), g = gcd(a, b), L = lcm(a, b); if (a >= b || g === 1 || g === a || L > 120) return null
  return short({
    q: `${a}~과 ${b}의 최소공배수는 얼마일까요?`, eq: `${a}의 배수이면서 ${b}의 배수인 수를 찾아요. 그중에서 가장 작은 수는 얼마일까요?`, ans: String(L),
    near: [[String(a * b), '공배수이지만 더 작은 공배수가 있어요. 공통인 소인수를 두 번 곱하지 않았는지 봐요.'], [String(g), '두 수의 공약수예요. 두 수의 배수를 찾아요.'], [String(2 * L), '공배수이지만 더 작은 공배수가 있어요.']],
    fb: '두 수를 각각 소인수분해하고, 빠진 소인수가 없는지 확인해 봐요.', basis: `${a} = ${fac(primes(a))}, ${b} = ${fac(primes(b))}이므로 최소공배수는 ${fac(primes(L))} = ${L}이다.`,
    explain: `공통인 소인수는 지수가 큰 쪽을 고르고 나머지도 모두 곱해요. ${fac(primes(L))} = ${L}~이에요.`, hints: ['두 수를 각각 소인수분해해요.', '공통인 소인수는 지수가 큰 쪽을 고르고, 나머지 소인수도 모두 곱해요.'], calc: `${a} = ${fac(primes(a))}, ${b} = ${fac(primes(b))} → ${L}`,
  })
})

gen('rational-pick', 'm06', '유리수', 'basic', 2, r => {
  const d = int(r, 2, 5), n = int(r, 1, 9), k = int(r, 2, 4), m = int(r, 2, 5), z = -int(r, 1, 9), s = sign(r)
  if (n % d === 0) return null
  const right = r() < 0.6 ? fr(sign(r) * n, d) : num(sign(r) * (int(r, 0, 4) * 10 + int(r, 1, 9)) / 10), dis = `${s < 0 ? '−' : ''}{${k * m}/${k}}`
  return choice({
    q: '다음 중 정수가 아닌 유리수는 무엇일까요?', eq: '정수는 −2, −1, 0, 1, 2와 같은 수예요. 정수가 아닌 수는 어느 것일까요?',
    right, wrongs: [[dis, `${dis}~을 계산하면 ${num(s * m)}~이에요. 분수 모양이어도 정수일 수 있어요.`], ['0', '0은 양수도 음수도 아니지만 정수예요.'], [num(z), `${num(z)}~은 음의 정수예요. 음수도 정수가 될 수 있어요.`]],
    basis: `${dis} = ${num(s * m)}, 0, ${num(z)}~은 모두 정수이고 ${right}만 정수가 아니다.`, explain: `${right}~은 정수로 나타낼 수 없어요. 그래서 정수가 아닌 유리수예요.`,
    hints: ['분수는 분자를 분모로 나누어 봐요.', '나누어떨어지는 분수는 정수예요. 음의 정수와 0도 정수예요.'], calc: `${dis} = ${num(s * m)}`,
  })
})
gen('sign-word', 'm06', '음수', 'basic', 3, r => {
  const c = pick(r, [
    { p: a => `영상 ${a} ℃`, n: b => `영하 ${b} ℃`, u: ' ℃', a: [1, 30], b: [1, 20] },
    { p: a => `지상 ${a}층`, n: b => `지하 ${b}층`, u: '층', a: [2, 20], b: [1, 6] },
    { p: a => `해발 ${a} m`, n: b => `해저 ${b} m`, u: ' m', a: [100, 900], b: [20, 800], k: 10 },
    { p: a => `${a}원 이익`, n: b => `${b}원 손해`, u: '원', a: [1000, 9000], b: [500, 5000], k: 100 },
    { p: a => `오른쪽으로 ${a}칸`, n: b => `왼쪽으로 ${b}칸`, u: '칸', a: [2, 9], b: [1, 9] },
  ]), k = c.k || 1, a = k * int(r, c.a[0] / k, c.a[1] / k), b = k * int(r, c.b[0] / k, c.b[1] / k), u = c.u
  return a !== b && choice({
    q: `${c.p(a)}~을 +${a}${u}~으로 나타낼 때, ${c.n(b)}~은 어떻게 나타낼까요?`, eq: `${c.p(a)}~은 +${a}${u}~이에요. ${c.n(b)}~은 반대쪽이에요. 어떻게 쓸까요?`,
    right: `−${b}${u}`, wrongs: [[`+${b}${u}`, '서로 반대되는 뜻이에요. 한쪽이 +이면 다른 쪽에는 어떤 부호를 쓸까요?'], [`−${a}${u}`, '부호는 살폈지만 수가 달라요. 묻는 양의 수를 다시 봐요.'], [`−${a + b}${u}`, '두 양을 더하지 않아요. 기준에서 얼마나 떨어졌는지만 써요.']],
    basis: `서로 반대되는 성질의 두 양은 기준 0에 대하여 부호 +, −로 나타낸다. ${c.n(b)}~은 −${b}${u}이다.`, explain: `${c.p(a)}에 +를 썼으니 반대되는 양에는 −를 써요.`,
    hints: ['기준이 되는 0이 어디인지 떠올려 봐요.', '반대되는 양에는 반대 부호를 써요. 수는 묻는 양에서 찾아요.'], calc: `${c.p(a)} → +${a}, ${c.n(b)} → −${b}`,
  })
})

gen('abs-max', 'm07', '절댓값', 'basic', 2, r => {
  const s = r() < 0.7 ? -1 : 1, [w, x, y, z] = asc(shuffle(r, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]).slice(0, 4)).reverse()
  const L = [s * w, -s * x, s * y, -s * z]
  return choice({
    q: '다음 중 절댓값이 가장 큰 수는 무엇일까요?', eq: '수직선에서 0과 가장 멀리 떨어진 수는 어느 것일까요?', right: num(L[0]),
    wrongs: L.slice(1).map(n => [num(n), n ? `${num(n)}~은 0에서 ${Math.abs(n)}만큼 떨어져 있어요. 더 멀리 있는 수가 있어요.` : '0의 절댓값은 0이에요. 절댓값 중에서 가장 작아요.']),
    basis: `절댓값은 차례로 ${L.map(n => Math.abs(n)).join(', ')}이므로 ${num(L[0])}의 절댓값이 가장 크다.`, explain: `${num(L[0])}~은 0에서 ${w}만큼 떨어져 있어요. 네 수 중에서 가장 멀어요.`,
    hints: ['절댓값은 0에서 떨어진 거리예요.', '부호를 떼고 남은 수의 크기를 비교해 봐요.'], calc: `|${num(L[0])}| = ${w}`,
  })
})
gen('number-order', 'm07', '수의 대소 관계', 'core', 2, r => {
  const a = int(r, 1, 12), b = int(r, 1, 12), n = int(r, 1, 9), d = int(r, 2, 5), p = int(r, 1, 9), s = sign(r); if (n % d === 0) return null
  const L = [[-a, num(-a)], [-b, num(-b)], [s * n / d, fr(s * n, d)], [p, String(p)]].sort((x, y) => x[0] - y[0]), t = L.map(x => x[1])
  if (new Set(t).size < 4) return null
  return order({
    q: `${shuffle(r, t).join(', ')}~을 작은 수부터 차례로 놓아 보세요.`, eq: `${shuffle(r, t).join(', ')}~이 있어요. 가장 작은 수부터 순서대로 놓아 보세요.`, seq: t,
    fb: '음수는 양수보다 작아요. 음수끼리는 0에서 멀수록 작아요.', basis: `수직선에서 왼쪽에 있을수록 작은 수이므로 ${t.join(' < ')}이다.`, explain: '수직선에서 왼쪽에 있는 수일수록 작아요. 음수는 절댓값이 클수록 작아요.',
    hints: ['음수와 양수를 먼저 나누어 봐요.', '음수끼리는 절댓값이 큰 수가 더 작아요.'], calc: t.join(' < '),
  })
})

gen('int-add', 'm08', '부호가 다른 덧셈', 'basic', 2, r => {
  const a = sign(r) * int(r, 2, 12), b = -Math.sign(a) * int(r, 2, 12), v = a + b, A = Math.abs(a), B = Math.abs(b), H = Math.max(A, B), l = Math.min(A, B); if (!v) return null
  const e = `${P(a)} + ${P(b)}`
  return choice({
    q: `${e}의 값은 무엇일까요?`, eq: `${e}~을 계산해요. 답은 어느 것일까요?`, right: num(v),
    wrongs: [[num(-v), '수의 크기는 잘 구했어요. 절댓값이 더 큰 수의 부호를 붙였는지 봐요.'], [num(A + B), '부호가 다른 두 수예요. 절댓값을 더하지 말고 차를 구해요.'], [num(-A - B), '부호가 다른 두 수예요. 절댓값을 더하지 말고 차를 구해요.']],
    basis: `부호가 다른 두 수의 합은 절댓값의 차에 절댓값이 큰 수의 부호를 붙인다. ${e} = ${num(v)}이다.`, explain: `절댓값의 차는 ${H} − ${l} = ${H - l}~이에요. 절댓값이 큰 수가 ${v < 0 ? '음수' : '양수'}라서 답은 ${num(v)}~이에요.`,
    hints: ['두 수의 부호가 같은지 다른지 먼저 봐요.', `${H}에서 ${l}~을 빼고, 절댓값이 큰 수의 부호를 붙여요.`], calc: `${e} = ${num(v)}`,
  })
})
gen('frac-add', 'm08', '부호가 같은 덧셈', 'core', 2, r => {
  const [d, e] = shuffle(r, pick(r, [[2, 3], [2, 4], [2, 5], [2, 6], [3, 4], [3, 6], [4, 6], [2, 8], [3, 9], [3, 5]]))
  const n = int(r, 1, d - 1), m = int(r, 1, e - 1), L = lcm(d, e), X = n * L / d, Y = m * L / e, v = fr(-X - Y, L); if (gcd(n, d) > 1 || gcd(m, e) > 1) return null
  const ex = `(−{${n}/${d}}) + (−{${m}/${e}})`, same = `(−{${X}/${L}}) + (−{${Y}/${L}})`
  return choice({
    q: `${ex}의 값은 무엇일까요?`, eq: `${ex}~을 계산해요. 답은 어느 것일까요?`, right: v,
    wrongs: [[fr(X + Y, L), '분수의 크기는 잘 구했어요. 음수끼리 더했을 때의 부호를 다시 봐요.'], [fr(-n - m, d + e), '분모끼리 더하면 안 돼요. 먼저 통분해요.'], [fr(X - Y, L), '두 수의 부호가 같으면 절댓값을 더해요.'], [fr(Y - X, L), '두 수의 부호가 같으면 절댓값을 더해요.']],
    basis: `통분하면 ${same} = ${v}이다. 부호가 같은 두 수의 합은 절댓값의 합에 공통인 부호를 붙인다.`, explain: `분모를 ${L}~으로 같게 만들면 ${same}~이에요. 계산하면 ${v}~이에요.`,
    hints: [`먼저 분모를 ${L}~으로 통분해요.`, '부호가 같으니 절댓값을 더하고 같은 부호를 붙여요.'], calc: `${ex} = ${v}`,
  })
})

gen('int-sub', 'm09', '뺄셈을 덧셈으로', 'basic', 2, r => {
  const a = sign(r) * int(r, 2, 12), b = (r() < 0.7 ? -1 : 1) * int(r, 2, 12), v = a - b; if (!v) return null
  const e = `${P(a)} − ${P(b)}`, c = `${P(a)} + ${P(-b)}`
  return choice({
    q: `${e}의 값은 무엇일까요?`, eq: `${e}~을 계산해요. 답은 어느 것일까요?`, right: num(v),
    wrongs: [[num(a + b), '빼는 수의 부호를 바꾸지 않고 더했어요. 빼는 수의 부호도 바꿔요.'], [num(-v), '두 수의 자리를 바꾸어 뺐어요. 뺄셈은 순서를 바꾸면 안 돼요.'], [num(-a - b), '앞에 있는 수의 부호는 그대로 두어요. 빼는 수의 부호만 바꿔요.']],
    basis: `뺄셈은 빼는 수의 부호를 바꾸어 더한다. ${e} = ${c} = ${num(v)}이다.`, explain: `빼는 수의 부호를 바꾸어 더해요. ${c} = ${num(v)}~이에요.`,
    hints: ['뺄셈을 덧셈으로 바꾸고, 빼는 수의 부호를 바꿔요.', `${c}~을 계산해요.`], calc: `${e} = ${c} = ${num(v)}`,
  })
})
gen('sub-chain', 'm09', '부호를 줄여 쓴 식', 'adv', 2, r => {
  const x = -int(r, 2, 12), s = sign(r), y = s * int(r, 2, 12), z = -s * int(r, 2, 12), v = x + y + z, e = `${num(x)} ${plus(y)} ${plus(z)}`
  return short({
    q: `${e}의 값은 얼마일까요?`, eq: `${e}~을 계산해요. 얼마일까요?`, ans: num(v),
    near: [[num(-x + y + z), '맨 앞의 − 부호를 놓쳤어요. 음수에서 시작해요.'], [num(x + y - z), '마지막 수 앞의 부호를 다시 봐요.'], [num(-v), '계산한 수의 부호를 다시 확인해요.'], [num(x - y + z), '가운데 수 앞의 부호를 다시 봐요.']],
    fb: '앞에서부터 두 수씩 차례로 계산해 봐요.', basis: `${e} = ${P(x)} + ${P(y)} + ${P(z)} = ${num(v)}이다.`, explain: `앞에서부터 계산해요. ${num(x)} ${plus(y)} = ${num(x + y)}, ${num(x + y)} ${plus(z)} = ${num(v)}~이에요.`,
    hints: ['괄호가 없는 식은 덧셈으로 바꾸어 생각해요.', `${P(x)} + ${P(y)} + ${P(z)}~으로 바꾸어 계산해요.`], calc: `${e} = ${num(v)}`,
  })
})

gen('int-mul', 'm10', '두 수의 곱의 부호', 'basic', 2, r => {
  const a = sign(r) * int(r, 2, 9), b = (a > 0 ? -1 : sign(r)) * int(r, 2, 9), v = a * b, e = `${P(a)} × ${P(b)}`, same = v > 0
  return choice({
    q: `${e}의 값은 무엇일까요?`, eq: `${e}~을 계산해요. 답은 어느 것일까요?`, right: num(v),
    wrongs: [[num(-v), `부호를 다시 봐요. 두 수의 부호가 ${same ? '같아요' : '달라요'}.`], [num(a + b), '두 수를 더했어요. × 기호를 다시 봐요.'], [num(-a - b), '곱셈 기호를 다시 보고, 절댓값끼리 곱해요.'], [num(a - b), '곱셈 기호를 다시 보고, 절댓값끼리 곱해요.']],
    basis: `부호가 ${same ? '같은 두 수의 곱은 양수' : '다른 두 수의 곱은 음수'}이고 절댓값의 곱은 ${Math.abs(v)}이다.`, explain: `부호가 ${same ? '같은 두 수를 곱하면 양수' : '다른 두 수를 곱하면 음수'}예요. 절댓값끼리 곱하면 ${Math.abs(v)}~이에요.`,
    hints: ['절댓값끼리 먼저 곱해요.', '부호가 같으면 양수, 다르면 음수예요.'], calc: `${e} = ${num(v)}`,
  })
})
gen('neg-power', 'm10', '음수의 거듭제곱', 'core', 2, r => {
  const a = int(r, 2, 6), n = int(r, 2, 4), inn = r() < 0.6, t = a ** n; if (t > 125) return null
  const v = inn ? (-a) ** n : -t, e = inn ? `(−${a})${sup(n)}` : `−${a}${sup(n)}`
  return choice({
    q: `${e}의 값은 무엇일까요?`, eq: `${e}~을 계산해요. 답은 어느 것일까요?`, right: num(v),
    wrongs: [[num(-v), inn ? '음수를 몇 번 곱했는지 세어 부호를 정해요.' : '괄호가 없는 식이에요. 거듭제곱을 먼저 계산하고 부호를 붙여요.'], [num(-a * n), '밑과 지수를 곱했어요. 지수만큼 여러 번 곱해요.'], [num(a * n), '밑과 지수를 곱했어요. 지수만큼 여러 번 곱해요.'], [num(-(a ** (n - 1))), '한 번 덜 곱했어요. 지수를 다시 봐요.']],
    basis: inn ? `−${a}~을 ${n}번 곱한 것이고, 음수를 ${n % 2 ? '홀수' : '짝수'} 번 곱하면 ${n % 2 ? '음수' : '양수'}이므로 ${num(v)}이다.` : `${a}${sup(n)}의 값에 − 부호를 붙인 것이므로 ${num(v)}이다.`,
    explain: inn ? `${Array(n).fill(`(−${a})`).join(' × ')} = ${num(v)}~이에요.` : `${a}~을 ${n}번 곱한 뒤 앞에 −를 붙여요. 그래서 ${num(v)}~이에요.`,
    hints: [inn ? '괄호 안의 음수를 통째로 여러 번 곱해요.' : '괄호가 없으니 − 부호는 거듭제곱에 들어가지 않아요.', inn ? '음수를 짝수 번 곱하면 양수, 홀수 번 곱하면 음수예요.' : `${Array(n).fill(a).join(' × ')}~을 먼저 계산하고 부호를 붙여요.`], calc: `${e} = ${num(v)}`,
  })
})

gen('int-div', 'm11', '몫의 부호', 'basic', 2, r => {
  const b = sign(r) * int(r, 2, 9), v = (b > 0 ? -1 : sign(r)) * int(r, 2, 9), a = b * v, e = `${P(a)} ÷ ${P(b)}`, same = v > 0
  return choice({
    q: `${e}의 값은 무엇일까요?`, eq: `${e}~을 계산해요. 답은 어느 것일까요?`, right: num(v),
    wrongs: [[num(-v), `부호를 다시 봐요. 두 수의 부호가 ${same ? '같아요' : '달라요'}.`], [num(a - b), '두 수를 뺐어요. ÷ 기호를 다시 봐요.'], [num(a + b), '두 수를 더했어요. ÷ 기호를 다시 봐요.'], [num(b), '나누는 수를 그대로 썼어요. 몫을 구해요.']],
    basis: `절댓값의 몫은 ${Math.abs(v)}이고, 두 수의 부호가 ${same ? '같으므로 양수' : '다르므로 음수'}이다.`, explain: `절댓값끼리 나누면 ${Math.abs(v)}~이에요. 부호가 ${same ? '같으니 양수' : '다르니 음수'}예요.`,
    hints: ['절댓값끼리 먼저 나누어요.', '부호는 곱셈과 똑같이 정해요. 같으면 양수, 다르면 음수예요.'], calc: `${e} = ${num(v)}`,
  })
})
gen('mixed-calc', 'm11', '혼합 계산의 순서', 'core', 2, r => {
  if (r() < 0.5) {
    const a = int(r, 2, 15), b = int(r, 2, 6), c = int(r, 2, 6), v = a - b * c, e = `${a} + ${b} × (−${c})`
    return short({
      q: `${e}의 값은 얼마일까요?`, eq: `${e}~을 계산해요. 얼마일까요?`, ans: num(v),
      near: [[num(-(a + b) * c), '앞에서부터 차례로 계산했어요. 곱셈을 먼저 해요.'], [num(a + b * c), '음수를 곱했어요. 곱의 부호를 다시 봐요.'], [num(-v), '마지막 계산의 부호를 다시 확인해요.']],
      fb: '곱셈을 먼저 계산하고, 그다음에 덧셈을 해요.', basis: `곱셈을 먼저 하면 ${a} + (−${b * c}) = ${num(v)}이다.`, explain: `곱셈을 먼저 해요. ${b} × (−${c}) = −${b * c}, ${a} + (−${b * c}) = ${num(v)}~이에요.`,
      hints: ['덧셈보다 곱셈을 먼저 계산해요.', `${b} × (−${c})의 값을 구한 다음 ${a}에 더해요.`], calc: `${e} = ${a} + (−${b * c}) = ${num(v)}`,
    })
  }
  const p = int(r, 2, 5), b = int(r, 2, 5), c = int(r, 2, 20), v = p * p * b - c, e = `(−${p})² × ${b} − ${c}`
  return short({
    q: `${e}의 값은 얼마일까요?`, eq: `${e}~을 계산해요. 얼마일까요?`, ans: num(v),
    near: [[num(-p * p * b - c), '음수를 두 번 곱했을 때의 부호를 다시 봐요.'], [num(-2 * p * b - c), `(−${p})²은 −${p}에 2를 곱한 것이 아니에요. 두 번 곱해요.`], [num(p * p * (b - c)), '뺄셈을 먼저 했어요. 곱셈을 먼저 계산해요.']],
    fb: '거듭제곱, 곱셈, 뺄셈의 순서로 계산해요.', basis: `거듭제곱을 먼저 하면 ${p * p} × ${b} − ${c} = ${p * p * b} − ${c} = ${num(v)}이다.`, explain: `거듭제곱부터 하면 (−${p})² = ${p * p}~이에요. ${p * p} × ${b} = ${p * p * b}, ${p * p * b} − ${c} = ${num(v)}~이에요.`,
    hints: ['거듭제곱을 가장 먼저 계산해요.', '그다음은 곱셈, 마지막은 뺄셈이에요.'], calc: `${e} = ${p * p} × ${b} − ${c} = ${num(v)}`,
  })
})

/* ════════ Ⅱ. 문자와 식 ════════ */
for (const [id, key, op] of [['omit-mul', '곱셈 기호의 생략', '×'], ['omit-div', '나눗셈 기호의 생략', '÷']]) gen(id, 'm12', key, 'basic', 2, r => {
  const [x, y] = pick(r, [['a', 'b'], ['x', 'y']]), k = int(r, 2, 9), f = op === '÷' ? 1 : pick(r, [0, 2])
  const c = [
    { e: `${x} × (−${k}) × ${y}`, right: `−${k}${x}${y}`, w: [[`${k}${x}${y}`, '− 부호가 빠졌어요. 곱한 수의 부호도 써요.'], [`${x} − ${k}${y}`, '곱셈이에요. 괄호 안의 −를 뺄셈으로 읽지 않아요.'], [`−${k} + ${x}${y}`, '모두 곱한 식이에요. 더하기로 바꾸지 않아요.']], why: '수를 문자 앞에 쓰고 곱셈 기호를 생략해요. 음수의 부호는 맨 앞에 써요.', h: ['수는 문자 앞에 써요.', '음수의 부호를 빠뜨리지 않아요.'] },
    { e: `${x} ÷ ${k}`, right: `{${x}/${k}}`, w: [[`{${k}/${x}}`, '분모와 분자가 바뀌었어요. 나누는 수가 분모예요.'], [`${k}${x}`, '곱셈으로 바꾸었어요. ÷ 기호를 다시 봐요.'], [`${x} − ${k}`, '나눗셈은 뺄셈과 달라요. 분수 꼴로 나타내요.']], why: '나눗셈 기호를 생략하고 분수 꼴로 써요. 나누는 수가 분모예요.', h: ['나눗셈은 분수로 나타낼 수 있어요.', '나누는 수를 분모에 써요.'] },
    { e: `${x} × ${x} × ${k}`, right: `${k}${x}²`, w: [[`${2 * k}${x}`, '같은 문자를 두 번 곱한 것은 2배와 달라요.'], [`${k} + ${x}²`, '모두 곱한 식이에요. 더하기로 바꾸지 않아요.'], [`${k}${x}`, `문자 ${x}~을 몇 번 곱했는지 다시 세어 봐요.`]], why: '같은 문자의 곱은 거듭제곱으로 쓰고, 수는 문자 앞에 써요.', h: ['수는 문자 앞에 써요.', '같은 문자를 여러 번 곱하면 거듭제곱으로 써요.'] },
  ][f]
  return choice({
    q: `${c.e}에서 기호 ${op}~을 생략하여 나타내면 무엇일까요?`, eq: `${c.e}~을 ${op} 기호 없이 짧게 써요. 어느 것일까요?`,
    right: c.right, wrongs: c.w, basis: `${c.e} = ${c.right}이다.`, explain: c.why, hints: c.h, calc: `${c.e} = ${c.right}`,
  })
})
gen('expr-word', 'm12', '문자를 사용한 식', 'core', 3, r => {
  const n = int(r, 2, 8)
  if (r() < 0.5) {
    const [th, u] = pick(r, [['연필', '자루'], ['공책', '권'], ['빵', '개'], ['스티커', '장']]), m = 100 * int(r, 3, 15)
    return choice({
      q: `한 ${u}에 a원인 ${th} ${n}${u}~과 ${m}원짜리 음료수 한 병을 샀어요. 내야 할 돈을 식으로 나타내면 몇 원일까요?`, eq: `${th}~은 한 ${u}에 a원이에요. ${n}${u}~을 샀어요. ${m}원짜리 음료수도 한 병 샀어요. 모두 몇 원인지 나타낸 식은 어느 것일까요?`,
      right: `${n}a + ${m}`, wrongs: [[`${n}(a + ${m})`, `음료수도 ${n}병 산 식이에요. 음료수는 한 병만 샀어요.`], [`${n + m}a`, 'a원이 몇 개인지와 이미 정해진 값은 한데 더할 수 없어요.'], [`a + ${m}`, `${th}~을 한 ${u}만 산 식이에요. 산 수를 곱해요.`]],
      basis: `${th} 값은 a × ${n} = ${n}a(원), 음료수 값은 ${m}원이므로 ${n}a + ${m}(원)이다.`, explain: `${th} 값 ${n}a원에 음료수 값 ${m}원을 더해요.`,
      hints: [`${th} ${n}${u}의 값부터 식으로 써 봐요.`, '한 번만 산 물건의 값은 한 번만 더해요.'], calc: `a × ${n} + ${m} = ${n}a + ${m}`,
    })
  }
  const M = pick(r, [5000, 10000])
  return choice({
    q: `한 개에 x원인 과자 ${n}개를 사고 ${M}원을 냈어요. 거스름돈을 식으로 나타내면 몇 원일까요?`, eq: `과자 한 개는 x원이에요. ${n}개를 사고 ${M}원을 냈어요. 돌려받을 돈을 나타낸 식은 어느 것일까요?`,
    right: `${M} − ${n}x`, wrongs: [[`${n}x − ${M}`, '빼는 순서가 바뀌었어요. 낸 돈에서 과자 값을 빼요.'], [`${M} − x`, '과자를 한 개만 산 식이에요. 산 개수를 곱해요.'], [`${M} + ${n}x`, '거스름돈은 더하는 것이 아니라 빼서 구해요.']],
    basis: `과자 값은 ${n}x원이므로 거스름돈은 (낸 돈) − (과자 값) = ${M} − ${n}x(원)이다.`, explain: `낸 돈 ${M}원에서 과자 값 ${n}x원을 빼요.`,
    hints: ['과자 값을 먼저 식으로 써 봐요.', '낸 돈에서 물건값을 빼면 거스름돈이에요.'], calc: `${M} − x × ${n} = ${M} − ${n}x`,
  })
})

gen('substitute', 'm13', '식의 값', 'basic', 2, r => {
  const a = int(r, 2, 6), n = int(r, 2, 6), b = sign(r) * int(r, 1, 12), v = -a * n + b, e = lin(a, b)
  return short({
    q: `x = −${n}일 때, ${e}의 값은 얼마일까요?`, eq: `${e}에서 x 대신 −${n}~을 넣어요. 계산하면 얼마일까요?`, ans: num(v),
    near: [[num(a * n + b), '넣은 수는 음수예요. 곱의 부호를 다시 봐요.'], [num(a - n + b), `${a}x는 ${a}~과 x를 곱한 것이에요. 더하지 않아요.`], [num(-v), '마지막 계산의 부호를 다시 확인해요.']],
    fb: `x 자리에 괄호를 쓰고 음수를 넣어 봐요. ${a}x에는 곱셈이 숨어 있어요.`, basis: `${a} × (−${n}) ${plus(b)} = −${a * n} ${plus(b)} = ${num(v)}이다.`, explain: `${a} × (−${n}) = −${a * n}~이에요. ${b < 0 ? `여기서 ${-b}~을 빼면` : `여기에 ${b}~을 더하면`} ${num(v)}~이에요.`,
    hints: [`${a}x는 ${a} × x예요. 곱셈 기호를 다시 써 봐요.`, `${a} × (−${n}) ${plus(b)}~을 계산해요.`], calc: `${a} × (−${n}) ${plus(b)} = ${num(v)}`,
  })
})
gen('substitute-square', 'm13', '대입', 'adv', 2, r => {
  const n = int(r, 2, 6), b = int(r, 1, 12), f = r() < 0.5, e = f ? `${b} − x²` : `x² − ${b}`, v = f ? b - n * n : n * n - b
  return choice({
    q: `x = −${n}일 때, ${e}의 값은 무엇일까요?`, eq: `${e}에서 x 대신 −${n}~을 넣어요. 계산한 값은 어느 것일까요?`, right: num(v),
    wrongs: [[num(f ? b + n * n : -n * n - b), '음수를 넣을 때는 괄호가 필요해요. 음수를 두 번 곱한 값의 부호를 다시 봐요.'], [num(f ? b + 2 * n : -2 * n - b), 'x²을 x의 2배로 계산했어요. 같은 수를 두 번 곱해요.'], [num(f ? b - 2 * n : 2 * n - b), 'x²을 2배로 계산했어요. 같은 수를 두 번 곱해요.'], [num(-v), '빼는 순서를 다시 봐요.']],
    basis: `(−${n})² = ${n * n}이므로 ${f ? `${b} − ${n * n}` : `${n * n} − ${b}`} = ${num(v)}이다.`, explain: `(−${n})² = (−${n}) × (−${n}) = ${n * n}~이에요. 이 값을 넣으면 ${f ? `${b} − ${n * n}` : `${n * n} − ${b}`} = ${num(v)}~이에요.`,
    hints: [`음수를 넣을 때는 (−${n})처럼 괄호를 써요.`, `(−${n}) × (−${n})~을 먼저 계산해요.`], calc: f ? `${b} − (−${n})² = ${num(v)}` : `(−${n})² − ${b} = ${num(v)}`,
  })
})

gen('coef-pick', 'm14', '계수', 'basic', 2, r => {
  const a = -int(r, 2, 9), b = sign(r) * int(r, 1, 9), e = lin(a, b), ax = `${num(a)}x`
  return choice({
    q: `일차식 ${e}에서 x의 계수는 무엇일까요?`, eq: `${e}에서 문자 x에 곱한 수는 어느 것일까요?`, right: num(a),
    wrongs: [[num(-a), '부호까지 함께 읽어야 해요. 수 앞의 부호를 다시 봐요.'], [num(b), '문자가 없는 상수항을 골랐어요. x에 곱한 수를 찾아요.'], [num(-b), 'x에 곱한 수를 찾고, 앞의 부호도 함께 봐요.']],
    basis: `${e}의 항은 ${ax}, ${num(b)}이다. x의 계수는 ${num(a)}, 상수항은 ${num(b)}이다.`, explain: `${ax}는 ${num(a)} × x예요. x에 곱한 수가 계수예요.`,
    hints: ['문자 x가 들어 있는 항을 먼저 찾아요.', '수 앞에 있는 부호도 함께 읽어요.'], calc: `${ax} = ${num(a)} × x`,
  })
})
gen('linear-scale', 'm14', '일차식과 수의 곱셈', 'core', 2, r => {
  const k = int(r, 2, 6), a = int(r, 2, 6), b = sign(r) * int(r, 1, 9)
  if (r() < 0.6) {
    const s = r() < 0.35 ? -k : k, e = `${num(s)}(${lin(a, b)})`, right = lin(s * a, s * b)
    return choice({
      q: `${e}~을 계산하면 무엇일까요?`, eq: `괄호 안의 두 항에 ${num(s)}~을 모두 곱해요. ${e}의 답은 어느 것일까요?`, right,
      wrongs: [[lin(s * a, b), '괄호 안의 뒤쪽 항에도 곱해야 해요.'], [lin(s * a, -s * b), '뒤쪽 항의 부호를 다시 봐요.'], [lin(s + a, s + b), '더한 식이에요. 괄호 안의 항에 곱해야 해요.'], [lin(a, s * b), '괄호 안의 앞쪽 항에도 곱해야 해요.']],
      basis: `분배법칙을 쓰면 ${num(s)} × ${a}x = ${num(s * a)}x, ${num(s)} × ${par(b)} = ${num(s * b)}이므로 ${right}이다.`, explain: `괄호 안의 두 항에 ${num(s)}~을 각각 곱해요. ${num(s * a)}x와 ${num(s * b)}~이 나와요.`,
      hints: ['괄호 안에는 항이 두 개 있어요.', '괄호 밖의 수를 두 항에 각각 곱하고, 부호도 확인해요.'], calc: `${e} = ${right}`,
    })
  }
  const e = `(${lin(a * k, b * k)}) ÷ ${k}`, right = lin(a, b)
  return choice({
    q: `${e}~을 계산하면 무엇일까요?`, eq: `괄호 안의 두 항을 각각 ${k}~으로 나누어요. ${e}의 답은 어느 것일까요?`, right,
    wrongs: [[lin(a, b * k), '괄호 안의 뒤쪽 항도 나누어야 해요.'], [lin(a, -b), '뒤쪽 항의 부호를 다시 봐요.'], [lin(a * k, b), '괄호 안의 앞쪽 항도 나누어야 해요.'], [lin(a * k * k, b * k * k), '곱했어요. ÷ 기호를 다시 봐요.']],
    basis: `${a * k}x ÷ ${k} = ${a}x, ${par(b * k)} ÷ ${k} = ${num(b)}이므로 ${right}이다.`, explain: `두 항을 각각 ${k}~으로 나누면 ${a}x와 ${num(b)}~이 나와요.`,
    hints: ['괄호 안에는 항이 두 개 있어요.', '두 항을 각각 나누고, 부호도 확인해요.'], calc: `${e} = ${right}`,
  })
})

gen('linear-add', 'm15', '동류항의 계산', 'core', 2, r => {
  const a = int(r, 2, 7), c = int(r, 2, 7), b = sign(r) * int(r, 1, 9), d = sign(r) * int(r, 1, 9), A = a + c, B = b + d; if (!B || !(A + B)) return null
  const e = `(${lin(a, b)}) + (${lin(c, d)})`, right = lin(A, B)
  return choice({
    q: `${e}~을 계산하면 무엇일까요?`, eq: `x가 있는 항끼리, 수끼리 더해요. ${e}의 답은 어느 것일까요?`, right,
    wrongs: [[lin(A + B, 0), 'x가 있는 항과 상수항은 동류항이 아니에요. 한데 더할 수 없어요.'], [lin(A, b - d), '상수항끼리 더할 때 부호를 다시 봐요.'], [`${A}x² ${plus(B)}`, 'x항끼리 더해도 차수는 커지지 않아요. 계수만 더해요.']],
    basis: `동류항끼리 모으면 (${a} + ${c})x + (${num(b)} ${plus(d)}) = ${right}이다.`, explain: `x항끼리 더하면 ${A}x, 상수항끼리 더하면 ${num(B)}~이에요.`,
    hints: ['x가 있는 항끼리, 상수항끼리 모아요.', '문자는 그대로 두고 계수끼리 더해요.'], calc: `${e} = ${right}`,
  })
})
gen('linear-sub', 'm15', '일차식의 뺄셈', 'adv', 2, r => {
  const a = int(r, 2, 9), c = int(r, 2, 9), b = sign(r) * int(r, 1, 9), d = sign(r) * int(r, 1, 9), A = a - c, B = b - d; if (!A || !B) return null
  const e = `(${lin(a, b)}) − (${lin(c, d)})`, right = lin(A, B), open = `${lin(a, b)} ${plus(-c, 'x')} ${plus(-d)}`
  return choice({
    q: `${e}~을 계산하면 무엇일까요?`, eq: `뒤 괄호의 부호를 모두 바꾸어 더해요. ${e}의 답은 어느 것일까요?`, right,
    wrongs: [[lin(A, b + d), '빼는 식의 뒤쪽 항도 부호를 바꾸어야 해요.'], [lin(a + c, B), '빼는 식의 x항도 부호를 바꾸어야 해요.'], [lin(a + c, b + d), '두 식을 더했어요. 가운데 − 기호를 다시 봐요.'], [lin(-A, -B), '빼는 순서가 바뀌었어요. 앞의 식에서 뒤의 식을 빼요.']],
    basis: `괄호를 풀면 ${open} = ${right}이다.`, explain: `뒤 괄호를 풀면 두 항의 부호가 모두 바뀌어요. ${open} = ${right}~이에요.`,
    hints: ['괄호 앞이 −이면 괄호 안의 부호가 모두 바뀌어요.', `${open}처럼 괄호를 푼 다음 동류항끼리 계산해요.`], calc: `${e} = ${right}`,
  })
})

gen('solution-pick', 'm16', '해(근)', 'core', 2, r => {
  const s = sign(r) * int(r, 1, 6), mk = x => { const a = int(r, 2, 6), b = sign(r) * int(r, 1, 9); return { a, b, c: a * x + b, t: `${lin(a, b)} = ${num(a * x + b)}` } }
  const R = mk(s), W = [mk(-s), mk(s + sign(r)), mk(s + 2)]; if (new Set([R, ...W].map(e => e.a + ',' + e.b)).size < 4) return null
  return choice({
    q: `다음 중 해가 x = ${num(s)}인 방정식은 무엇일까요?`, eq: `x에 ${num(s)}~을 넣었을 때 등호의 왼쪽과 오른쪽이 같은 식은 어느 것일까요?`, right: R.t,
    wrongs: W.map(e => [e.t, `x에 ${num(s)}~을 넣으면 왼쪽은 ${num(e.a * s + e.b)}, 오른쪽은 ${num(e.c)}~이에요. 두 값이 달라요.`]),
    basis: `x = ${num(s)}~을 대입하면 ${R.a} × ${par(s)} ${plus(R.b)} = ${num(R.c)}이므로 등식이 참이다.`, explain: `x에 ${num(s)}~을 넣으면 왼쪽과 오른쪽이 모두 ${num(R.c)}~이에요.`,
    hints: ['방정식을 풀지 않아도 돼요. 주어진 수를 x에 넣어 봐요.', '왼쪽을 계산한 값이 오른쪽과 같은지 하나씩 확인해요.'], calc: `${R.a} × ${par(s)} ${plus(R.b)} = ${num(R.c)}`,
  })
})
gen('identity-pick', 'm16', '항등식', 'core', 2, r => {
  const k = int(r, 2, 6), a = int(r, 2, 7), m = int(r, 2, 5), f = r() < 0.5
  const right = f ? `${k}(x + ${a}) = ${k}x + ${k * a}` : `${k}x + ${m}x = ${k + m}x`
  const w = [[`${k}(x + ${a}) = ${k}x + ${a}`, k * (1 + a), k + a], [`${k}x + ${a} = ${a} − x`, k + a, a - 1], [`${k}x = ${k * a}`, k, k * a]]
  return choice({
    q: '다음 중 항등식은 무엇일까요?', eq: 'x에 어떤 수를 넣어도 항상 맞는 등식은 어느 것일까요?', right,
    wrongs: w.map(([t, L, R]) => [t, `x에 1을 넣으면 왼쪽은 ${L}, 오른쪽은 ${R}~이에요. 항상 같지는 않아요.`]),
    basis: `${f ? '좌변을 분배법칙으로 정리하면' : '좌변의 동류항을 계산하면'} 우변과 같은 식이 되므로 x의 값에 관계없이 항상 참이다.`, explain: '왼쪽을 정리하면 오른쪽과 똑같은 식이 돼요. 그래서 x에 어떤 수를 넣어도 맞아요.',
    hints: ['왼쪽 식을 정리해서 오른쪽과 비교해 봐요.', 'x에 1과 2를 넣어 보고, 한 번이라도 다르면 빼요.'], calc: right,
  })
})

gen('eq-property', 'm17', 'x = (수)로 바꾸기', 'basic', 2, r => {
  const x = int(r, 2, 9), a = int(r, 2, 9), f = int(r, 0, 3); if (x === a) return null
  const one = '한쪽만 바꾸면 등식이 맞지 않게 돼요.'
  const c = [
    { L: `x + ${a}`, R: x + a, x, ok: `양변에서 ${a}~을 빼요`, b: `양변에서 ${a}~을 빼면`, w: [[`양변에 ${a}~을 더해요`, `왼쪽이 x + ${2 * a}~이 돼요. x만 남지 않아요.`], [`왼쪽에서만 ${a}~을 빼요`, one], [`양변을 ${a}~으로 나누어요`, `x에 ${a}~을 곱한 식이 아니에요. 더한 것을 없앨 방법을 찾아요.`]], h: '더한' },
    { L: `x − ${a}`, R: x, x: x + a, ok: `양변에 ${a}~을 더해요`, b: `양변에 ${a}~을 더하면`, w: [[`양변에서 ${a}~을 빼요`, `왼쪽이 x − ${2 * a}~이 돼요. x만 남지 않아요.`], [`왼쪽에만 ${a}~을 더해요`, one], [`양변에 ${a}~을 곱해요`, `x를 ${a}~으로 나눈 식이 아니에요. 뺀 것을 없앨 방법을 찾아요.`]], h: '뺀' },
    { L: `${a}x`, R: a * x, x, ok: `양변을 ${a}~으로 나누어요`, b: `양변을 ${a}~으로 나누면`, w: [[`양변에서 ${a}~을 빼요`, `${a}x는 ${a}~과 x를 곱한 것이에요. 빼도 x만 남지 않아요.`], [`왼쪽만 ${a}~으로 나누어요`, one], [`양변에 ${a}~을 곱해요`, `왼쪽이 ${a * a}x가 돼요. x만 남지 않아요.`]], h: '곱한' },
    { L: `{x/${a}}`, R: x, x: x * a, ok: `양변에 ${a}~을 곱해요`, b: `양변에 ${a}~을 곱하면`, w: [[`양변을 ${a}~으로 나누어요`, '이미 나누어진 x를 한 번 더 나누게 돼요.'], [`왼쪽에만 ${a}~을 곱해요`, one], [`양변에 ${a}~을 더해요`, 'x를 나눈 식이에요. 나눈 것을 없앨 방법을 찾아요.']], h: '나눈' },
  ][f], e = `${c.L} = ${c.R}`
  return choice({
    q: `등식 ${e}~을 x = (수) 꼴로 바르게 고치려면 어떻게 해야 할까요?`, eq: `${e}~이에요. 등식이 그대로 맞으면서 왼쪽에 x만 남아야 해요. 어떻게 할까요?`, right: c.ok, wrongs: c.w,
    ...(f % 2 === 0 && { fig: { type: 'balance', left: c.L, right: String(c.R), alt: `양쪽이 수평인 저울이에요. 왼쪽은 ${c.L}, 오른쪽은 ${c.R}~이에요.` } }),
    basis: `등식의 양변에 같은 계산을 해도 등식은 성립한다. ${c.b} x = ${c.x}이다.`, explain: `양쪽에 똑같이 계산해야 등식이 그대로 맞아요. ${c.b} x = ${c.x}~이에요.`,
    hints: ['저울을 떠올려요. 양쪽에 똑같이 해야 수평이 유지돼요.', `${c.h} 수를 없애려면 반대로 어떤 계산을 할까요?`], calc: `${e} → x = ${c.x}`,
  })
})

gen('transpose', 'm18', '이항', 'basic', 2, r => {
  const a = int(r, 2, 7), x = int(r, 2, 8), b = sign(r) * int(r, 1, 9), c = a * x + b; if (c === 0 || Math.abs(c) === Math.abs(b)) return null
  const e = `${lin(a, b)} = ${num(c)}`, B = b < 0 ? `−${-b}` : `+${b}`
  return choice({
    q: `방정식 ${e}에서 ${B}~을 이항하면 무엇일까요?`, eq: `${e}에서 ${B}~을 등호 오른쪽으로 옮겨요. 바르게 옮긴 것은 어느 것일까요?`, right: `${a}x = ${num(c)} ${plus(-b)}`,
    wrongs: [[`${a}x = ${num(c)} ${plus(b)}`, '등호를 건너면 부호가 바뀌어야 해요.'], [`−${a}x = ${num(c)} ${plus(-b)}`, '옮기지 않은 항의 부호는 그대로 두어요.'], [`${a}x = ${num(-c)} ${plus(-b)}`, '원래 오른쪽에 있던 수의 부호는 그대로 두어요.']],
    basis: `이항은 한 변에 있는 항을 부호를 바꾸어 다른 변으로 옮기는 것이다. ${B}~은 ${b < 0 ? '+' : '−'}${Math.abs(b)}~이 된다.`, explain: '등호를 건너간 항만 부호가 바뀌어요. 다른 항은 그대로예요.',
    hints: ['옮기는 항은 하나뿐이에요. 나머지는 그대로 써요.', '+는 −로, −는 +로 바꾸어 옮겨요.'], calc: `${e} → ${a}x = ${num(c - b)} → x = ${x}`,
  })
})
gen('solve-linear', 'm18', '일차방정식의 풀이', 'core', 2, r => {
  const x = sign(r) * int(r, 1, 9), c = r() < 0.5 ? 0 : int(r, 1, 5), g = int(r, 2, 6), a = g + c, b = sign(r) * int(r, 1, 12), d = g * x + b
  if (!d) return null
  const e = `${lin(a, b)} = ${lin(c, d)}`, m = d + b
  return short({
    q: `일차방정식 ${e}~을 풀면 x의 값은 얼마일까요?`, eq: `${e}~이에요. 이 식을 맞게 하는 x는 얼마일까요?`, ans: num(x),
    near: [...(m % g === 0 ? [[num(m / g), '이항할 때 부호를 바꾸었는지 확인해요.']] : []), [num(-x), '구한 값을 x에 넣어 봐요. 양쪽이 같아지는지 부호를 확인해요.'], [num(g * x), `마지막에 x의 계수 ${g}~으로 나누어야 해요.`]],
    fb: 'x가 있는 항은 왼쪽으로, 수는 오른쪽으로 모아 봐요.', basis: `이항하여 정리하면 ${g}x = ${num(g * x)}이므로 x = ${num(x)}이다.`, explain: `정리하면 ${g}x = ${num(g * x)}~이에요. 양변을 ${g}~으로 나누면 x = ${num(x)}~이에요.`,
    hints: [c ? 'x가 있는 항은 왼쪽으로, 상수항은 오른쪽으로 이항해요.' : '상수항을 오른쪽으로 이항해요.', '양쪽을 정리한 다음 x의 계수로 나누어요.'], calc: `${e} → ${g}x = ${num(g * x)} → x = ${num(x)}`,
  })
})
gen('solve-order', 'm18', '일차방정식의 풀이', 'adv', 4, r => {
  const x = sign(r) * int(r, 2, 9), c = int(r, 2, 5), g = int(r, 2, 5), a = g + c, b = sign(r) * int(r, 1, 9), d = g * x + b; if (!d) return null
  const seq = [`${lin(a, b)} = ${lin(c, d)}`, `${a}x − ${c}x = ${num(d)} ${plus(-b)}`, `${g}x = ${num(g * x)}`, `x = ${num(x)}`]
  return order({
    q: `일차방정식 ${seq[0]}~을 푸는 과정이에요. 순서대로 놓아 보세요.`, eq: `${seq[0]}부터 시작해요. x의 값을 구할 때까지 차례대로 놓아 보세요.`, seq,
    fb: '이항한 식, 정리한 식, x의 값의 차례로 이어지는지 봐요.', basis: '이항하고, 동류항을 정리한 뒤, 양변을 x의 계수로 나눈다.', explain: '먼저 이항해요. 그다음 양쪽을 정리하고, 마지막에 x의 계수로 나누어요.',
    hints: ['처음에는 주어진 방정식이 와요.', 'x가 있는 항을 한쪽으로 모은 식을 찾아봐요.'], calc: seq.join(' → '),
  })
})

gen('word-number', 'm19', '방정식 세우기', 'core', 3, r => {
  const x = int(r, 2, 15), k = int(r, 2, 6), b = int(r, 2, 15), m = r() < 0.5, c = k * x + (m ? -b : b), o = m ? '−' : '+'; if (c <= 0) return null
  const w = m ? '뺐더니' : '더했더니', u = k * x, bad = m ? c - b : c + b
  return short({
    q: `어떤 수를 ${k}배 한 뒤 ${b}~을 ${w} ${c}~이 되었어요. 어떤 수는 얼마일까요?`, eq: `어떤 수에 ${k}~을 곱해요. 거기에${m ? '서' : ''} ${b}~을 ${w} ${c}~이에요. 어떤 수는 얼마일까요?`, ans: String(x),
    near: [...(bad > 0 && bad % k === 0 ? [[String(bad / k), '이항할 때 부호를 바꾸었는지 확인해요.']] : []), [String(u), `${k}배를 하기 전의 수를 구해야 해요. 한 번 더 나누어요.`], ...(c % k === 0 ? [[String(c / k), `${b}~을 ${m ? '뺀' : '더한'} 것을 먼저 되돌려야 해요.`]] : []), [String(u * k), '곱하지 말고 나누어야 해요. 식을 세워 봐요.']],
    fb: `어떤 수를 x라고 하고, ‘${k}배’를 먼저 식으로 써 봐요.`, basis: `어떤 수를 x라 하면 ${k}x ${o} ${b} = ${c}, ${k}x = ${u}이므로 x = ${x}이다.`, explain: `${k}x ${o} ${b} = ${c}~을 풀면 x = ${x}~이에요. 넣어서 확인하면 ${k} × ${x} ${o} ${b} = ${c}~이에요.`,
    hints: ['어떤 수를 x라고 해요.', `${k}x ${o} ${b} = ${c}~을 풀어요.`], calc: `${k}x ${o} ${b} = ${c} → x = ${x}`,
  })
})
gen('word-buy', 'm19', '방정식 세우기', 'core', 3, r => {
  const p = 100 * int(r, 4, 15), n = int(r, 3, 9), q = 100 * int(r, 5, 20), T = p * n + q, [a, b] = pick(r, [['빵', '우유'], ['귤', '주스'], ['지우개', '필통'], ['쿠키', '코코아']]); if (p === q) return null
  return short({
    q: `한 개에 ${p}원인 ${a} 몇 개와 ${q}원짜리 ${b} 한 개를 사고 모두 ${T}원을 냈어요. ${a}~은 몇 개 샀을까요?`, eq: `${a}~은 한 개에 ${p}원이에요. ${b}~은 ${q}원이고, 한 개만 샀어요. 모두 ${T}원이에요. ${a}~은 몇 개일까요?`, ans: String(n), unit: '개',
    near: [...(T % p === 0 ? [[String(T / p), `${b} 값도 들어 있어요. 전체 돈에서 ${b} 값을 먼저 빼요.`]] : []), [String(n + 1), `${n + 1}개를 사면 모두 ${p * (n + 1) + q}원이에요. 낸 돈과 비교해 봐요.`], [String(n - 1), `${n - 1}개를 사면 모두 ${p * (n - 1) + q}원이에요. 낸 돈과 비교해 봐요.`]],
    fb: `${a}의 개수를 x개라고 하고, ${a} 값과 ${b} 값을 더해 식을 세워 봐요.`, basis: `${a}의 개수를 x라 하면 ${p}x + ${q} = ${T}, ${p}x = ${p * n}이므로 x = ${n}이다.`, explain: `${p}x + ${q} = ${T}~을 풀면 x = ${n}~이에요. ${a}~은 ${n}개예요.`,
    hints: [`${a}의 개수를 x개라고 하면 ${a} 값은 ${p}x원이에요.`, `${a} 값에 ${b} 값 ${q}원을 더하면 ${T}원이에요.`], calc: `${p}x + ${q} = ${T} → x = ${n}`,
  })
})

/* ════════ Ⅲ. 좌표평면과 그래프 ════════ */
gen('quadrant', 'm20', '사분면', 'basic', 2, r => {
  const x = sign(r) * int(r, 1, 9), y = sign(r) * int(r, 1, 9), k = x > 0 ? (y > 0 ? 1 : 4) : (y > 0 ? 2 : 3), name = n => `제${n}사분면`
  const S = { 1: ['양수', '양수'], 2: ['음수', '양수'], 3: ['음수', '음수'], 4: ['양수', '음수'] }, near = { 1: [3, 2, 4], 2: [4, 1, 3], 3: [1, 2, 4], 4: [2, 1, 3] }[k]
  return choice({
    q: `점 (${num(x)}, ${num(y)})~은 어느 사분면 위의 점일까요?`, eq: `점 (${num(x)}, ${num(y)})~을 좌표평면에 찍어요. 어느 사분면에 있을까요?`, right: name(k),
    wrongs: near.map(n => [name(n), `이곳에 있는 점은 x좌표가 ${S[n][0]}, y좌표가 ${S[n][1]}예요. 주어진 점의 부호와 비교해 봐요.`]),
    basis: `x좌표가 ${S[k][0]}, y좌표가 ${S[k][1]}이므로 ${name(k)} 위의 점이다.`, explain: `x좌표가 ${S[k][0]}라서 y축의 ${x > 0 ? '오른쪽' : '왼쪽'}, y좌표가 ${S[k][1]}라서 x축의 ${y > 0 ? '위쪽' : '아래쪽'}이에요.`,
    hints: ['괄호 안의 앞의 수가 x좌표, 뒤의 수가 y좌표예요.', '오른쪽 위가 첫째이고, 시계 반대 방향으로 번호가 커져요.'], calc: `x ${x > 0 ? '>' : '<'} 0, y ${y > 0 ? '>' : '<'} 0`,
  })
})
gen('coord-read', 'm20', '점의 좌표', 'basic', 2, r => {
  const x = sign(r) * int(r, 1, 5), y = sign(r) * int(r, 1, 5), n = pick(r, ['A', 'B', 'C', 'P']), pt = (a, b) => `(${num(a)}, ${num(b)})`; if (Math.abs(x) === Math.abs(y)) return null
  return choice({
    q: `좌표평면 위의 점 ${n}의 좌표는 무엇일까요?`, eq: `점 ${n}~이 어디에 있는지 봐요. 가로 위치, 세로 위치의 차례로 쓴 것은 어느 것일까요?`, right: pt(x, y),
    wrongs: [[pt(y, x), 'x좌표와 y좌표의 자리가 바뀌었어요. 가로 위치를 먼저 써요.'], [pt(-x, y), '원점에서 오른쪽인지 왼쪽인지 다시 봐요.'], [pt(x, -y), '원점에서 위쪽인지 아래쪽인지 다시 봐요.']],
    fig: { type: 'plane', x: [-6, 6], y: [-6, 6], points: [{ x, y, l: n }], alt: `원점에서 ${x > 0 ? '오른쪽' : '왼쪽'}으로 ${Math.abs(x)}칸, ${y > 0 ? '위쪽' : '아래쪽'}으로 ${Math.abs(y)}칸 움직인 곳에 점 ${n}~이 있어요.` },
    basis: `점 ${n}에서 x축, y축에 각각 수선을 그어 읽으면 x좌표는 ${num(x)}, y좌표는 ${num(y)}이다.`, explain: `가로로 ${num(x)}, 세로로 ${num(y)}인 곳이에요. x좌표를 먼저 써요.`,
    hints: ['점에서 x축까지 곧게 선을 그어 만나는 수를 읽어요.', '괄호 안에는 x좌표를 앞에, y좌표를 뒤에 써요.'], calc: `x = ${num(x)}, y = ${num(y)}`,
  })
})

gen('graph-rest', 'm21', '그래프', 'core', 3, r => {
  const [when, what, m, u, only] = pick(r, [['물통에 물을 넣을 때', '물의 높이', 'cm', '분', 1], ['드론을 날릴 때', '드론의 높이', 'm', '분', 0], ['승강기가 움직일 때', '승강기의 높이', 'm', '초', 0]])
  const t1 = int(r, 1, 5), v = int(r, 2, 5), t2 = t1 + v, t3 = t2 + int(r, 1, 4), h = int(r, 2, 6), h2 = only || r() < 0.5 ? h + int(r, 1, 3) : 0
  return t3 <= 12 && short({
    q: `그래프는 ${when} 시간에 따른 ${what}~을 나타내요. ${what}~이 변하지 않은 시간은 몇 ${u} 동안일까요?`, eq: `그래프에서 선이 평평한 곳을 찾아요. ${what}~이 그대로인 시간은 몇 ${u} 동안일까요?`, ans: String(v), unit: u,
    near: [[String(t2), `변하지 않는 구간이 끝난 때예요. 시작한 때부터 몇 ${u}인지 구해요.`], [String(t1), '변하지 않는 구간이 시작된 때예요. 끝난 때도 찾아봐요.'], [String(h), '세로축의 높이를 읽었어요. 시간은 가로축에서 읽어요.'], [String(t3), '전체 시간이에요. 선이 평평한 부분만 봐요.']],
    fb: '선이 평평한 부분의 시작과 끝을 가로축에서 읽어 봐요.',
    fig: { type: 'plane', x: [0, t3], y: [0, Math.max(h, h2) + 1], lines: [{ pts: [[0, 0], [t1, h], [t2, h], [t3, h2]] }], xl: `시간(${u})`, yl: `높이(${m})`, alt: `꺾은선 그래프예요. 0${u}부터 ${t1}${u}까지 올라가고, ${t2}${u}까지 평평하고, ${t3}${u}까지 ${h2 > h ? '다시 올라가요' : '내려가요'}.` },
    basis: `그래프가 x축에 평행한 구간은 ${t1}${u}부터 ${t2}${u}까지이므로 ${t2} − ${t1} = ${v}(${u})이다.`, explain: `${t1}${u}부터 ${t2}${u}까지 선이 평평해요. ${t2} − ${t1} = ${v}~이에요.`,
    hints: ['높이가 그대로이면 선이 평평해요.', '평평한 부분이 끝난 때에서 시작한 때를 빼요.'], calc: `${t2} − ${t1} = ${v}`,
  })
})

gen('prop-value', 'm22', '정비례', 'core', 2, r => {
  const a = int(r, 2, 9), x = int(r, 1, 6), z = int(r, 2, 10), y = a * x, v = a * z; if (x === z) return null
  return short({
    q: `y가 x에 정비례하고, x = ${x}일 때 y = ${y}~이에요. x = ${z}일 때 y의 값은 얼마일까요?`, eq: `x가 2배, 3배가 되면 y도 2배, 3배가 돼요. x가 ${x}일 때 y는 ${y}~이에요. x가 ${z}일 때 y는 얼마일까요?`, ans: String(v),
    near: [[num(y + z - x), 'x가 변한 만큼 더하거나 뺐어요. 몇 배가 되었는지 봐요.'], [String(a), 'x가 1일 때 y의 값이에요. 이 수에 x를 곱해요.'], [String(y * z), '처음의 y에 x를 바로 곱했어요. x가 1일 때 y의 값부터 구해요.']],
    fb: 'y = ax에 처음의 두 수를 넣어 a부터 구해 봐요.', basis: `y = ax에 x = ${x}, y = ${y}~을 대입하면 a = ${a}이고, x = ${z}일 때 y = ${a} × ${z} = ${v}이다.`, explain: `y = ${a}x예요. x에 ${z}~을 넣으면 ${a} × ${z} = ${v}~이에요.`,
    hints: ['y = ax라고 놓고 a의 값을 먼저 구해요.', `${y}~을 ${x}~으로 나누면 a의 값이에요. 그 값에 ${z}~을 곱해요.`], calc: `${y} ÷ ${x} = ${a}, ${a} × ${z} = ${v}`,
  })
})
gen('prop-graph', 'm22', '정비례 그래프', 'core', 2, r => {
  const [n, d] = pick(r, [[2, 1], [3, 1], [4, 1], [1, 2], [1, 3], [3, 2], [2, 3], [1, 4]]), s = sign(r), y = s * n, F = (p, q) => `y = ${fr(p, q, 'x')}`
  return choice({
    q: `그래프는 원점과 점 (${d}, ${num(y)})~을 지나는 직선이에요. 이 그래프가 나타내는 식은 무엇일까요?`, eq: `직선이 원점과 점 (${d}, ${num(y)})~을 지나요. 이 직선의 식은 어느 것일까요?`, right: F(y, d),
    wrongs: [[F(-y, d), `x가 ${d}일 때 y의 값을 구해 봐요. 부호가 달라요.`], [F(s * d, n), 'x의 값과 y의 값을 바꾸어 넣었어요. 순서쌍의 앞이 x예요.'], [`y = ${lin(1, y - d)}`, 'x에 0을 넣으면 y가 0이 아니에요. 그래프는 원점을 지나요.'], [`y = ${lin(1, y + d)}`, 'x에 0을 넣으면 y가 0이 아니에요. 그래프는 원점을 지나요.']],
    fig: { type: 'plane', x: [-5, 5], y: [-5, 5], lines: [{ a: Math.round(y / d * 1e4) / 1e4 }], points: [{ x: d, y, l: 'A' }], alt: `원점과 점 A(${d}, ${num(y)})~을 지나는 직선이에요.` },
    basis: `원점을 지나는 직선이므로 y = ax이고, x = ${d}, y = ${num(y)}~을 대입하면 a = ${fr(y, d)}이다.`, explain: `원점을 지나는 직선은 y = ax 꼴이에요. 점의 좌표를 넣으면 a는 ${fr(y, d)}~이에요.`,
    hints: ['정비례 관계의 그래프는 y = ax로 나타내요.', `x에 ${d}, y에 ${num(y)}~을 넣어 a의 값을 구해요.`], calc: `${num(y)} = a × ${d} → a = ${fr(y, d)}`,
  })
})
gen('inv-value', 'm23', '반비례', 'core', 2, r => {
  const k = pick(r, [6, 8, 10, 12, 16, 18, 20, 24, 30, 36]), D = [...Array(k)].map((_, i) => i + 1).filter(d => k % d === 0), x = pick(r, D.slice(0, -1)), z = pick(r, D.slice(0, -1)), y = k / x, v = k / z; if (x === z) return null
  return short({
    q: `y가 x에 반비례하고, x = ${x}일 때 y = ${y}~이에요. x = ${z}일 때 y의 값은 얼마일까요?`, eq: `x와 y를 곱한 값이 항상 같아요. x가 ${x}일 때 y는 ${y}~이에요. x가 ${z}일 때 y는 얼마일까요?`, ans: String(v),
    near: [...(y * z % x === 0 ? [[String(y * z / x), '정비례로 계산했어요. 반비례는 x와 y의 곱이 항상 같아요.']] : []), [String(k), 'x와 y를 곱한 값이에요. 이 수를 x로 나누어요.'], ...(y - z + x > 0 ? [[String(y - z + x), 'x가 변한 만큼 빼거나 더했어요. x와 y의 곱을 이용해요.']] : []), [String(k * z), '곱하지 않고 나누어야 해요.']],
    fb: 'x와 y를 곱한 값을 먼저 구해 봐요. 그 값은 변하지 않아요.', basis: `xy의 값이 ${x} × ${y} = ${k}~으로 일정하므로 x = ${z}일 때 y = ${k} ÷ ${z} = ${v}이다.`, explain: `x와 y의 곱은 항상 ${k}~이에요. ${k} ÷ ${z} = ${v}~이에요.`,
    hints: ['반비례하면 x와 y의 곱이 항상 같아요.', `${x} × ${y}~을 구한 다음 ${z}~으로 나누어요.`], calc: `${x} × ${y} = ${k}, ${k} ÷ ${z} = ${v}`,
  })
})
gen('inv-form', 'm23', '반비례 관계식', 'core', 2, r => {
  const x = int(r, 2, 6), y = sign(r) * int(r, 2, 9), k = x * y, I = n => `y = ${n < 0 ? '−' : ''}{${Math.abs(n)}/x}`; if (Math.abs(y) === x) return null
  return choice({
    q: `y가 x에 반비례하고, x = ${x}일 때 y = ${num(y)}~이에요. x와 y 사이의 관계를 나타낸 식은 무엇일까요?`, eq: `x와 y를 곱한 값이 항상 같아요. x가 ${x}일 때 y는 ${num(y)}~이에요. 맞는 식은 어느 것일까요?`, right: I(k),
    wrongs: [[`y = ${fr(y, x, 'x')}`, '정비례 관계의 식이에요. 반비례는 x가 분모에 있어요.'], [I(y), `x에 ${x}~을 넣어 봐요. y의 값이 문제와 같은지 확인해요.`], [`y = ${num(k)}x`, 'x를 곱하는 식은 정비례예요. x가 분모에 있는 식을 찾아요.']],
    basis: `y = {a/x}에 x = ${x}, y = ${num(y)}~을 대입하면 a = ${x} × ${par(y)} = ${num(k)}이다.`, explain: `x와 y를 곱하면 항상 ${num(k)}~이에요. 이 수를 x로 나눈 식이에요.`,
    hints: ['반비례 관계의 식은 y = {a/x} 꼴이에요.', 'a는 x의 값과 y의 값을 곱하면 나와요.'], calc: `a = ${x} × ${par(y)} = ${num(k)}`,
  })
})

/* ════════ Ⅳ. 기본 도형 ════════ */
gen('midpoint', 'm24', '중점', 'basic', 2, r => {
  const m = int(r, 2, 15), [A, M, B] = pick(r, [['A', 'M', 'B'], ['C', 'N', 'D'], ['P', 'M', 'Q']]), half = r() < 0.6, g = half ? 2 * m : m, v = half ? m : 2 * m
  const X = half ? `${A}${B}` : `${A}${M}`, Y = half ? `${A}${M}` : `${A}${B}`
  return short({
    q: `점 ${M}~은 선분 ${A}${B}의 중점이에요. 선분 ${X}의 길이가 ${g} cm일 때, 선분 ${Y}의 길이는 몇 cm일까요?`, eq: `점 ${M}~은 선분 ${A}${B}의 한가운데에 있어요. 선분 ${X}의 길이는 ${g} cm예요. 선분 ${Y}의 길이는 몇 cm일까요?`, ans: String(v), unit: 'cm',
    near: half ? [[String(2 * g), '선분의 일부는 전체보다 짧아요. 2배를 하지 말고 반으로 나누어요.'], [String(g), '전체 길이를 그대로 썼어요. 중점은 선분을 둘로 똑같이 나누어요.']] : [[String(g / 2), '전체는 일부보다 길어요. 똑같은 길이가 두 개 있어요.'], [String(g), '반쪽 길이를 그대로 썼어요. 나머지 반쪽도 생각해요.']],
    fb: '그림에 주어진 길이를 써 보고, 어느 쪽이 더 긴지 비교해 봐요.', fig: { type: 'segment', points: [A, M, B], alt: `선분 ${A}${B}의 한가운데에 점 ${M}~이 있어요.` },
    basis: `중점은 선분의 길이를 이등분하므로 ${half ? `${g} ÷ 2` : `${g} × 2`} = ${v}(cm)이다.`, explain: half ? `중점은 선분을 똑같이 둘로 나누어요. ${g} ÷ 2 = ${v}~이에요.` : `선분 ${M}${B}의 길이도 ${g} cm예요. 두 길이를 더하면 ${v} cm예요.`,
    hints: [`선분 ${A}${M}~과 선분 ${M}${B}의 길이는 같아요.`, half ? '전체를 똑같이 둘로 나누어요.' : '똑같은 길이 두 개를 더해요.'], calc: half ? `${g} ÷ 2 = ${v}` : `${g} × 2 = ${v}`,
  })
})

gen('cross-angle', 'm25', '맞꼭지각', 'basic', 2, r => {
  const v = int(r, 31, 79), k = pick(r, ['c', 'c', 'b', 'd']), op = k === 'c', a = op ? v : 180 - v
  return short({
    q: `두 직선이 한 점에서 만나고 ∠a의 크기가 ${v}°예요. ∠${k}의 크기는 몇 도일까요?`, eq: `두 직선이 만나서 각 네 개가 생겼어요. ∠a는 ${v}°예요. ∠${k}~은 몇 도일까요?`, ans: String(a), unit: '°',
    near: [op ? [String(180 - v), '이웃한 각의 크기를 구했어요. 마주 보는 각을 찾아요.'] : [String(v), '두 각은 마주 보는 각이 아니라 이웃한 각이에요. 평각을 이용해요.'], [String(90 - v), '두 직선이 수직으로 만난 것이 아니에요. 직각을 쓰지 않아요.'], [String(180 + v), '각을 더했어요. 이 각은 평각보다 작아요.']],
    fb: '두 각이 마주 보는지, 나란히 이웃하는지 그림에서 먼저 봐요.', fig: { type: 'cross', labels: ['a', 'b', 'c', 'd'], alt: '두 직선이 한 점에서 만나 각 a, b, c, d가 차례로 생겼어요. a와 c가 마주 보고, b와 d가 마주 봐요.' },
    basis: op ? `∠a와 ∠c는 맞꼭지각이므로 크기가 같다. ∠c = ${a}°이다.` : `∠a와 ∠${k}~을 합하면 평각이므로 ∠${k} = 180° − ${v}° = ${a}°이다.`, explain: op ? '∠a와 ∠c는 마주 보는 맞꼭지각이에요. 맞꼭지각의 크기는 서로 같아요.' : `∠a와 ∠${k}~을 합하면 평각인 180°예요. 180° − ${v}° = ${a}°예요.`,
    hints: op ? ['∠a와 ∠c는 서로 마주 보고 있어요.', '맞꼭지각의 크기는 어떤 관계인지 떠올려요.'] : [`∠a와 ∠${k}~은 이웃해 있어요.`, '두 각을 합하면 평각이 돼요.'], calc: op ? `∠c = ∠a = ${a}°` : `180° − ${v}° = ${a}°`,
  })
})

const BOX = { A: [0, 0, 1], B: [1, 0, 1], C: [1, 1, 1], D: [0, 1, 1], E: [0, 0, 0], F: [1, 0, 0], G: [1, 1, 0], H: [0, 1, 0] }
const EDGES = ['AB', 'BC', 'CD', 'AD', 'EF', 'FG', 'GH', 'EH', 'AE', 'BF', 'CG', 'DH']
const axis = e => BOX[e[0]].findIndex((v, i) => v !== BOX[e[1]][i])
const boxRel = (a, b) => axis(a) === axis(b) ? '평행' : [...a].some(v => b.includes(v)) ? '만남' : '꼬임'
gen('skew-edge', 'm26', '꼬인 위치', 'core', 2, r => {
  const e = pick(r, EDGES), by = k => shuffle(r, EDGES.filter(x => x !== e && boxRel(e, x) === k)), s = by('꼬임')[0], [m, n] = by('만남'), p = by('평행')[0]
  const meet = x => `모서리 ${x}~은 모서리 ${e}~과 점 ${[...x].find(v => e.includes(v))}에서 만나요.`
  return choice({
    q: `직육면체에서 윗면은 사각형 ABCD이고, 점 A, B, C, D의 바로 아래에 점 E, F, G, H가 차례로 있어요. 모서리 ${e}~과 꼬인 위치에 있는 모서리는 무엇일까요?`, eq: `상자 모양이에요. 윗면은 ABCD예요. 그 바로 아래에 E, F, G, H가 차례로 있어요. 모서리 ${e}~과 만나지도 않고 평행하지도 않은 모서리는 어느 것일까요?`,
    right: `모서리 ${s}`, wrongs: [[`모서리 ${p}`, `모서리 ${p}~은 모서리 ${e}~과 평행해요. 만나지 않아도 평행하면 꼬인 위치가 아니에요.`], [`모서리 ${m}`, meet(m)], [`모서리 ${n}`, meet(n)]],
    fig: { type: 'solid', kind: 'cuboid', alt: '직육면체예요. 윗면의 꼭짓점은 A, B, C, D이고, 그 바로 아래에 E, F, G, H가 차례로 있어요.' },
    basis: `모서리 ${s}~은 모서리 ${e}~과 만나지도 않고 평행하지도 않으므로 꼬인 위치에 있다.`, explain: '두 모서리는 만나지 않고 평행하지도 않아요. 이런 두 직선은 꼬인 위치에 있다고 해요.',
    hints: ['먼저 같은 꼭짓점에서 만나는 모서리를 빼요.', '남은 것 중에서 평행한 모서리도 빼요.'], calc: `${e}~과 평행 ${p}, 만남 ${m}, ${n}, 꼬인 위치 ${s}`,
  })
})

gen('parallel-angle', 'm27', '평행선의 성질', 'core', 2, r => {
  const v = int(r, 46, 79), [g, k, rel] = pick(r, [['a', 'e', '동위각'], ['b', 'f', '동위각'], ['c', 'g', '동위각'], ['d', 'h', '동위각'], ['c', 'e', '엇각'], ['d', 'f', '엇각'], ['a', 'f', ''], ['c', 'f', ''], ['d', 'e', '']])
  const G = 'aceg'.includes(g) ? v : 180 - v, a = rel ? G : 180 - G, mid = { a: 'e', c: 'e', d: 'f' }[g], midRel = g === 'a' ? '동위각' : '엇각'
  return short({
    q: `평행한 두 직선 l, m이 다른 한 직선과 만나요. ∠${g}의 크기가 ${G}°일 때, ∠${k}의 크기는 몇 도일까요?`, eq: `직선 l과 m은 평행해요. ∠${g}~은 ${G}°예요. ∠${k}~은 몇 도일까요?`, ans: String(a), unit: '°',
    near: [rel ? [String(180 - G), `평각에서 뺐어요. 두 각은 ${rel}이에요. ${rel}의 크기를 비교해 봐요.`] : [String(G), `∠${g}~과 ∠${k}~은 동위각도 엇각도 아니에요. ∠${mid}~을 먼저 구해 봐요.`], [String(Math.abs(90 - G)), '직각을 쓰지 않아요. 이웃한 두 각을 합하면 평각이에요.'], [String(360 - G), '한 바퀴에서 뺐어요. 이 각은 평각보다 작아요.']],
    fb: '두 각의 위치를 그림에서 짚어 봐요. 같은 쪽에 있는지, 엇갈려 있는지 살펴요.',
    fig: { type: 'parallel', labels: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], l: 'l', m: 'm', alt: '평행한 두 직선 l, m과 한 직선이 만나요. 위 교점의 각은 오른쪽 위부터 시계 반대 방향으로 a, b, c, d이고, 아래 교점의 각은 같은 차례로 e, f, g, h예요.' },
    basis: rel ? `l ∥ m이므로 ${rel}의 크기가 같다. ∠${k} = ∠${g} = ${a}°이다.` : `l ∥ m이므로 ∠${mid} = ∠${g} = ${G}°(${midRel})이고, ∠${k} = 180° − ${G}° = ${a}°이다.`,
    explain: rel ? `∠${g}~과 ∠${k}~은 ${rel}이에요. 두 직선이 평행하면 ${rel}의 크기는 같아요.` : `∠${mid}~은 ∠${g}의 ${midRel}이라서 ${G}°예요. ∠${mid}~과 ∠${k}~을 합하면 180°예요. 그래서 ∠${k}~은 ${a}°예요.`,
    hints: rel ? [`∠${g}~과 ∠${k}~은 ${rel}이에요.`, `두 직선이 평행할 때 ${rel}의 크기는 어떤 관계인지 떠올려요.`] : [`∠${g}의 ${midRel}~을 먼저 찾아봐요.`, `∠${mid}~과 ∠${k}~을 합하면 평각이에요.`], calc: rel ? `∠${k} = ∠${g} = ${a}°` : `180° − ${G}° = ${a}°`,
  })
})

gen('triangle-sides', 'm28', '세 변의 길이 관계', 'core', 2, r => {
  const T = a => a.map(x => `${x} cm`).join(', '), x = int(r, 3, 8), y = int(r, x, 10), z = int(r, y, x + y - 1)
  const a = int(r, 2, 6), b = int(r, a + 1, 9), c = int(r, 2, 6), d = int(r, c + 1, 9), e = int(r, 2, 5), f = int(r, e + 1, 8)
  const same = (p, q) => [T([p, q, p + q]), `가장 긴 변이 ${p + q} cm이고 나머지 두 변의 합도 ${p + q} cm예요. 이러면 세 변이 한 직선에 겹쳐요.`]
  const over = (p, q, k) => [T([p, q, p + q + k]), `나머지 두 변을 이어도 ${p + q} cm예요. 가장 긴 변 ${p + q + k} cm보다 짧아서 만나지 않아요.`]
  return choice({
    q: '세 변의 길이가 다음과 같을 때, 삼각형을 작도할 수 있는 것은 무엇일까요?', eq: '막대 세 개로 삼각형을 만들어요. 만들 수 있는 길이는 어느 것일까요?', right: T([x, y, z]), wrongs: [same(a, b), over(c, d, int(r, 1, 3)), over(e, f, int(r, 1, 3))],
    basis: `가장 긴 변의 길이가 나머지 두 변의 길이의 합보다 작아야 한다. ${z} < ${x} + ${y}이다.`, explain: `가장 긴 변 ${z} cm가 나머지 두 변의 합 ${x + y} cm보다 짧아요. 그래서 삼각형을 만들 수 있어요.`,
    hints: ['가장 긴 변과 나머지 두 변의 합을 비교해요.', '가장 긴 변이 나머지 두 변의 합보다 짧아야 해요.'], calc: `${z} < ${x} + ${y} = ${x + y}`,
  })
})

gen('congruence', 'm29', '합동', 'core', 2, r => {
  const [i, j, k] = shuffle(r, [0, 1, 2]), X = 'ABC', Y = 'DEF', side = (p, q, l) => { const [a, b] = asc([p, q]); return `${X[a]}${X[b]} = ${Y[a]}${Y[b]} = ${l} cm` }, ang = (p, d) => `∠${X[p]} = ∠${Y[p]} = ${d}°`
  const a = int(r, 5, 9), b = int(r, 5, 9), c = int(r, 5, 9), d = 5 * int(r, 7, 14), e = 5 * int(r, 7, 14), [s1, s2] = pick(r, [[8, 5], [10, 6], [12, 7], [10, 7]])
  const [SSS, SAS, ASA, NO] = ['SSS 합동이에요', 'SAS 합동이에요', 'ASA 합동이에요', '합동인지 알 수 없어요']
  const t = [
    { ok: SSS, g: [side(i, j, a), side(j, k, b), side(i, k, c)], b: '대응하는 세 변의 길이가 각각 같다.', w: '대응하는 세 변의 길이가 각각 같아요.', h: '각은 주어지지 않았어요. 길이가 같은 변이 몇 쌍인지 세어요.' },
    { ok: SAS, g: [side(i, j, a), side(j, k, b), ang(j, d)], b: '대응하는 두 변의 길이가 각각 같고 그 끼인각의 크기가 같다.', w: '대응하는 두 변의 길이가 각각 같고, 그 사이에 끼인 각의 크기가 같아요.', h: `두 변과 ∠${X[j]}~이 주어졌어요. 이 각이 두 변 사이에 있는지 봐요.` },
    { ok: ASA, g: [side(i, j, a), ang(i, d), ang(j, e)], b: '대응하는 한 변의 길이가 같고 그 양 끝 각의 크기가 각각 같다.', w: '대응하는 한 변의 길이가 같고, 그 양 끝 각의 크기가 각각 같아요.', h: '한 변과 두 각이 주어졌어요. 두 각이 그 변의 양 끝에 있는지 봐요.' },
    { ok: NO, g: [ang(0, d), ang(1, e), ang(2, 180 - d - e)], b: '세 각의 크기만 같으면 크기가 다른 삼각형이 될 수 있다.', w: '세 각의 크기만 같으면 크기가 다른 삼각형이 될 수 있어요.', h: '모양이 같아도 크기가 다를 수 있는지 생각해 봐요.', first: ASA },
    { ok: NO, g: [side(i, j, s1), side(j, k, s2), ang(i, 30)], b: '주어진 각이 두 변의 끼인각이 아니므로 삼각형이 하나로 정해지지 않는다.', w: '주어진 각이 두 변 사이에 끼인 각이 아니에요. 이때는 서로 다른 삼각형이 두 개 생길 수 있어요.', h: `두 변과 ∠${X[i]}~이 주어졌어요. 이 각이 두 변 사이에 있는지 봐요.`, first: SAS },
  ][pick(r, [0, 0, 1, 1, 2, 2, 3, 4])]
  const fb = { [SSS]: '세 변의 길이가 모두 같다고 주어졌는지 세어 봐요.', [SAS]: '두 변과 그 사이에 끼인 각이 주어졌는지 봐요.', [ASA]: '한 변과 그 양 끝 각이 주어졌는지 봐요.', [NO]: '주어진 조건으로 삼각형이 하나로 정해지는지 다시 봐요.' }
  const others = [t.first, SAS, ASA, SSS, NO].filter((x, n, all) => x && x !== t.ok && all.indexOf(x) === n)
  return choice({
    q: `△ABC와 △DEF에서 ${t.g.join(', ')}예요. 두 삼각형에 대한 설명으로 옳은 것은 무엇일까요?`, eq: `삼각형 ABC와 삼각형 DEF가 있어요. ${t.g.join(', ')}예요. 맞는 말은 어느 것일까요?`, right: t.ok, wrongs: others.map(x => [x, fb[x]]),
    basis: t.b, explain: t.w, hints: ['주어진 것이 변인지 각인지 하나씩 세어 봐요.', t.h], calc: t.g.join(', '),
  })
})

/* ════════ Ⅴ. 평면도형의 성질 ════════ */
const NAME = { 3: '삼', 4: '사', 5: '오', 6: '육', 7: '칠', 8: '팔', 9: '구', 10: '십', 11: '십일', 12: '십이' }
gen('diagonals', 'm30', '대각선', 'core', 2, r => {
  const n = int(r, 5, 12), v = n * (n - 3) / 2, N = NAME[n] + '각형'
  return short({
    q: `${N}의 대각선은 모두 몇 개일까요?`, eq: `${N}에서 이웃하지 않는 두 꼭짓점을 이어요. 이런 선분은 모두 몇 개일까요?`, ans: String(v), unit: '개',
    near: [[String(n * (n - 3)), '같은 대각선을 두 번씩 세었어요. 반으로 나누어요.'], [String(n - 3), '한 꼭짓점에서 그은 대각선만 세었어요. 다른 꼭짓점도 생각해요.'], [String(n * (n - 1) / 2), '변까지 함께 세었어요. 변은 대각선이 아니에요.']],
    fb: '한 꼭짓점에서 그을 수 있는 대각선부터 세어 봐요.', ...(n <= 8 && { fig: { type: 'poly', n, alt: `${N}이에요.` } }),
    basis: `한 꼭짓점에서 그을 수 있는 대각선이 ${n - 3}개이므로 ${n} × ${n - 3} ÷ 2 = ${v}(개)이다.`, explain: `꼭짓점마다 ${n - 3}개씩 그을 수 있어요. 두 번씩 세었으니 ${n} × ${n - 3} ÷ 2 = ${v}~이에요.`,
    hints: ['한 꼭짓점에서 자기 자신과 양옆 꼭짓점에는 대각선을 그을 수 없어요.', '한 꼭짓점의 대각선 수에 꼭짓점의 수를 곱하고, 두 번씩 센 것을 반으로 나누어요.'], calc: `${n} × (${n} − 3) ÷ 2 = ${v}`,
  })
})
const triPts = (A, B) => { const t = x => Math.tan(x * Math.PI / 180), x = 6 * t(B) / (t(A) + t(B)); return [[0, 0], [6, 0], [x, x * t(A)].map(v => Math.round(v * 100) / 100)] }
gen('tri-exterior', 'm30', '삼각형의 외각의 성질', 'core', 2, r => {
  const A = 5 * int(r, 7, 16), B = 5 * int(r, 7, 16), v = A + B; if (A === B || v > 145) return null
  return choice({
    q: `삼각형 ABC에서 ∠A = ${A}°, ∠B = ${B}°예요. 꼭짓점 C에서의 외각의 크기는 몇 도일까요?`, eq: `삼각형 ABC에서 ∠A는 ${A}°, ∠B는 ${B}°예요. 꼭짓점 C의 외각 x는 몇 도일까요?`, right: `${v}°`,
    wrongs: [[`${180 - v}°`, '점 C의 내각을 구했어요. 묻는 각은 외각이에요.'], [`${360 - v}°`, '한 바퀴에서 뺐어요. 외각은 이웃하지 않는 두 내각과 관계가 있어요.'], [`${Math.abs(A - B)}°`, '두 각의 차를 구했어요. 외각과 두 내각의 관계를 다시 봐요.'], [`${180 - A}°`, '점 A의 외각을 구했어요. 점 C를 봐요.']],
    fig: { type: 'poly', pts: triPts(A, B), names: ['A', 'B', 'C'], angles: [`${A}°`, `${B}°`, ''], ext: 'x', alt: `∠A가 ${A}°, ∠B가 ${B}°인 삼각형 ABC예요. 점 C의 외각에 x라고 써 있어요.` },
    basis: `삼각형의 한 외각의 크기는 이웃하지 않는 두 내각의 크기의 합과 같으므로 ${A}° + ${B}° = ${v}°이다.`, explain: `외각은 이웃하지 않는 두 내각을 더한 것과 같아요. ${A}° + ${B}° = ${v}°예요.`,
    hints: ['점 C와 이웃하지 않는 두 내각은 ∠A와 ∠B예요.', '삼각형의 한 외각은 이웃하지 않는 두 내각의 합과 같아요.'], calc: `${A}° + ${B}° = ${v}°`,
  })
})
gen('poly-angle-sum', 'm31', '내각의 크기의 합', 'basic', 2, r => {
  const n = int(r, 5, 12), v = 180 * (n - 2), N = NAME[n] + '각형'
  return short({
    q: `${N}의 내각의 크기의 합은 몇 도일까요?`, eq: `${N}의 안쪽 각을 모두 더하면 몇 도일까요?`, ans: String(v), unit: '°',
    near: [[String(180 * n), '삼각형의 수를 변의 수와 같게 생각했어요. 나누어진 삼각형을 다시 세어 봐요.'], [String(180 * (n - 1)), '나누어진 삼각형의 수를 다시 세어 봐요.'], ['360', '외각의 크기의 합이에요. 내각의 크기의 합을 구해요.']],
    fb: '한 꼭짓점에서 대각선을 그어 삼각형 몇 개로 나누어지는지 세어 봐요.', ...(n <= 8 && { fig: { type: 'poly', n, diag: 'one', alt: `한 꼭짓점에서 대각선을 모두 그은 ${N}이에요.` } }),
    basis: `한 꼭짓점에서 대각선을 그으면 삼각형 ${n - 2}개로 나누어지므로 180° × ${n - 2} = ${v}°이다.`, explain: `삼각형 ${n - 2}개로 나눌 수 있어요. 180° × ${n - 2} = ${v}°예요.`,
    hints: ['한 꼭짓점에서 대각선을 모두 그어 삼각형으로 나누어요.', `삼각형의 수는 변의 수 ${n}보다 2만큼 작아요. 그 수에 180°를 곱해요.`], calc: `180° × (${n} − 2) = ${v}°`,
  })
})
gen('regular-interior', 'm31', '정다각형의 한 내각', 'core', 2, r => {
  const n = pick(r, [5, 6, 8, 9, 10, 12]), S = 180 * (n - 2), v = S / n, N = `정${NAME[n]}각형`
  return choice({
    q: `${N}의 한 내각의 크기는 몇 도일까요?`, eq: `${N}은 안쪽 각의 크기가 모두 같아요. 안쪽 각 하나는 몇 도일까요?`, right: `${v}°`,
    wrongs: [[`${360 / n}°`, '한 외각의 크기를 구했어요. 묻는 각은 내각이에요.'], [`${S}°`, '내각을 모두 더한 값이에요. 각의 개수로 나누어요.'], [`${360 - v}°`, '한 바퀴에서 뺀 각이에요. 내각의 합부터 구해요.']],
    ...(n <= 8 && { fig: { type: 'poly', n, alt: `${N}이에요.` } }),
    basis: `내각의 크기의 합은 180° × ${n - 2} = ${S}°이고 내각 ${n}개의 크기가 모두 같으므로 ${S}° ÷ ${n} = ${v}°이다.`, explain: `내각의 합 ${S}°를 각의 개수 ${n}~으로 나누면 ${v}°예요.`,
    hints: [`먼저 ${NAME[n]}각형의 내각의 합을 구해요.`, `그 합을 각의 개수 ${n}~으로 나누어요.`], calc: `180° × (${n} − 2) ÷ ${n} = ${v}°`,
  })
})

gen('arc-ratio', 'm32', '중심각과 정비례', 'core', 2, r => {
  const x = pick(r, [20, 30, 40, 45, 50, 60]), k = int(r, 2, 4), l = int(r, 2, 9), back = r() < 0.35, y = x * k, v = back ? l : l * k, given = back ? l * k : l, p = back ? y : x, q = back ? x : y
  return y <= 180 && short({
    q: `한 원에서 중심각의 크기가 ${p}°인 부채꼴의 호의 길이가 ${given} cm예요. 중심각의 크기가 ${q}°인 부채꼴의 호의 길이는 몇 cm일까요?`, eq: `같은 원에서 부채꼴 두 개를 그려요. 중심각이 ${p}°이면 호의 길이는 ${given} cm예요. 중심각이 ${q}°이면 호의 길이는 몇 cm일까요?`, ans: String(v), unit: 'cm',
    near: [[String(given), '중심각이 달라졌어요. 호의 길이도 함께 변해요.'], [String(back ? given * k : k), back ? '중심각이 작아졌어요. 호의 길이도 짧아져야 해요.' : '몇 배인지만 구했어요. 처음 호의 길이에 곱해요.'], [String(given + k), '더하지 않아요. 중심각이 몇 배인지 봐요.']],
    fb: '두 중심각을 나누어 몇 배인지 먼저 구해 봐요.', basis: `한 원에서 호의 길이는 중심각의 크기에 정비례한다. 중심각이 ${back ? `{1/${k}}` : k}배이므로 ${given} ${back ? '÷' : '×'} ${k} = ${v}(cm)이다.`,
    explain: back ? `${p}°를 ${k}~으로 나누면 ${q}°예요. 호의 길이도 ${k}~으로 나누면 ${v} cm예요.` : `중심각이 ${k}배가 되면 호의 길이도 ${k}배가 돼요. ${given} × ${k} = ${v}~이에요.`,
    hints: [`${y}°는 ${x}°의 몇 배인지 구해요.`, '중심각이 커진 만큼 호도 길어지고, 작아진 만큼 짧아져요.'], calc: back ? `${given} ÷ (${p} ÷ ${q}) = ${v}` : `${given} × (${q} ÷ ${p}) = ${v}`,
  })
})

const sectorPick = (r, ok) => { const deg = pick(r, [30, 45, 60, 90, 120, 135, 150, 240, 270]), R = int(r, 2, 12); return ok(R, deg) ? [R, deg] : null }
const sectorFig = (R, deg) => ({ type: 'sector', deg, r: `${R} cm`, angle: `${deg}°`, alt: `반지름의 길이가 ${R} cm, 중심각의 크기가 ${deg}°인 부채꼴이에요.` })
gen('arc-length', 'm33', '호의 길이', 'core', 2, r => {
  const s = sectorPick(r, (R, d) => 2 * R * d % 360 === 0); if (!s) return null
  const [R, d] = s, v = 2 * R * d / 360
  return choice({
    q: `반지름의 길이가 ${R} cm이고 중심각의 크기가 ${d}°인 부채꼴의 호의 길이는 몇 cm일까요?`, eq: `부채꼴의 반지름은 ${R} cm, 중심각은 ${d}°예요. 호의 길이는 몇 cm일까요?`, right: `${pi(v)} cm`,
    wrongs: [[`${pi(R * R * d, 360)} cm`, '부채꼴의 넓이를 구하는 방법으로 계산했어요. 원의 둘레부터 구해요.'], [`${pi(R * d, 360)} cm`, '원의 둘레를 구할 때 2를 빠뜨렸어요. 둘레는 2π × (반지름)이에요.'], [`${pi(2 * R)} cm`, '원 전체의 둘레예요. 중심각만큼만 구해요.'], [`${pi(2 * v)} cm`, '반지름 대신 지름을 넣었는지 확인해요.']],
    fig: sectorFig(R, d), basis: `(호의 길이) = 2π × ${R} × {${d}/360} = ${pi(v)}(cm)이다.`, explain: `원의 둘레는 ${pi(2 * R)} cm예요. 여기에 ${fr(d, 360)}~을 곱하면 ${pi(v)} cm예요.`,
    hints: [`반지름이 ${R} cm인 원의 둘레를 먼저 구해요.`, `그 둘레에 {${d}/360}~을 곱해요.`], calc: `2π × ${R} × {${d}/360} = ${pi(v)}`,
  })
})
gen('sector-area', 'm33', '부채꼴의 넓이', 'core', 2, r => {
  const s = sectorPick(r, (R, d) => R * R * d % 360 === 0); if (!s) return null
  const [R, d] = s, v = R * R * d / 360
  return choice({
    q: `반지름의 길이가 ${R} cm이고 중심각의 크기가 ${d}°인 부채꼴의 넓이는 몇 cm²일까요?`, eq: `부채꼴의 반지름은 ${R} cm, 중심각은 ${d}°예요. 이 부채꼴의 넓이는 몇 cm²일까요?`, right: `${pi(v)} cm²`,
    wrongs: [[`${pi(2 * R * d, 360)} cm²`, '호의 길이를 구하는 방법으로 계산했어요. 원의 넓이부터 구해요.'], [`${pi(R * R)} cm²`, '원 전체의 넓이예요. 중심각만큼만 구해요.'], [`${pi(2 * v)} cm²`, '2를 한 번 더 곱했어요. 원의 넓이는 π × (반지름) × (반지름)이에요.']],
    fig: sectorFig(R, d), basis: `(넓이) = π × ${R}² × {${d}/360} = ${pi(v)}(cm²)이다.`, explain: `원의 넓이는 ${pi(R * R)} cm²예요. 여기에 ${fr(d, 360)}~을 곱하면 ${pi(v)} cm²예요.`,
    hints: [`반지름이 ${R} cm인 원의 넓이를 먼저 구해요.`, `그 넓이에 {${d}/360}~을 곱해요.`], calc: `π × ${R}² × {${d}/360} = ${pi(v)}`,
  })
})

/* ════════ Ⅵ. 입체도형의 성질 ════════ */
gen('polyhedron-count', 'm34', '다면체', 'core', 2, r => {
  const n = int(r, 3, 8), k = pick(r, ['기둥', '뿔', '뿔대']), w = pick(r, ['면', '모서리', '꼭짓점']), N = `${NAME[n]}각${k}`, cone = k === '뿔'
  const T = cone ? {                                    // [개수, 셈, 해설, 가까운 오답]
    면: [n + 1, `${n} + 1`, `옆면이 ${n}개, 밑면이 1개 있어요.`, [[n, '옆면만 세었어요. 밑면도 세어요.'], [n + 2, '밑면을 두 개로 세었어요. 밑면이 몇 개인지 봐요.']]],
    모서리: [2 * n, `${n} × 2`, `밑면에 ${n}개, 옆에 ${n}개 있어요.`, [[n, '밑면에 있는 모서리만 세었어요. 옆에 있는 모서리도 세어요.'], [3 * n, '밑면이 두 개인 도형처럼 세었어요. 밑면의 수를 다시 봐요.']]],
    꼭짓점: [n + 1, `${n} + 1`, `밑면에 ${n}개, 꼭대기에 1개 있어요.`, [[n, '밑면의 꼭짓점만 세었어요. 뾰족한 꼭대기도 봐요.'], [2 * n, '밑면이 두 개인 도형처럼 세었어요. 꼭대기의 모양을 봐요.']]],
  } : {
    면: [n + 2, `${n} + 2`, `옆면이 ${n}개, 밑면이 2개 있어요.`, [[n, '옆면만 세었어요. 밑면도 세어요.'], [n + 1, '밑면을 하나만 세었어요. 위와 아래를 모두 봐요.']]],
    모서리: [3 * n, `${n} × 3`, `위, 아래, 옆에 ${n}개씩 있어요.`, [[2 * n, '두 밑면의 모서리만 세었어요. 옆에 있는 모서리도 세어요.'], [n, '한 곳의 모서리만 세었어요. 위, 아래, 옆을 나누어 세어요.']]],
    꼭짓점: [2 * n, `${n} × 2`, `두 밑면에 ${n}개씩 있어요.`, [[n, '한 밑면의 꼭짓점만 세었어요. 다른 밑면도 봐요.'], [n + 1, '꼭대기가 한 점인 도형처럼 세었어요. 윗면의 모양을 봐요.']]],
  }
  const [v, how, why, near] = T[w]
  return short({
    q: `${N}의 ${w}~은 모두 몇 개일까요?`, eq: `${N}~을 떠올려요. ${w}~은 모두 몇 개일까요?`, ans: String(v), unit: '개', near: [...near.map(([a, b]) => [String(a), b]), ...Object.values(T).map(x => [String(x[0]), `다른 것을 세었는지 봐요. ${w}의 수를 세어요.`])],
    fb: '밑면에 있는 것과 옆에 있는 것을 나누어 세어 봐요.', ...(k !== '뿔대' && n <= 6 && { fig: { type: 'solid', kind: (cone ? 'pyramid' : 'prism') + n, alt: `${N}이에요.` } }),
    basis: `${N}의 ${w}의 개수는 ${how} = ${v}(개)이다.`, explain: `${why} 그래서 모두 ${v}개예요.`,
    hints: [`밑면은 ${NAME[n]}각형이에요. 밑면이 몇 개인지 먼저 봐요.`, '밑면 쪽과 옆쪽을 나누어 센 다음 더해요.'], calc: `${N}: 면 ${T.면[0]}, 모서리 ${T.모서리[0]}, 꼭짓점 ${T.꼭짓점[0]}`,
  })
})

const TURN = {                                          // 돌리는 도형과 축, 이 답을 고른 학생에게 줄 말, 해설, 섞을 답
  원기둥: ['직사각형을 한 변', '위와 아래에 크기가 같은 원이 생기는 도형이에요. 돌린 모양과 비교해 봐요.', '직사각형의 한 변을 축으로 돌리면 위와 아래에 똑같은 원이 생겨요.', ['원뿔', '원뿔대', '구']],
  원뿔: ['직각삼각형을 직각을 낀 한 변', '꼭대기가 뾰족한 도형이에요. 돌린 모양과 비교해 봐요.', '축 위에 있는 꼭짓점이 뾰족한 꼭대기가 돼요.', ['원뿔대', '원기둥', '구']],
  구: ['반원을 지름', '어느 쪽에서 보아도 둥근 도형이에요. 돌린 모양과 비교해 봐요.', '반원의 둥근 선이 돌면서 공 모양이 돼요.', ['원기둥', '원뿔', '원뿔대']],
  원뿔대: ['사다리꼴을 평행한 두 변에 모두 수직인 변', '위와 아래에 크기가 다른 원이 생기는 도형이에요. 돌린 모양과 비교해 봐요.', '평행한 두 변의 길이가 달라서 위와 아래에 크기가 다른 원이 생겨요.', ['원뿔', '원기둥', '구']],
}
const CUT = { 원기둥: ['직사각형', 'cylinder', ['이등변삼각형', '원', '반원']], 원뿔: ['이등변삼각형', 'cone', ['직사각형', '원', '사다리꼴']], 원뿔대: ['사다리꼴', 'frustum', ['이등변삼각형', '직사각형', '원']], 구: ['원', 'sphere', ['반원', '직사각형', '이등변삼각형']] }
gen('revolution', 'm35', '회전체', 'basic', 2, r => {
  const k = pick(r, Object.keys(TURN))
  if (r() < 0.4) {
    const [f, , why, w] = TURN[k]
    return choice({
      q: `${f}~을 회전축으로 하여 한 바퀴 돌리면 어떤 입체도형이 될까요?`, eq: `${f}~을 축으로 한 바퀴 돌려요. 어떤 입체도형이 생길까요?`, right: k, wrongs: w.map(x => [x, TURN[x][1]]),
      basis: `${f}~을 회전축으로 하여 1회전 시킨 회전체는 ${k}이다.`, explain: why, hints: ['축에서 먼 쪽 선이 돌면서 겉면을 만들어요.', '돌린 뒤 위와 아래가 어떤 모양일지 떠올려 봐요.'], calc: `${f}~을 축으로 회전 → ${k}`,
    })
  }
  const flat = k !== '구' && r() < 0.4, side = CUT[k][0], right = flat ? '원' : side, cut = flat ? '회전축에 수직인 평면' : '회전축을 포함하는 평면'
  const FB = flat ? { 반원: '잘린 면의 반쪽만 생각했어요. 양쪽을 모두 봐요.', '': '축을 따라 세로로 자를 때와 헷갈리지 않았는지 봐요. 축에 수직으로 잘라요.' }
    : { 원: '축에 수직으로 자를 때 나오는 모양이에요. 축을 따라 세로로 잘라요.', 반원: '잘린 면의 반쪽만 생각했어요. 양쪽을 모두 봐요.', 직사각형: '위와 아래의 폭이 같은 도형을 자를 때 나오는 모양이에요.', 이등변삼각형: '꼭대기가 뾰족한 도형을 자를 때 나오는 모양이에요.', 사다리꼴: '위와 아래의 폭이 다른 도형을 자를 때 나오는 모양이에요.' }
  return choice({
    q: `${k}~을 ${cut}으로 잘랐을 때 생기는 단면의 모양은 무엇일까요?`, eq: flat ? `${k}~을 회전축에 수직으로, 가로로 잘라요. 잘린 면은 어떤 모양일까요?` : `${k}~을 회전축을 지나도록 세로로 잘라요. 잘린 면은 어떤 모양일까요?`, right,
    wrongs: (flat ? [side, '반원', side === '직사각형' ? '이등변삼각형' : '직사각형'] : CUT[k][2]).map(x => [x, FB[x] || FB['']]),
    fig: { type: 'solid', kind: CUT[k][1], alt: `입체도형 ${k}~이에요.` }, basis: flat ? '회전체를 회전축에 수직인 평면으로 자른 단면의 경계는 항상 원이다.' : `${k}~을 회전축을 포함하는 평면으로 자른 단면은 ${right}이고, 회전축을 대칭축으로 하는 선대칭도형이다.`,
    explain: flat ? '회전체는 한 바퀴 돌려 만든 도형이에요. 축에 수직으로 자르면 언제나 원 모양이 나와요.' : `축을 지나게 자르면 축의 왼쪽과 오른쪽이 똑같아요. ${k}에서는 ${right} 모양이 나와요.`, hints: flat ? ['축을 중심으로 한 바퀴 돌려 만든 도형이라는 것을 떠올려요.', '당근을 가로로 썰었을 때의 모양을 생각해 봐요.'] : ['축의 왼쪽과 오른쪽 모양을 모두 봐요.', '앞에서 똑바로 본 모양을 떠올려 봐요.'], calc: `${k}, ${cut} → ${right}`,
  })
})

gen('prism-volume', 'm36', '기둥의 부피', 'basic', 2, r => {
  const a = int(r, 3, 10), b = int(r, 2, 8), h = int(r, 4, 12); if (a * b % 2) return null
  const S = a * b / 2, v = S * h
  return short({
    q: `밑면은 밑변의 길이가 ${a} cm, 높이가 ${b} cm인 삼각형이고, 기둥의 높이는 ${h} cm인 삼각기둥이 있어요. 부피는 몇 cm³일까요?`, eq: `삼각기둥이에요. 밑면인 삼각형은 밑변이 ${a} cm, 높이가 ${b} cm예요. 기둥의 높이는 ${h} cm예요. 부피는 몇 cm³일까요?`, ans: String(v), unit: 'cm³',
    near: [[String(a * b * h), '밑면은 삼각형이에요. 삼각형의 넓이를 구할 때 반으로 나누어요.'], [String(S), '밑면의 넓이만 구했어요. 기둥의 높이를 곱해요.'], ...(v % 3 === 0 ? [[String(v / 3), '뿔의 부피를 구하는 방법이에요. 기둥은 3으로 나누지 않아요.']] : [])],
    fb: '밑면인 삼각형의 넓이를 먼저 구해 봐요.', fig: { type: 'solid', kind: 'prism3', labels: { h: `${h} cm` }, alt: `높이가 ${h} cm인 삼각기둥이에요.` },
    basis: `밑넓이는 {1/2} × ${a} × ${b} = ${S}(cm²)이고 부피는 ${S} × ${h} = ${v}(cm³)이다.`, explain: `밑면의 넓이는 ${a} × ${b} ÷ 2 = ${S}~이에요. 높이 ${h}~을 곱하면 ${v}~이에요.`,
    hints: ['(기둥의 부피) = (밑넓이) × (높이)예요.', '밑면은 삼각형이니 넓이를 구할 때 2로 나누어요.'], calc: `{1/2} × ${a} × ${b} × ${h} = ${v}`,
  })
})
gen('cylinder-volume', 'm36', '기둥의 부피', 'core', 2, r => {
  const R = int(r, 2, 6), h = int(r, 3, 12), v = R * R * h
  return choice({
    q: `밑면의 반지름의 길이가 ${R} cm이고 높이가 ${h} cm인 원기둥의 부피는 몇 cm³일까요?`, eq: `원기둥의 밑면 반지름은 ${R} cm, 높이는 ${h} cm예요. 부피는 몇 cm³일까요?`, right: `${pi(v)} cm³`,
    wrongs: [[`${pi(2 * R * h)} cm³`, '밑면의 둘레에 높이를 곱했어요. 밑면의 넓이를 곱해요.'], [`${pi(v, 3)} cm³`, '뿔의 부피를 구하는 방법이에요. 기둥은 3으로 나누지 않아요.'], [`${pi(R * h)} cm³`, '원의 넓이를 구할 때 반지름을 두 번 곱해야 해요.'], [`${pi(4 * v)} cm³`, '반지름 대신 지름을 넣었어요.']],
    fig: { type: 'solid', kind: 'cylinder', labels: { r: `${R} cm`, h: `${h} cm` }, alt: `밑면의 반지름이 ${R} cm, 높이가 ${h} cm인 원기둥이에요.` },
    basis: `밑넓이는 π × ${R}² = ${pi(R * R)}(cm²)이고 부피는 ${pi(R * R)} × ${h} = ${pi(v)}(cm³)이다.`, explain: `밑면의 넓이 ${pi(R * R)} cm²에 높이 ${h} cm를 곱해요. 부피는 ${pi(v)} cm³예요.`,
    hints: ['밑면인 원의 넓이를 먼저 구해요.', '원의 넓이는 π × (반지름) × (반지름)이에요. 여기에 높이를 곱해요.'], calc: `π × ${R}² × ${h} = ${pi(v)}`,
  })
})
gen('cuboid-surface', 'm36', '기둥의 겉넓이', 'core', 2, r => {
  const a = int(r, 2, 8), b = int(r, 2, 8), h = int(r, 3, 10), H = a * b + b * h + a * h, v = 2 * H, side = 2 * (a + b) * h; if (a === b) return null
  return short({
    q: `밑면의 가로가 ${a} cm, 세로가 ${b} cm이고 높이가 ${h} cm인 직육면체의 겉넓이는 몇 cm²일까요?`, eq: `상자의 가로는 ${a} cm, 세로는 ${b} cm, 높이는 ${h} cm예요. 여섯 면의 넓이를 모두 더하면 몇 cm²일까요?`, ans: String(v), unit: 'cm²',
    near: [[String(a * b * h), '부피를 구했어요. 겉넓이는 면의 넓이를 모두 더한 것이에요.'], [String(H), '세 면의 넓이만 더했어요. 똑같은 면이 두 개씩 있어요.'], [String(side), '옆면의 넓이만 구했어요. 위와 아래의 밑면도 더해요.'], [String(side + a * b), '밑면을 하나만 더했어요. 밑면은 두 개예요.']],
    fb: '밑면 두 개와 옆면 네 개의 넓이를 나누어 구해 봐요.', fig: { type: 'solid', kind: 'cuboid', labels: { a: `${a} cm`, b: `${b} cm`, h: `${h} cm` }, alt: `가로 ${a} cm, 세로 ${b} cm, 높이 ${h} cm인 직육면체예요.` },
    basis: `두 밑면의 넓이의 합은 ${a * b} × 2 = ${2 * a * b}, 옆넓이는 ${2 * (a + b)} × ${h} = ${side}이므로 겉넓이는 ${v}(cm²)이다.`, explain: `밑면 두 개는 ${2 * a * b}, 옆면은 ${side}~이에요. 더하면 ${v}~이에요.`,
    hints: ['(기둥의 겉넓이) = (밑넓이) × 2 + (옆넓이)예요.', `옆면을 펼치면 가로가 밑면의 둘레, 세로가 ${h} cm인 직사각형이에요.`], calc: `2 × ${a} × ${b} + 2 × (${a} + ${b}) × ${h} = ${v}`,
  })
})

gen('cone-volume', 'm37', '뿔의 부피', 'core', 2, r => {
  const R = int(r, 2, 6), h = int(r, 3, 12), T = R * R * h, v = T / 3; if (T % 3) return null
  return choice({
    q: `밑면의 반지름의 길이가 ${R} cm이고 높이가 ${h} cm인 원뿔의 부피는 몇 cm³일까요?`, eq: `원뿔의 밑면 반지름은 ${R} cm, 높이는 ${h} cm예요. 부피는 몇 cm³일까요?`, right: `${pi(v)} cm³`,
    wrongs: [[`${pi(T)} cm³`, '원기둥의 부피를 구했어요. 밑면과 높이가 같으면 원뿔의 부피가 더 작아요.'], [`${pi(T, 2)} cm³`, '반으로 나누었어요. 뿔의 부피는 기둥의 부피의 몇 분의 몇인지 떠올려요.'], [`${pi(2 * R * h, 3)} cm³`, '밑면의 둘레를 썼어요. 밑면의 넓이를 써요.'], [`${pi(R * h, 3)} cm³`, '원의 넓이를 구할 때 반지름을 두 번 곱해야 해요.']],
    fig: { type: 'solid', kind: 'cone', labels: { r: `${R} cm`, h: `${h} cm` }, alt: `밑면의 반지름이 ${R} cm, 높이가 ${h} cm인 원뿔이에요.` },
    basis: `부피는 {1/3} × (밑넓이) × (높이) = {1/3} × ${pi(R * R)} × ${h} = ${pi(v)}(cm³)이다.`, explain: `밑면의 넓이는 ${pi(R * R)} cm²예요. 높이 ${h}~을 곱하고 3으로 나누면 ${pi(v)} cm³예요.`,
    hints: ['밑면인 원의 넓이를 먼저 구해요.', '밑넓이와 높이를 곱한 다음 {1/3}을 곱해요.'], calc: `{1/3} × π × ${R}² × ${h} = ${pi(v)}`,
  })
})
gen('pyramid-surface', 'm37', '뿔의 겉넓이', 'adv', 2, r => {
  const a = int(r, 3, 10), l = int(r, Math.floor(a / 2) + 2, 12), S = a * a, W = 2 * a * l, v = S + W
  return choice({
    q: `밑면은 한 변의 길이가 ${a} cm인 정사각형이고, 옆면은 모두 높이가 ${l} cm인 이등변삼각형인 사각뿔이 있어요. 겉넓이는 몇 cm²일까요?`, eq: `사각뿔이에요. 밑면은 한 변이 ${a} cm인 정사각형이에요. 옆면은 똑같은 삼각형 네 개예요. 이 삼각형의 높이는 ${l} cm예요. 겉넓이는 몇 cm²일까요?`, right: `${v} cm²`,
    wrongs: [[`${S + 2 * W} cm²`, '옆면은 삼각형이에요. 넓이를 구할 때 반으로 나누어요.'], [`${W} cm²`, '옆면의 넓이만 더했어요. 밑면도 더해요.'], [`${2 * S + W} cm²`, '밑면을 두 번 더했어요. 뿔의 밑면은 하나예요.'], [`${S * l} cm²`, '밑넓이에 높이를 곱했어요. 겉넓이는 면의 넓이를 모두 더해요.']],
    fig: { type: 'solid', kind: 'pyramid4', labels: { a: `${a} cm`, l: `${l} cm` }, alt: `밑면의 한 변이 ${a} cm, 옆면인 삼각형의 높이가 ${l} cm인 사각뿔이에요.` },
    basis: `밑넓이는 ${a}² = ${S}, 옆넓이는 {1/2} × ${a} × ${l} × 4 = ${W}이므로 겉넓이는 ${v}(cm²)이다.`, explain: `밑면은 ${S} cm², 옆면 네 개는 ${W} cm²예요. 더하면 ${v} cm²예요.`,
    hints: ['밑면 하나와 옆면 네 개의 넓이를 따로 구해요.', '옆면 하나는 (밑변) × (높이) ÷ 2로 구하고, 네 개를 더해요.'], calc: `${a}² + {1/2} × ${a} × ${l} × 4 = ${v}`,
  })
})

gen('sphere-surface', 'm38', '구의 겉넓이', 'core', 2, r => {
  const R = int(r, 2, 10), v = 4 * R * R, D = r() < 0.3, ask = '겉넓이는 몇 cm²일까요?'
  return short({
    q: `${D ? `지름의 길이가 ${2 * R}` : `반지름의 길이가 ${R}`} cm인 구의 ${ask} π를 써서 답해요.`, eq: `공 모양인 구예요. ${D ? `지름은 ${2 * R}` : `반지름은 ${R}`} cm예요. ${ask} π를 써서 답해요.`, ans: pi(v), also: [`${v}파이`], unit: 'cm²',
    near: [[pi(R * R), '반지름이 같은 원의 넓이예요. 구의 겉넓이는 이 넓이의 몇 배인지 떠올려요.'], ...(D ? [[pi(16 * R * R), '지름을 그대로 넣었어요. 먼저 반지름을 구해요.']] : []), [pi(2 * R * R), '구의 반쪽만 구했어요. 구 전체를 구해요.'], [pi(8 * R), '반지름을 한 번만 곱했어요. 두 번 곱해요.']],
    fb: '반지름이 같은 원의 넓이를 먼저 구해 봐요. 답에는 π를 써요.', fig: { type: 'solid', kind: 'sphere', ...(!D && { labels: { r: `${R} cm` } }), alt: `${D ? `지름이 ${2 * R}` : `반지름이 ${R}`} cm인 구예요.` },
    basis: `반지름이 ${R} cm이므로 겉넓이는 4π × ${R}² = ${pi(v)}(cm²)이다.`, explain: `구의 겉넓이는 반지름이 같은 원의 넓이의 4배예요. 4 × ${pi(R * R)} = ${pi(v)}~이에요.`,
    hints: [D ? '지름의 반이 반지름이에요. 반지름부터 구해요.' : '반지름이 같은 원의 넓이를 먼저 구해요.', '구의 겉넓이는 반지름이 같은 원의 넓이의 네 배예요.'], calc: `4π × ${R}² = ${pi(v)}`,
  })
})
gen('sphere-volume', 'm38', '구의 부피', 'core', 2, r => {
  const R = pick(r, [1, 2, 3, 4, 5, 6, 9]), C = R ** 3, V = pi(4 * C, 3)
  return choice({
    q: `반지름의 길이가 ${R} cm인 구의 부피는 몇 cm³일까요?`, eq: `공 모양인 구예요. 반지름은 ${R} cm예요. 부피는 몇 cm³일까요?`, right: `${V} cm³`,
    wrongs: [[`${pi(4 * R * R)} cm³`, '구의 겉넓이를 구하는 방법이에요. 부피는 반지름을 세 번 곱해요.'], [`${pi(4 * C)} cm³`, '3으로 나누는 것을 빠뜨렸어요.'], [`${pi(C, 3)} cm³`, '4를 곱하는 것을 빠뜨렸어요.'], [`${pi(2 * C)} cm³`, '구가 꼭 맞게 들어가는 원기둥의 부피예요. 구는 이보다 작아요.']],
    fig: { type: 'solid', kind: 'sphere', labels: { r: `${R} cm` }, alt: `반지름이 ${R} cm인 구예요.` },
    basis: `부피는 {4/3}π × ${R}³ = ${V}(cm³)이다.`, explain: `반지름을 세 번 곱하면 ${C}~이에요. 여기에 {4/3}π를 곱하면 ${V}~이에요.`,
    hints: ['반지름을 세 번 곱한 값을 먼저 구해요.', '그 값에 4를 곱하고 3으로 나누어요. 답에는 π를 붙여요.'], calc: `{4/3}π × ${R}³ = ${V}`,
  })
})

/* ════════ Ⅶ. 통계 ════════ */
const median = a => { const s = asc(a), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2 }
gen('mean', 'm39', '평균', 'basic', 2, r => {
  const a = Array.from({ length: 5 }, () => int(r, 2, 15)), S = sum(a), v = S / 5, m = median(a); if (S % 5 || m === v) return null
  const [w, u] = pick(r, [['한 달 동안 읽은 책의 수', '권'], ['상자에 넣은 공의 수', '개'], ['외운 낱말의 수', '개']])
  return short({
    q: `학생 5명이 ${w}~은 ${a.map(x => x + u).join(', ')}~이에요. 평균은 몇 ${u}일까요?`, eq: `${a.join(', ')}~을 모두 더해 똑같이 나누어요. 평균은 몇 ${u}일까요?`, ans: String(v), unit: u,
    near: [[String(S), '모두 더하기만 했어요. 자료의 개수로 나누어요.'], [String(m), '크기순으로 놓았을 때 가운데 값이에요. 평균은 모두 더해서 구해요.'], [String(Math.max(...a)), '가장 큰 값을 골랐어요. 모두 더해서 나누어요.']],
    fb: '다섯 수를 빠짐없이 더했는지, 자료의 개수로 나누었는지 확인해요.', basis: `(${a.join(' + ')}) ÷ 5 = ${S} ÷ 5 = ${v}이다.`, explain: `모두 더하면 ${S}~이에요. ${S} ÷ 5 = ${v}~이에요.`, hints: ['다섯 수를 모두 더해요.', '더한 값을 자료의 개수로 나누어요.'], calc: `${S} ÷ 5 = ${v}`,
  })
})
gen('median', 'm39', '중앙값', 'core', 2, r => {
  const n = pick(r, [5, 6, 7]), a = Array.from({ length: n }, () => int(r, 1, 20)), v = median(a), s = asc(a), S = sum(a); if (v % 1 || S / n === v || new Set(a).size < n - 1) return null
  const odd = n % 2, raw = odd ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2, lo = s[n / 2 - 1], hi = s[n / 2]; if (raw === v || raw % 1) return null
  return short({
    q: `자료 ${a.join(', ')}의 중앙값은 얼마일까요?`, eq: `${a.join(', ')}~을 작은 수부터 늘어놓아요. 중앙값은 얼마일까요?`, ans: String(v),
    near: [[String(raw), '적힌 순서 그대로 가운데를 보았어요. 먼저 작은 수부터 늘어놓아요.'], ...(odd ? [] : [[String(lo), '가운데 수가 두 개예요. 두 수의 평균을 구해요.']]), ...(S % n ? [] : [[String(S / n), '평균을 구했어요. 크기순으로 놓고 가운데를 찾아요.']]), [String(s.at(-1)), '가장 큰 값이에요. 가운데에 있는 값을 찾아요.'], [String(s[0]), '가장 작은 값이에요. 가운데에 있는 값을 찾아요.']],
    fb: '작은 수부터 다시 적고, 양쪽 끝에서 하나씩 지워 봐요.', basis: `크기순으로 나열하면 ${s.join(', ')}이다. ${odd ? `${(n + 1) / 2}번째 값이 중앙값이므로 ${v}이다.` : `가운데 두 값의 평균이 중앙값이므로 (${lo} + ${hi}) ÷ 2 = ${v}이다.`}`,
    explain: `작은 수부터 놓으면 ${s.join(', ')}~이에요. ${odd ? `한가운데 수는 ${v}~이에요.` : `가운데 두 수는 ${lo}~과 ${hi}~이에요. 두 수의 평균은 ${v}~이에요.`}`, hints: ['먼저 작은 수부터 차례로 늘어놓아요.', odd ? '양쪽 끝에서 하나씩 지우면 가운데 하나가 남아요.' : '자료가 짝수 개이면 가운데 두 수의 평균을 구해요.'], calc: `${s.join(', ')} → ${v}`,
  })
})
gen('mode', 'm39', '최빈값', 'basic', 2, r => {
  const [m, b, c, d, e] = shuffle(r, [235, 240, 245, 250, 255, 260, 265]), k = int(r, 3, 4), a = shuffle(r, [...Array(k).fill(m), b, b, c, d, ...(r() < 0.5 ? [e] : [])]), md = median(a)
  return choice({
    q: `학생 ${a.length}명의 신발 크기가 ${a.join(', ')}(mm)예요. 최빈값은 몇 mm일까요?`, eq: `신발 크기는 ${a.join(', ')}(mm)예요. 가장 많이 나온 크기는 몇 mm일까요?`, right: String(m),
    wrongs: [[String(Math.max(...a)), '가장 큰 값이에요. 가장 자주 나온 값을 찾아요.'], [String(b), `${b}~은 두 번 나와요. 더 많이 나온 값을 찾아봐요.`], ...(md % 5 ? [] : [[String(md), '크기순으로 놓았을 때 가운데 값이에요. 가장 자주 나온 값을 찾아요.']]), ...[c, d].map(x => [String(x), `${x}~은 한 번만 나와요. 나온 횟수를 비교해 봐요.`])],
    basis: `${m}~이 ${k}번으로 가장 많이 나타나므로 최빈값은 ${m} mm이다.`, explain: `${m}~이 ${k}번 나와서 가장 많아요.`, hints: ['같은 수끼리 표시하며 몇 번씩 나오는지 세어 봐요.', '횟수가 아니라 가장 많이 나온 값을 답해요.'], calc: `${m}: ${k}번, ${b}: 2번, 나머지는 1번`,
  })
})

gen('stem-count', 'm40', '줄기와 잎 그림', 'core', 2, r => {
  const rows = [1, 2, 3, 4].map(t => [t, asc(Array.from({ length: int(r, 2, 5) }, () => int(r, 0, 9)))]), all = rows.flatMap(([t, l]) => l.map(x => 10 * t + x)), t = int(r, 2, 3), row = rows[t - 1][1]
  const cut = 10 * t + (r() < 0.3 ? 0 : pick(r, row)), hit = all.filter(x => x >= cut), v = hit.length, n = f => String(all.filter(f).length)
  return v < all.length && short({
    q: `줄기와 잎 그림은 학생들의 윗몸 일으키기 횟수예요. 횟수가 ${cut}회 이상인 학생은 모두 몇 명일까요?`, eq: `줄기는 십의 자리, 잎은 일의 자리 수예요. ${cut}회를 했거나 더 많이 한 학생은 모두 몇 명일까요?`, ans: String(v), unit: '명',
    near: [[n(x => x > cut), `‘이상’에는 ${cut}회도 들어가요. 다시 세어 봐요.`], [n(x => x < cut), `${cut}회보다 적게 한 학생을 세었어요. 반대쪽을 세어요.`], [n(x => x >= 10 * t + 10), `줄기 ${t}에도 ${cut}회 이상인 학생이 있어요.`], [String(all.length), '전체 학생 수예요. 조건에 맞는 잎만 세어요.']],
    fb: '줄기마다 조건에 맞는 잎에 표시하며 세어 봐요. 같은 잎이 두 번 있으면 두 번 세요.', fig: { type: 'stem', rows, note: '1|2는 12회', alt: `줄기와 잎 그림이에요. ${rows.map(([s, l]) => `줄기 ${s}의 잎은 ${l.join(', ')}`).join('. ')}~이에요.` },
    basis: `${cut} 이상인 값은 ${hit.join(', ')}의 ${v}개이다.`, explain: `${cut}회 이상인 기록은 ${hit.join(', ')}~이에요. 모두 ${v}명이에요.`,
    hints: [`줄기 ${t}에서 조건에 맞는 잎을 먼저 찾아요.`, '그보다 큰 줄기의 잎도 모두 세어 더해요.'], calc: `${cut} 이상: ${hit.join(', ')}`,
  })
})
const SCENE = [{ n: '통학 시간', x: '통학 시간(분)', w: 10, s: [0, 10], u: '분' }, { n: '하루 독서 시간', x: '독서 시간(분)', w: 10, s: [0, 10], u: '분' }, { n: '멀리뛰기 기록', x: '멀리뛰기 기록(cm)', w: 20, s: [100, 120], u: ' cm' }, { n: '키', x: '키(cm)', w: 5, s: [140, 145], u: ' cm' }]
gen('freq-missing', 'm40', '도수분포표', 'basic', 2, r => {
  const c = pick(r, SCENE), s = pick(r, c.s), f = Array.from({ length: 4 }, () => int(r, 2, 12)), i = int(r, 0, 3), v = f[i], N = sum(f), rest = N - v, o = f.filter((_, j) => j !== i)
  const cls = f.map((_, j) => `${s + j * c.w} 이상 ${s + (j + 1) * c.w} 미만`)
  return short({
    q: `학생 ${N}명의 ${c.n}~을 나타낸 도수분포표예요. A에 알맞은 수는 얼마일까요?`, eq: `표는 학생 ${N}명의 ${c.n}~이에요. A에 들어갈 학생 수는 몇 명일까요?`, ans: String(v),
    near: [[String(rest), `A를 뺀 나머지 도수의 합이에요. 전체 ${N}명에서 이 수를 빼요.`], [String(N), '전체 학생 수예요. 나머지 계급의 도수를 빼요.'], [String(N + rest), '더하지 않고 빼야 해요.']],
    fb: '모든 계급의 도수를 더하면 합계와 같아야 해요.', fig: { type: 'table', head: [c.x, '학생 수(명)'], rows: [...cls.map((t, j) => [t, j === i ? 'A' : String(f[j])]), ['합계', String(N)]], alt: `도수분포표예요. ${cls.map((t, j) => `${t}~은 ${j === i ? 'A' : f[j]}명`).join(', ')}이고 합계는 ${N}명이에요.` },
    basis: `도수의 합이 ${N}이므로 A = ${N} − (${o.join(' + ')}) = ${v}이다.`, explain: `다른 도수를 더하면 ${rest}~이에요. ${N} − ${rest} = ${v}~이에요.`,
    hints: ['A가 아닌 계급의 도수를 모두 더해요.', '합계에서 그 값을 빼요.'], calc: `${N} − (${o.join(' + ')}) = ${v}`,
  })
})

for (const [id, name] of [['hist-count', '히스토그램'], ['freq-polygon-count', '도수분포다각형']]) gen(id, 'm41', name, 'core', 2, r => {
  const c = pick(r, SCENE), s = pick(r, c.s), f = Array.from({ length: 5 }, () => int(r, 1, 9)), i = int(r, 2, 3), B = `${s + i * c.w}${c.u}`, up = r() < 0.5, part = up ? f.slice(i) : f.slice(0, i), v = sum(part), N = sum(f), poly = name === '도수분포다각형', w = up ? '이상' : '미만'
  return short({
    q: `${name}~은 학생들의 ${c.n}~을 나타내요. ${c.n}~이 ${B} ${w}인 학생은 모두 몇 명일까요?`, eq: `가로축은 ${c.n}, 세로축은 학생 수예요. ${c.n}~이 ${B}${up ? '~과 같거나 더 큰' : '보다 작은'} 학생은 모두 몇 명일까요?`, ans: String(v), unit: '명',
    near: [[String(up ? f[i] : f[i - 1]), '계급 하나만 읽었어요. 조건에 맞는 계급이 더 있어요.'], [String(N - v), `반대쪽을 세었어요. ‘${w}’의 뜻을 다시 봐요.`], [String(N), '전체 학생 수예요. 조건에 맞는 계급만 더해요.']],
    fb: `가로축에서 ${B}~을 찾아요. 조건에 맞는 쪽의 ${poly ? '점의 높이' : '직사각형의 높이'}를 읽어 모두 더해요.`,
    fig: { type: 'hist', start: s, width: c.w, freq: f, x: c.x, y: '도수(명)', ...(poly && { poly: 'only' }), alt: `${name}~이에요. ${s}부터 ${c.w}씩 나눈 계급의 도수는 차례로 ${f.join(', ')}~이에요.` },
    basis: `${B} ${w}인 계급의 도수는 ${part.join(', ')}이므로 합은 ${v}명이다.`, explain: `조건에 맞는 계급의 도수를 더해요. ${part.join(' + ')} = ${v}~이에요.`,
    hints: [`가로축에서 ${B}~을 찾아요.`, `그 ${up ? '오른쪽' : '왼쪽'}에 있는 계급의 도수를 모두 더해요.`], calc: `${part.join(' + ')} = ${v}`,
  })
})

gen('rel-freq', 'm42', '상대도수', 'basic', 2, r => {
  const N = pick(r, [10, 20, 25, 40, 50]), f = int(r, 2, N - 2), v = f / N, c = pick(r, ['버스로 통학하는 학생', '자전거로 통학하는 학생', '봉사 활동을 한 학생', '아침 운동을 하는 학생']); if (f * 100 % N) return null
  return choice({
    q: `전체 학생 ${N}명 중에서 ${c}~이 ${f}명이에요. ${c}의 상대도수는 얼마일까요?`, eq: `학생은 모두 ${N}명이에요. ${c}~은 ${f}명이에요. 전체에서 차지하는 비율을 소수로 나타낸 것은 어느 것일까요?`, right: dec(v),
    wrongs: [[dec(1 - v), '나머지 학생의 상대도수예요. 묻는 학생의 수를 다시 봐요.'], [dec(f / 100), '100으로 나누었어요. 도수의 총합으로 나누어요.'], [dec(v / 10), '소수점의 자리를 다시 확인해요.']],
    basis: `(상대도수) = (계급의 도수) ÷ (도수의 총합) = ${f} ÷ ${N} = ${dec(v)}이다.`, explain: `도수 ${f}~을 전체 ${N}~으로 나누면 ${dec(v)}~이에요.`, hints: ['상대도수는 전체에서 차지하는 비율이에요.', '도수를 도수의 총합으로 나누어요.'], calc: `${f} ÷ ${N} = ${dec(v)}`,
  })
})
gen('rel-to-count', 'm42', '상대도수', 'core', 3, r => {
  const N = pick(r, [20, 30, 40, 50, 60, 80, 200]), k = int(r, 1, 18), p = dec(k / 20), v = N * k / 20; if (v % 1 || k === 10) return null
  const c = pick(r, ['봉사 활동 시간이 10시간 이상인', '키가 160 cm 이상인', '통학 시간이 20분 미만인'])
  return short({
    q: `전체 학생 ${N}명 중에서 ${c} 학생의 상대도수가 ${p}~이에요. ${c} 학생은 몇 명일까요?`, eq: `학생은 모두 ${N}명이에요. ${c} 학생의 비율은 전체의 ${p}~이에요. 이 학생은 몇 명일까요?`, ans: String(v), unit: '명',
    near: [[String(N - v), '나머지 학생 수를 구했어요. 묻는 쪽을 다시 봐요.'], [String(k * 5), '백분율을 그대로 썼어요. 전체 학생 수에 상대도수를 곱해요.'], [String(v * 10), '소수점의 자리를 다시 확인해요.']],
    fb: '전체 학생 수와 비교해서 알맞은 크기인지 확인해 봐요.', basis: `(도수) = (도수의 총합) × (상대도수) = ${N} × ${p} = ${v}이다.`, explain: `전체 ${N}명에 ${p}~을 곱하면 ${v}명이에요.`,
    hints: ['상대도수는 도수를 전체로 나눈 값이에요.', '전체 학생 수에 상대도수를 곱해요.'], calc: `${N} × ${p} = ${v}`,
  })
})

gen('survey-read', 'm43', '결과 해석', 'core', 4, r => {
  const [T, L] = pick(r, [['하고 싶은 체험 활동', ['공예', '요리', '등산', '영화 보기']], ['학급 문고에 더할 책', ['소설책', '만화책', '과학책', '역사책']], ['점심시간에 자주 하는 활동', ['축구', '산책', '독서', '보드게임']], ['학교 텃밭에 심을 식물', ['토마토', '상추', '딸기', '고추']]])
  const names = shuffle(r, L), f = shuffle(r, [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]).slice(0, 4), N = sum(f), [A, B, C, D] = names.map((n, i) => [n, f[i]]).sort((x, y) => y[1] - x[1]), d = A[1] - C[1], say = (x, y, k) => `${x}~을 고른 학생이 ${y}보다 ${k}명 많아요`
  if (A[1] * 2 >= N) return null
  return choice({
    q: `우리 반 학생 ${N}명이 ‘${T}’~을 하나씩 고른 결과예요. 표를 바르게 해석한 것은 무엇일까요?`, eq: `학생 ${N}명이 하나씩 골랐어요. 표를 보고 맞게 말한 것은 어느 것일까요?`, right: say(A[0], C[0], d),
    wrongs: [[say(C[0], A[0], d), '더 많은 쪽이 바뀌었어요. 두 수의 크기를 다시 비교해요.'], [`${A[0]}~을 고른 학생이 전체의 절반을 넘어요`, `가장 많지만 ${N}명의 반보다는 적어요.`], [say(B[0], D[0], B[1] - D[1] + 1), '두 수의 차를 다시 계산해 봐요.']],
    fig: { type: 'table', head: [T, '학생 수(명)'], rows: names.map((n, i) => [n, String(f[i])]), alt: `조사 결과 표예요. ${names.map((n, i) => `${n} ${f[i]}명`).join(', ')}이에요.` },
    basis: `${A[0]} ${A[1]}명, ${C[0]} ${C[1]}명이므로 차는 ${d}명이다.`, explain: `${A[1]} − ${C[1]} = ${d}~이에요. 결과를 말할 때는 표의 수를 근거로 들어요.`,
    hints: ['문장에 나온 것의 학생 수를 표에서 찾아요.', '두 수의 차를 구해 문장과 맞는지 확인해요.'], calc: `${A[1]} − ${C[1]} = ${d}, 전체 ${N}명의 절반은 ${dec(N / 2)}명`,
  })
})
gen('survey-order', 'm43', '탐구 문제 설정', 'basic', 2, r => {
  const t = pick(r, ['하루 수면 시간', '통학 시간', '일주일 독서 시간', '하루 물 섭취량', '하루 걸음 수']), g = pick(r, ['도수분포표와 히스토그램', '줄기와 잎 그림', '도수분포표와 도수분포다각형']), n = 5 * int(r, 4, 20)
  const seq = [`‘우리 학교 1학년의 ${t}~은 어떠할까?’라고 탐구 문제를 정해요`, `학생 ${n}명에게 물어 자료를 모아요`, `모은 자료를 ${g}~으로 정리해요`, '정리한 결과를 보고 처음 문제의 답을 말해요']
  return order({
    q: `학생 ${n}명의 ${t}~을 조사하는 과정이에요. 순서대로 놓아 보세요.`, eq: `학생 ${n}명의 ${t}~을 조사해요. 가장 먼저 할 일부터 차례대로 놓아 보세요.`, seq,
    fb: '무엇이 궁금한지 정해야 자료를 모을 수 있어요. 자료가 있어야 정리할 수 있어요.', basis: '통계적 탐구는 문제 설정, 자료 수집, 자료 분석, 결과 해석의 순서로 한다.', explain: '궁금한 것을 정하고, 자료를 모으고, 정리한 다음, 그 결과로 답을 말해요.',
    hints: ['무엇을 알아볼지 정하는 일이 맨 처음이에요.', '정리하려면 자료가 먼저 있어야 해요.'], calc: '문제 설정 → 자료 수집 → 자료 분석 → 결과 해석',
  })
})
