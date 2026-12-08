// ===== 進行・画面・保存 =====
import * as THREE from 'three';
import { R, cl, lerp, avg, esc, STEPS, RANKS, YOTO, rankOf, scoreOf, LV, KANJI, LVNAME, lvOf, DEX, DEXN, WORKS, KIZU } from './data.js';
import { SFX, ac, setMute } from './audio.js';
import { World, SPOT, CAM } from './world.js';
import { Katana, paintBlade, heatRGB, heatCss } from './blade.js';
import { makeSteps } from './steps.js';
import { GLOSS, GUIDES, wrapTerms } from './guide.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const KEY = 'tamahagane-3d-v1';
let P = { xp: 0, kura: [], dex: {}, mute: false, best: 0, lastMei: '', bright: 1 };
try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && typeof s === 'object') P = Object.assign(P, s) } catch (e) { }
const saveP = () => { try { localStorage.setItem(KEY, JSON.stringify(P)) } catch (e) { try { P.kura.forEach((k, i) => { if (i < P.kura.length - 12) delete k.thumb }); localStorage.setItem(KEY, JSON.stringify(P)) } catch (_) { } } };
setMute(P.mute);

const cv = $('#cv'), hud = $('#hud'), hx = hud.getContext('2d');
let W;
try { W = new World(cv) } catch (e) { $('#load').textContent = 'この端末では3D表示（WebGL）が使えません。'; throw e }
const K = new Katana(W.env); W.scene.add(K.group); W.setBright(P.bright ?? 1); W.setQuality(P.hq ?? true);
const app = { THREE, W, K, P, G: null, hx, w: 800, h: 500, mouse: { x: 0, y: 0, down: false }, scene: null, stage: 0, saveP, SFX, ac, $, $$ };

function fit() { const r = cv.getBoundingClientRect(); if (!r.width) return; const d = Math.min(2, window.devicePixelRatio || 1); W.setPanel(window.innerWidth > 980 ? (Math.min(370, r.width * .38) + 28) / r.width : 0); W.resize(r.width, r.height); hud.width = Math.round(r.width * d); hud.height = Math.round(r.height * d); hx.setTransform(d, 0, 0, d, 0, 0); app.w = r.width; app.h = r.height }
new ResizeObserver(fit).observe(cv);

/* ---- 画面の上に描くもの ---- */
const POP = [];
app.pop = (t, x, y, c = '#fff', s = 28) => POP.push({ t, x, y, c, s, l: 0 });
app.label = (t, x, y, size = 15, col = '#efe4d4', align = 'left', w = 700) => { hx.save(); hx.font = `${w} ${size}px "Shippori Mincho",serif`; hx.textAlign = align; hx.textBaseline = 'middle'; hx.lineWidth = 4; hx.strokeStyle = 'rgba(0,0,0,.55)'; hx.strokeText(t, x, y); hx.fillStyle = col; hx.fillText(t, x, y); hx.restore() };
app.swatch = (x, y, t, txt) => { hx.fillStyle = heatCss(t); hx.fillRect(x, y, 42, 24); hx.strokeStyle = 'rgba(255,255,255,.4)'; hx.strokeRect(x, y, 42, 24); app.label(txt, x + 50, y + 12, 14) };
app.gauge = (x, y, T, zone) => { const w = 200; hx.fillStyle = 'rgba(0,0,0,.5)'; hx.fillRect(x - 4, y - 4, w + 8, 34); const g = hx.createLinearGradient(x, 0, x + w, 0); for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, heatCss(i / 6)); hx.fillStyle = g; hx.fillRect(x, y, w, 10); hx.strokeStyle = '#fff'; hx.lineWidth = 2; hx.strokeRect(x + w * zone[0], y - 2, w * (zone[1] - zone[0]), 14); hx.fillStyle = '#fff'; hx.fillRect(x + w * cl(T) - 1.5, y - 4, 3, 18); app.label(`${Math.round(600 + T * 800)}℃　目標 ${Math.round(600 + zone[0] * 800)}〜${Math.round(600 + zone[1] * 800)}℃`, x, y + 22, 12) };
app.bar = (x, y, w, v, col = '#d9ad46', txt = '') => { hx.fillStyle = 'rgba(255,255,255,.1)'; hx.fillRect(x, y, w, 8); hx.fillStyle = col; hx.fillRect(x, y, w * cl(v), 8); if (txt) app.label(txt, x, y - 11, 13) };
app.JUDGE = [['会心', 1, '#f2c14e', .055], ['良', .85, '#a8d98f', .11], ['可', .6, '#f1ece2', .18], ['惜', .28, '#a39a8f', .27]];
app.ring = (pos, dur, r0 = 22) => ({ pos, t: 0, dur, r0 });
app.easy = () => app.G && app.G.mode === 'easy';
app.judge = g => { const m = app.easy() ? 1.6 : 1; if (g.t < g.dur - .27 * m) return ['早い', .2, '#a39a8f']; const d = Math.abs(g.t - g.dur); for (const j of app.JUDGE) if (d <= j[3] * m) return j; return ['惜', .28, '#a39a8f'] };
app.drawRing = (g) => { const s = W.project(g.pos), p = cl(g.t / g.dur), rr = g.r0 * (1 + Math.max(0, 1 - p) * 2.3); g.sx = s.x; g.sy = s.y; hx.save(); hx.fillStyle = 'rgba(255,236,200,.12)'; hx.beginPath(); hx.arc(s.x, s.y, g.r0, 0, 7); hx.fill(); hx.lineWidth = 3; hx.strokeStyle = 'rgba(255,236,200,.95)'; hx.beginPath(); hx.arc(s.x, s.y, g.r0, 0, 7); hx.stroke(); hx.lineWidth = 2.5; hx.strokeStyle = p > .9 ? '#f2c14e' : 'rgba(255,236,200,.55)'; hx.beginPath(); hx.arc(s.x, s.y, rr, 0, 7); hx.stroke(); hx.fillStyle = '#fff'; hx.beginPath(); hx.arc(s.x, s.y, 3, 0, 7); hx.fill(); hx.restore() };
function drawPops(dt) { for (let i = POP.length - 1; i >= 0; i--) { const p = POP[i]; p.l += dt; if (p.l > 1.05) { POP.splice(i, 1); continue } const a = cl(1.2 - p.l), k = p.l < .1 ? .7 + p.l * 4 : 1; hx.save(); hx.globalAlpha = a; hx.font = `800 ${p.s * k}px "Shippori Mincho",serif`; hx.textAlign = 'center'; hx.textBaseline = 'middle'; hx.lineWidth = 5; hx.strokeStyle = 'rgba(0,0,0,.7)'; hx.strokeText(p.t, p.x, p.y - p.l * 34); hx.fillStyle = p.c; hx.fillText(p.t, p.x, p.y - p.l * 34); hx.restore() } }

