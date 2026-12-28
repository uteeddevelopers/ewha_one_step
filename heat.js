const oldSteps=stages,heatSteps=['선로 살펴보기','생활 속 열팽창','바이메탈 실험','내 생각 쓰기']
const lesson={heat:true,title:'열팽창과 바이메탈',pairs:[['열팽창','온도가 높아질 때 물질의 길이나 부피가 늘어나는 현상'],['바이메탈','열팽창 정도가 다른 두 금속을 붙인 판'],['온도 조절','바이메탈의 휘어짐으로 전류를 끊거나 다시 흐르게 할 수 있어요.']]}
let other=d,heat=fresh(lesson)
try{heat=JSON.parse(localStorage.tokHeat1)||heat;d=localStorage.tokLast==='other'?other:heat}catch{d=heat}
function useLesson(h){save();if(d.l.heat)heat=d;else other=d;d=h?heat:other;selected=d.selected??-1;hintOpen=false;change('student')}
function switcher(){return `<div class=panel style="margin-top:16px"><strong>중1 과학 · 열 [9과03-03]</strong><p>생활 속 열팽창을 찾고 구리와 철을 붙인 판이 어느 쪽으로 휘는지 예측해요.</p><div class=actions><button class=primary onclick="useLesson(true)">열팽창 실험 열기</button><button onclick="useLesson(false)">일반 복습 열기</button>${!d.l.heat?'<button onclick="editCurrent()">현재 복습 수정</button>':''}</div><details><summary>45분 수업 운영 안내</summary><p>8분 · 기차 선로의 틈을 관찰해요. 지난 시간에 액체를 데웠을 때 부피가 어떻게 달라졌는지 떠올려요.</p><p>12분 · 네 가지 사례 중 하나 이상을 직접 고르고, 온도 변화 전후를 비교해요.</p><p>18분 · 위쪽은 구리, 아래쪽은 철입니다. 20℃에서 시작해 가열과 냉각을 각각 예측해요. 모형은 휘어짐을 과장해 보여 줍니다.</p><p>7분 · 적용 문제를 풀고 기억에 남는 점을 표현해요. 힌트나 휴식은 평가 점수에 반영하지 않아요.</p></details></div>`}
const cases=[
['다리 이음새','다리가 길어질 때를 위해 틈을 남겨요.','더워지면 다리 양쪽이 늘어나 틈이 좁아져요.','다리의 양쪽 끝 사이를 살펴봐요.'],
['전깃줄','전깃줄의 양 끝이 전봇대에 고정되어 있어요.','더워지면 전깃줄이 길어져 아래로 더 처져요.','전깃줄 한가운데의 높이를 비교해 봐요.'],
['병뚜껑','유리병에 금속 뚜껑이 꽉 끼어 있어요.','금속 뚜껑을 따뜻하게 하면 지름이 커져 열기 쉬워져요.','병 입구와 금속 뚜껑의 너비를 비교해 봐요.'],
['전기다리미','온도가 낮을 때는 스위치가 닫혀 전류가 흘러요.','설정 온도에 이르면 바이메탈이 휘어 접점이 떨어져요. 전류가 끊겨 가열이 멈춰요.','두 점이 서로 닿아 있는지 보세요.']]
const dirs=['위쪽 구리','아래쪽 철','그대로']
function heatPosition(){return heatSteps[d.i]+' · '+['선로의 틈',cases[d.case||0][0],['가열 예측','냉각 예측','온도 조절','원리 확인','생활에 적용'][d.j],'활동 소감'][d.i]}
function frame(title,inside,bg='#e7f5fc'){return `<svg role="img" aria-label="${title}" viewBox="0 0 660 260" class=labart xmlns="http://www.w3.org/2000/svg"><rect width="660" height="260" fill="${bg}"/>${inside}</svg>`}
function rect(x,y,w,h,c,r=0){return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" rx="${r}"/>`}
function path(v,c,w=4,f='none'){return `<path d="${v}" stroke="${c}" stroke-width="${w}" fill="${f}" stroke-linecap="round" stroke-linejoin="round"/>`}
function txt(x,y,t,c='#193d53',z=22){return `<text x="${x}" y="${y}" text-anchor="middle" font-size="${z}" fill="${c}">${t}</text>`}
const rep=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
function sky(hot){return `<defs><linearGradient id="day" x2="0" y2="1"><stop stop-color="${hot?'#ffe0a5':'#bfe8ff'}"/><stop offset="1" stop-color="#f7fcff"/></linearGradient></defs>${rect(0,0,660,260,'url(#day)')}<circle cx="551" cy="50" r="29" fill="#ffbf3d"/>${rep(8,i=>`<path transform="translate(551 50) rotate(${45*i})" d="M0 -37v-8" stroke="#ffbd46" stroke-width="5" stroke-linecap="round"/>`)}<path d="M40 56q1-17 23-16q13-35 48-8q21-8 34 11q21-4 26 13Z M325 37q5-12 19-12q16-31 47-2q18-4 30 14Z" fill="white"/><path d="M0 129Q100 58 202 111T412 99T660 101V260H0Z" fill="#a1d8bd"/><path d="M0 112Q93 161 206 119T424 126T660 113V260H0Z" fill="#62b399"/>`}
function rail(hot){
let gap=hot?5:25
return frame('기차와 아래쪽 확대 그림. 선로 두 조각 사이에 틈이 있어요.',sky(hot)+
rect(0,140,660,10,'#435866')+rect(0,150,660,110,'#b9d999')+rep(2,i=>`<g transform="translate(${i*154-20} 0)">${rect(0,77,150,56,'#fff',9)}${rect(0,114,150,11,'#07877f')}${rep(4,j=>rect(10+j*35,86,26,20,'#30536a',5))}${[20,110].map(x=>rect(x,129,22,12,'#334b57',5)).join('')}</g>`)+
`<path d="M297 133V77H408Q433 77 460 96L500 119Q511 133 482 133Z" fill="#fff"/>${path('M413 84Q430 84 462 106H429Z','#30536a',2,'#30536a')}${rect(308,86,31,20,'#30536a',5)}${rect(348,86,31,20,'#30536a',5)}<path d="M297 114H491L502 125H297Z" fill="#06877d"/>${rect(325,129,30,12,'#334b57',6)}${rect(426,129,28,12,'#334b57',6)}`+
rep(10,i=>rect(i*71-10,168,38,98,'#956647',5))+[0,1].map(i=>`<g transform="translate(${i?330+gap:0} 0)">${rect(0,189,330-gap,43,'#485c70',3)}${rect(0,184,330-gap,13,'#cfdfeb',3)}${rect(0,224,330-gap,9,'#778fa6',2)}</g>`).join('')+
`<circle cx="330" cy="207" r="41" fill="none" stroke="#ffcf46" stroke-width="6" stroke-dasharray="9 5"/>${rect(475,186,155,45,'white',20)}${txt(552,216,hot?'더운 날':'서늘한 날')}`)}
function picture(k,h){let g=h?6:29
if(!k)return frame('다리 가운데 이음새',sky(h)+rect(0,150,660,110,'#7bcde7')+rep(6,i=>path('M'+(i*111)+' 224h48','#dbf8ff',5))+[0,1].map(i=>`<g transform="translate(${i?330+g:0} 0)">${rect(120,145,48,115,'#758899')}${rect(0,112,330-g,48,'#4e6678') }${rect(0,108,330-g,9,'#dae2e9') }${rep(6,j=>rect(9+j*55,80,6,29,'#6c8194'))}${rect(0,76,330-g,7,'#43596a')}</g>`).join('')+path('M330 181v-40m-10 10l10-10 10 10','#fff',5)+txt(330,211,'틈','#114263',24))
if(k===1)return frame('두 전봇대 사이의 전깃줄',sky(h)+rep(2,i=>rect(70+i*500,58,19,202,'#936745')+rect(43+i*500,62,74,11,'#785437'))+path('M79 57Q330 '+(h?280:138)+' 579 57','#23384c',7))
if(k===2)return frame('유리병과 금속 뚜껑',rect(0,214,660,46,'#eddbbe')+path('M252 75v31q-37 12-37 43v65q0 17 22 17h186q22 0 22-17v-65q0-31-37-43v-31Z','#5d9faa',5,'#d2f4f4')+rect(225,145,210,77,'#ffac55',14)+rect(265,148,130,60,'#fff9eb',12)+txt(330,186,'과일 잼')+rect(h?224:246,44,h?212:168,48,'#d46b39',10)+rep(11,i=>rect((h?236:256)+i*(h?18:14),51,6,33,'#ffbc74',3))+txt(330,31,'금속 뚜껑'))
return frame('다리미와 온도 조절 스위치 모형',path('M50 185Q85 121 191 116H254L273 185Z','#207574',5,'#5cc4b9')+path('M129 120Q144 71 218 81L248 119','#27617a',17)+rect(42,183,240,16,'#586776',7)+rect(157,132,61,17,h?'#e4eded':'#ff9c42',9)+rect(314,39,325,183,'#fff',20)+txt(475,77,'온도 조절 스위치')+path('M350 143Q451 143 526 '+(h?96:143),'#d47741',13)+path('M533 147H600','#52667a',12)+txt(475,196,h?'전류가 끊겨요':'전류가 흘러요',h?'#935123':'#046858'))}

function strip(temp){
let bend=(temp-20)*1.65
let end=130+bend
return frame('위는 구리, 아래는 철. '+direction(temp),rep(11,i=>path('M'+(i*60+30)+' 0v260','#dfebef',1))+rep(5,i=>path('M0 '+(i*56+18)+'h660','#dfebef',1))+`<path d="M100 130H574" stroke="#8eacb8" stroke-width="3" stroke-dasharray="7 9"/>`+
[0,1].map(i=>path('M100 '+(i?142:118)+' Q310 '+(i?142:118)+' '+(515+(i?-1:1)*bend*.05)+' '+(end+(i?12:-12)),i?'#536e85':'#d47b43',24)).join('')+
rect(55,61,62,138,'#344d5d',10)+rep(4,i=>rect(67,74+i*32,37,11,'#8ba0ab',4))+txt(86,231,'고정')+
txt(200,64,'구리 (위)','#9b4c20',25)+path('M200 75v26','#a45e2f',3)+txt(200,214,'철 (아래)','#365870',25)+path('M200 182v-22','#435f77',3)+txt(580,128+(bend>0?-16:34),'기준선','#477080',19),'#f3f9fa')}
function direction(t){return t>20?'아래로 휘어요. 철이 안쪽에 있어요.':t<20?'위로 휘어요. 구리가 안쪽에 있어요.':'두 금속이 나란히 곧게 펴져 있어요.'}
const goButton=(label,fn)=>`<button class="primary wide" onclick="${fn}">${label}</button>`
function nextHeat(i,j=0){log('활동 완료');d.i=i;d.j=j;resetView();d.temp=20;d.moved=false;d.pick=null;render();scrollTo(0,0)}
function chooseAnswer(k,right,choices){
if(d.correct)return;d.correct=k===right;d.wrong=d.correct?null:k;log(d.correct?'정답':'오답',choices[k]);render()}
const questions=[
['더운 날에는 선로 사이의 틈이 어떻게 될까요?',['좁아져요','넓어져요','그대로예요'],0,'온도가 높아질 때 물질의 길이나 부피가 늘어나는 현상을 열팽창이라고 해요. 선로가 늘어날 자리를 남겨 두면 서로 밀어내는 것을 줄일 수 있어요.'],
['가열했을 때 구리와 철 중 어느 쪽이 더 길어지나요?',['철','구리','둘이 같아요'],1,'같은 길이에서 시작하면 온도가 똑같이 높아져도 구리가 철보다 더 많이 늘어나요.'],
['다리미가 설정 온도에 이르면 바이메탈은 어떤 일을 하나요?',['전류를 끊어요','다리미를 더 뜨겁게 해요'],0,'바이메탈이 휘어 접점이 떨어지면 전류가 끊겨 가열이 멈춰요.']]
function quiz(n){let [q,opts,right,info]=questions[n];return `<h2>${q}</h2>${n===0?rail(d.correct):n===1?strip(60):picture(3,true)}<div class=actions>${opts.map((o,k)=>`<button class="${d.wrong===k?'wrong':d.correct&&right===k?'selected':''}" ${d.correct?'disabled':''} onclick="solveHeat(${n},${k})">${k===d.wrong?'✕ ':''}${o}</button>`).join('')}</div>${d.correct?`<div class=note role=status>✓ 맞았어요! ${info}</div>${goButton(['생활 속 사례 찾기','다리미 문제 풀기','내 생각 쓰기'][n],['nextHeat(1)','nextHeat(2,4)','nextHeat(3)'][n])}`:feedback()}`}
function solveHeat(n,k){chooseAnswer(k,questions[n][2],questions[n][1])}
function explore(k){d.case=k;d.hot=false;resetView();log('사례 선택',cases[k][0]);render()}
function warmer(h){d.hot=h;d.seen=d.seen||[];if(h&&!d.seen.includes(d.case||0))d.seen.push(d.case||0);log('관찰',h?'온도를 높인 뒤':'처음 모습');render()}
function casesPage(){let k=d.case||0,a=cases[k];return `<h2>어떤 물건을 살펴볼까요?</h2><div class=optbar>${cases.map((c,i)=>`<button class="${k===i?'selected':''}" onclick="explore(${i})">${d.seen?.includes(i)?'✓ ':''}${c[0]}</button>`).join('')}</div>${picture(k,d.hot)}<div class=controls><button class="${d.hot?'':'selected'}" onclick="warmer(false)">처음 모습</button><button class="${d.hot?'selected':''}" onclick="warmer(true)">온도를 높여요</button></div><p role=status>${a[d.hot?2:1]}</p>${d.seen?.length?goButton('바이메탈 실험하기','nextHeat(2)'):'<p class=live>‘온도를 높여요’를 눌러 달라진 점을 찾아봐요.</p>'}`}
function predict(k){d.pick=k;d.temp=20;d.moved=false;log('예측',dirs[k]);render()}
function temperature(t,commit){d.temp=Number(t);$('diagram').innerHTML=strip(d.temp);$('tempValue').textContent=d.temp+'℃';$('result').textContent=direction(d.temp)
if(commit){d.moved=d.temp!==20;log('온도 관찰',d.temp+'℃ · '+direction(d.temp));document.querySelector('.thermo').value=t}}
function experiment(){
let j=d.j,hot=j===0,free=j===2,goal=hot?60:-20,correct=hot?1:0,t=d.temp??20,chosen=d.pick!=null,show=chosen||free
return `<h2>${free?'온도를 직접 바꿔 보세요.':hot?'20℃에서 60℃로 데우면 어디로 휠까요?':'20℃에서 −20℃로 식히면 어디로 휠까요?'}</h2><p>${free?'20℃에서 곧은 판이에요. 가운데 손잡이를 좌우로 움직여 보세요.':'구리와 철을 붙인 판을 바이메탈이라고 해요. 위는 구리, 아래는 철이에요. 구리는 철보다 길이가 더 많이 변해요.'}</p>
<div id=diagram>${strip(t)}</div><div class=railnote>변화를 잘 볼 수 있게 휘어짐을 크게 나타낸 모형이에요.</div>
${free||d.moved?'':`<div class=actions>${dirs.map((o,k)=>`<button class="${k===d.pick?'selected':''}" onclick="predict(${k})">${o}</button>`).join('')}</div>`}
${!show?'<p class=live>먼저 내 생각을 골라요.</p>':free?`<div class=row><b>판의 온도</b><output id=tempValue class=readout>${t}℃</output></div><input class=thermo type=range aria-label="판의 온도" min="-20" max=60 step=5 value="${t}" oninput="temperature(this.value,false)" onchange="temperature(this.value,true)"><div class=legend><span>−20℃</span><span>20℃</span><span>60℃</span></div><div class=actions>${[-20,20,60].map((x,k)=>`<button onclick="temperature(${x},true)">${['식혀요','처음 온도','데워요'][k]}</button>`).join('')}</div><div class=note id=result aria-live=polite>${direction(t)}</div>${goButton('배운 내용 확인하기','nextHeat(2,3)')}`:!d.moved?goButton(hot?'60℃로 데워서 확인하기':'−20℃로 식혀서 확인하기','runTest()'):`<p>내 예상 · ${dirs[d.pick]}</p><div class=note role=status><b>${d.pick===correct?'예상과 같아요!':'결과를 비교해 봐요.'} ${goal}℃에서 ${direction(goal)}</b><br>${hot?'구리가 철보다 더 많이 늘어나서 바깥쪽이 돼요.':'구리가 철보다 더 많이 줄어들어서 안쪽이 돼요.'}</div>${goButton(hot?'식힐 때 예상하기':'내가 온도 조절하기','nextHeat(2,'+(j+1)+')')}`}`}
function runTest(){d.moved=true;d.temp=d.j?-20:60;log('실험 결과',d.temp+'℃ · '+direction(d.temp));render()}
function heatStudent(){let i=d.i;return `<div class=row><div><span class=teal>중학교 1학년 · 과학 · 열</span><h1 class=labtitle>열팽창과 바이메탈</h1></div><span class=tag>${i+1} / 4 단계</span></div><div class=path>${stages.map((v,k)=>`<div class="${k===i?'now':k<i?'past':''}" ${k===i?'aria-current=step':''}><span>${k<i?'✓':k+1}</span>${v}</div>`).join('')}</div>
<div class=grid><section id=lab class=panel><div class=trail>${['선로의 틈 관찰하기','처음과 나중 모습 비교하기',['실험 1 / 3 · 데우기','실험 2 / 3 · 식히기','실험 3 / 3 · 자유 관찰','복습 1 / 2 · 열팽창','복습 2 / 2 · 온도 조절'][d.j]][i]}</div>${i===0?quiz(0):i===1?casesPage():d.j<3?experiment():quiz(d.j-2)}<div id=hint role=status>${hintOpen?heatHint():''}</div></section>
<aside class="panel helper labside"><div class=buddy>${buddy}<div><h2>함께 탐구해요</h2><small>${i===0?'노란 원 안을 살펴봐요.':i===1?'한 가지 이상 골라 봐요.':'구리와 철을 비교해요.'}</small></div></div><button class=help onclick="hint()"><span class=icon>${icon(4)}</span>힌트가 필요해요</button><button class=help onclick="pauseNow()"><span class=icon>Ⅱ</span>잠시 쉬고 싶어요</button><button class=help aria-pressed="false" onclick="readIt(this)"><span class=icon>${icon(6)}</span>읽어 주세요</button><small id=audioStatus role=status></small><div class=heatkey><b>오늘의 목표</b><p>온도가 달라지면 물질의 길이가 어떻게 변하는지 알아봐요.</p><small>다음 단계 · ${stages[i+1]}</small></div></aside></div>`}

function heatHint(){
let a=d.i===0?['두 선로 사이에 빈자리가 보여요. 양쪽 선로가 길어지면 어떻게 될까요?','서로 마주 보는 두 손가락을 조금씩 가까이 움직여 보세요. 그 사이가 어떻게 되나요?']:d.i===1?[cases[d.case||0][3],cases[d.case||0][2]]:[
['위쪽 구리가 아래쪽 철보다 더 많이 늘어나요.','더 길어진 금속은 휘어진 판의 바깥쪽에 있어요. 짧은 쪽으로 휘어요.'],
['온도가 내려가면 구리가 철보다 더 많이 줄어들어요.','더 짧아진 금속 쪽으로 휘어요. 위쪽 금속의 이름을 확인해 봐요.'],
['처음 온도는 20℃예요. 20℃보다 높거나 낮게 바꿔 봐요.','20℃에서 시작해 데웠을 때와 식혔을 때 판의 오른쪽 끝을 비교해 봐요.'],
['데웠을 때 판의 바깥쪽에 있는 금속을 살펴봐요.','바깥쪽에 있는 금속이 더 많이 늘어난 거예요.'],
['스위치의 두 금속이 떨어져 있어요.','전류가 계속 흐르면 다리미가 더 뜨거워져요.']][d.j]
return `<div class="note warn">💡 ${a[d.hints>1?1:0]}</div>`}
function sentenceChoices(){return `<p class=simple>문장 첫 부분을 골라 이어 써도 좋아요.</p><div class=actions>${['나는 오늘 ','가장 신기했던 점은 ','더 궁금한 것은 '].map(s=>`<button onclick="addStarter('${s}')">${s}…</button>`).join('')}</div>`}
function addStarter(s){d.thought+=(d.thought?'\n':'')+s;$('thought').value=d.thought;$('thought').focus();save()}
function heatRows(t){
let lines=[d.l.title,'중학교 1학년 과학 · '+(d.finished?'복습 완료':d.pause?'휴식 중':position())]
for(let i=0;i<3;i++){lines.push(i+1+'. '+heatSteps[i]);let e=d.events.filter(x=>x.i===i&&['예측','실험 결과','오답','정답','온도 관찰'].includes(x.type))
if(i===1)lines.push(...(d.seen?.length?d.seen.map(k=>cases[k][0]+' · '+cases[k][2]):['관찰 전']))
else lines.push(...(e.length?e.map(x=>x.where.split(' · ')[1]+' / '+x.type+' · '+x.text):['활동 전']))}
lines.push('4. 내 생각 쓰기',d.thought||'작성 전')
if(t)lines.push('교사용 활동 기록','힌트 '+count('힌트')+'회 · 휴식 '+count('휴식 시작')+'회 · 오답 '+count('오답')+'회',...stages.map((s,i)=>s+'　힌트 '+count('힌트',i)+'회 · 휴식 '+count('휴식 시작',i)+'회'),...d.events.filter(e=>/힌트|휴식|오답|예측|실험 결과/.test(e.type)).map(e=>stamp(e.at)+' · '+e.where+' · '+e.type+' '+e.text))
return lines}
render()
