'use strict';
/* 소리는 모두 그 자리에서 합성한다 (녹음 파일 없음). hiss·tone은 본편 dungeon-view.js(7b1c866)의 방식을 옮겼다 */
(function (root) {
  const RND = Math.random, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  class Sound {
    constructor() { this.on = true; this.ear = { x: 0, z: 0, yaw: 0 }; this.creak = 0; }
    wake() { // 사람이 누른 순간에만 켤 수 있다
      if (!this.ac) { const A = root.AudioContext || root.webkitAudioContext; if (!A) return; try { this.ac = new A(); } catch { return; } const ac = this.ac, out = this.out = ac.createDynamicsCompressor(); out.threshold.value = -15; out.ratio.value = 5; this.vol = ac.createGain(); out.connect(this.vol); this.vol.connect(ac.destination);
        const n = ac.sampleRate * 2, b = this.noise = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = RND() * 2 - 1;
        const loop = (type, f, q) => { const s = ac.createBufferSource(), k = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; s.loop = true; k.type = type; k.frequency.value = f; k.Q.value = q; g.gain.value = 0; s.connect(k); k.connect(g); g.connect(out); s.start(); return g; };
        this.rain = [loop('bandpass', 4200, 0.4), loop('lowpass', 420, 0.5)]; this.wind = loop('bandpass', 380, 0.7); this.burn = loop('bandpass', 620, 0.6); }
      if (this.ac.state !== 'running') this.ac.resume().catch(() => {}); this.vol.gain.value = this.on ? 1 : 0;
    }
    set(on) { this.on = on; if (this.vol) this.vol.gain.value = on ? 1 : 0; }
    hush() { if (this.ac) this.ac.suspend().catch(() => {}); }
    place(at, gain) { const ac = this.ac, g = ac.createGain(); let k = 1, pan = 0; if (at) { const dx = at.x - this.ear.x, dz = at.z - this.ear.z, d = Math.hypot(dx, dz) || 1; pan = clamp((dx * Math.cos(this.ear.yaw) + dz * Math.sin(this.ear.yaw)) / d, -1, 1) * Math.min(1, d / 3) * 0.75; k = 1 / (1 + d * 0.05); } if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(this.out); } else g.connect(this.out); return [g, gain * k]; }
    env(g, v, t, a, dur) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + a); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.02); }
    hiss(f0, f1, dur, gain, o = {}) { const ac = this.ac; if (!ac || !this.on) return; const t = ac.currentTime + (o.w || 0), [g, v] = this.place(o.at, gain), s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = this.noise; s.loop = true; f.type = o.type || 'lowpass'; f.Q.value = o.q || 0.8; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur); this.env(g, v, t, o.a || 0.004, dur); s.connect(f); f.connect(g); s.start(t, RND() * 1.5); s.stop(t + dur + 0.05); }
    tone(f0, f1, dur, gain, o = {}) { const ac = this.ac; if (!ac || !this.on) return; const t = ac.currentTime + (o.w || 0), [g, v] = this.place(o.at, gain), s = ac.createOscillator(); s.type = o.type || 'sine'; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(Math.max(18, f1), t + dur); this.env(g, v, t, o.a || 0.004, dur); if (o.lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; s.connect(f); f.connect(g); } else s.connect(g); s.start(t); s.stop(t + dur + 0.05); }
    grit(at, n, len, gain) { for (let i = 0; i < n; i++) this.hiss(900 + RND() * 1700, 400, 0.05, gain * (0.4 + RND() * 0.6), { at, w: 0.03 + RND() * len, type: 'bandpass', q: 3 }); }
    event(e) {
      const at = e.x === undefined ? null : e;
      if (e.type === 'cast') this.tone(e.spell === 'rain' ? 190 : 260, e.spell === 'rain' ? 380 : 430, 0.3, 0.1, { a: 0.08, type: 'triangle' });
      else if (e.type === 'rain') { this.tone(62, 24, 2.4, 0.6, { at, a: 0.05 }); this.hiss(300, 60, 2.2, 0.5, { at, a: 0.12 }); this.hiss(900, 120, 0.5, 0.24, { at }); }
      else if (e.type === 'rise') { this.tone(48, 82, 0.4, 0.7, { at, a: 0.03 }); this.hiss(260, 900, 0.36, 0.5, { at, a: 0.05 }); this.grit(at, 8, 0.4, 0.2); }
      else if (e.type === 'risen') { this.tone(84, 36, 0.3, 0.6, { at }); this.hiss(700, 120, 0.2, 0.35, { at }); }
      else if (e.type === 'push') { this.hiss(420, 3400, 0.28, 0.42, { at, type: 'bandpass', q: 1.3, a: 0.03 }); this.hiss(2600, 500, 0.5, 0.24, { at, type: 'bandpass', w: 0.2, a: 0.05 }); if (e.id >= 0) this.groan(at, 1); }
      else if (e.type === 'bolt') { this.hiss(7000, 900, 0.09, 0.9, { at }); this.hiss(2400, 90, 0.9, 0.9, { at, w: 0.03 }); this.tone(92, 26, 1.1, 1, { at, w: 0.03 }); if (e.cells.length) for (let i = 0; i < 6; i++) this.hiss(5200, 2600, 0.05, 0.3, { at, w: 0.08 + RND() * 0.4, type: 'bandpass', q: 6 }); }
      else if (e.type === 'fling') { this.hiss(500, 2600, 0.4, 0.4, { at, type: 'bandpass', q: 1.5, a: 0.06 }); this.grit(at, 7, 0.3, 0.2); }
      else if (e.type === 'shatter') { this.tone(190, 70, 0.14, 0.45, { at }); this.hiss(2200, 300, 0.14, 0.4, { at }); this.grit(at, 4, 0.25, 0.16); }
      else if (e.type === 'snort') { this.hiss(240, 760, 0.24, 0.6, { at, type: 'bandpass', q: 2, a: 0.05 }); this.tone(74, 58, 0.55, 0.5, { at, type: 'sawtooth', lp: 320, a: 0.08, w: 0.16 }); }
      else if (e.type === 'ram') { this.tone(120, 34, 0.5, 1.2, { at }); this.hiss(1900, 160, 0.4, 0.9, { at }); this.grit(at, 10, 0.5, 0.26); }
      else if (e.type === 'steam') this.hiss(5200, 1500, 0.9, 0.3, { at, type: 'bandpass', q: 0.6, a: 0.05 });
      else if (e.type === 'throw') { this.hiss(700, 2400, 0.2, 0.3, { type: 'bandpass', q: 1.2 }); this.tone(150, 70, 0.14, 0.3); }
      else if (e.type === 'rock') { this.tone(130, 46, 0.2, 0.5, { at }); this.hiss(1800, 260, 0.16, 0.4, { at }); this.grit(at, 4, 0.25, 0.14); }
      else if (e.type === 'fall') { this.groan(at, 1.5); this.hiss(140, 900, 1.35, 0.34, { at, type: 'bandpass', q: 0.8, a: 0.95 }); this.grit(at, 10, 0.7, 0.2); }
      else if (e.type === 'clash') { this.tone(170, 62, 0.24, 0.8, { at }); this.hiss(2600, 300, 0.2, 0.6, { at }); this.grit(at, 9, 0.5, 0.26); }
      else if (e.type === 'land' || e.type === 'smash') { this.tone(74, 22, 1.05, 1.5, { at }); this.tone(128, 40, 0.3, 0.7, { at }); this.hiss(1500, 70, 0.7, 1.1, { at }); this.hiss(320, 60, 1.6, 0.5, { at, w: 0.06, a: 0.08 }); this.grit(at, 18, 1.1, 0.3); }
      else if (e.type === 'crumble') { this.hiss(900, 120, 0.7, 0.5, { at }); this.grit(at, 14, 0.9, 0.25); }
      else if (e.type === 'brick') { this.tone(210, 90, 0.1, 0.3, { at }); this.grit(at, 3, 0.2, 0.2); }
      else if (e.type === 'hurt') { this.tone(e.kind === 'brute' ? 170 : 330, e.dead ? 70 : 170, e.dead ? 0.26 : 0.12, 0.24, { at, type: 'square', lp: 900 }); if (e.dead) this.hiss(1300, 200, 0.18, 0.26, { at }); }
      else if (e.type === 'harm') { this.tone(140, 58, 0.24, 0.6); this.hiss(900, 200, 0.14, 0.35); }
      else if (e.type === 'wave') { this.tone(98, 96, 1.3, 0.24, { type: 'sawtooth', lp: 500, a: 0.18 }); this.tone(147, 145, 1.1, 0.16, { type: 'sawtooth', lp: 600, a: 0.25, w: 0.12 }); }
      else if (e.type === 'end') for (const [f, w] of e.how === 'lost' ? [[196, 0], [147, 0.25], [98, 0.5]] : [[196, 0], [247, 0.14], [294, 0.28], [392, 0.42]]) this.tone(f, f, 0.9, 0.2, { w, type: 'triangle', a: 0.02 });
    }
    /** 돌이 흙 속에서 우는 소리 */
    groan(at, k) { const f = 52 + RND() * 26; this.tone(f, f * 0.72, 0.5 + 0.3 * k, 0.34 * k, { at, type: 'sawtooth', lp: 260, a: 0.1 }); this.hiss(230 + RND() * 120, 120, 0.45, 0.3 * k, { at, type: 'bandpass', q: 5, a: 0.06 }); }
    /** 매 장: 빗소리와, 넘어가기 직전인 기둥의 삐걱 소리 */
    tick(sim, dt, ear, rainOn) {
      this.ear = ear; if (!this.ac) return; const r = sim.rains[sim.rains.length - 1], d = r ? Math.max(0, Math.hypot(r.x - ear.x, r.z - ear.z) - r.r) : 0, v = rainOn / (1 + d * 0.09), t = this.ac.currentTime; this.rain[0].gain.setTargetAtTime(v * 0.2, t, 0.15); this.rain[1].gain.setTargetAtTime(v * 0.3, t, 0.25); this.wind.gain.setTargetAtTime(0.03 + 0.05 * rainOn + (sim.gust ? 0.07 : 0), t, 0.4); this.burn.gain.setTargetAtTime(Math.min(0.16, sim.burning * 0.006) * (0.7 + 0.6 * RND()), t, 0.05);
      let top = null, k = 0; for (const p of sim.pillars) if (p.state === 'stand' && p.pre.on) { const e = clamp((p.pre.sure - 0.45) / 0.55, 0, 1); if (e > k) { k = e; top = p; } }
      this.creak -= dt; if (top && this.creak <= 0) { this.creak = 1.1 - 0.8 * k + RND() * 0.2; this.groan(top, 0.35 + 0.55 * k); if (k > 0.5) this.grit(top, 3, 0.3, 0.16 * k); }
    }
  }
  root.RainSound = Sound;
})(globalThis);