/* ---- 操作盤 ---- */
app.side = (t, h, body) => { $('#sT').textContent = t; $('#sH').innerHTML = wrapTerms(h); $('#ctrl').innerHTML = body };
app.optHTML = (list, sel, key, lock) => `<div class="opts">${list.map((o, i) => { const lk = lock && lock(o); return `<button data-${key}="${i}" class="${sel === o ? 'sel' : ''}" ${lk ? 'disabled' : ''}>${esc(o.n)}<small>${esc(lk || o.d || '')}</small></button>` }).join('')}</div>`;
app.bindOpts = (key, list, cb) => $$(`[data-${key}]`).forEach(b => b.onclick = () => { SFX.pick(); cb(list[+b.dataset[key]], +b.dataset[key]); $$(`[data-${key}]`).forEach(x => x.classList.toggle('sel', x === b)) });
app.swHTML = (list, sel, key) => `<div class="sw">${list.map((o, i) => `<button data-${key}="${i}" class="${sel === i ? 'sel' : ''}"><i style="background:${o[1]}"></i>${esc(o[0])}</button>`).join('')}</div>`;
app.meter = (lbl, v, band, txt) => `<div class="meter"><span>${lbl}</span><span class="bar">${band ? `<em style="left:${band[0] * 100}%;width:${(band[1] - band[0]) * 100}%"></em>` : ''}<i style="width:${cl(v) * 100}%"></i></span><span>${txt}</span></div>`;
app.next = (txt, id = 'nx') => `<div class="row"><button class="go" id="${id}">${txt}</button></div>`;
app.rail = () => { $('#rail').innerHTML = STEPS.map((s, i) => `<span class="${i === app.stage ? 'on' : i < app.stage ? 'done' : ''}">${i + 1} ${s}</span>`).join(''); const on = $('#rail .on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' }) };
const QW = [['weldQ', .1, '沸かし'], ['tanQ', .26, '鍛錬'], ['shapeQ', .14, '火造り'], ['quenchQ', .24, '焼き入れ'], ['polishQ', .26, '研ぎ']];
app.quality = (fill = .65) => { let s = 0, k = 0; for (const [key, w] of QW) { const v = app.G[key]; s += w * (v == null ? fill : v); if (v != null) k += w } return { Q: s, known: k } };
app.est = () => { const el = $('#est'), G = app.G; if (!G || G.ji == null) { el.innerHTML = `<div class="h"><span>完成の見込み</span><b>―</b></div><p class="log">欠片を選ぶと地力（素材の上限）が出る。</p>`; return }
  const { Q, known } = app.quality(), c = scoreOf(Q, G.ji), sp = (1 - known) * 14 + 4, lo = rankOf(c - sp)[1], hi = rankOf(c + sp)[1];
  const done = QW.filter(q => G[q[0]] != null).map(q => `${q[2]} ${Math.round(G[q[0]] * 100)}`).join('・');
  el.innerHTML = `<div class="h"><span>地力（素材の上限）</span><b>×${G.ji.toFixed(2)}</b></div><div class="h"><span>工程の出来</span><b>${known ? Math.round(app.quality(0).Q / known * 100) + '%' : '―'}</b></div>${done ? `<p class="log" style="font-size:12px">${done}</p>` : ''}<div class="h"><span>予想の位</span><b>${lo === hi ? lo : lo + ' 〜 ' + hi}</b></div>${G.traits && G.traits.length ? `<div class="chips">${G.traits.map(t => `<span class="${t.bad ? 'bad' : ''}" title="${esc(t.d)}">${esc(t.n)}</span>`).join('')}</div>` : ''}` };

