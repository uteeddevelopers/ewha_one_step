// 수업 내용과 문항 정의. 화면(DOM)에 의존하지 않는다.
export const WORD_STEPS = ['개념 카드 보기', '빈칸 채우기', '짝 맞추기', '내 생각 쓰기']
export const HEAT_STEPS = ['선로 살펴보기', '생활 속 열팽창', '바이메탈 실험', '내 생각 쓰기']
export const LAB_PARTS = ['데우기', '식히기', '직접 해 보기', '확인 1', '확인 2']

export const EXAMPLE_PLAN = '수업 주제: 물질의 상태 변화\n융해: 얼음이 녹아 물이 돼요. 고체가 액체로 바뀌어요.\n응고: 물이 얼어 얼음이 돼요. 액체가 고체로 바뀌어요.\n기화: 젖은 빨래가 말라요. 액체가 기체로 바뀌어요.'

export const heatLesson = {
  id: 'heat', kind: 'heat', title: '열팽창과 바이메탈', tag: '중1 과학 · 열 [9과03-03]',
  about: '생활 속 열팽창을 찾고 구리와 철을 붙인 판이 어느 쪽으로 휘는지 예측해요.',
  pairs: [
    ['열팽창', '온도가 높아질 때 물질의 길이나 부피가 늘어나는 현상'],
    ['바이메탈', '열팽창 정도가 다른 두 금속을 붙인 판'],
    ['온도 조절', '바이메탈의 휘어짐으로 전류를 끊거나 다시 흐르게 할 수 있어요.'],
  ],
}

export const stateLesson = {
  id: 'state', kind: 'words', title: '물질의 상태 변화', tag: '중1 과학 · 낱말 복습 예시',
  about: '융해, 응고, 기화의 뜻을 카드, 빈칸, 짝 맞추기로 익혀요.',
  pairs: [
    ['융해', '얼음이 녹아 물이 돼요. 고체가 액체로 바뀌어요.', '무엇이 무엇으로 바뀌었는지 봐요. 단단한 고체가 흐르는 액체가 되었어요.'],
    ['응고', '물이 얼어 얼음이 돼요. 액체가 고체로 바뀌어요.', '무엇이 무엇으로 바뀌었는지 봐요. 흐르던 액체가 단단한 고체가 되었어요.'],
    ['기화', '젖은 빨래가 말라요. 액체가 기체로 바뀌어요.', '빨래에 있던 물이 어디로 갔을까요? 눈에 보이지 않는 기체가 되었어요.'],
  ],
  en: [
    ['Melting', 'Ice melts into water. A solid changes into a liquid.'],
    ['Freezing', 'Water freezes into ice. A liquid changes into a solid.'],
    ['Vaporization', 'Wet clothes dry. A liquid changes into a gas.'],
  ],
}

export const BUILT_IN = { heat: heatLesson, state: stateLesson }

export const cases = [
  ['다리 이음새', '다리가 길어질 때를 위해 틈을 남겨요.', '더워지면 다리 양쪽이 늘어나 틈이 좁아져요.', '다리의 양쪽 끝 사이를 살펴봐요.'],
  ['전깃줄', '전깃줄의 양 끝이 전봇대에 고정되어 있어요.', '더워지면 전깃줄이 길어져 아래로 더 처져요.', '전깃줄 한가운데의 높이를 비교해 봐요.'],
  ['병뚜껑', '유리병에 금속 뚜껑이 꽉 끼어 있어요.', '금속 뚜껑을 따뜻하게 하면 지름이 커져 열기 쉬워져요.', '병 입구와 금속 뚜껑의 너비를 비교해 봐요.'],
  ['전기다리미', '온도가 낮을 때는 스위치가 닫혀 전류가 흘러요.', '설정 온도에 이르면 바이메탈이 휘어 접점이 떨어져요. 전류가 끊겨 가열이 멈춰요.', '두 점이 서로 닿아 있는지 보세요.'],
]

export const dirs = [['위로 휘어요', '구리 쪽', '↑'], ['아래로 휘어요', '철 쪽', '↓'], ['그대로예요', '곧은 모양', '→']]
const OLD_DIRS = ['위쪽 구리', '아래쪽 철', '그대로']

export const heatQuizzes = [
  { key: 'rail', q: '더운 날에는 선로 사이의 틈이 어떻게 될까요?', opts: ['좁아져요', '넓어져요', '그대로예요'], right: 0,
    info: '온도가 높아질 때 물질의 길이나 부피가 늘어나는 현상을 열팽창이라고 해요. 선로가 늘어날 자리를 남겨 두면 서로 밀어내는 것을 줄일 수 있어요.',
    why: { 1: '선로가 길어지면 두 선로의 끝은 서로 가까워질까요, 멀어질까요?', 2: '온도가 높아지면 선로의 길이도 조금 달라져요.' } },
  { key: 'grow', q: '가열했을 때 구리와 철 중 어느 쪽이 더 길어지나요?', opts: ['철', '구리', '둘이 같아요'], right: 1,
    info: '같은 길이에서 시작하면 온도가 똑같이 높아져도 구리가 철보다 더 많이 늘어나요.',
    why: { 0: '더 길어진 금속은 휘어진 판의 바깥쪽에 있어요. 그림에서 바깥쪽을 찾아봐요.', 2: '두 금속이 똑같이 길어졌다면 판이 휘지 않아요.' } },
  { key: 'iron', q: '다리미가 설정 온도에 이르면 바이메탈은 어떤 일을 하나요?', opts: ['전류를 끊어요', '다리미를 더 뜨겁게 해요'], right: 0,
    info: '바이메탈이 휘어 접점이 떨어지면 전류가 끊겨 가열이 멈춰요.',
    why: { 1: '계속 더 뜨거워지면 옷이 탈 수 있어요. 알맞은 온도에서 멈추려면 어떻게 해야 할까요?' } },
]

