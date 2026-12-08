// ===== 工程 6〜10（土置き・焼き入れ・研ぎ・拵え・銘と鑑定）と展示 =====
import * as THREE from 'three';
import { R, cl, lerp, avg, esc, rng, WATER, STONES, WORKS, KIZU, HAMON_B, YOTO, rankOf, scoreOf, lvOf, KANJI, GO1, GO2, ITO, SAME, METAL, SAYA, SAGEO, HABAKI, TSUBA, SUKA, MAKI, DECO, HI, HORI } from './data.js';
import { paintBlade, paintRough, hamonDepth, TW, TH, NS, stations } from './blade.js';
import { SPOT } from './world.js';
const V3 = THREE.Vector3;
const CW = 1024, CH = 64;

/* 土を置いていない所＝焼きが入る所 から刃文を判定 */
export function analyzeClay(clay) {
  const d = clay.getContext('2d').getImageData(0, 0, CW, CH).data, raw = [];
  for (let x = 0; x < CW; x += 4) { let r = CH - 1; for (; r >= 0; r--) if (d[(r * CW + x) * 4 + 3] > 128) break; raw.push((CH - 1 - r) / CH) }
  const sm = raw.map((v, i) => { const w = raw.slice(Math.max(0, i - 3), i + 4).sort((a, b) => a - b); return w[w.length >> 1] });
  let ashi = 0, inA = false; raw.forEach((v, i) => { const a = sm[i] - v > .1; if (a && !inA) ashi++; inA = a });
  // 飛び焼：刃につながらない、土のない島
  const GX = 128, GY = 16, cell = (gx, gy) => { let n = 0, c = 0; for (let y = gy * 4; y < gy * 4 + 4; y++) for (let x = gx * 8; x < gx * 8 + 8; x += 2) { c++; if (d[(y * CW + x) * 4 + 3] < 128) n++ } return n / c > .5 };
  const g = []; for (let y = 0; y < GY; y++) for (let x = 0; x < GX; x++) g.push(cell(x, y));
  const seen = new Uint8Array(GX * GY); let tobi = 0;
  for (let i = 0; i < GX * GY; i++) { if (!g[i] || seen[i]) continue; const q = [i]; seen[i] = 1; let edge = false, size = 0; while (q.length) { const k = q.pop(), x = k % GX, y = (k / GX) | 0; size++; if (y >= GY - 2) edge = true; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= GX || ny >= GY) continue; const j = ny * GX + nx; if (g[j] && !seen[j]) { seen[j] = 1; q.push(j) } } } if (!edge && size >= 1) tobi++ }
  const D = Array.from({ length: 120 }, (_, i) => sm[Math.round(i / 119 * (sm.length - 1))]), n = D.length, m = avg(D), s = [...D].sort((a, b) => a - b), amp = s[Math.floor(n * .92)] - s[Math.floor(n * .08)];
  const peaks = []; for (let i = 2; i < n - 2; i++) { if (D[i] >= D[i - 1] && D[i] > D[i + 1] && D[i] >= D[i - 2] && D[i] >= D[i + 2]) { const lo = Math.min(...D.slice(Math.max(0, i - 6), i)), ro = Math.min(...D.slice(i + 1, i + 7)), pr = D[i] - Math.max(lo, ro); if (pr > .025) peaks.push({ i, pr }) } }
  const np = peaks.length; let sharp = 0; if (np) sharp = avg(peaks.map(p => { const a = D[Math.max(0, p.i - 2)], b = D[Math.min(n - 1, p.i + 2)]; return (D[p.i] - (a + b) / 2) / Math.max(.02, p.pr) }));
  let cv = 1; if (np > 2) { const gp = peaks.slice(1).map((p, k) => p.i - peaks[k].i), ga = avg(gp); cv = Math.sqrt(avg(gp.map(x => (x - ga) ** 2))) / ga }
  let c; if (m < .05) c = '焼き落ち'; else if (tobi >= 6) c = '皆焼'; else if (amp < .045) c = m < .22 ? '細直刃' : m > .44 ? '広直刃' : '直刃'; else if (np <= 4) c = amp > .15 ? '大湾れ' : '湾れ'; else if (sharp > .5) c = amp > .17 ? '重花丁子' : '丁子'; else c = amp > .2 ? '大互の目' : cv < .25 ? '互の目' : '互の目乱れ';
  const tip = avg(D.slice(Math.floor(n * .93))), boshi = tip > .55 ? '一枚' : tip > .38 ? '大丸' : '小丸';
  return { c, amp, np, sharp, boshi, R: 1 + amp * 2.5 + np * .012 + tobi * .04, m, ashi, tobi };
}