/* ---- 進行 ---- */
const SC = makeSteps(app);
app.newRun = () => { app.G = { lv: lvOf(P.xp), seed: Math.floor(R() * 2147483646) + 1, shards: null, sumi: null, ji: null, traits: [], coldHits: 0, crackRisk: 0, hike: [] }; POP.length = 0 };
/* ---- ガイド ---- */
P.tut = P.tut || {};
app.gd = null;
app.showGuide = (i, force) => { const list = GUIDES[i]; if (!list || (!force && P.tut[i])) { app.gd = null; $('#guide').hidden = true; return } app.gd = { i, list, k: 0 }; renderGuide() };
function renderGuide() { const g = app.gd; if (!g) { $('#guide').hidden = true; return } $('#guide').hidden = false; $('#gT').textContent = g.list[g.k].t; $('#gC').textContent = `${g.k + 1} / ${g.list.length}`; $('#gN').textContent = g.k < g.list.length - 1 ? '次へ' : 'わかった' }
$('#gN').onclick = () => { const g = app.gd; if (!g) return; if (g.k < g.list.length - 1) { g.k++; renderGuide() } else { P.tut[g.i] = 1; saveP(); app.gd = null; renderGuide() } };
$('#gX').onclick = () => { if (app.gd) { P.tut[app.gd.i] = 1; saveP() } app.gd = null; renderGuide() };
$('#help').onclick = () => { if (app.stage >= 0) app.showGuide(app.stage, true) };
function drawGuide() { const g = app.gd; if (!g) return; const f = g.list[g.k].at; let v = null; try { v = f && f(app) } catch (e) { } if (!v) return; const p = W.project(v); if (p.z > 1) return; const card = $('#guide').getBoundingClientRect(), cr = cv.getBoundingClientRect(), sx = card.left - cr.left + card.width / 2, sy = card.top - cr.top; const pulse = 14 + Math.sin(performance.now() / 180) * 4;
  hx.save(); hx.strokeStyle = '#f2c14e'; hx.lineWidth = 3; hx.setLineDash([8, 6]); hx.beginPath(); hx.moveTo(sx, sy); hx.lineTo(p.x, p.y + pulse + 4); hx.stroke(); hx.setLineDash([]); hx.beginPath(); hx.arc(p.x, p.y, pulse, 0, 7); hx.stroke(); hx.restore() }