export const direction = t => t > 20 ? '아래로 휘어요. 철이 안쪽에 있어요.' : t < 20 ? '위로 휘어요. 구리가 안쪽에 있어요.' : '두 금속이 나란히 곧게 펴져 있어요.'

export const heatHints = {
  rail: ['두 선로 사이에 빈자리가 보여요. 양쪽 선로가 길어지면 어떻게 될까요?', '서로 마주 보는 두 손가락을 조금씩 가까이 움직여 보세요. 그 사이가 어떻게 되나요?'],
  heat: ['위쪽 구리가 아래쪽 철보다 더 많이 늘어나요.', '더 길어진 금속은 휘어진 판의 바깥쪽에 있어요. 짧은 쪽으로 휘어요.'],
  cool: ['온도가 내려가면 구리가 철보다 더 많이 줄어들어요.', '더 짧아진 금속 쪽으로 휘어요. 위쪽 금속의 이름을 확인해 봐요.'],
  free: ['처음 온도는 20℃예요. 20℃보다 높거나 낮게 바꿔 봐요.', '데웠을 때와 식혔을 때 판의 오른쪽 끝을 비교해 봐요.'],
  grow: ['데웠을 때 판의 바깥쪽에 있는 금속을 살펴봐요.', '바깥쪽에 있는 금속이 더 많이 늘어난 거예요.'],
  iron: ['스위치의 두 금속이 떨어지면 전류가 지나갈 수 있을까요?', '전류가 계속 흐르면 다리미가 더 뜨거워져요. 멈추려면 전류가 어떻게 되어야 할까요?'],
}

export const SET_STEPS = ['떠올려 보기', '개념 익히기', '생활에 써 보기', '정리하기']
export const steps = l => l.kind === 'heat' ? HEAT_STEPS : l.kind === 'set' ? SET_STEPS : WORD_STEPS
const LAB_KEYS = ['heat', 'cool', 'free', 'grow', 'iron']
export const labKey = j => LAB_KEYS[j]

// 기록·요약에 쓰는 문항 목록
export function questions(l) {
  if (l.kind === 'set') return (l.qs || []).map((x, n) => ({ key: 'q' + n, label: x[0], step: x[1], opts: x[2], right: x[3], type: x[4] }))
  if (l.kind === 'heat') return [
    { key: 'rail', label: '선로의 틈', step: 0, opts: heatQuizzes[0].opts, right: 0 },
    { key: 'heat', label: '데울 때 예상', step: 2, opts: dirs.map(x => x[0]), right: 1, predict: true },
    { key: 'cool', label: '식힐 때 예상', step: 2, opts: dirs.map(x => x[0]), right: 0, predict: true },
    { key: 'grow', label: '더 길어지는 금속', step: 2, opts: heatQuizzes[1].opts, right: 1 },
    { key: 'iron', label: '다리미 스위치', step: 2, opts: heatQuizzes[2].opts, right: 0 },
  ]
  const words = l.pairs.map(p => p[0])
  return [
    ...words.map((w, k) => ({ key: 'b' + k, label: '빈칸 · ' + w, step: 1, opts: words, right: k })),
    ...words.map((w, k) => ({ key: 'm' + k, label: '짝 · ' + w, step: 2, opts: words, right: k })),
  ]
}

// 이전 버전 기록에는 문항 키와 보기 번호가 없어서 글에서 되찾는다.
export function eventKey(e, l) {
  if (e.q) return e.q
  const tail = String(e.where || '').split(' · ').slice(1).join(' · ')
  if (l.kind === 'heat') {
    if (e.i === 0) return 'rail'
    if (e.i === 2) return { '가열 예측': 'heat', '냉각 예측': 'cool', '온도 조절': 'free', '원리 확인': 'grow', '생활에 적용': 'iron' }[tail] || ''
    return ''
  }
  const k = l.pairs.findIndex(p => p[0] === (e.type === '짝 완성' ? e.text : tail))
  return k < 0 ? '' : e.i === 1 ? 'b' + k : e.i === 2 ? 'm' + k : ''
}
export function eventChoice(e, q, l) {
  if (Number.isInteger(e.k)) return e.k
  const old = OLD_DIRS.indexOf(e.text)
  if (q.predict && old >= 0) return old
  const text = String(e.text || '').replace(/^선택한 뜻 · /, '')
  const at = q.opts.indexOf(text)
  return at >= 0 ? at : (l.pairs || []).findIndex(p => p[1] === text)
}
