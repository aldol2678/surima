/* 마탑의 그림은 32칸 좌표계에 그린다. 여러 곳에 같은 그림을 넣어도 되도록 참조 ID를 쓰지 않는다.
   이름과 상태는 단추 본문에서 읽고, 그림은 보조 표시로만 쓴다. */
const ink = '#10132c', bronze = '#b46834', gold = '#ffcc60', pearl = '#fff4c8', sky = '#88eaff';
const path = (d: string, fill: string, stroke = ink, width = 2) =>
  `<path fill="${fill}"${width ? ` stroke="${stroke}" stroke-width="${width}"` : ''} d="${d}"/>`;
const face = (d: string, fill: string) => path(d, fill, '', 0);
const line = (d: string, color = pearl, width = 2) => path(d, 'none', color, width);
const orb = (x: number, y: number, r: number, fill: string, edge = ink) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${edge}" stroke-width="2"/>`;
const shine = (x: number, y: number, c = pearl) => face(`M${x} ${y-4}l1 3 3 1-3 1-1 3-1-3-3-1 3-1z`, c);
const jewel = (c: string, shade: string) =>
  path('M16 2 28 14 16 30 4 14Z', c) + face('M6 15H26L16 28Z', shade) +
  face('M16 5V14H7Z', pearl) + face('M16 5 20 14 16 26 12 14Z', c);