export function makeSteps2(app, S) {
  const { W, K, SFX, $, $$ } = app, G = () => app.G;
  const sample = (a, t) => { const f = cl(t) * (a.length - 1), i = Math.floor(f), u = f - i; return lerp(a[i], a[Math.min(a.length - 1, i + 1)], u) };
  /* 白研ぎ前の地＋土の表示 */
  function shirake() { const c = document.createElement('canvas'); c.width = TW; c.height = TH; const x = c.getContext('2d'), r = rng(9), g = x.createLinearGradient(0, 0, 0, TH); g.addColorStop(0, '#6d7075'); g.addColorStop(1, '#8c9095'); x.fillStyle = g; x.fillRect(0, 0, TW, TH); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(0,0,0,${r() * .12})`; x.fillRect(r() * TW, r() * TH, 20 + r() * 80, 1) } return c }
  function clayTexCanvas() { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'), r = rng(4); x.fillStyle = '#5e5044'; x.fillRect(0, 0, 256, 64); for (let i = 0; i < 1400; i++) { const l = 60 + r() * 50; x.fillStyle = `rgba(${l},${l - 10},${l - 20},.5)`; x.fillRect(r() * 256, r() * 64, 2, 2) } return c }
  const RM_MATTE = (() => { const c = document.createElement('canvas'); c.width = 16; c.height = 16; const x = c.getContext('2d'); x.fillStyle = 'rgb(0,160,140)'; x.fillRect(0, 0, 16, 16); return c })();

  /* ---------- 6. 土置き ---------- */
  const S5 = {
    enter() { const g = G(); W.lamp.intensity = 18; W.fire = .2; K.setShape(Object.assign({}, g.shape, { sori: 0 })); app.lay('anvil'); K.group.scale.y = 2.4; app.frame(.98, 1.2); K.setHeatAll(0);
      this.base = this.base || shirake(); this.ct = this.ct || clayTexCanvas(); this.disp = document.createElement('canvas'); this.disp.width = TW; this.disp.height = TH;
      if (!g.clayC) { g.clayC = document.createElement('canvas'); g.clayC.width = CW; g.clayC.height = CH; this.preset('直刃'); g.clay = .5 }
      Object.assign(this, { tool: 'clay', size: 6, undo: [], last: null, dirty: true }); this.panel() },
    preset(name) { const g = G(), x = g.clayC.getContext('2d'); x.clearRect(0, 0, CW, CH); const f = {
        '直刃': t => .3, '湾れ': t => .33 + .11 * Math.sin(t * Math.PI * 3.2 + .4), '互の目': t => .25 + .15 * Math.pow(Math.abs(Math.sin(t * Math.PI * 13)), .55),
        '丁子': t => .25 + .2 * Math.pow(Math.max(0, Math.sin(t * Math.PI * 17)), 4) + .025 * Math.sin(t * Math.PI * 45), '重花丁子': t => .26 + .26 * Math.pow(Math.max(0, Math.sin(t * Math.PI * 15)), 3) + .1 * Math.pow(Math.max(0, Math.sin(t * Math.PI * 37 + 1)), 4), '皆焼': t => .27 + .14 * Math.pow(Math.abs(Math.sin(t * Math.PI * 11)), .6) }[name];
      x.fillStyle = '#000'; x.beginPath(); x.moveTo(0, 0); for (let i = 0; i <= CW; i++) x.lineTo(i, CH - CH * f(i / CW)); x.lineTo(CW, 0); x.closePath(); x.fill();
      if (name === '互の目' || name === '丁子') { x.lineWidth = 2.5; x.strokeStyle = '#000'; for (let i = 0; i < 14; i++) { const t = .04 + i * .066, y = CH - CH * f(t); x.beginPath(); x.moveTo(t * CW, y); x.lineTo(t * CW + 4, y + (CH - y) * .55); x.stroke() } }
      if (name === '皆焼') { x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 9; i++) { x.beginPath(); x.ellipse((.08 + R() * .8) * CW, CH * (.15 + R() * .3), 9, 5, 0, 0, 7); x.fill() } x.globalCompositeOperation = 'source-over' }
      this.dirty = true },
    compose() { const x = this.disp.getContext('2d'); x.globalCompositeOperation = 'source-over'; x.drawImage(this.base, 0, 0);
      const t = document.createElement('canvas'); t.width = TW; t.height = TH; const y = t.getContext('2d'); y.drawImage(G().clayC, 0, 0, TW, TH); y.globalCompositeOperation = 'source-in'; const p = y.createPattern(this.ct, 'repeat'); y.fillStyle = p; y.fillRect(0, 0, TW, TH);
      y.globalCompositeOperation = 'source-atop'; y.fillStyle = `rgba(20,14,10,${G().clay * .5})`; y.fillRect(0, 0, TW, TH); x.drawImage(t, 0, 0); K.setTextures(this.disp, RM_MATTE); this.dirty = false },
    paint(u, v) { const x = G().clayC.getContext('2d'), px = u * CW, py = (1 - v) * CH; x.globalCompositeOperation = this.tool === 'erase' ? 'destination-out' : 'source-over'; x.fillStyle = '#000';
      const st = this.last && Math.hypot(px - this.last[0], py - this.last[1]) < 80 ? this.last : [px, py], n = Math.max(1, Math.ceil(Math.hypot(px - st[0], py - st[1]) / 2));
      for (let i = 0; i <= n; i++) { const a = i / n; x.beginPath(); x.ellipse(lerp(st[0], px, a), lerp(st[1], py, a), this.size * 1.4, this.size, 0, 0, 7); x.fill() } x.globalCompositeOperation = 'source-over'; this.last = [px, py]; this.dirty = true },
    down(x, y) { const h = W.ray(x, y).intersectObject(K.blade)[0]; if (!h) return; this.undo.push(G().clayC.getContext('2d').getImageData(0, 0, CW, CH)); if (this.undo.length > 25) this.undo.shift(); this.last = null; this.paint(h.uv.x, h.uv.y) },
    move(x, y) { const h = W.ray(x, y).intersectObject(K.blade)[0]; this.hov = h; if (app.mouse.down && h) this.paint(h.uv.x, h.uv.y) },
    up() { this.last = null; this.info() },
    key(c, d) { if (!d) return false; if (c === 'KeyZ') { this.doUndo(); return true } if (c === 'Digit1') { this.tool = 'clay'; this.panel(); return true } if (c === 'Digit2') { this.tool = 'erase'; this.panel(); return true } return false },
    doUndo() { const s = this.undo.pop(); if (!s) return; G().clayC.getContext('2d').putImageData(s, 0, 0); this.dirty = true; this.info() },
    panel() { const g = G(); app.side('土置き ― 刃文を描く', '刀身に焼刃土を塗る。<b>土を置かなかった所だけが硬く焼き入る</b>。土の境目がそのまま刃文になる。<b>刀身を直接なぞって</b>土を塗ったり削ったりしよう。細い筆で刃先へ土の線を伸ばせば「足」、地の土に小さな穴を開ければ「飛び焼」になる。',
      `<div><p class="lbl">筆（<kbd>1</kbd>塗る <kbd>2</kbd>削る）</p><div class="row"><button id="tc" class="${this.tool === 'clay' ? 'sel' : ''}">土を塗る</button><button id="te" class="${this.tool === 'erase' ? 'sel' : ''}">土を削る</button></div></div>
      <div><p class="lbl">筆の太さ</p><div class="row">${[[2.5, '極細（足）'], [6, '中'], [12, '太']].map(([v, n]) => `<button data-sz="${v}" class="${this.size === v ? 'sel' : ''}">${n}</button>`).join('')}</div></div>
      <div><p class="lbl">手本から始める</p><div class="row">${['直刃', '湾れ', '互の目', '丁子', '重花丁子', '皆焼'].map(k => `<button data-pre="${k}" style="flex:1 1 30%;min-height:36px;padding:5px 6px">${k}</button>`).join('')}</div></div>
      <div class="row"><button id="ud">一つ戻す（Z）</button><button id="cl0">土を全部落とす</button></div>
      <div><p class="lbl">土の厚み：<b id="clv"></b></p><input type="range" id="clay" min="20" max="80" value="${Math.round(g.clay * 100)}"></div>
      <div class="est" id="hinfo" style="background:none;border:0;padding:0"></div>${app.next('この土で焼き入れへ')}`);
      $('#tc').onclick = () => { this.tool = 'clay'; this.panel() }; $('#te').onclick = () => { this.tool = 'erase'; this.panel() };
      $$('[data-sz]').forEach(b => b.onclick = () => { this.size = +b.dataset.sz; this.panel() });
      $$('[data-pre]').forEach(b => b.onclick = () => { this.undo.push(g.clayC.getContext('2d').getImageData(0, 0, CW, CH)); this.preset(b.dataset.pre); SFX.pick(); this.info() });
      $('#ud').onclick = () => this.doUndo(); $('#cl0').onclick = () => { this.undo.push(g.clayC.getContext('2d').getImageData(0, 0, CW, CH)); g.clayC.getContext('2d').clearRect(0, 0, CW, CH); this.dirty = true; this.info() };
      const cs = $('#clay'); cs.oninput = () => { g.clay = +cs.value / 100; this.dirty = true; this.info() };
      $('#nx').onclick = () => { g.hc = analyzeClay(g.clayC); if (g.hc.c === '焼き落ち') { $('#hinfo').innerHTML += '<p class="log" style="color:#e0937a">土で刃先まで覆われている。刃先側の土を削ろう。</p>'; return } SFX.thud(); app.go(6) }; this.info() },
    info() { const g = G(), r = analyzeClay(g.clayC), e = $('#hinfo'); if (!e) return; const lv = r.R < 1.25 ? '易' : r.R < 1.45 ? '中' : '難';
      $('#clv').textContent = g.clay < .38 ? '薄い（硬く鋭い／割れやすい）' : g.clay > .62 ? '厚い（粘る／焼きが浅め）' : 'ふつう';
      e.innerHTML = `<div class="h"><span>刃文の見立て</span><b>${r.c}</b></div><div class="h"><span>帽子</span><b>${r.boshi}</b></div><div class="h"><span>焼き入れの難しさ</span><b>${lv}</b></div><p class="log" style="font-size:12px">山 ${r.np}・高低差 ${Math.round(r.amp * 100)}・足 ${r.ashi}・飛び焼 ${r.tobi}</p>` },
    update() { if (this.dirty) this.compose() },
    hud() { app.label('棟', 0, 0, 1); const a = W.project(app.at(0, 0, 1)), b = W.project(app.at(0, 1, 1)); app.label('棟', a.x - 14, a.y, 13, '#d8cbb8', 'right'); app.label('刃先', b.x - 14, b.y, 13, '#d8cbb8', 'right');
      if (this.hov && !app.mouse.down) { const p = W.project(this.hov.point), hx = app.hx; hx.strokeStyle = this.tool === 'erase' ? 'rgba(255,200,160,.8)' : 'rgba(255,255,255,.7)'; hx.lineWidth = 1.5; hx.beginPath(); hx.arc(p.x, p.y, this.size * 1.6, 0, 7); hx.stroke() }
      app.label('刀身をなぞって土を置く', 16, app.h - 22, 15) }
  };

  /* ---------- 7. 焼き入れ ---------- */
  const KAKI = .56;
  const S6 = {
    enter() { const g = G(); W.tweenTo('forge'); W.lamp.intensity = 4; W.fire = .3; app.lay('forge'); K.setHeatAll(.05);
      Object.assign(this, { ph: 'water', off: 0, Fi: .3, pump: false, drag: null, anim: 0, vx: 0, hissed: false, cracked: false });
      app.side('焼き入れ ― 一発勝負', '鍛冶場の灯りを落とし、<b>刀身の色だけを見る</b>。刀身を左右に<b>ドラッグ</b>（<kbd>←</kbd><kbd>→</kbd>）して炉の上を動かし、刀身全体を<b>均一に「柿色」</b>まで焼く。ふいごは<kbd>Space</kbd>か下のボタンを長押し。<b>焼きが足りない所は刃文が消え、焼きすぎた所は刃文が荒れる</b>。色が揃ったら<b>水へ</b>（<kbd>Enter</kbd>）。やり直しはできない。',
        `<div><p class="lbl">焼き入れの水</p>${app.optHTML(WATER, g.water, 'wt')}</div><div class="row"><button class="go" id="st">炉に入れる</button></div><p class="log" id="lg"></p>`);
      app.bindOpts('wt', WATER, v => g.water = v); $('#st').onclick = () => { if (!g.water) { $('#lg').textContent = '水を選ぼう'; return } this.ph = 'heat'; SFX.whoosh(1.4);
        $('#ctrl').innerHTML = `<div class="row"><button id="fu" style="min-height:54px">ふいご（長押し・Space）</button><button class="go" id="qq" style="min-height:54px">水へ（Enter）</button></div><div id="zm"></div><p class="log" id="lg">${esc(g.water.n)}を張った。炉の中で刀身を動かし、焼きを揃えよ。</p>`;
        const b = $('#fu'); b.onpointerdown = e => { e.preventDefault(); app.ac(); this.pump = true }; b.onpointerup = b.onpointerleave = b.onpointercancel = () => this.pump = false; $('#qq').onclick = () => this.quench() } },
    down(x) { if (this.ph === 'heat') this.drag = { x, off: this.off } },
    move(x) { if (this.drag) this.off = cl(this.drag.off + (x - this.drag.x) / app.w * 1.4, -.6, .6) },
    up() { this.drag = null },
    key(c, d) { if (this.ph !== 'heat') return false; if (c === 'Space') { this.pump = d; return true } if (c === 'ArrowLeft' || c === 'ArrowRight') { this.vx = d ? (c === 'ArrowLeft' ? -1 : 1) : 0; return true } if (c === 'Enter' && d) { this.quench(); return true } return false },
    update(dt) { const g = G(), s = K.shape;
      if (this.ph === 'water' || this.ph === 'heat') { this.off = cl(this.off + this.vx * dt * .5, -.6, .6); K.group.position.x = -s.L / 2 + this.off }
      if (this.ph === 'heat') { this.Fi += ((this.pump ? 1 : .25) - this.Fi) * dt * 2.2; W.fire = this.Fi; SFX.fireLoop(this.Fi); if (this.pump && R() < .06) SFX.whoosh(.5);
        for (let i = 0; i < 128; i++) { const xw = K.group.position.x + i / 127 * s.L, ga = Math.exp(-Math.pow(xw / .2, 2)); K.heat[i] = cl(K.heat[i] + dt * (.016 + .11 * this.Fi) * ga - dt * .028 * K.heat[i]) } if (app.easy()) { const h = Array.from(K.heat); for (let i = 0; i < 128; i++) K.heat[i] = lerp(h[i], (h[Math.max(0, i - 3)] + h[Math.min(127, i + 3)] + h[i]) / 3, dt * 6) } K.flushHeat();
        if (Math.floor(W.t * 4) !== this.lastM) { this.lastM = Math.floor(W.t * 4); const z = $('#zm'); if (z) { const h = Array.from(K.heat), m = avg(h), mx = Math.max(...h), mn = Math.min(...h); z.innerHTML = app.meter('焼きの揃い', cl(1 - (mx - mn) / .3), null, mx - mn < .08 ? '揃った' : mx - mn < .18 ? 'ややムラ' : 'ムラ') } } }
      if (this.ph === 'quench') { this.anim += dt; const a = this.anim, L = s.L;
        const pF = new V3(-L / 2 + this.off, .6, -1.3), pA = new V3(1.5 - L / 2, .95, -.55), pW = new V3(1.5 - L / 2, .42, -.55);
        if (a < .9) { const k = a / .9, e = k * k * (3 - 2 * k); K.group.position.lerpVectors(pF, pA, e); K.group.position.y += Math.sin(k * Math.PI) * .25; K.group.rotation.x = lerp(-Math.PI / 2, 0, e) }
        else if (a < 1.25) { const k = (a - .9) / .35; K.group.position.lerpVectors(pA, pW, k * k); K.group.rotation.x = 0 }
        else if (!this.hissed) { this.hissed = true; SFX.hiss(); W.shake = 8; W.steam(new V3(1.5, .4, -.55), 60, L); for (let i = 0; i < 128; i++) K.heat[i] *= .35; K.flushHeat() }
        if (a > 1.25 && a < 3) { if (R() < .6) W.steam(new V3(1.5 + (R() - .5) * L, .38, -.55), 2, .2); for (let i = 0; i < 128; i++) K.heat[i] *= .93; K.flushHeat(); const k = cl((a - 1.3) / 1.2); s.sori = g.sori * (k * k * (3 - 2 * k)); K.setShape(s) }
        if (g.crack && a > 1.7 && !this.cracked) { this.cracked = true; SFX.crack(); W.shake = 16; const p = W.project(K.group.localToWorld(new V3(g.crackT * L, -s.w[0], 0))); app.pop('ピシッ……', p.x, p.y - 60, '#e0937a', 30) }
        if (a > 3 && a < 3.6) { const k = (a - 3) / .6; K.group.position.y = lerp(.42, .85, k * k) }
        if (a >= 3.6) this.done() } },
    quench() { if (this.ph !== 'heat') return; const g = G(), s = K.shape, h = Array.from(K.heat), mx = Math.max(...h), mn = Math.min(...h), m = avg(h);
      const close = avg(h.map(v => cl(1 - Math.abs(v - KAKI) / .16))), even = cl(1 - (mx - mn) / .22); g.quenchQ = cl(.6 * close + .4 * even); g.heatProfile = h;
      g.deki = m > .6 ? '沸出来' : m < .52 ? '匂出来' : '匂本位小沸つく';
      // 焼きの入った所（マスク）を作る
      const mk = document.createElement('canvas'); mk.width = CW; mk.height = CH; const x = mk.getContext('2d'), cd = g.clayC.getContext('2d').getImageData(0, 0, CW, CH).data, out = x.createImageData(CW, CH); let lost = 0;
      for (let px = 0; px < CW; px++) { const hv = h[Math.round(px / (CW - 1) * 127)], rise = hv > .66 ? Math.round((hv - .66) * CH * .9) : 0, ok = hv >= .45; if (!ok) lost++;
        let top = CH; for (let r = CH - 1; r >= 0; r--) { if (cd[(r * CW + px) * 4 + 3] > 128) { top = r; break } top = r }
        for (let r = 0; r < CH; r++) { const clay = cd[(r * CW + px) * 4 + 3] > 128, hard = ok && (!clay || (r > top - rise && r <= top + 1 && rise > 0)); const v = hard ? 255 : 0, k = (r * CW + px) * 4; out.data[k] = out.data[k + 1] = out.data[k + 2] = v; out.data[k + 3] = 255 } }
      x.putImageData(out, 0, 0); g.maskCanvas = mk; g.lostFrac = lost / CW;
      const hc = g.hc, p = (.02 + Math.max(0, mx - .6) * 1.1 + (1 - g.clay) * .05 + (hc.R - 1) * .05 + g.crackRisk) * g.water.cr * (g.tsukuri.id === 'maru' ? 1.6 : 1);
      g.crack = R() < p; g.crackT = .25 + R() * .5;
      const dm = avg(hamonDepth(mk));
      g.sori = cl((.007 + dm * .03 + g.water.h * .03) * (.55 + g.soriB * 1.0) * (s.L / .7), 0, .05); if (s.L < .32) g.sori *= .25;
      this.ph = 'quench'; this.anim = 0; this.pump = false; W.tweenTo('quench', 1.4); SFX.fireLoop(0); SFX.whoosh(1) },
    done() { const g = G(); this.ph = 'done'; K.plain(0x2a2421, .85); g.shape = JSON.parse(JSON.stringify(K.shape)); app.est(); const q = g.quenchQ;
      const soriCm = (g.sori * 100).toFixed(1), d = app.describe(K.shape, g.kiss, g.sori * 100);
      app.side('焼き入れ ― 水から上げた', '', `<p class="big">焼き入れ ${Math.round(q * 100)}点</p><p class="log">${g.crack ? '刃に割れが入った……刃切れだ。' : q > .8 ? '見事に揃った焼きだ。' : q > .55 ? '焼きはまずまず入った。' : '焼きにムラが出た。'}${g.lostFrac > .1 ? ` 焼きの足りない所で刃文が途切れた。` : ''} 出来は「${g.deki}」。反り ${soriCm}cm が生まれ、姿は「${d.name}」に。</p>${app.next('研ぎへ')}`); $('#nx').onclick = () => app.go(7) },
    hud() { app.swatch(16, 16, KAKI, '柿色（見本）'); if (app.easy() && this.ph === 'heat') { const h = Array.from(K.heat); app.gauge(16, 52, avg(h), [KAKI - .05, KAKI + .05]); app.label(`ムラ ${Math.round((Math.max(...h) - Math.min(...h)) * 800)}℃`, 16, 100, 13) } if (this.ph === 'heat') { const s = K.shape; ['元', '中', '先'].forEach((n, i) => { const p = W.project(app.at(i * .45 + .05, 1, 1)); app.label(n, p.x, p.y + 22, 13, '#a99684', 'center') }); if (Math.max(...K.heat) > .75) app.label('焼けすぎている所がある', app.w * .32, 30, 16, '#e0937a', 'center') }
      if (this.ph === 'water') app.label('水を選んで炉に入れよう', app.w * .32, app.h * .2, 19, '#efe4d4', 'center') },
    exit() { SFX.fireLoop(0); W.lamp.intensity = 16 }
  };

  /* ---------- 8. 研ぎ ---------- */
  function rollWorks(g) {
    const { Q } = app.quality(), tr = g.traits || [], fx = k => tr.reduce((p, t) => p + (t.fx[k] || 0), 0), hasT = n => tr.some(t => t.n === n), keys = new Set(), dk = g.deki;
    if (dk.startsWith('沸')) keys.add('nie'); else if (dk === '匂出来') keys.add('nioi'); else { keys.add('nioi'); if (R() < .5) keys.add('nie') }
    if (/板目/.test(g.hada)) keys.add('ita'); if (/杢/.test(g.hada)) keys.add('moku'); if (hasT('古鉄の味')) keys.add('chikei'); const hm = g.hamon; if (/丁子/.test(hm)) keys.add('choji'); if (/互の目|皆焼/.test(hm)) keys.add('gunome'); if (/直刃/.test(hm)) keys.add('sugu'); if (hasT('星の欠片')) keys.add('star');
    const all = fx('all') || 1, nieB = fx('nie') || 1, works = [];
    for (const w of WORKS) { if (!w.p) continue; let m = (.45 + Q) * all; const hit = w.k.some(k => keys.has(k)); m *= hit ? 1.9 : .3; if (w.k.includes('nie') && hit) m *= nieB; if (w.n === '金線' && !keys.has('star')) m *= .25; if (R() < w.p * m) works.push(w.n) }
    if (g.mode === 'easy') { for (const n of ['金線', '稲妻']) { const i = works.indexOf(n); if (i >= 0) works.splice(i, 1) } }
    if (g.hc.ashi >= 6 && g.quenchQ >= .55) works.push('足よく入る'); if (g.hc.tobi >= 3) works.push('飛焼'); return works;
  }
  const S7 = {
    enter() { const g = G(); W.lamp.intensity = 6; const s = K.shape; K.group.rotation.set(-.12, 0, 0); K.group.scale.set(1, 1, 1); K.group.position.set(1.62 - s.L * .5, .9, 1.0); K.setHeatAll(0); const c = new V3(1.62, .88, 1.0), d = Math.max(.5, s.L * 1.1 / (.688 * app.va())); W.tweenPos(new V3(c.x, c.y + .1, c.z + d), c, 1.2); W.spotAt(c, 8); W.rim.intensity = 1.5;
      const fh = analyzeClayMask(g.maskCanvas); g.hamon = g.lostFrac > .5 ? '焼き落ち' : g.hc.c; g.boshi = g.hc.boshi; g.works = rollWorks(g);
      this.finalSw = () => ({ seed: g.seed, hada: g.hada, maskCanvas: g.maskCanvas, deki: g.deki, works: g.works, kizu: g.crack ? ['刃切れ'] : [], crackT: g.crackT, hike: g.hike });
      this.fin = paintBlade(this.finalSw()); this.rough = paintRough(g.seed); this.disp = document.createElement('canvas'); this.disp.width = TW; this.disp.height = TH; this.rmD = document.createElement('canvas'); this.rmD.width = TW; this.rmD.height = TH;
      Object.assign(this, { si: 0, k: 0, vals: [], rg: null, wait: 1, combo: 0, ph: 'work' }); this.blend();
      W.stone.visible = true;
      app.side('研ぎ ― 姿を現す', '砥石を替えながら研ぎ進める。刀身に出る<b>輪が重なった瞬間</b>にクリック／タップ（<kbd>Space</kbd>でも可）。砥石が細かくなるほど速くなる。外すとヒケ（擦り傷）が残る。研ぐほど黒皮が落ち、地鉄と刃文が浮かび上がる。', `<p class="big" id="stn">${STONES[0]}</p><div id="tm"></div>`); this.meters() },
    blend() { const p = this.si + this.k / 5, a = cl((p - .6) / 3.6), x = this.disp.getContext('2d'); x.globalAlpha = 1; x.drawImage(this.rough, 0, 0); x.globalAlpha = a; x.drawImage(this.fin.map, 0, 0); x.globalAlpha = 1;
      const y = this.rmD.getContext('2d'); y.globalAlpha = 1; y.fillStyle = 'rgb(0,200,150)'; y.fillRect(0, 0, TW, TH); y.globalAlpha = a; y.drawImage(this.fin.rm, 0, 0); y.globalAlpha = 1; K.setTextures(this.disp, this.rmD) },
    meters() { const e = $('#tm'); if (e) e.innerHTML = app.meter('砥石', (this.si + this.k / 5) / 5, null, `${Math.min(5, this.si + 1)}/5`) + app.meter('研ぎの冴え', this.vals.length ? avg(this.vals) : 0, null, this.vals.length ? Math.round(avg(this.vals) * 100) + '' : '―'); const s = $('#stn'); if (s) s.textContent = STONES[Math.min(4, this.si)] },
    spawn() { const t = .08 + .8 * this.k / 4 + (R() - .5) * .04, p = app.at(t, .55, 1); this.rg = app.ring(p, Math.max(.6, 1.12 - this.si * .11), Math.max(18, Math.min(25, app.w * .024))); this.rg.t0 = t; const c = app.at(t, .5, 0); W.tweenPos(new V3(c.x, c.y + .05, c.z + .34), c, .45); W.spotAt(c, 6) },
    hit(x, y, loc) { if (this.ph !== 'work' || !this.rg) return; const g = this.rg; let j = app.judge(g); if (loc && g.sx != null && Math.hypot(x - g.sx, y - g.sy) > g.r0 * 2.8) j = ['空振り', .1, '#a39a8f']; this.reg(j, g); this.rg = null; this.wait = .25 },
    reg(j, g) { const v = j[1], G0 = G(); this.vals.push(v); app.pop(j[0], g.sx, g.sy - 34, j[2], j[0] === '会心' ? 32 : 24);
            if (v >= 1) { this.combo++; SFX.chime(Math.min(4, this.combo) * .05); W.sparks(g.pos, 4, [1, .92, .75], .25) } else this.combo = v >= .85 ? this.combo : 0;
      SFX.grind(v); if (v < .6) { G0.hike.push({ t: cl(g.t0 + (R() - .5) * .05, .05, .9), f: .2 + R() * .6, a: (R() - .5) * .08 }); this.fin = paintBlade(this.finalSw()) }
      this.k++; if (this.k >= 5) { this.k = 0; this.si++; if (this.si < 5) { app.pop(STONES[this.si], app.w * .32, app.h * .14, '#efe4d4', 26); SFX.tick() } }
      this.blend(); if (this.si >= 5) this.finish(); this.meters() },
    down(x, y) { this.hit(x, y, true) },
    key(c, d) { if (d && (c === 'Space' || c === 'Enter')) { this.hit(0, 0, false); return true } return false },
    update(dt) { if (this.ph !== 'work') return; if (this.rg) { this.rg.t += dt; if (this.rg.t > this.rg.dur + .27) { const r = this.rg; this.rg = null; this.wait = .3; this.reg(['外した', 0, '#d9542e'], r) } } else { this.wait -= dt; if (this.wait <= 0) this.spawn() } },
    finish() { const g = G(); this.ph = 'done'; this.rg = null; g.polishQ = cl(avg(this.vals)); SFX.shing(); app.est(); { const s = K.shape, c = new V3(1.62, .88, 1.0), d = Math.max(.5, s.L * 1.1 / (.688 * app.va())); W.tweenPos(new V3(c.x, c.y + .1, c.z + d), c, 1.4); W.spotAt(c, 8) }
      app.side('研ぎ ― 研ぎ上がり', '', `<p class="big">研ぎ ${Math.round(g.polishQ * 100)}点</p><p class="log">${g.hike.length ? `ヒケが${g.hike.length}本残った。` : 'ヒケ一つない仕上がり。'}刃文は「${g.hamon}」。次は拵え（外装）を組む。</p>${app.next('拵えへ')}`); $('#nx').onclick = () => app.go(8) },
    hud() { if (this.rg) app.drawRing(this.rg); if (this.combo >= 2) app.label(`${this.combo} 連続`, app.w * .58, 28, 20, this.combo >= 5 ? '#f2c14e' : '#efe4d4', 'right', 800) }
  };
  function analyzeClayMask() { return null }

  /* ---------- 9. 拵え ---------- */
  const place = () => { const s = K.shape; K.group.rotation.set(0, 0, 0); K.group.position.set(SPOT.show.x - s.L * .42, 1.0, SPOT.show.z) };
  const S8 = {
    enter() { const g = G(); W.spotAt(SPOT.show.clone(), 7); W.rim.intensity = .6; W.lamp.intensity = 3; place(); app.frameShow(1.4, c => { if (app.scene === S8) W.orbit(true, c) });
      g.ko = g.ko || { ito: 0, same: 0, tsuba: 'maru', suka: 'none', fukurin: false, maki: 'hira', deco: 'none', tsubaMetal: 0, fittingMetal: 2, saya: 0, sageo: 0, habaki: 0, menuki: true }; g.hi = g.hi || 'none'; g.hori = g.hori || 'none';
      this.repaint(); K.sayaOn = false; K.buildKoshirae(g.ko); this.tab = this.tab || 'blade'; this.panel() },
    repaint() { const g = G(); S7.fin = paintBlade(Object.assign(S7.finalSw(), { hi: g.hi, hori: g.hori, horiText: g.horiText, kiss: g.kiss.k })); K.setTextures(S7.fin.map, S7.fin.rm, S7.fin.nrm) },
    panel() { const g = G(), ko = g.ko, tabs = [['blade', '刀身'], ['tsuka', '柄'], ['tsuba', '鍔'], ['saya', '鞘・金具']];
      const opt = (list, cur, key) => `<div class="sw">${list.map(o => `<button data-${key}="${o.id}" class="${cur === o.id ? 'sel' : ''}">${esc(o.n)}</button>`).join('')}</div>`;
      const pick = (id, val) => `<label class="pick">好きな色<input type="color" id="${id}" value="${val}"></label>`;
      let body = `<div class="sw">${tabs.map(([k, n]) => `<button data-tab="${k}" class="${this.tab === k ? 'sel' : ''}">${n}</button>`).join('')}</div>`;
      if (this.tab === 'blade') body += `<div><p class="lbl">樋（溝）</p>${opt(HI, g.hi, 'hi')}</div><div><p class="lbl">彫物</p>${opt(HORI, g.hori, 'hor')}</div>${g.hori === 'text' ? `<input type="text" id="htx" maxlength="8" placeholder="例：八幡大菩薩" value="${esc(g.horiText || '')}">` : ''}<p class="log" style="font-size:12px">樋と彫物は刀身の元に彫られる。寄って見てみよう。</p>`;
      if (this.tab === 'tsuka') body += `<div><p class="lbl">巻き方</p>${opt(MAKI, ko.maki || 'hira', 'mk')}</div><div><p class="lbl">柄糸の色</p>${app.swHTML(ITO, ko.itoC ? -1 : ko.ito, 'ito')}${pick('itoC', ko.itoC || ITO[ko.ito][1])}</div><div><p class="lbl">鮫皮</p>${app.swHTML(SAME, ko.same, 'same')}</div><div class="row"><button id="mn" class="${ko.menuki ? 'sel' : ''}">目貫 ${ko.menuki ? 'あり' : 'なし'}</button></div>`;
      if (this.tab === 'tsuba') body += `<div><p class="lbl">外形</p>${opt(TSUBA, ko.tsuba, 'tsu')}</div><div><p class="lbl">透かし模様</p>${opt(SUKA, ko.suka || 'none', 'suk')}</div><div><p class="lbl">地金</p>${app.swHTML(METAL, ko.tsubaMetal, 'tm')}</div><div class="row"><button id="fk" class="${ko.fukurin ? 'sel' : ''}">覆輪（縁取り） ${ko.fukurin ? 'あり' : 'なし'}</button></div>`;
      if (this.tab === 'saya') body += `<div><p class="lbl">鞘の塗り</p>${app.swHTML(SAYA, ko.sayaC ? -1 : ko.saya, 'sy')}${pick('sayaC', ko.sayaC || SAYA[ko.saya][1])}</div><div><p class="lbl">鞘の装飾</p>${opt(DECO, ko.deco || 'none', 'dc')}</div><div><p class="lbl">下緒</p>${app.swHTML(SAGEO, ko.sageoC ? -1 : ko.sageo, 'sg')}${pick('sageoC', ko.sageoC || SAGEO[ko.sageo][1])}</div><div><p class="lbl">はばき</p>${app.swHTML(HABAKI, ko.habaki, 'hb')}</div><div><p class="lbl">縁・頭・鐺の金具</p>${app.swHTML(METAL, ko.fittingMetal, 'fm')}</div>`;
      body += `<div class="row"><button id="sa">${K.sayaOn ? '抜く' : '鞘に納める'}</button></div>${app.next('銘を切って鑑定へ')}`;
      app.side('彫り・拵え ― 自分だけの一振りに', '刀身に樋や彫物を入れ、柄・鍔・鞘を組み合わせる。色は<b>好きな色</b>から自由に選べる。作業場を<b>ドラッグで回し、ホイール／ピンチで寄れる</b>。', body);
      const rb = () => { K.buildKoshirae(ko); K.setSaya(K.sayaOn) };
      $$('[data-tab]').forEach(b => b.onclick = () => { this.tab = b.dataset.tab; SFX.pick(); if (this.tab === 'saya' && !K.sayaOn) K.setSaya(true); if (this.tab !== 'saya' && K.sayaOn) K.setSaya(false); this.panel() });
      const on = (key, f) => $$(`[data-${key}]`).forEach(b => b.onclick = () => { SFX.pick(); f(b.dataset[key]); this.panel() });
      on('hi', v => { g.hi = v; this.repaint() }); on('hor', v => { g.hori = v; this.repaint() }); on('mk', v => { ko.maki = v; rb() }); on('tsu', v => { ko.tsuba = v; rb() }); on('suk', v => { ko.suka = v; rb() }); on('dc', v => { ko.deco = v; rb() });
      on('ito', v => { ko.ito = +v; delete ko.itoC; rb() }); on('same', v => { ko.same = +v; rb() }); on('tm', v => { ko.tsubaMetal = +v; rb() }); on('fm', v => { ko.fittingMetal = +v; rb() }); on('hb', v => { ko.habaki = +v; rb() }); on('sy', v => { ko.saya = +v; delete ko.sayaC; rb() }); on('sg', v => { ko.sageo = +v; delete ko.sageoC; rb() });
      for (const id of ['itoC', 'sayaC', 'sageoC']) { const e = $('#' + id); if (e) e.oninput = () => { ko[id] = e.value; rb() } }
      const ht = $('#htx'); if (ht) ht.onchange = () => { g.horiText = ht.value.trim(); this.repaint() };
      if ($('#mn')) $('#mn').onclick = () => { ko.menuki = !ko.menuki; rb(); this.panel() }; if ($('#fk')) $('#fk').onclick = () => { ko.fukurin = !ko.fukurin; rb(); this.panel() };
      $('#sa').onclick = () => { K.setSaya(!K.sayaOn); SFX[K.sayaOn ? 'clank' : 'shing'](.3, .2); this.panel() };
      $('#nx').onclick = () => { K.setSaya(false); app.go(9) } },
    exit() { W.orbit(false) }
  };

  /* ---------- 10. 銘切り・鑑定 ---------- */
  function appraise(g) {
    const { Q } = app.quality(0), tr = g.traits || [], fx = k => tr.reduce((p, t) => p + (t.fx[k] || 0), 0), hasT = n => tr.some(t => t.n === n);
    const kz = []; if (g.crack) kz.push('hagire'); if (R() < g.crackRisk * .9) kz.push('kitaeware'); if (g.weldQ < .75 && R() < (.75 - g.weldQ) * 1.6) kz.push('fukure'); if (g.tsukuri.id === 'shiho' && g.tanQ < .7 && R() < .6) kz.push('hagare'); if (g.tanQ < .45 && R() < .4) kz.push('shinae'); if (g.hike.length >= 3) kz.push('hike'); if (g.lostFrac > .15) kz.push('nie_kuzure');
    const works = g.works.slice(), adj = g.tsukuri.adj + (g.folds >= 12 && g.folds <= 15 ? 3 : g.folds < 8 ? -4 : g.folds > 18 ? -5 : 0) + (g.hada === '綾杉肌' ? 3 : 0) + (g.carbon >= .6 && g.carbon <= .76 ? 2 : -3);
    const band = (R() + R() + R() - 1.5) * 2 * (7 - Q * 4) + (Q - .5) * 4, wb = works.reduce((p, n) => p + WORKS.find(w => w.n === n).b, 0), kb = kz.reduce((p, k) => p + KIZU[k].b, 0);
    let score = Math.round(cl(scoreOf(Q, g.ji) + adj + wb + kb + band, 1, 100));
    const yoto = R() < .004 + (works.length >= 3 ? .025 : 0) + (hasT('星の欠片') ? .04 : 0) + (kz.length >= 2 && works.length >= 2 ? .03 : 0); if (g.mode === 'easy') { score = Math.min(score, 84) } else score = Math.min(100, Math.round(score * 1.03));
    const yoto0 = yoto && g.mode !== 'easy'; if (yoto0) score = Math.max(score, 80);
    const rk = yoto0 ? YOTO : rankOf(score).slice(1), s = K.shape, cS = 1 - Math.abs(g.carbon - .7) * 3, hard = .5 + g.water.h * 3 + (1 - g.clay) * .3, foldW = g.folds >= 11 && g.folds <= 16 ? 1 : g.folds < 8 ? .4 : .7, thick = cl((s.th[0] - .005) / .004);
    const kire = Math.round(cl(100 * (.28 * cl(cS) + .22 * g.quenchQ + .2 * g.polishQ + .15 * (1 - g.imp) + .1 * cl(hard) + .05 * (1 - thick)) + fx('ki'), 1, 100));
    const kyo = Math.round(cl(100 * (.28 * g.tsukuri.ky + .18 * foldW + .18 * g.tanQ + .14 * g.clay + .12 * g.weldQ + .1 * thick) + fx('ky') - g.coldHits * 2 - (g.crack ? 22 : 0), 1, 100));
    const bi = Math.round(cl(100 * (.28 * g.polishQ + .2 * (HAMON_B[g.hamon] || .5) + .18 * g.tanQ + .14 * (1 - g.imp) + .1 * g.quenchQ + .1 * g.shapeQ) + fx('bi') - g.hike.length * 1.5, 1, 100));
    const d = app.describe(s, g.kiss, g.sori * 100), mk = document.createElement('canvas'); mk.width = 512; mk.height = 32; mk.getContext('2d').drawImage(g.maskCanvas, 0, 0, 512, 32);
    const r4 = a => a.map(v => +v.toFixed(4));
    return { id: Date.now(), date: new Date().toLocaleDateString('ja-JP'), mei: g.mei || '無銘', go: GO1[Math.floor(R() * GO1.length)] + GO2[Math.floor(R() * GO2.length)], rank: rk[0], rankCol: rk[1], score, yoto: yoto0, mode: g.mode, kire, kyo, bi, works, kizu: kz.map(k => KIZU[k].n),
      hamon: g.hamon, boshi: g.boshi, deki: g.deki, hada: g.hada, tsukuri: g.tsukuri.n, folds: g.folds, layers: g.layers, water: g.water.n, sumi: g.sumi.n, kawaN: g.kawaN, shinN: g.shinN, ji: +g.ji.toFixed(2), traits: tr.map(t => t.n), ashi: g.hc.ashi,
      q: { weld: g.weldQ, tan: g.tanQ, shape: g.shapeQ, quench: g.quenchQ, polish: g.polishQ }, sugata: d.name, sugataDesc: d.name + '。' + d.desc, kissaki: g.kiss.n,
      nagasa: (s.L * 100).toFixed(1), soriCm: (g.sori * 100).toFixed(1), motohaba: (s.w[0] * 100).toFixed(2), kasane: (s.th[0] * 1000).toFixed(1),
      shape: { L: +s.L.toFixed(4), w: r4(s.w), th: r4(s.th), sori: +s.sori.toFixed(4), kiss: s.kiss, ikubi: s.ikubi, fuku: s.fuku, mune: s.mune, m: 1, soriPeak: .5 }, hi: g.hi, hori: g.hori, horiText: g.horiText, ura: g.ura || '', mask: mk.toDataURL('image/png'), ko: Object.assign({}, g.ko), seed: g.seed, hike: g.hike, crackT: g.crackT };
  }
  function thumb() { const cam = W.camera, p0 = cam.position.clone(), t0 = W.target.clone(), s = K.shape, c = K.group.position.clone().add(new V3((s.L - .27) / 2, -.012, 0)), wasOrbit = W.controls.enabled;
    W.controls.enabled = false; W.renderer.setViewOffset ? 0 : 0; cam.clearViewOffset(); cam.aspect = 3; cam.updateProjectionMatrix(); const d = (s.L + .3) * .52 / Math.tan(19 * Math.PI / 180) / 3 * 1.1; cam.position.set(c.x, c.y + .03, c.z + Math.max(.3, d)); cam.lookAt(c); W.composer.render();
    const src = W.renderer.domElement, out = document.createElement('canvas'); out.width = 480; out.height = 160; const sw = src.width, sh = sw / 3; out.getContext('2d').drawImage(src, 0, (src.height - sh) / 2, sw, sh, 0, 0, 480, 160);
    cam.position.copy(p0); W.target.copy(t0); W.applyOffset(); W.controls.enabled = wasOrbit; return out.toDataURL('image/jpeg', .78) }
  const S9 = {
    enter() { const g = G(); this.ph = 'mei'; place(); K.setTextures(S7.fin.map, S7.fin.rm, S7.fin.nrm); K.buildKoshirae(g.ko); K.setSaya(false); W.spotAt(SPOT.show.clone(), 7); this.fr = app.frameShow(1);
      app.side('銘切り ― 茎に名を刻む', '鏨（たがね）で茎に刀工名を刻む。空欄なら無銘。刻んだら鑑定に出そう。鑑定では、仕事の出来に<b>わずかな運</b>が加わって位が決まる。',
        `<div><p class="lbl">表銘（刀工名）</p><input type="text" id="mei" maxlength="12" placeholder="例：庄内住 諒 作" value="${esc(app.P.lastMei || '')}" aria-label="銘"></div><div><p class="lbl">年紀（裏銘）</p><input type="text" id="ura" maxlength="12" placeholder="例：令和八年十二月吉日" value="${esc(app.P.lastUra || '')}" aria-label="年紀"></div><p class="log" style="font-size:12px">入力すると茎に刻まれていく。柄を外した姿で確認できる。</p><div class="row"><button class="go" id="kt">鑑定に出す</button></div>`); K.extras.visible = false; { K.group.updateMatrixWorld(); const n = K.group.localToWorld(K.nkInfo.dir.clone().multiplyScalar(K.nkInfo.len * .45)); W.tweenPos(new V3(n.x, n.y + .02, n.z + .2), n, 1.2) } const live = () => K.setMei($('#mei').value.trim(), $('#ura').value.trim()); $('#mei').oninput = live; $('#ura').oninput = live; live(); $('#kt').onclick = () => this.start() },
    start() { if (this.ph !== 'mei') return; const g = G(); g.mei = $('#mei').value.trim(); g.ura = $('#ura').value.trim(); app.P.lastMei = g.mei; app.P.lastUra = g.ura; K.extras.visible = true; this.fr = app.frameShow(.8); SFX.clank(.6, .3); this.res = appraise(g); this.ph = 'kan'; this.t = 0; this.shown = 0;
      const r = this.res, L = [['姿', r.sugataDesc], ['寸法', `刃長${r.nagasa}cm　反り${r.soriCm}cm`], ['地鉄', `${r.hada}（${r.folds}回 ${r.layers.toLocaleString()}層）`], ['刃文', `${r.hamon}・${r.deki}`], ['帽子', r.boshi]];
      r.works.forEach(w => L.push(['働き', w, 'w'])); if (!r.works.length) L.push(['働き', '見るべき働きなし']); r.kizu.forEach(k => L.push(['傷', k, 'k'])); this.lines = L;
      $('#ctrl').innerHTML = `<div class="kan" id="kan"></div>`; W.orbit(false) },
    update(dt) { if (this.ph === 'kan') { const a = Math.sin(this.t * .45) * .55 - .15, c = this.fr.c, d = this.fr.d * .92; W.tw = null; W.camera.position.set(c.x + Math.sin(a) * d, c.y + .05 + Math.sin(this.t * .3) * .04, c.z + Math.cos(a) * d); W.target.copy(c) } if (this.ph !== 'kan') return; this.t += dt; const want = Math.min(this.lines.length, Math.floor(this.t / .8));
      while (this.shown < want) { const l = this.lines[this.shown++], d = document.createElement('div'); d.innerHTML = `<span style="color:var(--mut)">${esc(l[0])}</span>　<b style="${l[2] === 'w' ? 'color:var(--gold)' : l[2] === 'k' ? 'color:#e0937a' : ''}">${esc(l[1])}</b>`; $('#kan').appendChild(d); if (l[2] === 'w') { SFX.chime(.2); W.sparks(new V3(SPOT.show.x + (R() - .5) * .5, 1.02, SPOT.show.z), 12, [1, .9, .6], .3) } else if (l[2] === 'k') SFX.dull(); else SFX.tick() }
      const T = this.lines.length * .8; if (this.t > T + .3 && this.t < T + 1.8) { const n = Math.floor((this.t - T) * 8); if (n !== this.dr) { this.dr = n; SFX.drum(n % 3) } } if (this.t > T + 1.9) this.reveal() },
    reveal() { this.ph = 'rank'; const r = this.res, P = app.P; W.orbit(true, this.fr.c); SFX.gong(); W.shake = 18; for (let i = 0; i < 4; i++) setTimeout(() => W.sparks(new V3(SPOT.show.x + (R() - .5) * .6, 1.0, SPOT.show.z), 50, r.score >= 85 || r.yoto ? [1, .85, .4] : [1, .6, .3], 1.3), i * 140);
      const st = $('#stamp'); st.innerHTML = `<b style="color:${r.rankCol}">${esc(r.rank)}</b><span>号『${esc(r.go)}』　${r.score}</span>`; st.className = 'stamp show';
      r.thumb = thumb(); const gain = Math.round((r.score * 1.2 + r.works.length * 6) * (r.mode === 'hard' ? 1.5 : 1)), before = lvOf(P.xp); P.xp += gain; const after = lvOf(P.xp);
      P.kura.push(r); if (P.kura.length > 40) P.kura.splice(0, P.kura.length - 40); P.best = Math.max(P.best || 0, r.score);
      const dx = (c, n) => { P.dex[c] = P.dex[c] || {}; P.dex[c][n] = (P.dex[c][n] || 0) + 1 }; dx('sugata', r.sugata); dx('hamon', r.hamon); dx('hada', r.hada); dx('kissaki', r.kissaki); dx('deki', r.deki); dx('rank', r.rank); r.works.forEach(w => dx('work', w)); app.saveP();
      const d = document.createElement('div'); d.innerHTML = `<p class="rank" style="color:${r.rankCol};font-family:'Shippori Mincho';font-size:40px;margin:8px 0 0">${esc(r.rank)}</p><p class="min" style="font-size:19px;margin:0">号『${esc(r.go)}』　総合 ${r.score}</p><p class="log">切れ味 ${r.kire}・強靭さ ${r.kyo}・美しさ ${r.bi}<br>刀匠の経験 +${gain}${after > before ? `　<b style="color:var(--gold)">刀匠位${KANJI[after - 1]}に昇格！</b>` : ''}</p><div class="row"><button class="go" id="again">次の一振りを打つ</button><button id="sa">鞘に納める</button></div><div class="row"><button id="ph">写真モード</button><button id="see">鑑定書を見る</button></div>`; $('#kan').appendChild(d); $('#ph').onclick = () => PHOTO.open(r, S9);
      $('#again').onclick = () => { app.newRun(); app.go(0) }; $('#sa').onclick = () => { K.setSaya(!K.sayaOn); $('#sa').textContent = K.sayaOn ? '抜く' : '鞘に納める'; SFX[K.sayaOn ? 'clank' : 'shing'](.3, .2) }; $('#see').onclick = () => $('#sheet').scrollIntoView({ behavior: 'smooth' });
      app.header(); app.renderKura(); app.renderDex(); app.showSheet(r) },
    exit() { W.orbit(false); W.controls.autoRotate = false }
  };

  /* ---------- 刀蔵の刀を眺める ---------- */
  const VIEW = {
    enter(r) { this.r = r; const s = Object.assign({}, r.shape); K.setShape(s); place(); K.setHeatAll(0); K.group.visible = true; const fr = app.frameShow(1.2, c => { if (app.scene === VIEW) W.orbit(true, c) }); W.spotAt(SPOT.show.clone(), 7); W.rim.intensity = .6; W.lamp.intensity = 3; W.fire = .2;
      const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = CW; c.height = CH; c.getContext('2d').drawImage(img, 0, 0, CW, CH); const p = paintBlade({ seed: r.seed, hada: r.hada, maskCanvas: c, deki: r.deki, works: r.works, kizu: r.kizu, crackT: r.crackT, hike: r.hike, hi: r.hi, hori: r.hori, horiText: r.horiText, kiss: r.shape.kiss }); K.setTextures(p.map, p.rm, p.nrm) }; img.src = r.mask; K.setMei(r.mei === '無銘' ? '' : r.mei, r.ura || '');
      K.sayaOn = false; K.buildKoshirae(r.ko);
      app.side(`${r.rank}『${r.go}』`, `${esc(r.sugataDesc)}<br>刃文 ${esc(r.hamon)}・${esc(r.hada)}　総合 ${r.score}<br>ドラッグで回し、ホイール／ピンチで寄れる。`, `<div class="row"><button id="sa">鞘に納める</button><button id="ar">自動で回す</button></div><div class="row"><button id="ph">写真モード</button></div>${app.next('新しく打つ')}`); $('#ph').onclick = () => PHOTO.open(r, VIEW);
      $('#sa').onclick = () => { K.setSaya(!K.sayaOn); $('#sa').textContent = K.sayaOn ? '抜く' : '鞘に納める'; SFX[K.sayaOn ? 'clank' : 'shing'](.3, .2) }; $('#ar').onclick = () => { W.controls.autoRotate = !W.controls.autoRotate };
      $('#nx').onclick = () => { app.newRun(); app.go(0) }; $('#est').innerHTML = '' },
    exit() { W.orbit(false); W.controls.autoRotate = false }
  };
  /* ---------- 写真モード ---------- */
  const PHOTO = {
    open(r, back) { this.r = r; this.back = back; if (app.scene && app.scene.exit) app.scene.exit(); app.scene = PHOTO; this.enter() },
    enter() { $('#stamp').className = 'stamp'; this.az = this.az ?? .35; this.pow = this.pow ?? 1; this.bd = this.bd || 'shop'; K.extras.visible = true; this.fr = app.frameShow(.8); W.setBackdrop(this.bd); this.light(); const c = K.group.position.clone().add(new V3((K.shape.L - .27) / 2, -.012, 0)); W.orbit(true, c); this.panel() },
    light() { const c = SPOT.show, a = this.az * Math.PI * 2; W.showLight.position.set(c.x + Math.sin(a) * 1.1, c.y + 1.2, c.z + Math.cos(a) * 1.1); W.showLight.target.position.copy(c); W.showLight.intensity = 8.4 * this.pow; W.fillLight.intensity = 3.5 * this.pow },
    panel() { const B = [['shop', '工房'], ['black', '漆黒'], ['paper', '和紙'], ['moon', '月夜']];
      app.side('写真モード', '背景と光を選んで、好きな角度から撮影しよう。<b>ドラッグで回転、ホイール／ピンチで寄る</b>。',
        `<div><p class="lbl">背景</p><div class="sw">${B.map(([k, n]) => `<button data-bd="${k}" class="${this.bd === k ? 'sel' : ''}">${n}</button>`).join('')}</div></div>
        <div><p class="lbl">光の向き</p><input type="range" id="az" min="0" max="100" value="${Math.round(this.az * 100)}"></div><div><p class="lbl">光の強さ</p><input type="range" id="pw" min="30" max="200" value="${Math.round(this.pow * 100)}"></div>
        <div class="row"><button id="sa">${K.sayaOn ? '抜く' : '鞘に納める'}</button><button id="ar">${W.controls.autoRotate ? '回転を止める' : 'ゆっくり回す'}</button></div>
        <div class="row"><button class="go" id="shot">撮影する</button></div><div class="row"><button id="bk">戻る</button></div>`); $('#est').innerHTML = '';
      $$('[data-bd]').forEach(b => b.onclick = () => { this.bd = b.dataset.bd; W.setBackdrop(this.bd); SFX.pick(); this.panel() });
      $('#az').oninput = e => { this.az = +e.target.value / 100; this.light() }; $('#pw').oninput = e => { this.pow = +e.target.value / 100; this.light() };
      $('#sa').onclick = () => { K.setSaya(!K.sayaOn); SFX[K.sayaOn ? 'clank' : 'shing'](.3, .2); this.panel() }; $('#ar').onclick = () => { W.controls.autoRotate = !W.controls.autoRotate; W.controls.autoRotateSpeed = .8; this.panel() };
      $('#shot').onclick = () => this.shot(); $('#bk').onclick = () => { W.setBackdrop('shop'); W.controls.autoRotate = false; W.spotAt(SPOT.show.clone(), 7); app.scene = VIEW; app.stage = -1; app.rail(); VIEW.enter(this.r) } },
    shot() { SFX.shing(); W.composer.render(); const url = W.renderer.domElement.toDataURL('image/png'); const m = $('#photoM'); m.querySelector('img').src = url; m.hidden = false; W.shake = 0; const f = $('#flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on') },
    exit() { W.orbit(false); W.controls.autoRotate = false; W.setBackdrop('shop') }
  };
  app.photo = PHOTO;
  S.push(S5, S6, S7, S8, S9); S.view = VIEW;
}