/* ---- 用語の吹き出し ---- */
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('.term'); const tip = $('#tip'); if (!t) { if (!e.target.closest('#tip')) tip.hidden = true; return } const r = t.getBoundingClientRect(); tip.innerHTML = `<b>${esc(t.dataset.term)}</b> ${esc(GLOSS[t.dataset.term] || '')}`; tip.hidden = false; tip.style.left = Math.min(window.innerWidth - 290, Math.max(8, r.left)) + 'px'; tip.style.top = (r.bottom + window.scrollY + 6) + 'px' });
app.go = i => { if (app.scene && app.scene.exit) app.scene.exit(); app.stage = i; app.scene = SC[i]; POP.length = 0; W.orbit(false); app.rail(); app.scene.enter(); app.est(); app.showGuide(i); $('#stamp').className = 'stamp'; if (window.innerWidth <= 980 && i > 0) $('#stage').scrollIntoView({ behavior: 'smooth', block: 'start' }) };
app.view = sw => { app.gd = null; $('#guide').hidden = true; if (app.scene && app.scene.exit) app.scene.exit(); app.scene = SC.view; app.stage = -1; app.rail(); SC.view.enter(sw); $('#stage').scrollIntoView({ behavior: 'smooth', block: 'start' }) };
app.header = () => { const lv = lvOf(P.xp), nx = LV[lv] ?? null, cur = LV[lv - 1]; $('#lvName').textContent = `刀匠位 ${KANJI[lv - 1]}　${LVNAME[lv - 1]}`; $('#xpBar').style.width = (nx ? cl((P.xp - cur) / (nx - cur)) * 100 : 100) + '%'; $('#xpTxt').textContent = nx ? `次の位まで ${nx - P.xp}` : '最高位'; $('#cnt').textContent = P.kura.length; $('#best').textContent = P.best ? P.best + '点' : '―'; $('#mute').textContent = P.mute ? '音：なし' : '音：あり' };
app.renderKura = () => { const el = $('#kura'); if (!P.kura.length) { el.innerHTML = '<p class="empty">まだ一振りもない。炉に火を入れよう。</p>'; return }
  el.innerHTML = P.kura.slice().reverse().map(r => `<button class="k" data-id="${r.id}">${r.thumb ? `<img src="${r.thumb}" alt="">` : '<div style="aspect-ratio:3/1"></div>'}<b style="color:${r.rankCol}">${esc(r.rank)}『${esc(r.go)}』</b><small>${esc(r.sugata)}・${esc(r.hamon)}・${esc(r.hada)}　${r.score}点</small><small>刃長${r.nagasa}cm・反り${r.soriCm}cm　銘 ${esc(r.mei)}</small></button>`).join('');
  $$('#kura .k').forEach(b => b.onclick = () => { const r = P.kura.find(x => x.id == b.dataset.id); app.showSheet(r); app.view(r) }) };
app.renderDex = () => { let f = 0, t = 0; $('#dex').innerHTML = Object.entries(DEX).map(([k, list]) => { const got = P.dex[k] || {}; t += list.length; const n = list.filter(x => got[x]).length; f += n; return `<div><h3>${DEXN[k]}　<small style="color:var(--mut);font-family:'Noto Sans JP';font-size:12px">${n}/${list.length}</small></h3><div class="chips">${list.map(x => got[x] ? `<span title="${got[x]}回">${esc(x)}</span>` : '<span class="no">？？？</span>').join('')}</div></div>` }).join('') + `<div><h3>用語集</h3><dl>${Object.entries(GLOSS).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div><p class="log">姿は刃長・反り・身幅・切先の組み合わせで無数。刃文は自分で土を置いた形そのもの。</p>`; $('#dexCount').textContent = `図鑑 ${f}/${t}` };
app.showSheet = r => { if (!r) return; const el = $('#sheet'); el.classList.add('show'); const q = r.q || {};
  el.innerHTML = `${r.thumb ? `<img src="${r.thumb}" alt="押形">` : ''}<div class="res"><div><p style="margin:0;color:var(--mut)">${esc(r.date || '')}　銘「${esc(r.mei)}」</p><p class="rank" style="color:${r.rankCol}">${esc(r.rank)}</p><p class="min" style="font-size:21px;margin:0 0 10px">号『${esc(r.go)}』　総合 ${r.score}</p>
  ${[['切れ味', r.kire], ['強靭さ', r.kyo], ['美しさ', r.bi]].map(([l, v]) => `<div class="stat"><span>${l}</span><i><b style="width:${v}%"></b></i><span>${v}</span></div>`).join('')}
  <div class="chips" style="margin-top:12px">${r.works.map(w => `<span>${esc(w)}</span>`).join('')}${r.kizu.map(k => `<span class="bad">${esc(k)}</span>`).join('')}</div></div>
  <dl><dt>姿</dt><dd>${esc(r.sugataDesc)}</dd><dt>寸法</dt><dd>刃長 ${r.nagasa}cm・反り ${r.soriCm}cm・元幅 ${r.motohaba}cm・重ね ${r.kasane}mm</dd><dt>造込み</dt><dd>${esc(r.tsukuri)}</dd><dt>地鉄</dt><dd>${esc(r.hada)}（${r.folds}回折り返し・${(r.layers || 0).toLocaleString()}層）</dd><dt>刃文</dt><dd>${esc(r.hamon)}、${esc(r.deki)}${r.ashi ? '、足入る' : ''}</dd><dt>素材</dt><dd>皮鉄${r.kawaN}片・心鉄${r.shinN}片・${esc(r.sumi)}・地力×${r.ji}${r.traits.length ? '<br>' + r.traits.map(esc).join('・') : ''}</dd><dt>焼き入れ</dt><dd>${esc(r.water)}</dd>
  <dt>工程点</dt><dd>沸かし${Math.round((q.weld || 0) * 100)}・鍛錬${Math.round((q.tan || 0) * 100)}・火造り${Math.round((q.shape || 0) * 100)}・焼き入れ${Math.round((q.quench || 0) * 100)}・研ぎ${Math.round((q.polish || 0) * 100)}</dd>
  ${r.works.length ? `<dt>働き</dt><dd>${r.works.map(w => esc(w + '：' + ((WORKS.find(x => x.n === w) || {}).d || ''))).join('<br>')}</dd>` : ''}${r.kizu.length ? `<dt>傷</dt><dd>${r.kizu.map(k => esc(k + '：' + ((Object.values(KIZU).find(x => x.n === k) || {}).d || ''))).join('<br>')}</dd>` : ''}</dl></div>` };