const art: Record<string, string> = {
  growth: path('M8 29 11 13H21L24 29Z','#5274ae') + face('M16 16H20L22 28H16Z','#294678') +
    path('M3 15 11 9 16 2 21 9 29 15Z','#6775ef') + face('M7 14 16 5 13 14Z',sky) +
    path('M6 13H26V17H6ZM6 26H26V30H6Z',gold) + line('M16 20V23') + shine(24,6,gold),
  job: path('M7 19 13 6 22 2 27 8 20 7 25 20Z','#9261e6') + face('M9 19 15 7 20 5 15 17Z','#c4a4ff') +
    path('M7 17 24 16 26 21H6Z',gold) + path('M2 23 9 20H24L30 22 29 25 16 29 3 26Z','#815ada') +
    line('M5 24 15 25 24 23','#c7abff') + shine(16,16),
  tech: line('M16 25V17L7 9M16 17 25 9M16 21V7',ink,6) + line('M16 25V17L7 9M16 17 25 9M16 21V7',gold,2.5) +
    orb(6,10,4,'#6dd699') + orb(26,10,4,'#8db4ff') + orb(16,6,4,gold) +
    path('M16 16 23 23 16 30 9 23Z','#48ddb7') + shine(16,22),
  book: path('M2 7Q10 5 16 10 22 5 30 7V26Q22 25 16 29 10 25 2 26Z',bronze) +
    path('M4 4Q10 3 16 8 22 3 28 4V22Q22 21 16 26 10 21 4 22Z',pearl) +
    face('M17 9Q21 6 27 5V21Q22 20 17 24Z','#efbe70') + line('M16 9V24M7 10 12 12M7 15 12 17','#885034',1.8) +
    path('M20 5 25 4V17L22.5 14 20 17Z','#da4b50',ink,1.5),
  gold: orb(16,17,14,'#b96920') + orb(16,15,13,'#ffdf6b') +
    orb(16,15,9,'#ffb62b','#cb7417') + face('M16 7 21 15 16 23 11 15Z','#b45516') +
    face('M16 8 19 15 16 18 13 15Z',pearl) + shine(7,7,'#fffbd7'),
  gear: path('M16 2 23 6 29 7 27 20 23 25 16 30 9 25 5 20 3 7 9 6Z',gold) +
    path('M16 6 24 10 23 18 20 22 16 25 10 20 8 10Z','#29839d') +
    face('M16 7V24L11 20 9 11Z','#48c9bf') + shine(16,15),
  stats: path('M3 17H10V29H3Z','#68c5f9') + path('M12 10H19V29H12Z','#49d8b2') +
    path('M21 3H28V29H21Z',gold) + line('M4 19H9M13 12H18M22 5H27') + shine(7,7),
  hp: path('M16 29 3 16 2 10 6 5 12 5 16 9 20 5 26 5 30 10 29 16Z','#ef4b59') +
    face('M5 16 15 21 27 15 16 27Z','#ae234b') + line('M6 12 8 9H11','#ffe0bf',3),
  mana: path('M16 2C14 9 5 12 5 19A11 11 0 0 0 27 19C27 12 18 9 16 2Z','#4196f5') +
    face('M8 23Q19 29 25 16 26 25 17 28L12 27Z','#3349bf') + line('M10 19Q10 16 14 13',sky,3) + shine(19,21),
  cast: path('M6 4H26V9L20 16 26 23V28H6V23L12 16 6 9Z','#79caed') +
    face('M10 10H22L16 17ZM8 25 16 18 24 25Z',pearl) +
    path('M4 2H28V7H4ZM4 25H28V30H4Z',gold),
  mastery: jewel('#a980ff','#6037be') + shine(24,6) + shine(6,24,gold),
  check: path('M2 16 7 11 13 18 25 4 30 9 13 29Z','#6cf1ae') + line('M6 16 13 23 25 9','#ddffdd',1.6),
  lock: line('M9 15V10A7 7 0 0 1 23 10V15',ink,7) + line('M9 15V10A7 7 0 0 1 23 10V15','#d8e7f3',3) +
    path('M5 13H27V29H5Z','#91a6bb') + line('M8 16H24','#d8e7f3') + orb(16,20,2,ink) + line('M16 20V25',ink,3),
  search: path('M18 21 22 17 31 26 26 31Z',gold) + orb(13,13,11,gold) + orb(13,13,8,'#459bc1') +
    line('M9 13Q9 9 13 9',sky,2.5),
  broom: line('M12 21 28 4',ink,6) + line('M12 21 28 4','#ef9854',3) +
    path('M2 24Q9 23 10 16L17 15 19 21Q19 27 10 30Z',gold) + line('M8 26 13 21M13 27 16 23',bronze) +
    path('M10 16 14 12 21 19 17 23Z','#cd555c') + shine(23,17) + shine(10,6),
  back: line('M21 5 10 16 21 27',ink,7) + line('M21 5 10 16 21 27',pearl,3.5),
  next: line('M11 5 22 16 11 27',ink,7) + line('M11 5 22 16 11 27',pearl,3.5),
  close: line('M6 6 26 26M26 6 6 26',ink,7) + line('M6 6 26 26M26 6 6 26',pearl,3.5),
  arrow: path('M2 13H17V5L30 16 17 27V19H2Z',gold),
  preview: path('M1 16Q16 -6 31 16 16 38 1 16Z',pearl) + orb(16,16,8,'#3cb6cb') + orb(16,16,4,ink) + shine(13,13),
};

// 원소와 갈래. 같은 계열에 속한 주문은 같은 빛깔과 표식을 쓴다.
const ray = (d: string, color: string, w = 3) => line(d, ink, w + 3) + line(d, color, w);
const ice = path('M16 1 24 13 19 27 16 31 10 23 8 13Z',sky) +
  face('M16 5 16 28 22 13Z','#5587ed') + face('M16 5 15 14 10 13Z',pearl) +
  path('M2 12 9 15 12 26 5 23ZM30 12 23 15 20 26 27 23Z','#6dcbff',ink,1.7);
const cloud = path('M8 21C0 21 0 10 8 10 10 1 23 1 24 10 32 10 32 21 24 21Z','#aec8fa') +
  face('M4 16Q7 20 13 16 18 19 22 15L29 14Q29 20 24 20H8Z','#6879c3') + line('M11 11Q13 7 17 7',pearl,2.7);
