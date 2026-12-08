// ===== 工程 1〜5（選鋼・積み沸かし・鍛錬・造込み・火造り） =====
import * as THREE from 'three';
import { R, cl, lerp, avg, esc, rng, SUMI, KITAE, TSUKURI, KISSAKI, SH_TRAITS, KANJI, MUNE } from './data.js';
import { defaultShape, stations, NS, heatRGB } from './blade.js';
import { SPOT } from './world.js';
import { makeSteps2 } from './steps2.js';
const V3 = THREE.Vector3;

export function makeSteps(app) {
  const { W, K, SFX, $, $$ } = app;
  const G = () => app.G;
  /* 金床の上に寝かせる（刃を手前、平を上） */
  const lay = (where = 'anvil') => { const s = K.shape, w0 = s.w[0]; K.group.rotation.set(-Math.PI / 2, 0, 0); K.group.scale.set(1, 1, 1); const k0 = Math.max(...s.th) / 2;
    if (where === 'anvil') K.group.position.set(-s.L / 2, .45 + k0, -w0 * .5);
    if (where === 'forge') K.group.position.set(-s.L / 2, .615 + k0, -1.3 - w0 * .5); K.group.visible = true };
  const at = (t, fr = .5, up = 1) => { K.group.updateMatrixWorld(); const st = stations(K.shape, NS), i = Math.round(cl(t) * (NS - 1)), s = st[i]; return K.group.localToWorld(new V3(s.p.x + s.n.x * s.w * fr, s.p.y + s.n.y * s.w * fr, s.k * up)) };
  const hitT = (x, y) => { const h = W.ray(x, y).intersectObject(K.blade)[0]; return h ? { t: cl(h.uv.x), v: h.uv.y, p: h.point } : null };
  const strikeFx = (p, q, heat, gold) => { W.sparks(p, Math.round((8 + q * 34) * (.4 + heat)), gold ? [1, .82, .45] : [1, .6, .22], .8 + q * .5); W.shake = 4 + q * 8; SFX.clank(q, heat) };
  const hammer = { t: 0, p: new V3() };
  const swing = p => { hammer.t = 1; hammer.p.copy(p) };
  const hammerUpdate = dt => { hammer.t = Math.max(0, hammer.t - dt * 5); const h = W.hammer; h.visible = hammer.t > 0; if (h.visible) { const k = hammer.t; h.position.set(hammer.p.x, hammer.p.y + .03 + k * k * .22, hammer.p.z + .02 + k * .1); h.rotation.set(-k * .6, 0, 0) } };

  /* ---------- 1. 選鋼 ---------- */
  function mkShard(i, lv) {
    const hocho = R() < .28; let t = null; if (R() < .32) { const tot = SH_TRAITS.reduce((p, x) => p + x.p * (x.n === '星の欠片' && lv >= 6 ? 1.8 : 1), 0); let r = R() * tot; for (const x of SH_TRAITS) { r -= x.p * (x.n === '星の欠片' && lv >= 6 ? 1.8 : 1); if (r <= 0) { t = x; break } } }
    return { id: i, type: hocho ? 'hocho' : 'tama', c: hocho ? .1 + R() * .22 : .55 + R() * .33, imp: hocho ? .25 + R() * .4 : .08 + R() * .5, trait: t, seed: Math.floor(R() * 1e9), where: 'pile' };
  }
  function shardMesh(s) {
    const g = new THREE.IcosahedronGeometry(.03, 1), p = g.attributes.position, r = rng(s.seed);
    for (let i = 0; i < p.count; i++) { const f = .7 + r() * .5; p.setXYZ(i, p.getX(i) * f * 1.25, p.getY(i) * f * .5, p.getZ(i) * f) } g.computeVertexNormals();
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), L = s.type === 'tama' ? 120 + s.c * 110 : 62;
    x.fillStyle = `rgb(${L},${L + 2},${L + 6})`; x.fillRect(0, 0, 64, 64);
    for (let i = 0; i < (s.type === 'tama' ? s.c : .1) * 140; i++) { x.fillStyle = `rgba(255,255,255,${.3 + r() * .6})`; x.fillRect(r() * 64, r() * 64, 1.5, 1.5) }
    for (let i = 0; i < s.imp * 30; i++) { x.fillStyle = `rgba(15,10,8,${.6 + r() * .4})`; x.beginPath(); x.arc(r() * 64, r() * 64, 1 + r() * 3, 0, 7); x.fill() }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const em = s.trait ? (s.trait.n === '星の欠片' ? 0xffb030 : s.trait.bad ? 0x7a2a10 : 0x4a6a9a) : 0x000000;
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, metalness: .75, roughness: .38, emissive: em, emissiveIntensity: s.trait ? (s.trait.n === '星の欠片' ? .9 : .35) : 0, envMapIntensity: 1.2 }));
    m.castShadow = true; m.userData.s = s; m.rotation.y = r() * 6; return m;
  }
  const lookC = s => s.type === 'hocho' ? '黒く鈍い破面・粘る（低炭素）' : s.c > .8 ? '真っ白で極めて細かい破面' : s.c > .7 ? '銀白で細かい破面' : s.c > .62 ? '銀灰でやや粗い破面' : '灰色で粗い破面';
  const lookI = s => s.imp > .42 ? '黒い斑点が多い' : s.imp > .24 ? '斑点が少しある' : '斑点がない';
  const grade = s => { const v = (s.type === 'tama' ? 1 - Math.abs(s.c - .72) * 3 : 1 - Math.abs(s.c - .22) * 3) - s.imp * .6; return v > .7 ? '特上' : v > .5 ? '上' : v > .3 ? '並' : '下' };
  const S0 = {
    cap: { kawa: 5, shin: 3 },
    enter() { W.tweenTo('table'); K.group.visible = false; W.fire = .25; W.lamp.intensity = 14; const g = G(); if (!g.shards) { g.rerolls = g.lv >= 2 ? 2 : 1; this.deal() } else this.build(); this.mode = 'kawa'; this.hover = null; this.panel(); this.calc() },
    deal() { const g = G(), n = 12 + (g.lv >= 4 ? 2 : 0); g.shards = Array.from({ length: n }, (_, i) => mkShard(i, g.lv)); this.build() },
    build() { this.clear(); this.meshes = G().shards.map(s => { const m = shardMesh(s); W.scene.add(m); return m }); this.layout(true) },
    clear() { (this.meshes || []).forEach(m => { W.scene.remove(m); m.geometry.dispose() }); this.meshes = [] },
    layout(snap) { const pile = this.meshes.filter(m => m.userData.s.where === 'pile'); let i = 0;
      this.meshes.forEach(m => { const s = m.userData.s; let p;
        if (s.where === 'pile') { const k = this.meshes.indexOf(m), c = k % 7, r = Math.floor(k / 7); p = new V3(-2.1 + c * .17, .775, .02 + r * .2) }
        else { const list = this.meshes.filter(q => q.userData.s.where === s.where), j = list.indexOf(m); p = s.where === 'kawa' ? new V3(-2.0 + j * .1, .79, .58) : new V3(-1.22 + j * .1, .79, .58) }
        m.userData.to = p; if (snap) m.position.copy(p) }) },
    pick(x, y) { const h = W.ray(x, y).intersectObjects(this.meshes)[0]; return h ? h.object : null },
    move(x, y) { const m = this.pick(x, y); this.hover = m; $('#cv').style.cursor = m ? 'pointer' : 'default' },
    down(x, y) { const m = this.pick(x, y); if (!m) return; const s = m.userData.s;
      if (s.where === 'pile') { const n = G().shards.filter(q => q.where === this.mode).length; if (n >= this.cap[this.mode]) { app.pop(this.mode === 'kawa' ? '皮鉄は5つまで' : '心鉄は3つまで', x, y, '#f1ece2', 18); SFX.dull(); return } s.where = this.mode; SFX.stone(); W.sparks(m.position, 5, [.8, .8, .85], .3) }
      else { s.where = 'pile'; SFX.pick() }
      this.layout(); this.calc(); this.panel() },
    key(c, d) { if (!d) return false; if (c === 'KeyQ') { this.mode = 'kawa'; this.panel(); return true } if (c === 'KeyW') { this.mode = 'shin'; this.panel(); return true } return false },
    calc() { const g = G(), k = g.shards.filter(s => s.where === 'kawa'), s = g.shards.filter(q => q.where === 'shin');
      if (!k.length) { g.ji = null; g.traits = []; app.est(); return }
      const uniq = []; [...k, ...s].map(q => q.trait).filter(Boolean).forEach(t => { if (!uniq.includes(t)) uniq.push(t) }); g.traits = uniq;
      const fx = key => uniq.reduce((p, t) => p + (t.fx[key] || 0), 0);
      const ck = avg(k.map(q => q.c)), ik = cl(avg(k.map(q => q.imp)) + fx('imp')), jk = cl(1 - Math.abs(ck - .71) * 2.4 - ik * .55);
      const cs = s.length ? avg(s.map(q => q.c)) : null, js = cs == null ? .3 : cl(1 - Math.abs(cs - .24) * 2.2 - avg(s.map(q => q.imp)) * .25);
      g.ji = cl(.74 + .42 * (.62 * jk + .38 * js) + (k.length - 2) * .015 + uniq.filter(t => !t.bad).length * .015, .6, 1.22);
      g.carbon = ck; g.imp = ik; g.shinC = cs; g.kawaN = k.length; g.shinN = s.length; g.mass = k.length + s.length * .7; g.hard = cl((ck - .5) / .35); g.tough = cs == null ? .2 : cl(1 - (cs - .1) / .4) * (s.length / 3 * .6 + .4); app.est() },
    panel() { const g = G(), k = g.shards.filter(s => s.where === 'kawa').length, s = g.shards.filter(q => q.where === 'shin').length;
      if (!g.mode) g.mode = app.P.mode || 'easy';
      app.side('選鋼 ― 水へし', '玉鋼を薄く打ち延ばし、水で冷やして割った欠片が作業台に並んでいる。<b>破面が白く細かいほど炭素が多い</b>。外側の<b>皮鉄</b>には炭素の多い欠片、芯の<b>心鉄</b>には黒く粘る欠片を選ぶ。<b>欠片が多いほど鋼の量が増え、長い刀を打てる</b>。光る欠片には特性が付いていて、完成品に受け継がれる。',
        `<div><p class="lbl">難易度</p><div class="row"><button id="mdE" class="${g.mode === 'easy' ? 'sel' : ''}">かんたん</button><button id="mdH" class="${g.mode === 'hard' ? 'sel' : ''}">本格</button></div><p class="log" style="font-size:12px">${g.mode === 'easy' ? '温度の数字や目安が出る。位は大業物まで。' : '色だけで判断。最上大業物・名物・妖刀、レアな働きは本格だけ。経験値1.5倍。'}</p></div>
        <div><p class="lbl">入れ先（<kbd>Q</kbd>皮鉄 / <kbd>W</kbd>心鉄）</p><div class="row"><button id="mK" class="${this.mode === 'kawa' ? 'sel' : ''}">皮鉄に入れる ${k}/5</button><button id="mS" class="${this.mode === 'shin' ? 'sel' : ''}">心鉄に入れる ${s}/3</button></div></div>
        ${g.ji != null ? app.meter('硬さ', g.hard, [.55, .8], Math.round(g.hard * 100)) + app.meter('粘り', g.tough, [.45, 1], Math.round(g.tough * 100)) + app.meter('不純物', g.imp, null, Math.round(g.imp * 100)) + app.meter('鋼の量', g.mass / 7.1, null, g.mass >= 5 ? '長刀可' : g.mass >= 3 ? '打刀可' : '短め') : ''}
        <div><p class="lbl">炭</p>${app.optHTML(SUMI, g.sumi, 'sumi')}</div>
        <div class="row"><button id="rr" ${g.rerolls < 1 ? 'disabled' : ''}>別の玉鋼を割る（残り${g.rerolls}）</button></div>
        <div class="row"><button class="go" id="nx" ${k >= 2 && s >= 1 && g.sumi ? '' : 'disabled'}>積み沸かしへ</button></div><p class="log">${k < 2 ? '皮鉄をあと' + (2 - k) + 'つ以上' : s < 1 ? '心鉄を1つ以上' : !g.sumi ? '炭を選ぼう' : '準備よし'}</p>`);
      $('#mdE').onclick = () => { g.mode = app.P.mode = 'easy'; app.saveP(); this.panel() }; $('#mdH').onclick = () => { g.mode = app.P.mode = 'hard'; app.saveP(); this.panel() };
      $('#mK').onclick = () => { this.mode = 'kawa'; this.panel() }; $('#mS').onclick = () => { this.mode = 'shin'; this.panel() };
      app.bindOpts('sumi', SUMI, v => { g.sumi = v; this.panel() });
      $('#rr').onclick = () => { if (g.rerolls < 1) return; g.rerolls--; this.deal(); SFX.thud(); W.shake = 8; this.calc(); this.panel() };
      $('#nx').onclick = () => app.go(1) },
    update(dt) { (this.meshes || []).forEach(m => { if (m.userData.to) m.position.lerp(m.userData.to, Math.min(1, dt * 10)); const h = this.hover === m; m.scale.setScalar(lerp(m.scale.x, h ? 1.18 : 1, dt * 10)); if (m.userData.s.trait && m.userData.s.trait.n === '星の欠片' && R() < .05) W.sparks(m.position, 1, [1, .85, .4], .1) }) },
    hud() { const m = this.hover; if (!m) return; const s = m.userData.s, g = G(), p = W.project(m.position), lines = [s.type === 'tama' ? '玉鋼の欠片' : '包丁鉄の欠片', lookC(s), lookI(s)];
      if (g.lv >= 3) lines.push('見立て：' + grade(s)); if (g.lv >= 7) lines.push(`炭素 ${(s.c * 1.5).toFixed(2)}%  不純物 ${Math.round(s.imp * 100)}`); if (s.trait) lines.push('特性：' + s.trait.n + '（' + s.trait.d + '）');
      const hx = app.hx, bw = 270, bh = lines.length * 20 + 14; let bx = p.x + 30, by = p.y - bh - 20; if (bx + bw > app.w - 8) bx = p.x - bw - 30; by = cl(by, 8, app.h - bh - 8);
      hx.fillStyle = 'rgba(14,11,9,.94)'; hx.strokeStyle = 'rgba(217,173,70,.5)'; hx.beginPath(); hx.roundRect ? hx.roundRect(bx, by, bw, bh, 7) : hx.rect(bx, by, bw, bh); hx.fill(); hx.stroke();
      lines.forEach((l, i) => app.label(l, bx + 10, by + 17 + i * 20, i ? 13 : 15, i === lines.length - 1 && s.trait ? (s.trait.bad ? '#e0937a' : '#f2c14e') : '#efe4d4', 'left', i ? 500 : 700)) }
  };

  /* ---------- 2. 積み沸かし ---------- */
  const ZONE = [.62, .77];
  const S1 = {
    enter() { W.tweenTo('forge'); const g = G(); this.stack = S0.meshes.filter(m => m.userData.s.where !== 'pile'); S0.meshes.filter(m => m.userData.s.where === 'pile').forEach(m => m.visible = false);
      this.stack.forEach((m, i) => { m.userData.to = new V3((i % 3 - 1) * .045, .62 + Math.floor(i / 3) * .028, -1.3 + (R() - .5) * .02); m.userData.heat = 0 });
      Object.assign(this, { T: .2, F: .15, weld: 0, burn: 0, time: 0, limit: 20, started: false, done: false, ly: null, hold: false, wt: 0 }); K.group.visible = false; W.lamp.intensity = 8;
      app.side('積み沸かし ― 火床', '欠片を積み、藁灰と泥水をかけて火床で沸かす。<b>作業場を上下にドラッグ</b>してふいごを押す（<kbd>Space</kbd>連打・ボタン長押しでも可）。鋼の色を左上の<b>沸き色</b>に合わせ続けると、欠片が一つに沸き付く。白く火花が散ったら焼けすぎ。',
        `<div class="row"><button class="go" id="fu" style="min-height:56px;font-size:17px">ふいごを押す（長押し）</button></div><p class="log" id="cue">ふいごを押すと始まる</p>`);
      const b = $('#fu'); b.onpointerdown = e => { e.preventDefault(); app.ac(); this.hold = true }; b.onpointerup = b.onpointerleave = b.onpointercancel = () => this.hold = false },
    pump(s) { if (this.done) return; this.F = cl(this.F + .17 * s * G().sumi.p, 0, 1.15); this.started = true; if (this.wt <= 0) { SFX.whoosh(.6 + s * .5); this.wt = .12 } },
    down(x, y) { this.ly = y }, move(x, y) { if (app.mouse.down && this.ly != null) { const d = Math.abs(y - this.ly); if (d > 6) { this.pump(Math.min(1.4, d / 55)); this.ly = y } } }, up() { this.ly = null },
    key(c, d) { if (d && (c === 'Space' || c === 'ArrowUp' || c === 'ArrowDown')) { this.pump(1); return true } return false },
    update(dt) { this.wt -= dt; if (this.hold) this.pump(dt * 5.5);
      this.F = Math.max(.08, this.F - dt * .3); this.T += (this.F * 1.02 - this.T) * dt * 1.5 + (R() - .5) * G().sumi.v * .5 * dt; this.T = cl(this.T);
      W.fire = this.F; SFX.fireLoop(this.F);
      this.stack.forEach(m => { m.position.lerp(m.userData.to, Math.min(1, dt * 4)); const [r, g, b] = heatRGB(this.T); m.material.emissive.setRGB(r / 255, g / 255, b / 255); m.material.emissiveIntensity = cl((this.T - .15) / .3) * (.4 + this.T * 1.1) });
      if (this.T > .86 && R() < .5) W.sparks(new V3(0, .64, -1.3), 3, [1, 1, .85], .9);
      if (!this.started || this.done) return; this.time += dt;
      if (this.T >= ZONE[0] && this.T <= ZONE[1]) this.weld += dt * .115; if (this.T > .86) this.burn += dt;
      const cue = this.T > .86 ? '焼けている！ふいごを止めろ' : this.T > ZONE[1] ? '白すぎる、少し落とせ' : this.T >= ZONE[0] ? '良い沸き色 ― このまま保て' : this.T > .45 ? 'まだ赤い' : '暗い。もっと火を'; const e = $('#cue'); if (e && e.textContent !== cue) e.textContent = cue;
      if (this.weld >= 1 || this.time >= this.limit) this.finish() },
    finish() { const g = G(); this.done = true; this.hold = false; const w = cl(this.weld); g.weldQ = cl(w * (1 - this.burn * .1)); g.imp = cl(g.imp + this.burn * .04); g.carbon -= this.burn * .015;
      SFX.thud(); W.shake = 10; const p = W.project(new V3(0, .62, -1.3)); if (w >= 1) { SFX.chime(); app.pop('沸き付いた！', p.x, p.y - 40, '#f2c14e', 32) } else app.pop('沸き不足…', p.x, p.y - 40, '#d8cfc2', 26);
      // 欠片を一つの塊に
      this.stack.forEach(m => m.visible = false); const vol = .2 * .034 * .02 * (g.mass / 4.5); const L = cl(vol / (.034 * .02), .12, .3);
      K.setShape(Object.assign(defaultShape(L), { w: Array(NS).fill(.034), th: Array(NS).fill(.02), m: 0 })); K.plain(0x6b6560, .6); lay('forge'); K.setHeatAll(this.T); g.vol = vol; app.est();
      app.side('積み沸かし ― 沸き付き', '', `<p class="big">沸かし ${Math.round(g.weldQ * 100)}点</p><p class="log">${w >= 1 ? '欠片が一つの塊になった。' : '沸き付きが甘い。ふくれ（膨れ傷）が出るかもしれない。'}${this.burn > .5 ? ' 焼けで炭素が少し抜けた。' : ''}</p>${app.next('鍛錬へ')}`); $('#nx').onclick = () => app.go(2) },
    hud() { app.swatch(16, 16, (ZONE[0] + ZONE[1]) / 2, '沸き色'); app.swatch(16, 46, this.T, 'いまの鋼'); if (app.easy()) app.gauge(16, 84, this.T, ZONE); app.bar(16, app.h - 26, Math.min(260, app.w * .4), this.weld, '#f2c14e', `沸き具合 ${Math.round(cl(this.weld) * 100)}%`);
      if (this.started && !this.done) app.label(`残り ${Math.max(0, this.limit - this.time).toFixed(1)}秒`, app.w * .58, 26, 15, '#efe4d4', 'right');
      if (!this.started) app.label('↕ 上下にドラッグしてふいごを押す', app.w * .3, app.h * .2, 18, '#f2c14e', 'center') },
    exit() { SFX.fireLoop(0) }
  };

  /* ---------- 3. 鍛錬 ---------- */
  const S2 = {
    enter() { W.tweenTo('anvil'); W.fire = .25; W.lamp.intensity = 16; const g = G(); Object.assign(this, { ph: 'pick', heat: 1, rg: null, wait: .6, fh: 0, fv: [], all: [], combo: 0, maxC: 0, anim: 0 }); g.folds = 0; g.layers = 1; this.move0 = null; lay('anvil'); K.setHeatAll(.8); this.pickPanel() },
    pickPanel() { const g = G(); app.side('鍛錬 ― 折り返し鍛錬', '鋼を打ち延ばし、切れ目を入れて折り返す。<b>折るたびに層は倍、不純物は抜ける</b>が、炭素も抜けていく。目安は12〜15回。何回で止めるかは自分次第。まず鍛え方を選ぶ（地鉄の肌模様が決まる）。',
      `<div><p class="lbl">鍛え方</p>${app.optHTML(KITAE, g.kitae, 'kt')}</div>${app.next('槌を振るう')}<p class="log" id="lg"></p>`);
      app.bindOpts('kt', KITAE, v => g.kitae = v); $('#nx').onclick = () => { if (!g.kitae) { $('#lg').textContent = '鍛え方を選ぼう'; return } this.ph = 'work'; this.workPanel() } },
    workPanel() { app.side('鍛錬 ― 槌を振るう', '鋼の上に出る<b>輪が重なった瞬間</b>に、その印をクリック／タップ（<kbd>Space</kbd>でも可）。「会心」が続くと連撃。鋼が暗い赤になったら<b>火床へ戻す</b>（<kbd>R</kbd>）。冷えたまま打つと割れの元。5回打つごとに<b>折り返す</b>（<kbd>F</kbd>）か、終えるかを決める。',
      `<div id="tm"></div><div class="row"><button id="rh">火床へ戻す（R）</button><button class="go" id="fd" disabled>折り返す（F）</button></div><div class="row"><button id="en" disabled>鍛錬を終える</button></div><p class="log" id="lg"></p>`);
      $('#rh').onclick = () => this.reheat(); $('#fd').onclick = () => this.fold(); $('#en').onclick = () => this.end(); this.meters() },
    meters() { const e = $('#tm'), g = G(); if (!e) return; const fz = this.ph === 'foldready';
      e.innerHTML = `<p class="big">${g.folds}回 ／ ${g.layers.toLocaleString()}層</p>` + app.meter('炭素', cl((g.carbon - .4) / .5), [.4, .72], (g.carbon * 1.5).toFixed(2) + '%') + app.meter('不純物', g.imp, null, Math.round(g.imp * 100)) + app.meter('今の折', this.fv.length ? avg(this.fv) : 0, null, this.fh + '/5');
      $('#fd') && ($('#fd').disabled = !fz); $('#en') && ($('#en').disabled = !(fz && g.folds >= 4)); const lg = $('#lg'); if (lg) lg.textContent = fz ? (g.folds >= 15 ? 'これ以上は炭素が抜けすぎる。終えどきだ' : g.folds >= 12 ? '良い頃合い。続けるか終えるか' : '折り返そう') : (g.folds < 4 ? 'あと' + (4 - g.folds) + '回は折り返したい' : '') },
    spawn() { const t = .1 + R() * .8; this.rg = app.ring(at(t, .5, 1), Math.max(.62, 1.08 - G().folds * .026), Math.max(18, Math.min(26, app.w * .025))) },
    hit(x, y, loc) { if (this.ph !== 'work' || !this.rg) return; const g = this.rg, G0 = G(); let j = app.judge(g);
      if (loc && g.sx != null && Math.hypot(x - g.sx, y - g.sy) > g.r0 * 2.6) j = ['空振り', .08, '#a39a8f'];
      let v = j[1]; if (this.heat < .3 && v > .1) { v *= .6; G0.coldHits++; G0.crackRisk += .035; app.pop('冷え打ち！', g.sx, g.sy - 56, '#e0937a', 20) }
      this.reg(v, j[0], j[2], g); this.rg = null; this.wait = .22 },
    reg(v, t, c, g) { this.fv.push(v); this.all.push(v); this.fh++; if (v >= 1) { this.combo++; this.maxC = Math.max(this.maxC, this.combo) } else if (v < .85) this.combo = 0;
      app.pop(t, g.sx, g.sy - 34, c, t === '会心' ? 34 : 26); if (v > .1) { swing(g.pos); strikeFx(g.pos, v, this.heat, this.combo >= 5) } else SFX.whoosh(.5);
      if (this.combo >= 5 && v >= 1) app.pop(`${this.combo} 連撃`, g.sx, g.sy - 72, '#f2c14e', 22); if (this.fh >= 5) { this.ph = 'foldready'; SFX.tick() } this.meters() },
    reheat() { if (this.ph !== 'work' && this.ph !== 'foldready') return; this.prev = this.ph; this.ph = 'reheat'; this.anim = 0; this.rg = null; G().carbon -= .004; SFX.whoosh(1.2); this.p0 = K.group.position.clone() },
    fold() { if (this.ph !== 'foldready') return; this.ph = 'folding'; this.anim = 0; this.thud = false },
    key(c, d) { if (!d) return false; if (c === 'Space' || c === 'Enter') { if (this.ph === 'work') this.hit(0, 0, false); return true } if (c === 'KeyR') { this.reheat(); return true } if (c === 'KeyF') { this.fold(); return true } return false },
    down(x, y) { if (this.ph === 'work') this.hit(x, y, true) },
    update(dt) { hammerUpdate(dt); if (this.ph === 'pick' || this.ph === 'done') return; const g = G();
      if (this.ph === 'work' || this.ph === 'foldready') this.heat = Math.max(0, this.heat - dt * .075);
      if (this.ph === 'work') { if (this.rg) { this.rg.t += dt; if (this.rg.t > this.rg.dur + .27) { const r = this.rg; this.rg = null; this.wait = .3; this.reg(0, '外した', '#d9542e', r) } } else { this.wait -= dt; if (this.wait <= 0) this.spawn() } }
      if (this.ph === 'reheat') { this.anim += dt / 1.3; const a = this.anim, f = Math.sin(Math.min(1, a) * Math.PI), fp = new V3(-K.shape.L / 2, .6, -1.3); K.group.position.lerpVectors(this.p0, fp, f); K.group.position.y += f * .15; if (a > .35 && a < .65) { this.heat = Math.min(1, this.heat + dt * 3); W.fire = .9 } else W.fire = .3; if (a >= 1) { K.group.position.copy(this.p0); this.heat = 1; this.ph = this.prev === 'foldready' ? 'foldready' : 'work'; this.wait = .4; this.meters() } }
      if (this.ph === 'folding') { this.anim += dt / .95; const a = this.anim, s = Math.sin(Math.min(1, a) * Math.PI); K.group.scale.set(1 - s * .45, 1, 1 + s * .9);
        if (a > .55 && !this.thud) { this.thud = true; SFX.thud(); W.shake = 12; W.sparks(at(.5, .5, 1), 30, [1, .6, .22], 1.1) }
        if (a >= 1) { K.group.scale.set(1, 1, 1); const q = avg(this.fv); g.folds++; g.layers *= 2; g.imp = cl(g.imp * (1 - .13 * q) - .004); g.carbon -= .0105 + (g.folds > 15 ? .022 : 0) + (this.heat < .3 ? .006 : 0); this.fv = []; this.fh = 0; this.heat = Math.max(.25, this.heat - .12); this.ph = 'work'; this.wait = .5; app.pop(`${g.folds}回目 ― ${g.layers.toLocaleString()}層`, app.w * .35, app.h * .18, '#efe4d4', 24); this.meters(); app.est() } }
      K.setHeatAll(.25 + this.heat * .42) },
    end() { const g = G(); if (g.folds < 4) return; g.tanQ = cl(avg(this.all) + Math.min(.06, this.maxC * .006)); g.maxCombo = this.maxC;
      let hada = g.kitae.hada; if (g.kitae.id === 'aya' && g.tanQ < .8) hada = '綾杉崩れ'; else if (g.kitae.id === 'ita') { if (g.tanQ >= .9) hada = '小板目肌'; else if (g.tanQ < .5) hada = '大板目肌' } g.hada = hada;
      SFX.chime(); app.est(); this.ph = 'done';
      app.side('鍛錬 ― 仕上がり', '', `<p class="big">鍛錬 ${Math.round(g.tanQ * 100)}点</p><p class="log">${g.folds}回折り返し、${g.layers.toLocaleString()}層。最大${this.maxC}連撃。肌は「${hada}」になりそうだ。${g.coldHits ? ` 冷え打ち${g.coldHits}回。` : ''}</p>${app.next('造込みへ')}`); $('#nx').onclick = () => app.go(3) },
    hud() { if (this.rg) app.drawRing(this.rg); const g = G(); app.label(`折り返し ${g.folds}回`, 16, 24, 17); app.label(`${g.layers.toLocaleString()} 層`, 16, 50, 26, '#f2c14e');
      if (this.combo >= 2) app.label(`${this.combo} 連撃`, app.w * .58, 28, 22, this.combo >= 5 ? '#f2c14e' : '#efe4d4', 'right', 800);
      if (this.ph === 'work' && this.heat < .3) app.label('冷えてきた ― 火床へ戻せ（R）', app.w * .32, app.h - 30, 16, '#e0937a', 'center');
      if (this.ph === 'foldready') app.label('折り返す（F）／終える', app.w * .32, app.h - 30, 17, '#f2c14e', 'center') },
    exit() { W.hammer.visible = false }
  };

  /* ---------- 4. 造込み（断面を立体で） ---------- */
  const S3 = {
    enter() { W.tweenTo('cross'); W.lamp.intensity = 16; this.grp = new THREE.Group(); this.grp.position.set(0, .6, 0); W.scene.add(this.grp); this.draw(); this.panel(); K.setHeatAll(.25) },
    exit() { W.scene.remove(this.grp) },
    draw() { while (this.grp.children.length) this.grp.remove(this.grp.children[0]);
      const id = (G().tsukuri || TSUKURI[0]).id, S = .09, mk = (pts, col, z0 = 0, d = .06) => { const sh = new THREE.Shape(); pts.forEach(([x, y], i) => i ? sh.lineTo(x * S, y * S) : sh.moveTo(x * S, y * S)); sh.closePath(); const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }), new THREE.MeshPhysicalMaterial({ color: col, metalness: .6, roughness: .45, clearcoat: .3 })); m.position.z = z0 - d / 2; this.grp.add(m) };
      const out = [[0, 1], [.22, .72], [.26, .15], [0, -1.05], [-.26, .15], [-.22, .72]];
      const KAWA = 0x8f979d, SHIN = 0x6a4a36, HA = 0xd8dee2, MUNE = 0x5c646a;
      if (id === 'maru') mk(out, KAWA);
      if (id === 'kobuse') { mk(out, KAWA, 0, .058); mk([[0, .85], [.11, .6], [.12, -.1], [0, -.4], [-.12, -.1], [-.11, .6]], SHIN, 0, .061) }
      if (id === 'sanmai') { mk([[0, 1], [.22, .72], [.26, .15], [.18, -.3], [-.18, -.3], [-.26, .15], [-.22, .72]], KAWA, 0, .058); mk([[.18, -.3], [0, -1.05], [-.18, -.3]], HA, 0, .06); mk([[0, .95], [.07, .7], [.07, -.3], [-.07, -.3], [-.07, .7]], SHIN, 0, .061) }
      if (id === 'shiho') { mk([[.2, .75], [.26, .15], [.18, -.3], [-.18, -.3], [-.26, .15], [-.2, .75]], KAWA, 0, .058); mk([[.18, -.3], [0, -1.05], [-.18, -.3]], HA, 0, .06); mk([[0, 1], [.22, .72], [.2, .75], [-.2, .75], [-.22, .72]], MUNE, 0, .06); mk([[0, .7], [.07, .6], [.07, -.25], [-.07, -.25], [-.07, .6]], SHIN, 0, .061) }
      this.grp.rotation.z = Math.PI },
    panel() { const g = G(); app.side('造込み ― 鋼を組む', '硬い皮鉄・刃鉄と柔らかい心鉄の組み方。<b>折れず、曲がらず、よく切れる</b>のバランスがここで決まる。浮かんでいるのは刀の断面。',
      `<div><p class="lbl">造込み</p>${app.optHTML(TSUKURI, g.tsukuri, 'ts', o => o.lv > g.lv ? `刀匠位${KANJI[o.lv - 1]}で解禁` : '')}</div>${app.next('火造りへ')}<p class="log" id="lg"></p>`);
      app.bindOpts('ts', TSUKURI, v => { g.tsukuri = v; this.draw() }); $('#nx').onclick = () => { if (!g.tsukuri) { $('#lg').textContent = '造込みを選ぼう'; return } SFX.thud(); app.go(4) } },
    update(dt) { this.grp.rotation.y += dt * .5 },
    hud() { app.label('刃', app.w * .3, app.h * .78, 14, '#a99684', 'center'); }
  };

  /* ---------- 5. 素延べ・火造り（自由に姿を造る） ---------- */
  const TOOLS = [{ id: 'nobe', n: '延ばす', d: '平を叩く。薄く・長くなる' }, { id: 'haba', n: '幅を詰める', d: '刃側を叩く。細く・少し厚く' }, { id: 'cut', n: '切り詰める', d: 'その位置から先を切り落とす' }];
  const S4 = {
    enter() { W.lamp.intensity = 16; const g = G();
      if (!this.ready) { } const vol = g.vol || 1.4e-4;
      const s = Object.assign(defaultShape(.2), { w: Array(NS).fill(.034), th: Array(NS).fill(.02), m: 0 }); s.L = vol / (.034 * .02); K.setShape(s); K.plain(0x6b6560, .6); lay('anvil');
      Object.assign(this, { tool: 'nobe', heat: new Float32Array(NS).fill(1), ch: null, ph: 'work', anim: 0, vol: s.L * avg(s.w.map((w, i) => w * s.th[i])), ghost: true, kiss: g.kiss || KISSAKI[1], fuku: g.fuku || 1.75, mune: g.mune || MUNE[0], soriB: g.soriB ?? .5, hits: 0, fL: s.L }); app.frame(1, 1.2); this.panel() },
    panel() { const g = G(); app.side('素延べ・火造り ― 姿を打ち出す', '刀の姿を<b>自分の槌で自由に造る</b>。叩きたい場所を<b>長押しして離す</b>と、長く押すほど強く打つ。薄く打てば鋼は伸び、刃側を打てば細くなる。鋼の量は変わらない。冷えた所は<b>火床へ</b>（<kbd>R</kbd>）。最後に切先を選んで鎬を立てる。',
      `<div><p class="lbl">槌の使い方（<kbd>1</kbd><kbd>2</kbd><kbd>3</kbd>）</p>${app.optHTML(TOOLS, TOOLS.find(t => t.id === this.tool), 'tl')}</div><div id="dims"></div>
      ${app.easy() ? '<div class="row"><button id="as">目安の形に寄せる（かんたん）</button></div>' : ''}<div class="row"><button id="rh">火床へ戻す（R）</button><button id="gh">${this.ghost ? '目安を隠す' : '目安を表示'}</button></div>
      <div><p class="lbl">切先</p>${app.optHTML(KISSAKI, this.kiss, 'ks')}</div><div><p class="lbl">ふくら（切先の丸み）：<b id="fkv"></b></p><input type="range" id="fk" min="110" max="360" value="${Math.round(this.fuku * 100)}"></div><div><p class="lbl">棟の形</p>${app.optHTML(MUNE, this.mune, 'mu')}</div>
      <div><p class="lbl">反りの仕込み：<b id="sbv"></b></p><input type="range" id="sb" min="0" max="100" value="${Math.round(this.soriB * 100)}"></div>
      ${app.next('鎬を立て、姿を仕上げる')}`);
      app.bindOpts('tl', TOOLS, v => this.tool = v.id); app.bindOpts('ks', KISSAKI, v => { this.kiss = v; if (v.fuku) { this.fuku = v.fuku; this.panel() } }); app.bindOpts('mu', MUNE, v => { this.mune = v });
      const fk = $('#fk'), fkv = () => $('#fkv').textContent = this.fuku < 1.5 ? '張る（丸い）' : this.fuku > 2.6 ? '枯れる（直線的）' : 'ふつう'; fk.oninput = () => { this.fuku = +fk.value / 100; fkv() }; fkv();
      if ($('#as')) $('#as').onclick = () => this.assist(); $('#rh').onclick = () => this.reheat(); $('#gh').onclick = () => { this.ghost = !this.ghost; this.panel() };
      const sb = $('#sb'), sbv = () => $('#sbv').textContent = this.soriB < .3 ? '浅め' : this.soriB > .7 ? '深め（太刀向き）' : 'ふつう'; sb.oninput = () => { this.soriB = +sb.value / 100; sbv() }; sbv();
      $('#nx').onclick = () => this.finish(); this.dims() },
    dims() { const e = $('#dims'); if (!e) return; const s = K.shape, d = describe(s, this.kiss, 0);
      e.innerHTML = `<p class="big" style="font-size:22px">${esc(d.name)}</p><p class="log">${esc(d.desc)}</p>` + app.meter('刃長', s.L / 1.0, [.6, .8], (s.L * 100).toFixed(1) + 'cm') + app.meter('元幅', s.w[0] / .045, [.62, .78], (s.w[0] * 100).toFixed(2) + 'cm') + app.meter('重ね', s.th[0] / .02, [.3, .42], (s.th[0] * 1000).toFixed(1) + 'mm') + app.meter('均整', this.score(), null, Math.round(this.score() * 100)) },
    score() { const s = K.shape, d2 = []; for (let i = 1; i < NS - 1; i++) { d2.push(Math.abs(s.w[i - 1] - 2 * s.w[i] + s.w[i + 1]) / .0015 + Math.abs(s.th[i - 1] - 2 * s.th[i] + s.th[i + 1]) / .0012) }
      const smooth = cl(1 - avg(d2)), ratio = avg(s.th) / avg(s.w), prop = cl(1 - Math.abs(ratio - .23) / .2), taper = s.w[0] >= s.w[NS - 1] ? 1 : .6, thin = cl(1 - Math.max(0, avg(s.th) - .009) / .012);
      return cl(.4 * smooth + .25 * prop + .15 * taper + .2 * thin) },
    assist() { const s = K.shape; for (let i = 0; i < NS; i++) { const t = i / (NS - 1); s.w[i] = lerp(s.w[i], lerp(.031, .022, t), .35); s.th[i] = lerp(s.th[i], lerp(.0074, .0052, t), .35) } s.L = cl(this.vol / avg(s.w.map((w, i) => w * s.th[i])), .12, 1.25); K.setShape(s); lay('anvil'); app.frame(); SFX.clank(.6, .6); W.sparks(at(.5, .5, 1), 30, [1, .6, .22], .9); this.dims() },
    power(t) { return .35 + Math.min(1, t / .7) * 1.15 },
    down(x, y) { if (this.ph !== 'work') return; const h = hitT(x, y); if (!h) return; this.ch = { t: h.t, p: h.p, c: 0, t0: performance.now(), x, y } },
    move(x, y) { if (this.ch) { const h = hitT(x, y); if (h) { this.ch.t = h.t; this.ch.p = h.p; this.ch.x = x; this.ch.y = y } } else { const h = hitT(x, y); this.hov = h; $('#cv').style.cursor = h ? 'crosshair' : 'default' } },
    up() { if (this.ch) { this.strike(this.ch.t, this.power((performance.now() - this.ch.t0) / 1000), this.ch.p); this.ch = null } },
    key(c, d) { if (!d) return false; if (c === 'KeyR') { this.reheat(); return true } const k = { Digit1: 'nobe', Digit2: 'haba', Digit3: 'cut' }[c]; if (k) { this.tool = k; this.panel(); return true } return false },
    strike(t0, p, wp) { const s = K.shape, g = G(), i0 = Math.round(t0 * (NS - 1)), h = this.heat[i0], eff = p * cl((h - .2) / .5);
      if (this.tool === 'cut') { if (t0 < .35) { app.pop('ここでは切れない', this.ch ? this.ch.x : app.w / 2, app.h / 2, '#efe4d4', 18); return } const keep = t0; const nw = [], nt = []; for (let i = 0; i < NS; i++) { const t = i / (NS - 1) * keep; nw.push(sample(s.w, t)); nt.push(sample(s.th, t)) } s.w = nw; s.th = nt; s.L *= keep; this.vol = s.L * avg(s.w.map((w, i) => w * s.th[i])); K.setShape(s); lay('anvil'); app.frame(); SFX.crack(); W.sparks(wp, 30, [1, .7, .3], 1); this.dims(); return }
      if (h < .25) { g.coldHits++; g.crackRisk += .02; app.pop('冷え打ち！', app.mouse.x, app.mouse.y - 40, '#e0937a', 18) }
      for (let i = 0; i < NS; i++) { const t = i / (NS - 1), gk = Math.exp(-Math.pow((t - t0) / .065, 2)); if (gk < .01) continue;
        if (this.tool === 'nobe') { s.th[i] = Math.max(.0042, s.th[i] - .0042 * eff * gk); s.w[i] = Math.min(.05, s.w[i] + .00022 * eff * gk) }
        else { s.w[i] = Math.max(.012, s.w[i] - .0022 * eff * gk); s.th[i] = Math.min(.03, s.th[i] + .00015 * eff * gk) }
        this.heat[i] = Math.max(0, this.heat[i] - .03 * gk) }
      s.L = cl(this.vol / avg(s.w.map((w, i) => w * s.th[i])), .12, 1.25); K.setShape(s); lay('anvil'); this.hits++; if (Math.abs(s.L - (this.fL || 0)) > .06) { this.fL = s.L; app.frame() }
      swing(wp); strikeFx(wp, .4 + p * .3, h, false); this.dims() },
    reheat() { if (this.ph !== 'work') return; this.ph = 'reheat'; this.anim = 0; G().carbon -= .003; SFX.whoosh(1.2) },
    update(dt) { hammerUpdate(dt); if (this.ch) this.ch.c = (performance.now() - this.ch.t0) / 1000;
      if (this.ph === 'work') for (let i = 0; i < NS; i++) this.heat[i] = Math.max(0, this.heat[i] - dt * .04);
      if (this.ph === 'reheat') { this.anim += dt; W.fire = .9; for (let i = 0; i < NS; i++) this.heat[i] = Math.min(1, this.heat[i] + dt * 1.8); if (this.anim > .9) { this.ph = 'work'; W.fire = .3 } }
      if (this.ph === 'forming') { this.anim = Math.min(1, this.anim + dt / 1.4); const s = K.shape; s.m = this.anim; s.kiss = this.kiss.k * this.anim; s.fuku = this.fuku; s.mune = this.mune.id; s.ikubi = this.kiss.wide ? 1 : 0; K.setShape(s); lay('anvil'); if (R() < .4) W.sparks(at(R(), .5, 1), 3, [1, .6, .25], .6); if (this.anim >= 1) this.done() }
      for (let i = 0; i < 128; i++) K.heat[i] = .2 + this.heat[Math.round(i / 127 * (NS - 1))] * .42; K.flushHeat() },
    finish() { if (this.ph !== 'work') return; this.ph = 'forming'; this.anim = 0; SFX.thud(); W.shake = 8 },
    done() { const g = G(); this.ph = 'done'; g.shapeQ = this.score(); g.kiss = this.kiss; g.fuku = this.fuku; g.mune = this.mune; g.soriB = this.soriB; g.shape = JSON.parse(JSON.stringify(K.shape)); SFX.chime(); app.est();
      const d = describe(K.shape, this.kiss, 0); app.side('火造り ― 姿が決まった', '', `<p class="big">${esc(d.name)}</p><p class="log">${esc(d.desc)}。均整 ${Math.round(g.shapeQ * 100)}点。反りは焼き入れで生まれる。</p>${app.next('土置きへ')}`); $('#nx').onclick = () => app.go(5) },
    hud() { const s = K.shape;
      if (this.ghost && this.ph === 'work') { const ref = { L: .71, w: [], th: [], sori: 0, kiss: .085, m: 1 }; for (let i = 0; i < NS; i++) { const t = i / (NS - 1); ref.w.push(lerp(.031, .022, t)); ref.th.push(.007) } const st = stations(ref, 40), hx = app.hx; K.group.updateMatrixWorld(); hx.save(); hx.setLineDash([6, 5]); hx.strokeStyle = 'rgba(242,193,78,.75)'; hx.lineWidth = 1.5; hx.beginPath();
        st.forEach((q, i) => { const p = W.project(K.group.localToWorld(new V3(q.p.x + q.n.x * q.w, q.p.y + q.n.y * q.w, .004))); i ? hx.lineTo(p.x, p.y) : hx.moveTo(p.x, p.y) }); hx.stroke(); hx.restore();
        const lp = W.project(K.group.localToWorld(new V3(ref.L, 0, .004))); app.label('打刀の目安', lp.x + 6, lp.y, 12, '#f2c14e') }
      const a = W.project(at(0, 1, 1)), b = W.project(at(1, 0, 1)); app.label(`刃長 ${(s.L * 100).toFixed(1)}cm`, (a.x + b.x) / 2, Math.max(a.y, b.y) + 40, 15, '#efe4d4', 'center');
      if (this.ch) { const p = (this.power(this.ch.c) - .35) / 1.15, hx = app.hx; hx.strokeStyle = p >= 1 ? '#f2c14e' : '#efe4d4'; hx.lineWidth = 4; hx.beginPath(); hx.arc(this.ch.x, this.ch.y - 36, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p); hx.stroke(); app.label(p >= 1 ? '全力' : '溜め', this.ch.x, this.ch.y - 36, 11, '#efe4d4', 'center') }
      const cold = this.heat.some(h => h < .25); if (cold && this.ph === 'work') app.label('冷えた所がある ― 火床へ戻せ（R）', app.w * .32, app.h - 28, 15, '#e0937a', 'center') },
    exit() { W.hammer.visible = false }
  };
  const sample = (a, t) => { const f = cl(t) * (a.length - 1), i = Math.floor(f), u = f - i; return lerp(a[i], a[Math.min(a.length - 1, i + 1)], u) };
  function describe(s, kiss, soriCm) {
    const L = s.L * 100, w = avg(s.w) * 100, th = s.th[0] * 1000, ratio = sample(s.w, .9) / s.w[0];
    const name = L < 30 ? '短刀' : L < 60 ? '脇差' : L >= 90 ? '大太刀' : (soriCm >= 2.2 && L >= 68) ? '太刀' : '打刀';
    const parts = [w > 3.2 ? '身幅広く' : w < 2.5 ? '細身' : '尋常な身幅', th > 8 ? '重ね厚く' : th < 6 ? '重ね薄く' : '重ね尋常', ratio < .62 ? '踏ん張りあり' : ratio > .86 ? '元先の幅差少なく' : '程よく先細り'];
    if (soriCm) parts.push(soriCm > 2.4 ? '反り深く' : soriCm < 1.2 ? '反り浅く' : '反り尋常');
    return { name, desc: parts.join('、') + (kiss ? '、' + kiss.n : ''), L, soriCm };
  }
  app.frame = (zoom = 1, dur = .8) => { const s = K.shape, d = Math.max(.45, s.L * 1.12 / (.71 * app.va())) * zoom, c = new V3(0, .46, .02); W.tweenPos(new V3(0, .46 + d * .9, d * .5), c, dur) };
  app.va = () => Math.max(.5, app.w * (1 - (W.pf || 0)) / app.h);
  app.frameShow = (dur = 1.2, cb) => { const s = K.shape, c = K.group.position.clone().add(new V3((s.L - .27) / 2, -.012, 0)), d = Math.max(.42, (s.L + .32) * 1.08 / (.688 * app.va())); W.tweenPos(new V3(c.x, c.y + .07, c.z + d), c, dur, cb ? () => cb(c) : null); return { c, d } };
  app.describe = describe; app.lay = lay; app.at = at; app.hitT = hitT; app.swing = swing; app.hammerUpdate = hammerUpdate;
  const S = [S0, S1, S2, S3, S4]; makeSteps2(app, S); return S;
}
