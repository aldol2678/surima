// Read-only script/WASM consistency check. Use a clean LF checkout.
// Does not rebuild Rust or write index.html.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildScripts } from '../../rust-core/scripts.mts';

const html=fs.readFileSync(new URL('../../index.html',import.meta.url),'utf8');
const js=[...html.matchAll(/<script src="data:application\/javascript;base64,([A-Za-z0-9+/=]+)"><\/script>/g)].slice(1);
const scripts=buildScripts();
assert.equal(scripts.length,js.length);
for(const [i,s] of scripts.entries()) assert.ok(s.js.equals(Buffer.from(js[i][1],'base64')),s.file);
const wasm=fs.readFileSync(new URL('../../house.wasm',import.meta.url));
const embedded=[...html.matchAll(/data:application\/octet-stream;base64,([A-Za-z0-9+/=]+)/g)];
assert.ok(embedded.length);
for(const m of embedded) assert.ok(wasm.equals(Buffer.from(m[1],'base64')));
console.log('scripts',scripts.length,'WASM',embedded.length,'일치');