const clover = (color: string) => path('M16 15C3 8 12 -2 16 4 21 -2 29 9 17 15 25 3 34 11 29 16 34 22 24 29 17 17 29 28 21 34 16 28 11 33 2 25 15 17 7 28 -2 20 3 16 -1 10 9 3 16 15Z',color) + shine(16,16);
const gemStar = path('M16 2 20 11 30 12 22 19 25 29 16 24 7 29 10 19 2 12 12 11Z',gold) +
  face('M16 6 16 16 6 13 13 13ZM16 16 26 13 20 18 22 25Z',pearl) + face('M16 16 10 25 16 22 22 25Z','#ef8d3d');
Object.assign(art, {
  fire: path('M13 2Q23 7 22 15L26 10Q35 25 19 30L11 29Q0 24 6 12L10 16Q15 11 13 2Z','#f2532f') +
    face('M15 28Q6 26 11 20L13 22 17 12Q27 25 17 28Z',gold) + face('M15 28 16 21 19 26 18 28Z',pearl),
  water: art.mana,
  wind: ray('M7 9H18C23 9 22 3 18 4M3 16H25C31 16 30 9 26 9M6 23H19C24 23 23 29 19 28','#7df2c6',2.7),
  earth: path('M2 22 7 10 18 4 26 10 30 23 21 28 7 27Z','#dda368') +
    face('M8 11 18 6 24 10 16 14Z','#ffe3a6') + face('M18 16 25 12 29 22 20 27Z','#995638') +
    line('M8 15 6 21','#f5cc89',3),
  lightning: path('M16 2H28L19 13H28L7 31 13 18H4Z',gold) + face('M17 4H24L14 15H8Z',pearl) + shine(24,24),
  ice, cloud: cloud + line('M8 26H21M24 26H27',sky,3),
  steam: ray('M6 22Q2 18 7 13T7 4M15 22Q11 18 16 13T16 4M24 22Q20 18 25 13T25 4','#d0efff') + ray('M4 27H28','#709acf'),
  storm: cloud + path('M15 13H24L18 20H24L10 31 13 23H8Z',gold,ink,1.7),
  lava: path('M2 28 11 10H21L30 28Z','#925051') + path('M6 20 11 10H21L26 20 20 18 17 25 13 16Z','#fa5d23') +
    line('M5 4 8 7M16 2V6M27 4 24 7M14 12H18',gold,3),
  sand: path('M1 21Q10 20 20 7L31 21V27H1Z','#e1a259') + face('M4 22 20 10 15 21Z',pearl) +
    path('M2 26Q10 15 17 18L30 26Z',gold) + orb(6,10,3,gold),
  light: ray('M16 3V29M3 16H29M7 7 25 25M25 7 7 25',gold) + orb(16,16,8,gold) + shine(15,15),
  pressure: path('M2 6 13 16 2 26V19L6 16 2 13ZM30 6 19 16 30 26V19L26 16 30 13Z','#b8f1fc') +
    ray('M16 6V26','#6196e4',2),
  plant: path('M7 26Q-1 8 29 3 27 28 7 26Z','#74d368') + face('M9 24 26 8Q23 25 9 24Z','#1c9f65') +
    line('M3 30 21 12',ink,3) + line('M9 16 15 10','#def99c',2.6),
  sound: path('M2 11H8L16 4V28L8 21H2Z','#c395f2') + line('M6 14V18M11 12V18',pearl) +
    ray('M21 11Q26 16 21 21M25 6Q34 16 25 26','#ebb7ff',2.4),
  magnet: path('M3 4H12V17A4 4 0 1 0 20 17V4H29V17A13 13 0 1 1 3 17Z','#f36562') +
    path('M3 4H12V11H3ZM20 4H29V11H20Z','#bad2ea') + line('M7 15V19L10 23','#ffb093'),
  crystal: jewel('#f892f3','#bb46ca') + shine(23,12) + shine(9,22),
  bubble: orb(13,17,11,'#3ea9d6') + line('M6 17Q6 12 12 10',pearl,3) +
    orb(24,8,6,'#74dce8') + orb(25,25,4,'#86dff9') + shine(17,21),
  gravity: orb(16,16,11,'#9454e3') + orb(16,16,7,'#221743') +
    ray('M6 15Q-6 28 17 19T26 11','#f9bdff',2.5) + shine(8,7),
  time: orb(16,16,14,gold) + orb(16,16,10,'#2b6489') + line('M16 9V16L22 19',pearl,3) + orb(16,16,2,gold),
  space: path('M6 26V13A10 10 0 0 1 26 13V26Z','#67bdff') +
    path('M10 26V13A6 6 0 0 1 22 13V26Z','#6845a8') + path('M3 30 10 24H22L29 30Z',sky) + shine(16,15),
  shadow: path('M16 2 25 8 30 23 23 28 16 24 9 28 2 23 7 8Z','#8f70cc') +
    path('M5 21 12 11 19 8 26 21 16 25Z','#241943') + line('M10 17 13 19M22 17 19 19','#ff9aea',2.5),
  word: path('M3 5H29V23H18L9 30V23H3Z','#ffc169') + face('M5 7H27V20H5Z',pearl) +
    line('M9 14H11M15 11V17M20 9V19M24 13V15','#a43b52',2.4),
  star: gemStar,
  moon: path('M23 3A14 14 0 1 0 29 22C12 25 9 10 23 3Z',pearl) +
    face('M6 15Q9 27 25 24 12 34 6 21Z',gold) + shine(23,12,sky),
  memory: path('M6 8A13 13 0 1 1 4 21L10 19A7 7 0 1 0 11 12L15 16H2V4Z','#67d8db') + shine(18,16),
  luck: clover('#5bd57a'),
  clone: path('M14 3H28V23H14Z','#9081ef') + line('M18 7H24',pearl) +
    path('M4 9H19V29H4Z','#4ccfdc') + shine(11,18),
  size: path('M5 27V18L11 15V10L17 5 26 8 30 27Z','#dc7050') +
    path('M10 14 8 4 15 2 22 4 22 14 16 17Z','#e1a167') + line('M12 8 14 9M19 8 17 9',pearl) +
    line('M5 28V11M5 11 2 14M5 11 8 14',gold,2.5),
  dream: cloud + shine(7,26,gold) + shine(20,21,'#ffdafa') + shine(26,27),
  dark: path('M2 16Q16 -4 30 16 16 36 2 16Z','#6343b1','#be92fb') +
    orb(16,16,8,ink) + face('M16 9 19 16 16 23 13 16Z','#fab2ff'),
  life: path('M12 29 10 22H6L2 12 10 15 16 23 22 15 30 12 26 22H22L20 29Z','#36bf94') +
    path('M11 2H21V8H27V17H21V23H11V17H5V8H11Z','#adf18b') + line('M16 7V18M10 12H22',pearl,2.5),
  ink: path('M5 13H20L25 19V29H2V19Z','#5559b3') + path('M4 12V7H21V12Z',gold) +
    path('M11 25 18 8 30 2 25 15Z','#adf4ff') + line('M10 25 22 13',ink) + shine(7,19),
  origin: orb(16,16,11,ink,gold) + ['#ff8053','#67cdfb','#84e2a5','#ffc769','#f2fa84','#b2a4ff'].map((c,i) =>
    `<g transform="rotate(${i*60} 16 16)">${orb(16,5,4,c)}</g>`).join('') + shine(16,16),
});


