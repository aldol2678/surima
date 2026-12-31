/* 고리의 홀 스승. 주인공과 같은 5 cm 눈금, 발밑이 원점이고 정면은 +z다.
   면마다 빛을 미리 입혀 홀의 조명 없이도 눈썹과 흰 수염이 구분되게 한다. */
function make() {
  const group = new THREE.Group(), geometry = new THREE.BufferGeometry();
  const pos: number[] = [], rgb: number[] = [], indices: number[] = [];
  const cube = new THREE.BoxGeometry(), p = cube.attributes.position, n = cube.attributes.normal;
  const ink = new THREE.Color();
  function box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, tilt = 0) {
    const base = pos.length / 3, c = Math.cos(tilt), s = Math.sin(tilt);
    ink.setHex(color);
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) * w, v = p.getY(i) * h;
      pos.push((x + c*u - s*v) * .05, (y + s*u + c*v) * .05, (z + p.getZ(i)*d) * .05);
      const nx = c*n.getX(i) - s*n.getY(i), ny = s*n.getX(i) + c*n.getY(i);
      const light = (.74 + .41*ny - .14*nx + .2*n.getZ(i)) * (1 + .14*p.getY(i));
      rgb.push(ink.r * light, ink.g * light, ink.b * light);
    }
    for (const i of cube.index.array) indices.push(base + i);
  }
  // 챙과 옷자락은 끝 두 단이 짧아지는 둥근 모서리로 쌓는다.
  function layer(x: number, y: number, z: number, w: number, h: number, d: number, color: number) {
    const step = Math.round(d / 8);
    box(x,y,z,w,h,d-4*step,color);
    for (const side of [-1,1]) {
      box(x,y,z+side*(d-3*step)/2,w-2*step,h,step,color);
      box(x,y,z+side*(d-step)/2,w-4*step,h,step,color);
    }
  }
  const jade = 0x138983, dark = 0x123a50, teal = 0x105b64, mint = 0x51d6ba;
  const gold = 0xffc559, brass = 0xb87639, ivory = 0xffedc2, gem = 0x54ffff;
  const snow = 0xfffcf1, silver = 0xc0d6df, hair = 0x92afc4, skin = 0xf1ad77;

  // 장화, 겹친 도포와 앞섶. 등에는 탑의 고리와 같은 금실 문장을 수놓았다.
  for (const side of [-1,1]) {
    box(3*side,2,1,5,4,8,0x522f38);
    box(3*side,.5,1,5.1,1,8.1,0x282439);
  }
  layer(0,3,0,19,2,16,dark);
  layer(0,4.5,0,19,1,16,gold);
  for (let i = 0; i < 4; i++) {
    const y = 7+4*i, z = 8-i;
    layer(0,y,0,19-2*i,4,z*2,jade);
    box(0,y,z,5,4,1,ivory);
    for (const side of [-1,1]) {
      box(side*3,y,z,1,4,1.1,gold);
      box(side*5,y,z-1,2,4,2.4,teal);
    }
  }
  for (const y of [7,11,15]) box(0,y,10-y/4+.25,1.7,1.7,1,gold,Math.PI/4);
  box(0,21,0,13,4,10.5,dark);
  box(0,22,0,13.5,1,11.5,gold);
  box(0,21,6,3,3,1,gold,Math.PI/4);
  box(0,21,6.6,1.8,1.8,1,gem,Math.PI/4);
  box(0,27,0,13,8,10,teal);
  box(0,18,-6,12,23,3,dark);
  for (const side of [-1,1]) {
    box(side*5.5,18,-7.6,1,23,1,gold);
    box(0,18+side*6,-7.7,1.8,1.8,1,ivory,Math.PI/4);
    box(side*3,18,-7.6,1,5,1,gold);
    for (const row of [-1,1]) box(side*2,18+row*2.5,-7.6,1,2,1,gold);
    box(0,18+side*3,-7.6,3,1,1,gold);
  }
  box(0,18,-7.7,2,2,1,mint,Math.PI/4);
  box(0,6.5,-8,12,1,1,gold);

  // 너른 깃, 소매와 손. 오른손은 지팡이를, 왼손은 작은 시험 기록부를 든다.
  const staff = -16.5;
  for (const side of [-1,1]) {
    box(side*8,26,0,6,10,7,teal,side*.28);
    const arm = side < 0 ? -11.5 : 10;
    box(arm,22,2,6,9,7,jade);
    box(arm,22,5.5,6.1,9.1,1,gold);
    box(arm,22,6.5,5,7,1,ivory);
    box(side*8,29,0,8,3,10,gold,-side*.28);
    box(side*7,31,0,9,4,11,ivory,-side*.28);
    box(side*6.5,31.5,5.5,3,3,1,gold,Math.PI/4);
    box(side*6.5,31.5,6,1.6,1.6,1,jade,Math.PI/4);
  }
  layer(0,33,0,15,3,12,teal);
  box(staff+2,24,8,6,4,4,skin);
  box(staff,24,10,2,3,1,0xdb8763);
  box(10,23,8,4,4,4,skin);
  box(9,25,8.5,7,2,5,ivory);
  for (const y of [23.5,26.5]) box(9,y,8.5,8,1,6,0x8c3950);
  box(12.5,25,8.5,1,2,6,0x612944);
  box(10,25,11.1,1,4.2,1,gold);

  // 관자놀이부터 층층이 흐르는 은발과 뺨 양쪽으로 말린 콧수염.
  layer(0,37,0,13,10,12,hair);
  box(0,37,2,10,9,9,skin);
  for (let i = -2; i <= 2; i++) {
    const h = 10 - Math.abs(i);
    box(i*2,41-h/2,i%2 ? -5.5 : -5,h > 8 ? 2 : 1.9,h,2.5,i%2 ? silver : hair);
  }
  for (const side of [-1,1]) {
    box(side*5.5,36,4,2,8,4,silver);
    box(side*6,34,3,2,5,3,hair);
    box(side*5,32,5,2,6,3,silver);
    box(side*4,36,6.6,2,1,1,0xe58967);
    box(side*2.5,37.5,6.7,1.7,2.5,1,0x1a2835);
    box(side*2.5-.3,38,7.25,.6,.6,.3,snow);
    box(side*3,39.8,7,4.6,1.6,2,snow,-side*.15);
    box(side*5,39.5,6.8,1.7,1.2,1.6,silver);
  }
  box(0,32,6,9,5,3,silver);
  box(0,29.5,6.8,7,4,3,0xe7edeb);
  box(0,27.5,7,5,3,3,silver);
  box(0,26,7.5,3,2,2,snow);
  box(0,31,8,3,7,2,snow);
  for (const side of [-1,1]) {
    box(side*2,34.5,8,4,2,3,snow,-side*.25);
    box(side*4.5,34,7.4,2,1.5,3,ivory,side*.28);
  }
  box(0,36,8,2,2,2,0xec9066);

  // 두 겹 챙과 뒤로 꼬부라진 모자 끝, 금빛 술과 수정 장식.
  layer(0,41.5,-1,27,1,24,gold);
  layer(0,42.5,-1,26,1,22,dark);
  layer(0,44,-1,18,2,16,teal);
  layer(0,46,-1,16,2,14,gold);
  box(0,45.7,6.4,4,4,1,brass,Math.PI/4);
  box(0,45.7,7.1,2.7,2.7,1,gem,Math.PI/4);
  for (let i = 0; i < 5; i++) {
    layer(i,48+i*2,-1-i,14-i*2,2,13-i*2,i%2 ? teal : dark);
  }
  box(6,56,-6,6,2,4,teal);
  box(9,55,-6,2,2,3,gold);
  box(9,52,-6,1,4,1,brass);
  box(9,50,-6,2.6,2.6,2.6,mint,Math.PI/4);

  // 문 위의 관과 떠 있는 수정을 본뜬 지팡이.
  box(staff,20,8,1.6,40,1.6,0x754131);
  for (const y of [1,17,28,39]) box(staff,y,8,2,2,2,gold);
  box(staff,40,8,4,2,4,brass);
  box(staff,41.5,8,7,1,3,gold);
  for (const side of [-1,1]) {
    box(staff+side*4,43,8,2,4,2,gold,-side*.45);
    box(staff+side*5,46,8,2,4,2,ivory);
    box(staff+side*4,48.5,8,1.5,3,1.5,gold,side*.55);
  }
  box(staff,46,8,4.5,4.5,4,0x13cdd8,Math.PI/4);
  box(staff,46.5,9,3,3,3,gem,Math.PI/4);
  box(staff-.5,47,10.5,1.5,1.5,1,snow,Math.PI/4);

  cube.dispose();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  geometry.setIndex(indices);
  group.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })));
  return group;
}
export default { make };
