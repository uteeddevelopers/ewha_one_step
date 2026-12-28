// 교과별 지도안 등록 현황을 docs/지도안-등록현황.md 로 쓴다. 사용: node scripts/report.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { missing } from '../js/plan-fields.js'
import { gensFor } from '../js/generators.js'
const read = p => JSON.parse(readFileSync(new URL('../data/' + p, import.meta.url)))
const idx = read('plans/index.json'), std = read('standards.json'), books = read('textbooks.json').books, plans = idx.map(p => read(`plans/${p.id}.json`))
const NAME = { kor: '국어', eng: '영어', math: '수학' }, out = []
out.push('# 지도안 등록 현황', '', '이 문서는 `node scripts/report.mjs` 가 데이터에서 직접 세어 만든다.', '', '| 교과 | 지도안 | 개념 | 평가 문항 | 지문 | 그림 | 계산 생성 규칙 | 22개 항목이 빈 지도안 |', '|---|---:|---:|---:|---:|---:|---:|---:|')
const sum = (a, f) => a.reduce((n, p) => n + f(p), 0), row = (n, a) => `| ${n} | ${a.length} | ${sum(a, p => p.concepts.length)} | ${sum(a, p => p.items.length)} | ${sum(a, p => Object.keys(p.texts || {}).length)} | ${sum(a, p => Object.keys(p.visual.figs).length)} | ${new Set(a.flatMap(p => gensFor(p.id).map(g => g.id))).size} | ${a.filter(p => missing(p).length).length} |`
for (const s of ['kor', 'eng', 'math']) out.push(row(NAME[s], plans.filter(p => p.subject === s)))
out.push(row('합계', plans), '', '검토 상태는 모두 ‘교사 검토 전’이다. 교사가 지도안 관리 화면에서 읽고 상태를 바꿔야 한다.', '')
for (const s of ['kor', 'eng', 'math']) {
  out.push(`## ${NAME[s]}`, '', '| 번호 | 학기 | 대단원 | 중단원 › 소단원 | 주제 | 성취기준 |', '|---|---|---|---|---|---|')
  for (const p of plans.filter(p => p.subject === s)) out.push(`| ${p.id} | ${p.semester} | ${p.major} | ${p.middle} › ${p.minor} | ${p.topic} | ${p.standards.map(x => `[${x}]`).join(' ')} |`)
  const used = new Set(plans.filter(p => p.subject === s).flatMap(p => p.standards)), rest = Object.keys(std.items).filter(k => std.items[k].subject === s && !used.has(k))
  out.push('', `다루지 않은 중학교 1~3학년군 성취기준 ${rest.length}개: ${rest.map(x => `[${x}]`).join(' ')}`, '')
}
out.push('## 아직 없는 것', '', '- 중학교 2학년, 3학년 지도안: 화면에 ‘준비 중’으로 보이고 고를 수 없다.', `- 출판사별 지도안: 교과서 ${books.length}종은 출판사와 대표 저자만 등록했다(국어 ${books.filter(b => b.subject === 'kor').length}, 영어 ${books.filter(b => b.subject === 'eng').length}, 수학 ${books.filter(b => b.subject === 'math').length}). 단원 차례를 확인한 책은 ${books.filter(b => b.units.length).length}종(미래엔 민병곤, 개인 블로그 자료라 실제 책과 대조해야 함)이다. 모두 ‘준비 중’이다.`, '- 수학 교과서는 공식 합격 공고 원문을 찾지 못해 온라인 자료로 확인한 6종만 넣었다. 빠진 책이 있다.', '- 국어·영어 성취기준은 1~3학년군 공통이라 고시에 학년 배정이 없다. 1학년 배치와 학기, 차시는 권장 순서다. 위 ‘다루지 않은 성취기준’은 이 때문에 1학년 과정에서 뺀 것이다.', '', '## 성취기준 출처', '', ...['kor', 'eng', 'math'].map(s => `- ${NAME[s]}: ${std.source[s]}`), '')
writeFileSync(new URL('../docs/지도안-등록현황.md', import.meta.url), out.join('\n'))
console.log(out.slice(4, 10).join('\n'))