const mirror = path('M18 14 6 30 2 26 15 13Z',gold) + orb(20,12,10,gold) +
  orb(20,12,7,'#71bdec') + line('M16 13 21 8M20 16 24 12',pearl);
Object.assign(art, {
  thread: path('M4 6H21V26H4Z','#f28995') + line('M4 5H22M4 27H22',gold,5) +
    line('M6 12 18 10M6 17 18 15M6 22 18 20','#b84878') + ray('M29 5 17 29',sky,2),
  paper: path('M2 12 30 3 22 29 15 21 10 25 11 18Z',pearl) + face('M5 12 26 6 11 16Z','#a9d6ec') +
    line('M11 18 26 7 15 21','#5189be',1.8),
  spin: path('M3 11H29L20 23H12Z','#6dcadb') + path('M13 5H19V14H13ZM12 23H20L16 30Z',gold) +
    ray('M6 16Q-1 17 5 20T27 16Q31 14 28 13',pearl,2),
  bounce: ray('M3 17 10 25Q12 28 14 25L25 7M17 9 25 7 28 15','#98f2be') + orb(6,10,5,'#f99474'),
  friction: ray('M7 14 24 5M7 20 24 11','#fa9459',4) + ray('M5 25H27','#c3d2f9') + shine(23,21),
  mirror, glass: path('M4 6 23 3 10 28ZM16 27 28 8 30 21Z',sky) + face('M7 8 18 6 9 13Z',pearl),
  metal: path('M2 16 10 8 27 4 30 17 22 24 5 28Z','#93a4c2') +
    path('M2 16 10 8 27 4 20 12Z','#dfebfd') + face('M21 13 26 8 29 16 23 22Z','#505d84'),
  salt: path('M1 25 11 11 18 8 31 25Z','#eff6ff') + face('M17 11 27 24H13L20 19Z','#8ec2de') +
    orb(10,6,3,pearl) + orb(24,8,2,pearl),
  poison: path('M10 3H22V7H20V12C36 25 25 30 16 30S-4 25 12 12V7H10Z','#ac7ee8') +
    face('M7 19Q12 16 18 19T25 19Q31 29 16 28T7 19Z','#a8ed55') + line('M13 6H19',gold,2) + shine(13,22),
  slime: path('M2 24Q2 16 11 11L16 4 21 11Q30 16 30 24L26 28H6Z','#6bd79c') +
    line('M11 19V22M21 19V22',ink,3) + shine(15,13),
  'read-stone': art.earth + ray('M18 5 12 14 18 17 13 27',gold,2.5),
  'fall-line': ray('M16 3V20M10 14 16 20 22 14','#ff9e6a',4) + ray('M7 19Q-5 28 16 28T25 19',gold,2),
  aftershock: ray('M2 17H8L12 5 17 27 22 10 25 17H30',gold) + shine(22,5),
  'rain-sign': cloud + ray('M10 24 8 29M17 24 15 29M24 24 22 29',sky,2),
  rime: ray('M16 3V29M4 10 28 22M4 22 28 10',sky) +
    line('M11 5 16 9 21 5M11 27 16 23 21 27M4 15 9 12 9 6M28 17 23 20 23 26',pearl,2.3) + orb(16,16,4,pearl),
  spark: path('M5 30 8 23H13L16 8 19 23H24L27 30Z','#aacaef') + ray('M22 2 13 10 20 11 12 19',gold,3),
  sidestep: path('M20 4 28 10 24 18 16 20 11 15 14 8ZM9 18 16 23 11 30 4 25Z','#89edc2') + shine(7,10),
  slipstream: art.wind + shine(24,23,gold) + shine(7,7),
  'last-breath': art.hp + ray('M3 18H10L13 13 16 21 20 16H28','#fff4ca',2.5),
});

