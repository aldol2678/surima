'use strict';
// Node에서 게임의 물리 코어(house.wasm, 고치지 않음)를 부른다
const fs = require('node:fs'), path = require('node:path'), ROOT = path.join(__dirname, '../../..');
const { makeFacade } = require(path.join(ROOT, 'wasm-core.js')), mod = new WebAssembly.Module(fs.readFileSync(path.join(ROOT, 'house.wasm')));
module.exports = () => makeFacade(new WebAssembly.Instance(mod, {}).exports);
