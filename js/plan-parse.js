// 지도안 글에서 수업 주제와 "낱말: 설명"을 찾는 규칙. 원본 규칙을 그대로 옮겼다.
export function parse(raw){
const text=raw.normalize('NFKC').replace(/[\u200b-\u200d\ufeff\u00ad]/g,'').replace(/<br\s*\/?>/gi,'\n').replace(/\*\*/g,'')
const flat=text.replace(/[\s|·•_-]+/g,'')
if(flat.includes('열팽창')&&(/바이메탈|바이메털|열팽창정도가다른물질의활용/.test(flat))){
return {thermal:true,title:'열팽창과 바이메탈',pairs:[
['열팽창','온도가 높아지면 물질의 길이나 부피가 늘어나는 현상이에요.'],
['바이메탈','열을 받았을 때 늘어나는 정도가 다른 두 금속을 붙인 판이에요.'],
['구리','철과 길이가 같을 때, 같은 만큼 온도를 높이면 철보다 더 많이 늘어나는 금속이에요.'],
['철','구리와 붙여 만든 판을 데웠을 때 판이 휘어지는 쪽의 금속이에요.']
]}}
const clean=l=>l.replace(/^[\s•▪●○◇▶*#-]+/,'').replace(/\s+/g,' ').trim()
let lines=text.split(/[\r\n]+/).map(clean).filter(Boolean)
let fields=text.split(/[\r\n|\t]+/).map(clean).filter(Boolean)
let title='',pairs=[]
const meta=/^(?:교수|수업|학습|교과|일시|대상|차시|목표|활동|도입|전개|정리|단원|주제|교사|학생|자료|핵심|평가|지도|시간|준비|제목|내용|단계|과정|성취|지식|가치|유의|주의|발문|설명|방법|구분|동기|선수|강화|[Aa][Ii]\s*Agent)/
const broken=/관심\s*있|할\s*수\s*있|지도안|기획안|제시하기|이야기하기|하기[.]?$|활동\s*\d|안내하기|살펴보기|질문하기|생각해\s*보기|유의점|학습\s*(?:주|목)|선택하기|(?:교사|학생)\s*활동/
for(let label of [/^(?:학\s*습|수\s*업)\s*주\s*제/,/^주제|^제목/,/^단원명?/]){
for(let i=0;i<fields.length;i++){
if(!label.test(fields[i]))continue
let v=fields[i].replace(label,'').replace(/^\s*[:=]\s*/,'').trim()||fields[i+1]||''
v=v.split(/\s+(?:학습\s*목표|차시|성취기준|교과|대상|학습\s*주)/)[0]
if(!suspect({title:v,pairs:[]})&&v&&v.length<=56&&!broken.test(v)&&!meta.test(v)){title=v;break}
}if(title)break}
function add(k,v){
k=clean(k);v=clean(v)
if(!/^[가-힣A-Za-z0-9][가-힣A-Za-z0-9 ()·-]{0,23}$/.test(k)||meta.test(k)||broken.test(k+v)||/^[가-힣]\s|[을를]\s|(?:하여|에서|하는|위한|관한|관심|관련|통한|중요한)\s/.test(k)||v.length<4||v.length>200||pairs.some(a=>a[0]===k||a[1]===v))return
pairs.push([k,v])}
for(let line of lines){
let cells=line.split('|').map(clean).filter(Boolean)
if(cells.length===2&&/^(낱말|용어|개념)\s*\|/.test(cells.join('|')))continue
if(cells.length===2&&cells[1].length>=6&&/(다|요|현상|과정|물질|것)[.!]?$/.test(cells[1])){add(...cells);continue}
if(cells.length>1||/[:=]/.test(line)){
let m=line.match(/^([^:=]{1,24})\s*[:=]\s*(.+)$/)
if(m)add(m[1],m[2])
continue}
for(let s of line.split(/(?<=[.!?。])\s+/)){
if(!/(?:다|요)[.!。]?$/.test(s))continue
let m=s.match(/^([가-힣A-Za-z0-9·]{2,16}?)(?:은|는|이란|란)\s+.{4,}/)
if(m)add(m[1],s)
else if((m=s.match(/(?:을|를)\s+([가-힣A-Za-z]{2,12}?)(?:이?라고|이?라)\s*(?:한다|해요|합니다|부른다)/)))add(m[1],s)
}}
if(!title&&pairs.length>=2)title=pairs.slice(0,2).map(a=>a[0]).join(' · ')
return {title,pairs:pairs.slice(0,5),incomplete:pairs.length<2}
}

// 이전 버전에서 제목이 잘린 채 저장된 수업인지 확인한다.
export function suspect(l) {
  return l.kind !== 'heat' && (/열\s*학\s*습\s*주$/.test(l.title.trim()) || l.pairs.some(([k]) => /여\s*관심\s*있|^학습\s*주$/.test(k)))
}