// 장비는 부위별 윤곽을 공유하고 보석, 옷감, 금속을 바꿔서 구별한다.
const robe = (c: string) => path('M11 4H21L28 10 31 18 25 21 22 17 26 28 16 30 6 28 10 17 7 21 1 18 4 10Z', c) +
  path('M11 4 16 11 21 4Z',ink) + line('M16 11V28M10 17H22',gold,2.5) + shine(16,16);
const boots = (c: string) => path('M11 4H27L25 17 28 27 5 29 2 25 4 20 13 16Z',c) +
  path('M9 3H29V9H9Z',gold) + face('M4 24 26 22V26L6 28Z',bronze) +
  line('M12 17 17 20M16 13 23 15',pearl,2.5);
const gloves = (c: string) => path('M9 22 2 14 4 10 8 12 7 6 11 4 13 8 14 2H18L19 7 23 4 25 7 24 11 28 9 29 13 23 23Z',c) +
  path('M7 21H25V29H7Z',gold) + line('M11 10 13 14M17 8V13M23 10 21 14',ink,1.6) + shine(17,24);
const charm = (c: string) => ray('M6 3 16 13 26 3',gold,2.5) + path('M16 8 28 18 16 31 4 18Z',gold) +
  path('M16 12 23 18 16 26 9 18Z',c,ink,1.5) + shine(15,17);
