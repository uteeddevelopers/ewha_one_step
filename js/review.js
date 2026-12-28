// 자동 검수: 문항을 만든 규칙과 따로, 학생에게 가기 전에 11가지를 다시 확인한다.
import { figProblem } from './figures.js'

export const RULES = ['학습 목표와 맞나', '배운 범위 안인가', '정답이 정확한가', '정답이 하나인가', '보기가 겹치지 않나', '묻는 말이 분명한가', '그림이 문제와 맞나', '수준에 맞나', '힌트가 답을 말하지 않나', '해설과 피드백이 맞나', '앞 문항과 겹치지 않나']
const flat = s => String(s ?? '').normalize('NFKC').replace(/[−–‐]/g, '-').replace(/[\s.,!?'"‘’“”·:;]/g, '').toLowerCase()
const value = s => { const t = String(s ?? '').normalize('NFKC').replace(/[−–]/g, '-').replace(/(\d),(?=\d{3}(\D|$))/g, '$1').replace(/[{}\s]/g, ''), m = t.match(/^([+-]?)(\d+)\/(\d+)$/); if (m && +m[3]) return (m[1] === '-' ? -1 : 1) * m[2] / m[3]; return /^[+-]?\d+(\.\d+)?$/.test(t) ? Number(t) : null }
export const same = (a, b) => { const x = value(a), y = value(b); return x !== null && y !== null ? Math.abs(x - y) < 1e-9 : flat(a) === flat(b) && String(a).trim().toLowerCase() === String(b).trim().toLowerCase() }
export const answerOf = x => x.type === 'choice' ? x.options.find(o => o.ok)?.t ?? '' : x.type === 'short' ? x.answers?.[0] ?? '' : x.type === 'order' ? (x.seq || []).join(x.inline ? ' ' : ' → ') : x.type === 'ox' ? (x.answer ? '맞아요' : '아니에요') : x.model || ''

// 답이 글 속에 드러나는지. 숫자나 한 글자 답은 낱말 단위로만 본다.
function tells(where, answer) {
  const a = flat(answer), t = flat(where)
  if (!a) return false
  if (value(answer) !== null || a.length < 2) return false
  return a.length >= 2 && t.includes(a)
}
const grams = s => { const t = flat(s), g = new Set(); for (let i = 0; i < t.length - 1; i++) g.add(t.slice(i, i + 2)); return g }
export function similar(a, b) { const x = grams(a), y = grams(b); if (!x.size || !y.size) return 0; let n = 0; for (const g of x) if (y.has(g)) n++; return 2 * n / (x.size + y.size) }
const body = x => [x.q, x.text?.body || '', (x.options || []).map(o => o.t).join('|'), (x.seq || []).join('|'), x.type === 'ox' ? String(x.answer) : ''].join('|')

export function reviewItem(x, plan, { level = 'core', before = [] } = {}) {
  const out = [], put = (n, ok, msg = '') => out.push({ name: RULES[n], ok, msg: ok ? '' : msg })
  const c = plan?.concepts?.find(k => k.id === x.c), g = plan?.goals?.find(k => k.id === x.goal), answer = answerOf(x), opts = x.options || []
  put(0, !!(g && c), '지도안의 목표나 핵심 개념과 이어지지 않아요.')
  const shown = [x.q, x.eq, ...opts.map(o => o.t), x.explain, ...(x.hints || []), ...(x.answers || []), ...(x.seq || []), x.model].join('\n')
  const out2 = (plan?.scope?.outTerms || []).find(t => t.length > 1 && shown.includes(t))
  put(1, !out2, `아직 배우지 않은 말 ‘${out2}’이 있어요.`)

  const right = opts.filter(o => o.ok)
  let exact = x.type === 'choice' ? right.length >= 1 && !!right[0].t?.trim() : x.type === 'ox' ? typeof x.answer === 'boolean' : x.type === 'short' ? !!x.answers?.[0]?.trim() : x.type === 'order' ? x.seq?.length >= 2 : !!x.model?.trim() && !!x.rubric?.length
  let why = '정답이 비어 있어요.'
  if (exact && x.value !== undefined && x.value !== null && x.type !== 'essay') { const real = x.type === 'ox' ? String(x.answer) : answer; if (!same(real, x.value)) { exact = false; why = `계산한 값 ${x.value}과 달라요.` } }
  put(2, exact, why)
  const rightAgain = x.type === 'choice' ? right.length !== 1 || opts.some(o => !o.ok && same(o.t, answer)) : x.type === 'short' ? (x.near || []).some(n => (x.answers || []).some(a => same(a, n.t))) : x.type === 'order' ? new Set(x.seq).size !== x.seq.length : false
  put(3, !rightAgain, '정답이 될 수 있는 답이 둘 이상이에요.')
  put(4, x.type !== 'choice' || !opts.some((o, i) => opts.slice(0, i).some(p => same(p.t, o.t))), '같은 보기가 있어요.')
  const vague = !x.q?.trim() || x.q.trim().length < 5 || /(적당히|아무거나|기타 등등)/.test(x.q) || /(않|아닌|없는)[^.?]*(않|아닌)[^.?]*\?/.test(x.q)
  put(5, !vague && opts.every(o => o.t?.trim()) && !opts.some(o => /모두 (맞|정답)|정답 없음|보기 없음/.test(o.t)), '무엇을 묻는지 분명하지 않아요.')

  let fig = ''
  if (x.fig) {
    fig = figProblem(x.fig)
    if (!fig && /cross|parallel|poly|sector|solid|segment|net/.test(x.fig.type) && (x.type === 'short' || x.type === 'choice')) { const labels = Object.entries(x.fig).filter(([k]) => k !== 'alt').flatMap(([, v]) => typeof v === 'string' ? [v] : Array.isArray(v) ? v.filter(s => typeof s === 'string') : Object.values(v || {})).map(flat); const a = flat(answer + (x.unit || '')); if (a.length > 1 && /\d/.test(a) && labels.includes(a) && labels.filter(l => /\d/.test(l)).length < 2 && !flat(x.q).includes(a)) fig = '그림에 답이 써 있어요.' }
  }
  put(6, !fig, fig)
  const rank = { basic: 0, core: 1, adv: 2 }, longest = Math.max(...String((level === 'basic' && x.eq) || x.q || '').split(/[.?!\n]/).map(s => s.trim().length))
  put(7, !(level === 'basic' && x.level === 'adv') && rank[x.level] !== undefined && longest <= (level === 'basic' ? 70 : 110), level === 'basic' && x.level === 'adv' ? '기초 수준에는 어려운 문항이에요.' : '한 문장이 너무 길어요.')
  const leak = x.type !== 'essay' && x.type !== 'ox' ? (x.hints || []).findIndex(h => tells(h, answer) && !tells(x.q, answer)) : -1
  put(8, leak < 0 && (x.hints || []).length > 0, leak < 0 ? '힌트가 없어요.' : `${leak + 1}번째 힌트에 답이 있어요.`)
  const noFb = x.type === 'choice' ? opts.some(o => !o.ok && !o.fb?.trim()) : x.type !== 'essay' && !x.fb?.trim()
  const fbLeak = x.type === 'choice' && opts.some(o => !o.ok && answer.length > 3 && tells(o.fb, answer) && !tells(x.q, answer) && !tells(answer, o.t))
  put(9, !!x.explain?.trim() && !noFb && !fbLeak, !x.explain?.trim() ? '해설이 없어요.' : noFb ? '피드백이 없는 오답이 있어요.' : '오답 피드백에 답이 그대로 있어요.')
  const twin = before.findIndex(b => b.ref === x.ref || flat(body(b)) === flat(body(x)) || (b.type === x.type && similar(body(b), body(x)) > .9 && same(answerOf(b), answer)) || (b.type !== 'ox' && b.type !== 'essay' && x.type !== 'essay' && flat(b.q) === flat(x.q) && same(answerOf(b), answer) && !x.text && !x.fig))
  put(10, twin < 0, `${twin + 1}번 문항과 거의 같아요.`)
  return out
}
export const reviewAll = (items, planOf, level) => items.map((x, i) => reviewItem(x, planOf(x), { level, before: items.slice(0, i) }))
