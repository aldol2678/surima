// Execute the exact practice scripts shipped in index.html in a private scope.
// Every edit below is conditional on an intent. Drift in a join point is fatal.
import { readFileSync } from 'node:fs';
import { compileFunction } from 'node:vm';
import { SCRIPTS } from '../../rust-core/scripts.mts';

const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const slots = [...html.matchAll(/<script src="data:application\/javascript;base64,([A-Za-z0-9+/=]+)"><\/script>/g)].slice(1);
if (slots.length !== SCRIPTS.length) throw Error('내장 스크립트 순서 확인 필요');
const names = new Set(['InvasionRules','WorkshopParts','WorkshopRules','DungeonRules',
  'EnemySense','WeatherRules','RainRules','MageTowerRules','EvidenceRules','GiantRules',
  'Bestiary','FieldRules','TerrainRules']);

export const changes = [
  // Steer search and return through the same walk/shift/slow/separation code.
  ['function walk(f, x, z, speed, dt) {', `function walk(f, x, z, speed, dt) {
    if (f.plan && f.act !== 'rest') {
      if (!f.plan.go) return;
      ({x,z} = f.plan.go);
      if (Math.hypot(x-f.x,z-f.z) < .12) return;
    }`],
  ["face(f, me.x, me.z, a === 'guard' ? 1.3 : 6, dt);", `const plan = f.plan;
    if (plan) {
      const gaze = plan.aim || plan.go;
      if (gaze) face(f, gaze.x, gaze.z, 6, dt);
    } else face(f, me.x, me.z, a === 'guard' ? 1.3 : 6, dt);`],
  ["if (a === 'bound' && d < far && t < .45)", `if (plan) walk(f, f.x, f.z, k.speed, dt);
    else if (a === 'bound' && d < far && t < .45)`],
  ['if (d <= far && t >= .55 && !lost(f)', 'if ((!plan || plan.attack) && d <= far && t >= .55 && !lost(f)'],
  ['f.face = yaw();\n                    f.n++;', `f.face = plan ? Math.atan2(plan.aim.x-f.x, plan.aim.z-f.z) : yaw();
                    f.n++;`],
  ['wind(f, { ax: me.x, az: me.z, len: length, move: a });',
    'wind(f, { ax: plan ? plan.aim.x : me.x, az: plan ? plan.aim.z : me.z, len: length, move: a });'],
  // No post-lock range tracking for the vertical component of a projectile.
  ['speed / Math.max(2, toMe(f)), r: .39', 'speed / Math.max(2, f.lab ? Math.hypot(f.ax-f.x,f.az-f.z) : toMe(f)), r: .39'],
  ['walk(f, 2 * f.x - me.x, 2 * f.z - me.z, k.speed * 1.65, dt);',
    'walk(f, 2 * f.x - (f.lab ? (f.ax ?? f.x) : me.x), 2 * f.z - (f.lab ? (f.az ?? f.z) : me.z), k.speed * 1.65, dt);'],
];
export function source(hooks = true) {
  const bodies = [];
  SCRIPTS.forEach(({global, file}, i) => {
    if (!names.has(global)) return;
    let js = Buffer.from(slots[i][1], 'base64').toString('utf8');
    if (!js.includes(global)) throw Error('내장 순서 불일치 ' + file);
    if (global === 'FieldRules' && hooks) {
      for (const [before, after] of changes) {
        if (js.split(before).length !== 2) throw Error('필드 접점 확인 필요 ' + before);
        js = js.replace(before, after);
      }
    }
    bodies.push(js);
  });
  if (bodies.length !== names.size) throw Error('규칙 누락');
  return 'const globalThis = {}, module = undefined;\n' + bodies.join('\n;\n') + '\nreturn globalThis;';
}
export const rules = compileFunction(source(), [])();