const staff = (tip: string) => ray('M4 28 21 11','#e08a44',4) + line('M5 25 15 15',gold) +
  path('M10 11 14 8 24 18 20 22Z',gold) + `<g transform="translate(11 0) scale(.65)">${tip}</g>`;
Object.assign(art, {
  staff: staff(art.water), offhand: art.book, robe: robe('#806ce6'), gloves: gloves('#c07d56'),
  boots: boots('#af6447'), charm: charm('#5becbe'),
  'bolt-staff': staff(art.fire), 'blade-staff': staff(art.plant), 'whirl-staff': staff(art.wind),
  'erupt-staff': staff(art.earth), 'wall-staff': staff(art.gear), 'shower-staff': staff(art['rain-sign']),
  'needle-staff': staff(art.thread),
  ledger: path('M5 3H27V29H5Z','#3385c3') + line('M9 5V27M12 25H25',pearl,2.5) + shine(18,14,gold),
  plumb: ray('M16 2V13',pearl,2) + path('M16 9 26 16 16 30 6 16Z',gold) + face('M16 11V27L24 16Z',bronze),
  'folding-book': art.book, 'hand-mirror': mirror,
  'dust-robe': robe('#bd8055'), 'stone-robe': robe('#788ca9'), 'wet-robe': robe('#488deb'), 'lamp-robe': robe('#d85445'),
  'quarry-gloves': gloves('#93767a'), 'scribe-gloves': gloves('#6dbce1'), 'whetstone-gloves': gloves('#e45a48'),
  'bank-boots': boots('#25b8b5'), 'rock-boots': boots('#788ba7'), 'reed-boots': boots('#84b14d'),
  'copper-boots': boots('#de703e'), 'ash-boots': boots('#594c75'), 'frost-boots': boots('#89e2fe'),
  'spring-boots': boots('#9965cc') + line('M14 11 23 13 14 16 23 19',pearl,2.4),
  'brace-charm': charm('#f3474c'), 'spare-charm': charm('#2480f6'), 'clear-charm': charm('#3dc48d'),
  'fall-charm': charm('#a358cc'), 'top-charm': art.spin,
});

// 마법 아이콘 오른쪽 아래에 발사 형태를 그린다. 겹속성은 갈래의 원소를 표시한다.
const forms: Record<string, string> = {
  bolt:'M21 28 26 23M22 22 27 22V27', blade:'M21 28 28 21 26 26Z', target:'M24 20V28M20 24H28',
  erupt:'M21 27V24M24 27V21M27 27V24', whirl:'M21 22Q26 19 27 23T22 27L21 25Q21 23 24 24',
  wall:'M21 27V21H27V27M21 24H27', shower:'M22 21 20 25M25 22 23 27M28 21 26 25',
  self:'M23 22H25M21 27Q24 22 27 27',
};


