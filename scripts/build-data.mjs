// content/*.mjs 원고를 검사하고 앱이 읽는 data/plans/*.json 과 index.json 으로 바꾼다. 사용: npm run data
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs'
import { catalog, check, load } from './check-content.mjs'
const root = new URL('../', import.meta.url), standards = JSON.parse(readFileSync(new URL('data/standards.json', root)))
const SOURCE = { math: '이해톡톡 공통형 지도안. 성취기준: ' + standards.source.math, kor: '이해톡톡 공통형 지도안. 성취기준: ' + standards.source.kor, eng: '이해톡톡 공통형 지도안. 성취기준: ' + standards.source.eng }
const partial = process.argv.includes('--partial'), index = []
let bad = 0
const hash = s => { let h = 5381; for (const c of s) h = (h * 33 ^ c.codePointAt(0)) >>> 0; return h.toString(36) }
mkdirSync(new URL('data/plans/', root), { recursive: true })
for (const c of catalog) {
  if (!existsSync(new URL(`content/${c.id}.mjs`, root))) { if (!partial) { console.log('없음', c.id); bad++ } continue }
  let p
  try { p = await load(c.id) } catch (e) { console.log('읽기 실패', c.id, e.message); bad++; continue }
  const r = check(p, c)
  if (r.errors.length) { console.log(c.id, r.errors.join(' / ')); bad++; if (!partial) continue }
  const items = p.items.map(({ check: f, ...x }) => f ? { ...x, value: String(f()), calc: f.toString().replace(/^\(\)\s*=>\s*/, '').replace(/\s+/g, ' ').slice(0, 300) } : x)
  const plan = { ...c, status: '교사 검토 전', source: SOURCE[c.subject], ...p, items }
  plan.v = hash(JSON.stringify(plan))
  writeFileSync(new URL(`data/plans/${c.id}.json`, root), JSON.stringify(plan))
  index.push({ ...c, period: p.period, terms: p.concepts.map(x => x.term), elements: p.elements, n: items.length, status: plan.status, v: plan.v })
}
writeFileSync(new URL('data/plans/index.json', root), JSON.stringify(index))
console.log(`지도안 ${index.length}/${catalog.length}개 저장, 문제 있는 원고 ${bad}개`)
process.exit(bad && !partial ? 1 : 0)
