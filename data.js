'use strict';
// 게임에 나오는 건물 · 장식 · 목표 목록. 숫자만 바꿔도 밸런스를 조절할 수 있어요.
// cost: 첫 가격, inc: 1레벨일 때 초당 코인, charm: 매력(수입 +%), lv: 열리는 마을 레벨, hh: 그림 높이(칸 기준)

const BUILDINGS = [
  { id: 'house',    name: '동글 오두막',   desc: '주민 1명이 이사 와요 (주민 1명당 수입 +3%)', cost: 15,    inc: 0.5,  lv: 1, hh: 0.95, resident: 1 },
  { id: 'bakery',   name: '말랑 빵집',     desc: '갓 구운 빵 냄새가 솔솔',        cost: 120,   inc: 2.5,  lv: 1, hh: 0.95 },
  { id: 'flower',   name: '방긋 꽃집',     desc: '마을에 꽃향기가 가득',          cost: 900,   inc: 11,   lv: 2, hh: 0.95 },
  { id: 'cafe',     name: '구름 카페',     desc: '폭신한 라떼가 인기 메뉴',        cost: 6000,  inc: 50,   lv: 3, hh: 1.0 },
  { id: 'library',  name: '도토리 도서관', desc: '조용히 책 읽는 곳',             cost: 40000, inc: 240,  lv: 4, hh: 1.05 },
  { id: 'windmill', name: '바람개비 풍차', desc: '빙글빙글 밀가루를 만들어요',     cost: 260000, inc: 1200, lv: 5, hh: 1.35 },
  { id: 'onsen',    name: '포근 온천',     desc: '김이 모락모락',                 cost: 1.8e6, inc: 6500, lv: 6, hh: 1.1 },
  { id: 'clock',    name: '별빛 시계탑',   desc: '마을의 자랑, 진짜 시간을 알려줘요', cost: 1.4e7, inc: 38000, lv: 7, hh: 1.55 },
];

const DECOS = [
  { id: 'flowers',  name: '꽃밭',        desc: '알록달록 작은 꽃들',   cost: 25,     charm: 2,  lv: 1, hh: 0.45 },
  { id: 'tree',     name: '몽실 나무',   desc: '동글동글 열매 나무',   cost: 70,     charm: 3,  lv: 1, hh: 0.9 },
  { id: 'bench',    name: '나무 벤치',   desc: '쉬어 가는 자리',       cost: 350,    charm: 5,  lv: 2, hh: 0.5 },
  { id: 'lamp',     name: '반짝 가로등', desc: '은은하게 빛나요',      cost: 1200,   charm: 7,  lv: 2, hh: 0.95 },
  { id: 'mushroom', name: '버섯 집',     desc: '요정이 살 것 같아요',  cost: 5000,   charm: 10, lv: 3, hh: 0.8 },
  { id: 'fountain', name: '퐁퐁 분수',   desc: '물방울이 퐁퐁',        cost: 30000,  charm: 15, lv: 4, hh: 0.7 },
  { id: 'pond',     name: '연꽃 연못',   desc: '잔잔한 물결',          cost: 180000, charm: 22, lv: 5, hh: 0.45 },
  { id: 'rainbow',  name: '무지개 아치', desc: '보기만 해도 행복해요', cost: 1.2e6,  charm: 32, lv: 6, hh: 0.75 },
];

const ITEM = {};
BUILDINGS.forEach(b => { ITEM[b.id] = Object.assign({ kind: 'b' }, b); });
DECOS.forEach(d => { ITEM[d.id] = Object.assign({ kind: 'd' }, d); });

// 마을 레벨: 지금까지 모은 코인(누적)으로 올라가요
const LEVELS = [0, 100, 1200, 10000, 80000, 600000, 4.5e6, 3.5e7, 2.8e8, 2.2e9];

// 땅 넓히기 가격 (한 줄씩)
const EXPAND_COST = [300, 4000, 45000, 500000, 5e6];

// 목표 (순서대로 하나씩)
const GOALS = [
  { text: '빈 풀밭을 5번 톡톡 눌러 보기', reward: 20,   done: g => g.taps >= 5 },
  { text: '꽃밭 1개 꾸미기',                  reward: 30,   done: g => g.count('flowers') >= 1 },
  { text: '오두막 2채 갖기',                  reward: 60,   done: g => g.count('house') >= 2 },
  { text: '말랑 빵집 짓기',                   reward: 120,  done: g => g.count('bakery') >= 1 },
  { text: '건물 하나를 Lv.3으로 올리기',       reward: 200,  done: g => g.maxLevel() >= 3 },
  { text: '땅 넓히기 1번',                    reward: 400,  done: g => g.rows() >= 5 },
  { text: '방긋 꽃집 짓기',                   reward: 800,  done: g => g.count('flower') >= 1 },
  { text: '매력 30 모으기',                   reward: 1500, done: g => g.charm() >= 30 },
  { text: '구름 카페 짓기',                   reward: 5000, done: g => g.count('cafe') >= 1 },
  { text: '주민 6명 모으기',                  reward: 8000, done: g => g.residents() >= 6 },
  { text: '도토리 도서관 짓기',               reward: 30000, done: g => g.count('library') >= 1 },
  { text: '땅 넓히기 3번',                    reward: 80000, done: g => g.rows() >= 7 },
  { text: '바람개비 풍차 짓기',               reward: 2e5,  done: g => g.count('windmill') >= 1 },
  { text: '포근 온천 짓기',                   reward: 1.5e6, done: g => g.count('onsen') >= 1 },
  { text: '별빛 시계탑 짓기',                 reward: 1e7,  done: g => g.count('clock') >= 1 },
];