// 원소와 형태가 같은 주문 중에서도 방향과 고유한 작용을 알아볼 수 있게 표식을 달리한다.
const ember = '#ff6437', frost = '#3f8ed7';
const spark = (x:number,y:number) => orb(x,y,5,ember)+shine(x,y,gold);
const ridge = path('M1 28 6 10 11 16 17 3 22 16 27 11 31 28Z',sky)+face('M3 27 8 18 12 21 16 11 20 22 26 16 29 27Z',frost);
const stalk = (x:number,h:number) => ray('M'+x+' 28l4 -'+h,ember)+shine(x+4,28-h,gold);
const sigils: Record<string, string> = {
  s016: art.fire + shine(6,6,gold) + shine(26,5,gold),
  s024: art.rime,
  s025: art.lightning.replace(gold, sky) + shine(8,7,sky),
  s030: art['rain-sign'],
  s036: ray('M4 28 28 4M4 14 14 4M18 28 28 18','#cfabff'),
  s049: ray('M3 10H28L21 4M29 22H4L11 28',sky),
  s050: ray('M4 12V4H12M20 4H28V12M28 20V28H20M12 28H4V20',sky),
  s055: art.word + ray('M18 5 13 13 20 14 14 23','#eb6242',2),
  s056: art.word + path('M6 7H26V20H6Z','#bc5052') + line('M12 10V17M20 10V17',pearl,3),
  s072: art.steam,
  s074: art.time + path('M1 2V14H13Z',gold),
  s077: art.earth + shine(8,8,gold),
  s088: art.storm,
  s089: art.earth + ray('M5 2V14M1 10 5 14 9 10',gold,2),
  s091: art.cast,
  s093: art.time + shine(5,6),
  s095: art.shadow + shine(8,10),
  s100: art.moon + ray('M28 16H15L21 10',sky,2),
  s108: path('M4 7 13 4 18 11 16 20 7 26 2 18Z','#dd875c') + shine(10,12,gold),
  s136: art.origin + shine(25,5,sky),
  s159: orb(16,16,13,'#542595') + ray('M16 9V26M6 17Q6 24 16 27 26 24 26 17M6 17 10 19M26 17 22 19',sky,3) +
    path('M16 1 19 7 26 8 21 13 22 19 16 16 10 19 11 13 6 8 13 7Z',gold) + shine(16,10),
  s160: path('M7 5H25Q25 11 18 16 25 21 25 27H7Q7 21 14 16 7 11 7 5Z','#327595') +
    face('M11 9H21L16 15ZM10 25 16 20 22 25Z',gold) + ray('M5 4H27M5 28H27',pearl) + ray('M24 11V20M29 11V20',sky,2),
  s161: orb(16,16,11,'#177574') + ray('M9 9 2 16 9 23M23 9 30 16 23 23','#79ffcd') +
    path('M17 1 10 16 16 17 14 30 22 13 16 13Z',pearl),
  s162: orb(16,14,12,'#151333','#ae77ec') + line('M7 11Q16 21 25 11M9 14 6 17M16 16V20M23 14 26 17','#efa1ff') +
    ray('M2 18 7 26 15 29 25 25 30 18M7 26 8 21M25 25 24 21','#ad81f3'),
  s163: path('M2 4H30V24H16L8 30V24H2Z','#f07952') + path('M5 14Q16 1 27 14 16 27 5 14Z',pearl) +
    orb(16,14,5,'#ba3c3a') + shine(16,14),
  s164: path('M16 1 20 10 30 7 25 16 30 25 20 22 16 31 12 22 2 25 7 16 2 7 12 10Z','#528cf5') +
    line('M16 5V27M6 10 26 22M6 22 26 10',sky,2) + orb(16,16,5,pearl,'#1361a1') + shine(16,16,'#489cdb'),
  s165: path('M3 29 12 12 30 2 20 20Z',sky)+line('M9 23 25 7',pearl)+shine(6,9),
  s166: path('M16 2 28 9V23L16 30 4 23V9Z',frost,sky)+line('M16 2V30M4 9 28 23M28 9 4 23',sky),
  s167: art['frost-boots']+shine(4,9)+shine(25,6),
  s168: mirror+ray('M21 3 18 10 24 13 19 20',sky,1.4),
  s169: art.wind+orb(10,15,5,frost,sky)+shine(10,15)+shine(25,6,sky),
  s170: ice+ray('M4 6 10 24H22L28 6',pearl,2)+orb(16,22,4,frost,sky),
  s171: ridge+ray('M3 20H24L19 14M24 20 19 25',pearl),
  s172: path('M2 26Q3 13 10 16Q16 3 23 16Q30 17 30 26Z',sky)+shine(5,10)+shine(21,6),
  s173: orb(16,16,14,frost,sky)+ray('M20 2 11 13 20 16 12 30M13 13 6 13 3 8M17 20 25 20',sky,2),
  s174: ridge+line('M18 1 13 14 18 18 12 29',ink,3),
  s175: ridge+shine(16,15)+shine(6,6),
  s176: orb(16,16,14,'#264988',sky)+art.rime,
  s177: orb(16,16,13,ink,sky)+ray('M12 10V22M20 10V22',pearl,4),
  s178: ray('M5 26 27 4',sky)+orb(9,23,6,frost,sky)+orb(23,9,6,frost,sky)+shine(9,23)+shine(23,9),
  s179: path('M3 10 16 3 29 10 16 29Z',frost)+line('M4 10 16 16 29 10M16 16V26',sky),
  s180: path('M3 29V6L8 10 16 2 24 10 29 6V29Z',frost,sky)+ray('M11 28V16L16 12 21 16V28',pearl,2),
  s181: ray('M4 25 23 9M11 26 23 15',gold,2)+spark(22,10),
  s182: orb(16,16,12,ink,ember)+spark(16,16)+shine(5,8)+shine(25,4),
  s183: art['ash-boots']+stalk(4,10)+shine(23,6,ember),
  s184: art.fire+path('M2 20H30L24 29H8Z',bronze)+line('M9 23H23',gold),
  s185: path('M16 29 1 10Q16-4 31 10Z',ember)+line('M7 14Q16 9 25 14M10 19Q16 16 22 19',gold,3),
  s186: art.gloves+spark(15,9),
  s187: ray('M7 23Q7 8 24 8',gold)+spark(7,23)+spark(24,8),
  s188: path('M3 7 16 3 29 7V18L16 29 3 18Z','#72273c',gold)+line('M5 15H10M14 15H18M22 15H27',ember,4),
  s189: stalk(4,15)+stalk(12,23)+stalk(20,17),
  s190: art.pressure+spark(16,16),
  s191: art.plant.replace('#74d368',ember)+shine(9,7,gold)+shine(22,22),
  s192: orb(15,18,11,'#632548',ember)+line('M15 18V9Q15 4 25 4',gold)+shine(25,4),
  s193: ray('M3 7Q21 9 25 27M3 14Q15 16 18 27',ember,4)+shine(24,10,gold),
  s194: orb(11,16,10,'#8d2639',ember)+orb(21,16,10,'none',gold)+shine(9,16)+shine(23,16),
  s195: ray('M3 4 11 12M29 4 21 12M3 28 11 20M29 28 21 20',ember)+spark(16,16),
  s196: art.hp+path('M16 6 19 13 26 16 19 19 16 26 13 19 6 16 13 13Z',gold)+shine(16,16),
};