/* ---- 入力 ---- */
const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] };
cv.addEventListener('pointerdown', e => { ac(); cv.focus({ preventScroll: true }); const [x, y] = pos(e); Object.assign(app.mouse, { x, y, down: true }); try { cv.setPointerCapture(e.pointerId) } catch (_) { } app.scene && app.scene.down && app.scene.down(x, y, e) });
cv.addEventListener('pointermove', e => { const [x, y] = pos(e); app.mouse.x = x; app.mouse.y = y; app.scene && app.scene.move && app.scene.move(x, y, e) });
const up = e => { if (!app.mouse.down) return; app.mouse.down = false; const [x, y] = pos(e); app.scene && app.scene.up && app.scene.up(x, y, e) };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
document.addEventListener('keydown', e => { if (/INPUT|TEXTAREA/.test(e.target.tagName)) return; if (e.repeat && !/Arrow/.test(e.code)) return; if (app.scene && app.scene.key && app.scene.key(e.code, true)) { e.preventDefault(); ac() } });
document.addEventListener('keyup', e => { if (/INPUT|TEXTAREA/.test(e.target.tagName)) return; if (app.scene && app.scene.key && app.scene.key(e.code, false)) e.preventDefault() });
$('#tabK').onclick = () => { $('#kura').hidden = false; $('#dex').hidden = true; $('#tabK').classList.add('sel'); $('#tabD').classList.remove('sel') };
$('#tabD').onclick = () => { $('#kura').hidden = true; $('#dex').hidden = false; $('#tabD').classList.add('sel'); $('#tabK').classList.remove('sel') };
const BN = ['暗め', 'ふつう', '明るい']; $('#bright').textContent = '明るさ：' + BN[P.bright ?? 1]; $('#bright').onclick = () => { P.bright = ((P.bright ?? 1) + 1) % 3; W.setBright(P.bright); $('#bright').textContent = '明るさ：' + BN[P.bright]; saveP() };
$('#hq').textContent = '画質：' + ((P.hq ?? true) ? '高' : '軽'); $('#hq').onclick = () => { P.hq = !(P.hq ?? true); W.setQuality(P.hq); $('#hq').textContent = '画質：' + (P.hq ? '高' : '軽'); saveP(); fit() };
$('#pmX').onclick = () => $('#photoM').hidden = true;
$('#mute').onclick = () => { P.mute = !P.mute; setMute(P.mute); saveP(); app.header(); if (!P.mute) SFX.pick() };
let arm = 0; $('#restart').onclick = () => { if (app.stage === 0 || Date.now() - arm < 3000) { arm = 0; $('#restart').textContent = '最初から打つ'; app.newRun(); app.go(0) } else { arm = Date.now(); $('#restart').textContent = 'もう一度押すとやり直し'; setTimeout(() => $('#restart').textContent = '最初から打つ', 3000) } };

/* ---- ループ ---- */
let last = performance.now();
function loop(t) { const dt = Math.min(.05, (t - last) / 1000); last = t;
  try { if (app.scene && app.scene.update) app.scene.update(dt); W.update(dt); hx.clearRect(0, 0, app.w, app.h); if (app.scene && app.scene.hud) app.scene.hud(hx); drawGuide(); drawPops(dt) } catch (err) { console.error(err) }
  requestAnimationFrame(loop) }
fit(); app.newRun(); app.header(); app.renderKura(); app.renderDex(); app.go(0); $('#load').remove(); requestAnimationFrame(loop);
window.TAMA = app;