const svg = (body: string, size: number) =>
  `<svg class="gr-icon" width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true" focusable="false" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;
const icon = (key: string, size = 22) => svg(art[key] || art.mastery, size);
type Spell = { elements: string[]; form: string; id?: string; circle?: number };
type Item = { id: string; slot: string; form?: string };
function spell(s: Spell, size = 28) {
  const key = s.elements.length > 2 ? 'origin' : s.elements.at(-1) || 'mastery';
  const mark = forms[s.form];
  const badge = mark ? orb(24,24,6.7,ink) + line(mark, gold, 1.9) : '';
  const emblem = sigils[s.id || ''] || art[key] || art.mastery;
  // 겹속성의 첫 원소는 왼쪽 위에 겹치고, 스승에게서 배운 대마법에는 왕관을 씌운다.
  const crest = s.circle === 9 ? path('M3 2 8 6 12 1 16 6 21 2 19 11H5Z',gold) :
    s.elements.length === 2 ? `<g transform="scale(.48)">${art[s.elements[0]]}</g>` : '';
  const transform = crest ? 'translate(3 4) scale(.77)' : 'scale(.82)';
  return svg(`<g transform="${transform}">${emblem}</g>` + crest + badge, size);
}
function item(i: Item, size = 28) { return icon(art[i.id] ? i.id : i.slot, size); }
export default { icon, spell, item };
