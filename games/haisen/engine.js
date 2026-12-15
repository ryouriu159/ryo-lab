/* ===== 共通ユーティリティ ===== */
var G = 10;
function snap(v){ return Math.round(v / G) * G; }
function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]; }); }
function rotPt(x, y, r){ r = ((r % 4) + 4) % 4; return r === 0 ? [x, y] : r === 1 ? [-y, x] : r === 2 ? [-x, -y] : [y, -x]; }
function clamp(v, a, b){ return v < a ? a : v > b ? b : v; }
var SI = [[1e9,"G"],[1e6,"M"],[1e3,"k"],[1,""],[1e-3,"m"],[1e-6,"µ"],[1e-9,"n"],[1e-12,"p"]];
function fmtVal(v, unit){
  if (v === 0) return "0" + unit;
  var a = Math.abs(v);
  for (var i = 0; i < SI.length; i++){
    if (a >= SI[i][0] * 0.9995){ var n = v / SI[i][0]; var s = (Math.abs(n) >= 100 ? n.toFixed(0) : Math.abs(n) >= 10 ? (+n.toFixed(1)).toString() : (+n.toFixed(2)).toString()); return s + SI[i][1] + unit; }
  }
  return v.toExponential(1) + unit;
}
function parseVal(s){
  if (typeof s === "number") return s;
  s = String(s).trim().replace(/[ΩFVAvaΩ]/g, "").replace(/u/g, "µ");
  var m = s.match(/^([0-9]*\.?[0-9]+)\s*([GMkmµnp]?)$/);
  if (!m){ var m2 = s.match(/^([0-9]+)([GMkmµnp])([0-9]+)$/); if (m2) m = [0, m2[1] + "." + m2[3], m2[2]]; else return NaN; }
  var mul = { "G":1e9, "M":1e6, "k":1e3, "":1, "m":1e-3, "µ":1e-6, "n":1e-9, "p":1e-12 }[m[2]];
  return parseFloat(m[1]) * mul;
}
function fmtV(v){ return (Math.abs(v) < 0.005 ? "0.00" : v.toFixed(2)) + " V"; }
function fmtI(a){ var m = Math.abs(a) * 1000; if (m < 0.01) return "0 mA"; if (m < 1) return (a*1000).toFixed(2) + " mA"; if (m < 1000) return (a*1000).toFixed(1) + " mA"; return a.toFixed(2) + " A"; }

/* 抵抗カラーコード */
var BAND = ["#1b1b1b","#7a4a24","#d1322b","#ec7a1c","#f2cc1f","#2c8f3a","#2a5bd1","#7f3fbf","#8a8a8a","#f4f4f4"];
function resBands(r){
  if (!(r > 0)) return [BAND[0], BAND[0], BAND[0]];
  var e = Math.floor(Math.log10(r)) - 1; var d = Math.round(r / Math.pow(10, e));
  if (d >= 100){ d = Math.round(d / 10); e++; }
  var d1 = Math.floor(d / 10), d2 = d % 10;
  var mul = e < 0 ? (e === -1 ? "#c9a227" : "#c0c0c0") : (BAND[e] || BAND[9]);
  return [BAND[d1], BAND[d2], mul];
}

/* ===== ラズパイ ピン定義（物理ピン → 名前・BCM） ===== */
var PI_PINS = {1:"3V3",2:"5V",3:"GPIO2",4:"5V",5:"GPIO3",6:"GND",7:"GPIO4",8:"GPIO14",9:"GND",10:"GPIO15",11:"GPIO17",12:"GPIO18",13:"GPIO27",14:"GND",15:"GPIO22",16:"GPIO23",17:"3V3",18:"GPIO24",19:"GPIO10",20:"GND",21:"GPIO9",22:"GPIO25",23:"GPIO11",24:"GPIO8",25:"GND",26:"GPIO7",27:"GPIO0",28:"GPIO1",29:"GPIO5",30:"GND",31:"GPIO6",32:"GPIO12",33:"GPIO13",34:"GND",35:"GPIO19",36:"GPIO16",37:"GPIO26",38:"GPIO20",39:"GND",40:"GPIO21"};
var PI_ALT = {2:"SDA",3:"SCL",14:"TXD",15:"RXD",10:"MOSI",9:"MISO",11:"SCLK",8:"CE0",7:"CE1",0:"ID_SD",1:"ID_SC",18:"PWM0",12:"PWM0",13:"PWM1",19:"PWM1"};
var BCM_TO_PHYS = {}, PHYS_TO_BCM = {};
Object.keys(PI_PINS).forEach(function(k){ var m = PI_PINS[k].match(/^GPIO(\d+)$/); if (m){ BCM_TO_PHYS[+m[1]] = +k; PHYS_TO_BCM[+k] = +m[1]; } });

var LED_COLORS = {
  red:    { name:"赤", vf:1.9, body:"#e2271f", glow:"#ff4a3a" },
  orange: { name:"橙", vf:2.0, body:"#f07a12", glow:"#ff9a2e" },
  yellow: { name:"黄", vf:2.0, body:"#f1c816", glow:"#ffe347" },
  green:  { name:"緑", vf:2.1, body:"#2ea043", glow:"#5cff6f" },
  blue:   { name:"青", vf:3.0, body:"#2a6be0", glow:"#4d9bff" },
  white:  { name:"白", vf:3.0, body:"#e8eef2", glow:"#ffffff" }
};
var WIRE_COLORS = [["#2e6fd6","青"],["#d6322e","赤"],["#222222","黒"],["#f1c21b","黄"],["#2e9e48","緑"],["#f2f2f2","白"],["#ef7d1a","橙"],["#8a5cc7","紫"]];

/* ===== ブレッドボードのレイアウト ===== */
var BB_ROWS = [["TP",0,"＋ライン（上）"],["TN",10,"－ライン（上）"],["a",30],["b",40],["c",50],["d",60],["e",70],["f",100],["g",110],["h",120],["i",130],["j",140],["BN",160,"－ライン（下）"],["BP",170,"＋ライン（下）"]];
var _bbCache = {};
var SRH_LBL = { a:"J", b:"I", c:"H", d:"G", e:"F", f:"E", g:"D", h:"C", i:"B", j:"A" };
function bbLayout(size, lab){
  var ck = size + "|" + (lab || "std");
  if (_bbCache[ck]) return _bbCache[ck];
  var LB = function(l){ return lab === "srh" ? SRH_LBL[l] : l; };
  var cols = size === "full" ? 63 : 30, holes = [];
  BB_ROWS.forEach(function(r){
    var rail = r[0].length === 2;
    for (var c = 0; c < cols; c++){
      if (rail && c % 6 === 5) continue;
      var bus = rail ? r[0] : ((r[1] < 90 ? "U" : "L") + c);
      holes.push({ id: r[0] + (c + 1), x: c * G, y: r[1], bus: bus, name: rail ? (r[2] + " " + (c + 1) + "列") : (lab === "srh" ? (c + 1) + "行" + LB(r[0]) + "列" : r[0] + (c + 1)) });
    }
  });
  var w = (cols - 1) * G;
  var s = [];
  s.push('<rect x="-16" y="-16" width="' + (w + 32) + '" height="203" rx="5" fill="#ecebe6" stroke="#c9c7bf"/>');
  s.push('<rect x="-16" y="81" width="' + (w + 32) + '" height="8" fill="#d8d6ce"/>');
  s.push('<rect x="-16" y="-16" width="' + (w + 32) + '" height="36" rx="5" fill="#e4e3dd"/>');
  s.push('<rect x="-16" y="151" width="' + (w + 32) + '" height="36" rx="5" fill="#e4e3dd"/>');
  s.push('<line x1="-8" y1="-7" x2="' + (w + 8) + '" y2="-7" stroke="#d4382f" stroke-width="1.2"/>');
  s.push('<line x1="-8" y1="17" x2="' + (w + 8) + '" y2="17" stroke="#2c62c9" stroke-width="1.2"/>');
  s.push('<line x1="-8" y1="154" x2="' + (w + 8) + '" y2="154" stroke="#2c62c9" stroke-width="1.2"/>');
  s.push('<line x1="-8" y1="178" x2="' + (w + 8) + '" y2="178" stroke="#d4382f" stroke-width="1.2"/>');
  s.push('<g class="bbtxt"><text x="-11" y="2.5" fill="#d4382f">+</text><text x="-11" y="12.5" fill="#2c62c9">−</text><text x="-11" y="162.5" fill="#2c62c9">−</text><text x="-11" y="172.5" fill="#d4382f">+</text>');
  s.push('<text x="' + (w + 7) + '" y="2.5" fill="#d4382f">+</text><text x="' + (w + 7) + '" y="12.5" fill="#2c62c9">−</text><text x="' + (w + 7) + '" y="162.5" fill="#2c62c9">−</text><text x="' + (w + 7) + '" y="172.5" fill="#d4382f">+</text>');
  ["a","b","c","d","e","f","g","h","i","j"].forEach(function(L){ var y = BB_ROWS.filter(function(r){ return r[0] === L; })[0][1]; s.push('<text x="-11" y="' + (y + 2.5) + '">' + LB(L) + '</text><text x="' + (w + 7) + '" y="' + (y + 2.5) + '">' + LB(L) + '</text>'); });
  for (var c = 0; c < cols; c++){ if (c === 0 || (c + 1) % 5 === 0){ s.push('<text x="' + (c * G) + '" y="24" text-anchor="middle">' + (c + 1) + '</text><text x="' + (c * G) + '" y="150" text-anchor="middle">' + (c + 1) + '</text>'); } }
  s.push('</g>');
  var hs = holes.map(function(h){ return 'M' + (h.x - 2.2) + ' ' + (h.y - 2.2) + 'h4.4v4.4h-4.4z'; }).join("");
  s.push('<path d="' + hs + '" fill="#3b3b38"/>');
  var r = { cols: cols, holes: holes, byId: {}, w: w, svg: s.join(""), box: [-16, -16, w + 32, 203] };
  holes.forEach(function(h){ r.byId[h.id] = h; });
  _bbCache[ck] = r;
  return r;
}

/* ===== 描画ヘルパ ===== */
function L(x1, y1, x2, y2, cls){ return '<line class="' + (cls || "lead") + '" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '"/>'; }
function P(d, cls){ return '<path class="' + (cls || "lead") + '" d="' + d + '"/>'; }
function T(x, y, t, cls, anchor){ return '<text class="' + (cls || "") + '" x="' + x + '" y="' + y + '"' + (anchor ? ' text-anchor="' + anchor + '"' : "") + '>' + esc(t) + '</text>'; }
function SL(x1, y1, x2, y2){ return '<line class="s" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '"/>'; }
function schLabel(p, x, y, extra){ return '<g data-lbl="' + x + ',' + y + '"><text class="slabel lb" x="' + x + '" y="' + y + '">' + esc(p.label) + '</text>' + (extra ? '<text class="svalue lb" x="' + x + '" y="' + (y + 10) + '">' + esc(extra) + '</text>' : "") + '</g>'; }

/* ===== 部品定義 =====
   pins: [{id, x, y, name}]  ブレッドボード座標（ローカル、10px グリッド）
   kind: 'lead'（足: 穴・配線と接続） / 'header'（オス: 配線のみ） / 'female'（メス: 足・配線）
   links: 部品内部で常に導通しているピン
   sch.pins: 回路図でのピン位置
*/
var TYPES = {};

TYPES.breadboard = {
  name: "ブレッドボード", cat: "基本", prefix: "BB", isBoard: true,
  props: { size: "half", lab: "std" },
  ui: [{ k: "size", label: "サイズ", type: "select", opts: [["half","ハーフ（30列）"],["full","フル（63列）"]] }, { k: "lab", label: "列の文字", type: "select", opts: [["std","a〜j（標準）"],["srh","A〜J（実習ボードを左に90°回した向き）"]] }],
  desc: "縦の5穴（a〜e、f〜j）と横の＋/－ラインが中でつながってるよ。",
  pinsOf: function(p){ return bbLayout(p.props.size, p.props.lab).holes.map(function(h){ return { id: h.id, x: h.x, y: h.y, name: h.name, kind: "female", bus: h.bus }; }); },
  box: function(p){ return bbLayout(p.props.size, p.props.lab).box; },
  bb: function(p){ return '<g data-body="1">' + bbLayout(p.props.size, p.props.lab).svg + '</g>'; }
};

TYPES.rpi = {
  name: "Raspberry Pi", cat: "マイコン", prefix: "Pi", kind: "header", single: true,
  props: {}, desc: "40ピンGPIO。Pythonコード（gpiozero）で制御できるよ。",
  pins: (function(){ var a = []; for (var n = 1; n <= 40; n++){ a.push({ id: String(n), x: ((n - 1) % 2) * G, y: Math.floor((n - 1) / 2) * G, name: PI_PINS[n] + "（" + n + "番ピン）" }); } return a; })(),
  links: [["6","9","14","20","25","30","34","39"],["1","17"],["2","4"]],
  box: [-200, -72, 220, 335],
  bb: function(p){
    var s = [];
    s.push('<g data-body="1">');
    s.push('<rect x="-200" y="-72" width="220" height="335" rx="12" fill="url(#gPCB)" stroke="#145a2c"/>');
    [[-190,-62],[2,-62],[-190,233],[2,233]].forEach(function(c){ s.push('<circle cx="' + (c[0] + 8) + '" cy="' + (c[1] + 8) + '" r="7" fill="#d9c37a" stroke="#a8914a"/><circle cx="' + (c[0] + 8) + '" cy="' + (c[1] + 8) + '" r="3.6" fill="#eef0ea"/>'); });
    s.push('<rect x="-122" y="40" width="64" height="64" rx="3" fill="#2a2d30" stroke="#16181a"/><rect x="-112" y="50" width="44" height="44" rx="2" fill="#3a3e42"/>');
    s.push('<rect x="-142" y="130" width="40" height="30" rx="2" fill="#24272a"/>');
    s.push('<rect x="-205" y="-20" width="20" height="34" rx="2" fill="#c8ccd0" stroke="#8c9196"/><rect x="-205" y="30" width="20" height="34" rx="2" fill="#c8ccd0" stroke="#8c9196"/>');
    s.push('<rect x="-205" y="90" width="16" height="22" rx="2" fill="#c8ccd0" stroke="#8c9196"/>');
    s.push('<rect x="-190" y="235" width="58" height="42" rx="2" fill="#c8ccd0" stroke="#8c9196"/><rect x="-118" y="235" width="50" height="42" rx="2" fill="#c8ccd0" stroke="#8c9196"/><rect x="-56" y="235" width="50" height="42" rx="2" fill="#c8ccd0" stroke="#8c9196"/>');
    s.push('<rect x="-184" y="240" width="46" height="10" fill="#2a2d30"/><rect x="-112" y="241" width="38" height="5" fill="#2f5bb8"/><rect x="-50" y="241" width="38" height="5" fill="#2a2d30"/>');
    s.push('<text x="-150" y="-30" class="pcbtxt">Raspberry Pi</text><text x="-150" y="-18" class="pcbtxt sm">Model B ・ 40-pin GPIO</text>');
    s.push('<rect x="-6" y="-6" width="22" height="202" rx="2" fill="#1d1f21"/>');
    for (var n = 1; n <= 40; n++){ var x = ((n - 1) % 2) * G, y = Math.floor((n - 1) / 2) * G; s.push('<rect x="' + (x - 2) + '" y="' + (y - 2) + '" width="4" height="4" fill="' + (n === 1 ? "#e8d27a" : "#c9b45c") + '"/>'); }
    s.push('<text x="-10" y="2.5" class="pcbtxt xs" text-anchor="end">1</text><text x="-10" y="192.5" class="pcbtxt xs" text-anchor="end">39</text>');
    s.push('</g>');
    return s.join("");
  },
  sch: {
    pins: (function(){ var o = {}; for (var n = 1; n <= 40; n++){ o[n] = [(n % 2 ? 0 : 160), Math.floor((n - 1) / 2) * 20]; } return o; })(),
    box: [0, -30, 160, 430],
    draw: function(p){
      var s = ['<rect class="sbox" x="10" y="-20" width="140" height="410"/>', T(80, -26, p.label, "slabel", "middle")];
      for (var n = 1; n <= 40; n++){
        var y = Math.floor((n - 1) / 2) * 20, left = n % 2 === 1, nm = PI_PINS[n], cls = nm === "GND" ? "pgnd" : /V/.test(nm) ? "ppow" : "pgpio";
        s.push(left ? SL(0, y, 10, y) : SL(150, y, 160, y));
        s.push(T(left ? 14 : 146, y + 3, nm, "spin " + cls, left ? "start" : "end"));
        s.push(T(left ? -3 : 163, y - 3, String(n), "spnum", left ? "end" : "start"));
      }
      return s.join("");
    }
  },
  sim: function(p, c){
    c.src("1", "6", 3.3, 0.05, "3v3");
    c.src("2", "6", 5.0, 0.05, "5v");
    for (var b = 0; b <= 27; b++){
      var ph = String(BCM_TO_PHYS[b]), g = HW.gpio[b];
      if (g && g.mode === "out"){
        var lv = g.level;
        if (lv > 0 && lv < 1) lv = ((c.t * (g.servo != null ? 50 : 100)) % 1) < lv ? 1 : 0;
        c.src(ph, "6", 3.3 * lv, 25, "g" + b);
      } else {
        var pull = g ? g.pull : (b <= 8 ? "up" : "down");
        if (pull === "up") c.src(ph, "6", 3.3, 50e3, "g" + b);
        else if (pull === "down") c.res(ph, "6", 50e3, "g" + b);
      }
    }
  }
};

TYPES.arduino = {
  name: "Arduino Uno", cat: "マイコン", prefix: "Uno", kind: "female",
  props: {}, desc: "5V・3.3V・GNDを電源として使えるよ（スケッチの実行には未対応）。",
  pins: (function(){
    var a = [], top = ["AREF","GND","D13","D12","D11","D10","D9","D8",null,"D7","D6","D5","D4","D3","D2","D1","D0"];
    top.forEach(function(nm, i){ if (nm) a.push({ id: "t" + i, x: i * G, y: 0, name: nm }); });
    var bot = ["IOREF","RESET","3.3V","5V","GND","GND","VIN",null,"A0","A1","A2","A3","A4","A5"];
    bot.forEach(function(nm, i){ if (nm) a.push({ id: "b" + i, x: 20 + i * G, y: 180, name: nm }); });
    return a;
  })(),
  links: [["t1","b4","b5"]],
  box: [-70, -14, 270, 208],
  bb: function(p){
    var s = ['<g data-body="1">'];
    s.push('<rect x="-70" y="-14" width="270" height="208" rx="8" fill="url(#gUNO)" stroke="#0f4a74"/>');
    s.push('<rect x="-82" y="22" width="48" height="44" rx="2" fill="#c8ccd0" stroke="#8c9196"/><rect x="-80" y="130" width="38" height="40" rx="3" fill="#222"/>');
    s.push('<rect x="50" y="110" width="120" height="28" rx="2" fill="#26292c"/>');
    for (var i = 0; i < 14; i++) s.push('<rect x="' + (54 + i * 8.4) + '" y="106" width="3" height="4" fill="#b8b8b8"/><rect x="' + (54 + i * 8.4) + '" y="138" width="3" height="4" fill="#b8b8b8"/>');
    s.push('<text x="40" y="60" class="pcbtxt">Arduino</text><text x="40" y="74" class="pcbtxt sm">UNO（電源として利用）</text>');
    s.push('<rect x="-5" y="-6" width="80" height="12" fill="#1d1f21"/><rect x="85" y="-6" width="80" height="12" fill="#1d1f21"/>');
    s.push('<rect x="15" y="174" width="70" height="12" fill="#1d1f21"/><rect x="95" y="174" width="60" height="12" fill="#1d1f21"/>');
    TYPES.arduino.pins.forEach(function(pn){ s.push('<rect x="' + (pn.x - 2) + '" y="' + (pn.y - 2) + '" width="4" height="4" fill="#0b0b0b"/>'); s.push('<text class="pcbtxt xs" x="' + pn.x + '" y="' + (pn.y === 0 ? 16 : 169) + '" text-anchor="middle">' + pn.name.replace("D","") + '</text>'); });
    s.push('</g>');
    return s.join("");
  },
  sch: {
    pins: (function(){ var o = {}; TYPES && 0; var top = ["t0","t1","t2","t3","t4","t5","t6","t7","t9","t10","t11","t12","t13","t14","t15","t16"]; top.forEach(function(id, i){ o[id] = [120, i * 20]; }); ["b0","b1","b2","b3","b4","b5","b6","b8","b9","b10","b11","b12","b13"].forEach(function(id, i){ o[id] = [0, i * 20]; }); return o; })(),
    box: [0, -30, 120, 340],
    draw: function(p){
      var s = ['<rect class="sbox" x="10" y="-20" width="100" height="330"/>', T(60, -26, p.label, "slabel", "middle")];
      var pins = this.pins;
      TYPES.arduino.pins.forEach(function(pn){ var q = pins[pn.id]; if (!q) return; var left = q[0] === 0; s.push(left ? SL(0, q[1], 10, q[1]) : SL(110, q[1], 120, q[1])); s.push(T(left ? 14 : 106, q[1] + 3, pn.name, "spin " + (pn.name === "GND" ? "pgnd" : /V/.test(pn.name) ? "ppow" : "pgpio"), left ? "start" : "end")); });
      return s.join("");
    }
  },
  sim: function(p, c){ c.src("b3", "b4", 5.0, 0.05, "5v"); c.src("b2", "b4", 3.3, 0.5, "3v3"); }
};

TYPES.battery = {
  name: "電池ボックス", cat: "電源", prefix: "BT",
  props: { v: 3 },
  ui: [{ k: "v", label: "電圧", type: "select", opts: [[1.5,"1.5V（単3×1）"],[3,"3V（単3×2）"],[4.5,"4.5V（単3×3）"],[6,"6V（単3×4）"],[9,"9V（角形）"]] }],
  desc: "上のピンが＋、下のピンが－。ブレッドボードの＋/－ラインに挿せるよ。",
  pins: [{ id: "p", x: 0, y: 0, name: "＋" }, { id: "n", x: 0, y: 10, name: "－" }],
  box: [-86, -26, 90, 62],
  bb: function(p){
    var n = p.props.v >= 9 ? 0 : Math.round(p.props.v / 1.5), s = ['<g data-body="1">'];
    s.push('<rect x="-86" y="-26" width="64" height="62" rx="4" fill="#26282a" stroke="#111"/>');
    if (n === 0){ s.push('<rect x="-80" y="-18" width="52" height="46" rx="3" fill="#3a5a8c"/><text x="-54" y="10" class="pcbtxt" text-anchor="middle">9V</text>'); }
    else { var h = 46 / n; for (var i = 0; i < n; i++) s.push('<rect x="-80" y="' + (-18 + i * h + 1) + '" width="52" height="' + (h - 3) + '" rx="' + Math.min(6, h / 2 - 1) + '" fill="#cf9a2a"/><rect x="-80" y="' + (-18 + i * h + 1) + '" width="16" height="' + (h - 3) + '" rx="2" fill="#2a2a2a"/>'); }
    s.push(P("M-22 -2 C -12 -2 -10 0 -2 0", "wired"), P("M-22 12 C -12 12 -10 10 -2 10", "wireb"));
    s.push('<text x="-54" y="33" class="pcbtxt xs" text-anchor="middle">' + p.props.v + 'V</text>');
    s.push('</g>');
    return s.join("");
  },
  sch: { pins: { p: [0, 0], n: [0, 40] }, box: [-20, 0, 60, 40],
    draw: function(p){ return SL(0, 0, 0, 14) + SL(-12, 14, 12, 14) + '<line class="s thick" x1="-6" y1="22" x2="6" y2="22"/>' + SL(0, 22, 0, 40) + T(-14, 12, "+", "spin") + schLabel(p, 16, 10, p.props.v + "V"); } },
  sim: function(p, c){ c.src("p", "n", +p.props.v, 0.3, "src"); }
};

TYPES.resistor = {
  name: "抵抗", cat: "受動部品", prefix: "R",
  props: { r: 330 },
  ui: [{ k: "r", label: "抵抗値", type: "value", unit: "Ω", presets: [10,47,100,220,330,470,1000,2200,4700,10000,47000,100000,1e6] }],
  desc: "LEDに流れる電流を制限するよ。色の帯で抵抗値がわかる。",
  pins: [{ id: "1", x: 0, y: 0, name: "端子1" }, { id: "2", x: 40, y: 0, name: "端子2" }],
  box: [-3, -6, 46, 12],
  bb: function(p){
    var b = resBands(p.props.r);
    return L(0, 0, 40, 0) + '<g data-body="1"><rect x="9" y="-4.2" width="22" height="8.4" rx="3.6" fill="#e4cf9b" stroke="#b89d5c" stroke-width=".6"/>' +
      '<rect x="12.5" y="-4" width="2.2" height="8" fill="' + b[0] + '"/><rect x="16.5" y="-4" width="2.2" height="8" fill="' + b[1] + '"/><rect x="20.5" y="-4" width="2.2" height="8" fill="' + b[2] + '"/><rect x="26" y="-4" width="2.2" height="8" fill="#c9a227"/>' +
      '<rect x="9" y="-4.2" width="22" height="3" rx="1.5" fill="#fff" opacity=".28"/></g>';
  },
  sch: { pins: { "1": [0, 0], "2": [40, 0] }, box: [0, -26, 40, 34],
    draw: function(p){ return SL(0, 0, 8, 0) + '<rect class="sbox" x="8" y="-5" width="24" height="10"/>' + SL(32, 0, 40, 0) + schLabel(p, 8, -18, fmtVal(p.props.r, "Ω")); } },
  sim: function(p, c){ c.res("1", "2", Math.max(0.01, +p.props.r), "R"); }
};

TYPES.led = {
  name: "LED", cat: "出力", prefix: "LED",
  props: { color: "red" },
  ui: [{ k: "color", label: "色", type: "select", opts: Object.keys(LED_COLORS).map(function(k){ return [k, LED_COLORS[k].name + "（Vf " + LED_COLORS[k].vf + "V）"]; }) }],
  desc: "足が長い方（＋、アノード）を電源側につなぐよ。電流は20mAくらいまで。",
  pins: [{ id: "a", x: 0, y: 0, name: "アノード（＋・長い足）" }, { id: "k", x: 10, y: 0, name: "カソード（－・短い足）" }],
  box: [-5, -30, 20, 34],
  bb: function(p){
    var c = LED_COLORS[p.props.color] || LED_COLORS.red;
    return P("M0 0 V-10 L3 -14 V-16", "lead") + L(10, 0, 10, -16) +
      '<g data-body="1"><circle id="glow-' + p.id + '" cx="5" cy="-23" r="14" fill="url(#gGlow-' + (LED_COLORS[p.props.color] ? p.props.color : "red") + ')" opacity="0"/>' +
      '<path d="M-2 -16 h14 v-9 a7 7 0 0 0 -14 0 z" fill="' + c.body + '" stroke="rgba(0,0,0,.35)" stroke-width=".6" opacity=".92"/>' +
      '<rect x="-3" y="-17" width="16" height="2.4" rx="1" fill="' + c.body + '" stroke="rgba(0,0,0,.35)" stroke-width=".5"/>' +
      '<path d="M1 -24 a4 4 0 0 1 4 -4" stroke="#fff" stroke-width="1.4" fill="none" opacity=".6"/>' +
      '<circle id="core-' + p.id + '" cx="5" cy="-21" r="4" fill="#fff" opacity="0"/></g>';
  },
  sch: { pins: { a: [0, 0], k: [40, 0] }, box: [0, -18, 44, 42],
    draw: function(p){ var c = LED_COLORS[p.props.color] || LED_COLORS.red;
      return SL(0, 0, 14, 0) + '<path id="sglow-' + p.id + '" class="sfill" style="--lc:' + c.glow + '" d="M14 -7 L26 0 L14 7 Z"/>' + SL(26, -7, 26, 7) + SL(26, 0, 40, 0) +
        P("M20 -9 l5 -6 m-3 0 h3 v3 M26 -8 l5 -6 m-3 0 h3 v3", "s") + schLabel(p, 8, 19, c.name + "色LED"); } },
  sim: function(p, c){ var col = LED_COLORS[p.props.color] || LED_COLORS.red; c.diode("a", "k", col.vf, 15, "D"); }
};

TYPES.tact = {
  name: "タクトスイッチ", cat: "入力", prefix: "SW",
  props: {},
  desc: "押してる間だけ左右がつながる。ボタン部分をクリック（長押し）で押せるよ。縦の2本は中で常につながってる。",
  pins: [{ id: "1", x: 0, y: 0, name: "左上" }, { id: "2", x: 0, y: 30, name: "左下" }, { id: "3", x: 20, y: 0, name: "右上" }, { id: "4", x: 20, y: 30, name: "右下" }],
  links: [["1","2"],["3","4"]],
  box: [-4, -2, 28, 34],
  bb: function(p, pressed){
    return L(0, 0, 0, 4) + L(0, 30, 0, 26) + L(20, 0, 20, 4) + L(20, 30, 20, 26) +
      '<g data-body="1"><rect x="-3" y="3" width="26" height="24" rx="2" fill="#2b2d30" stroke="#151617"/><rect x="-1" y="5" width="22" height="20" rx="1.5" fill="#3a3d41"/>' +
      '<circle cx="2" cy="8" r="1.4" fill="#222"/><circle cx="18" cy="8" r="1.4" fill="#222"/><circle cx="2" cy="22" r="1.4" fill="#222"/><circle cx="18" cy="22" r="1.4" fill="#222"/></g>' +
      '<g data-act="press" class="act"><circle cx="10" cy="15" r="' + (pressed ? 6.2 : 7) + '" fill="' + (pressed ? "#191a1c" : "#232527") + '" stroke="#0d0e0f"/>' +
      '<circle cx="' + (pressed ? 10 : 9) + '" cy="' + (pressed ? 15 : 14) + '" r="' + (pressed ? 4.8 : 5.4) + '" fill="' + (pressed ? "#2a2c2f" : "#45484d") + '"/></g>';
  },
  sch: { pins: { "1": [0, 0], "2": [0, 30], "3": [40, 0], "4": [40, 30] }, box: [-2, -16, 44, 50],
    draw: function(p, pressed){ var y = pressed ? 15 : 9;
      return SL(0, 0, 0, 30) + SL(40, 0, 40, 30) + SL(0, 15, 10, 15) + SL(30, 15, 40, 15) + '<circle class="sdot" cx="10" cy="15" r="2"/><circle class="sdot" cx="30" cy="15" r="2"/>' +
        SL(8, y, 32, y) + SL(20, y, 20, y - 7) + SL(15, y - 7, 25, y - 7) + '<g data-act="press" class="act"><rect x="6" y="-4" width="28" height="22" fill="transparent"/></g>' + schLabel(p, 44, 4); } },
  sim: function(p, c){ if (c.pressed(p.id)) c.res("1", "3", 0.02, "S"); }
};

TYPES.slide = {
  name: "スライドスイッチ", cat: "入力", prefix: "SW",
  props: { pos: 0 },
  desc: "真ん中のピンが、左右どちらかとつながる切り替えスイッチ。つまみをクリックで切り替え。",
  pins: [{ id: "1", x: 0, y: 0, name: "左" }, { id: "2", x: 10, y: 0, name: "共通（中央）" }, { id: "3", x: 20, y: 0, name: "右" }],
  box: [-6, -18, 32, 22],
  bb: function(p){
    var kx = p.props.pos ? 12 : 1;
    return L(0, 0, 0, -6) + L(10, 0, 10, -6) + L(20, 0, 20, -6) + '<g data-body="1"><rect x="-6" y="-16" width="32" height="10" rx="1.5" fill="#2b2d30"/><rect x="-3" y="-14" width="26" height="6" rx="1" fill="#151617"/></g>' +
      '<g data-act="toggle" class="act"><rect x="' + (kx - 2) + '" y="-20" width="11" height="13" rx="1.5" fill="#c9ccd0" stroke="#7d8287"/><rect x="' + (kx) + '" y="-18" width="7" height="2" fill="#9aa0a6"/><rect x="' + kx + '" y="-14" width="7" height="2" fill="#9aa0a6"/></g>';
  },
  sch: { pins: { "1": [0, 0], "2": [20, 30], "3": [40, 0] }, box: [-2, -14, 44, 46],
    draw: function(p){ var tx = p.props.pos ? 36 : 4;
      return SL(0, 0, 6, 0) + SL(34, 0, 40, 0) + SL(20, 30, 20, 22) + '<circle class="sdot" cx="6" cy="0" r="2"/><circle class="sdot" cx="34" cy="0" r="2"/><circle class="sdot" cx="20" cy="22" r="2"/>' +
        SL(20, 22, tx + (p.props.pos ? -2 : 2), 2) + '<g data-act="toggle" class="act"><rect x="0" y="-6" width="40" height="30" fill="transparent"/></g>' + schLabel(p, 44, 4); } },
  sim: function(p, c){ if (p.props.pos) c.res("2", "3", 0.02, "S"); else c.res("1", "2", 0.02, "S"); }
};

TYPES.pot = {
  name: "可変抵抗", cat: "受動部品", prefix: "VR",
  props: { r: 10000, pos: 0.5 },
  ui: [{ k: "r", label: "最大抵抗", type: "value", unit: "Ω", presets: [1000,10000,100000] }, { k: "pos", label: "つまみ位置", type: "range", min: 0, max: 1, step: 0.01 }],
  desc: "つまみを上下にドラッグで回せるよ。1–2間と2–3間の抵抗が変わる。",
  pins: [{ id: "1", x: 0, y: 0, name: "端子1" }, { id: "2", x: 10, y: 0, name: "ワイパー（中央）" }, { id: "3", x: 20, y: 0, name: "端子3" }],
  box: [-6, -30, 32, 34],
  bb: function(p){
    var a = -135 + 270 * p.props.pos;
    return L(0, 0, 0, -6) + L(10, 0, 10, -6) + L(20, 0, 20, -6) + '<g data-body="1"><rect x="-6" y="-30" width="32" height="25" rx="2" fill="#2d64b8" stroke="#1d4687"/></g>' +
      '<g data-act="knob" class="act"><circle cx="10" cy="-17.5" r="9" fill="#f1f1ee" stroke="#a6a6a0"/><g transform="rotate(' + a.toFixed(1) + ' 10 -17.5)"><rect x="9" y="-25.5" width="2" height="8" fill="#444"/></g></g>';
  },
  sch: { pins: { "1": [0, 0], "2": [20, 20], "3": [40, 0] }, box: [0, -16, 40, 38],
    draw: function(p){ return SL(0, 0, 8, 0) + '<rect class="sbox" x="8" y="-5" width="24" height="10"/>' + SL(32, 0, 40, 0) + SL(20, 20, 20, 7) + P("M17 10 l3 -4 l3 4", "s") + schLabel(p, 8, -18, fmtVal(p.props.r, "Ω") + " " + Math.round(p.props.pos * 100) + "%"); } },
  sim: function(p, c){ var R = Math.max(1, +p.props.r), k = clamp(+p.props.pos, 0, 1); c.res("1", "2", Math.max(0.5, R * k), "A"); c.res("2", "3", Math.max(0.5, R * (1 - k)), "B"); }
};

TYPES.cds = {
  name: "光センサ（CdS）", cat: "入力", prefix: "CdS",
  props: { light: 0.6 },
  ui: [{ k: "light", label: "まわりの明るさ", type: "range", min: 0, max: 1, step: 0.01 }],
  desc: "明るいほど抵抗が小さくなる（暗い: 約1MΩ → 明るい: 約1kΩ）。",
  pins: [{ id: "1", x: 0, y: 0, name: "端子1" }, { id: "2", x: 10, y: 0, name: "端子2" }],
  box: [-5, -22, 20, 26],
  bb: function(p){
    return L(0, 0, 0, -8) + L(10, 0, 10, -8) + '<g data-body="1"><circle cx="5" cy="-15" r="8" fill="#e8a33a" stroke="#a66a14"/><circle cx="5" cy="-15" r="6.2" fill="#f2d7a4"/>' +
      '<path d="M0 -18 h8 v2 h-8 v2 h8 v2 h-8" stroke="#b5481e" stroke-width="1" fill="none"/></g>';
  },
  sch: { pins: { "1": [0, 0], "2": [40, 0] }, box: [0, -20, 40, 34],
    draw: function(p){ return SL(0, 0, 8, 0) + '<rect class="sbox" x="8" y="-5" width="24" height="10"/>' + SL(32, 0, 40, 0) + P("M10 -18 l6 6 m0 -3 v3 h-3 M18 -18 l6 6 m0 -3 v3 h-3", "s") + schLabel(p, 30, -12); } },
  sim: function(p, c){ var l = clamp(+p.props.light, 0, 1); c.res("1", "2", Math.pow(10, 6 - 3 * l), "R"); }
};

TYPES.ccap = {
  name: "セラミックコンデンサ", cat: "受動部品", prefix: "C",
  props: { c: 1e-7 },
  ui: [{ k: "c", label: "容量", type: "value", unit: "F", presets: [1e-9,1e-8,1e-7,1e-6] }],
  desc: "極性なし。電気をためたり、ノイズを吸収したりするよ。",
  pins: [{ id: "1", x: 0, y: 0, name: "端子1" }, { id: "2", x: 10, y: 0, name: "端子2" }],
  box: [-4, -20, 18, 24],
  bb: function(p){ return L(0, 0, 0, -8) + L(10, 0, 10, -8) + '<g data-body="1"><ellipse cx="5" cy="-14" rx="8" ry="7" fill="#e0812a" stroke="#a35614"/><text x="5" y="-12" class="pcbtxt xs" text-anchor="middle" fill="#3a1a00">' + capCode(p.props.c) + '</text></g>'; },
  sch: { pins: { "1": [0, 0], "2": [40, 0] }, box: [0, -14, 40, 28], draw: function(p){ return SL(0, 0, 17, 0) + '<line class="s thick" x1="17" y1="-9" x2="17" y2="9"/><line class="s thick" x1="23" y1="-9" x2="23" y2="9"/>' + SL(23, 0, 40, 0) + schLabel(p, 2, -22, fmtVal(p.props.c, "F")); } },
  sim: function(p, c){ c.cap("1", "2", +p.props.c, "C"); }
};
function capCode(c){ var pf = Math.round(c * 1e12); if (pf < 100) return String(pf); var e = 0; while (pf >= 100){ pf = Math.round(pf / 10); e++; } return String(pf) + e; }

TYPES.ecap = {
  name: "電解コンデンサ", cat: "受動部品", prefix: "C",
  props: { c: 4.7e-5 },
  ui: [{ k: "c", label: "容量", type: "value", unit: "F", presets: [1e-6,1e-5,4.7e-5,1e-4,4.7e-4,1e-3] }],
  desc: "極性あり！長い足が＋。容量が大きいのでゆっくり充電・放電するよ。",
  pins: [{ id: "p", x: 0, y: 0, name: "＋（長い足）" }, { id: "n", x: 10, y: 0, name: "－（帯の側）" }],
  box: [-5, -34, 20, 38],
  bb: function(p){ return L(0, 0, 0, -8) + L(10, 0, 10, -8) + '<g data-body="1"><rect x="-4" y="-32" width="18" height="24" rx="3" fill="#24436f" stroke="#132845"/><rect x="8" y="-32" width="5" height="24" fill="#c7ced8"/><text x="10.5" y="-14" class="pcbtxt xs" text-anchor="middle" fill="#24436f">−</text><rect x="-4" y="-32" width="18" height="4" rx="2" fill="#8d9aab"/></g>'; },
  sch: { pins: { p: [0, 0], n: [40, 0] }, box: [0, -14, 40, 28], draw: function(p){ return SL(0, 0, 17, 0) + '<line class="s thick" x1="17" y1="-9" x2="17" y2="9"/><path class="s" d="M23 -9 q4 9 0 18"/>' + SL(24.5, 0, 40, 0) + T(10, -4, "+", "spin") + schLabel(p, 2, -22, fmtVal(p.props.c, "F")); } },
  sim: function(p, c){ c.cap("p", "n", +p.props.c, "C"); }
};

TYPES.npn = {
  name: "トランジスタ（NPN）", cat: "半導体", prefix: "Q",
  props: { beta: 200 },
  ui: [{ k: "beta", label: "電流増幅率 hFE", type: "number", min: 10, max: 1000, step: 10 }],
  desc: "2SC1815相当。左からE（エミッタ）・C（コレクタ）・B（ベース）。ベースに少し流すとC→Eに大きく流れる。",
  pins: [{ id: "e", x: 0, y: 0, name: "E（エミッタ）" }, { id: "c", x: 10, y: 0, name: "C（コレクタ）" }, { id: "b", x: 20, y: 0, name: "B（ベース）" }],
  box: [-5, -24, 30, 28],
  bb: function(p){ return L(0, 0, 0, -8) + L(10, 0, 10, -8) + L(20, 0, 20, -8) + '<g data-body="1"><path d="M-4 -8 V-16 a14 9 0 0 1 28 0 V-8 Z" fill="#2b2d30" stroke="#121314"/><text x="10" y="-11" class="pcbtxt xs" text-anchor="middle">C1815</text></g>'; },
  sch: { pins: { b: [0, 0], c: [30, -30], e: [30, 30] }, box: [-2, -32, 44, 64],
    draw: function(p){ return '<circle class="sbox" cx="20" cy="0" r="16"/>' + SL(0, 0, 13, 0) + SL(13, -10, 13, 10) + SL(13, -5, 30, -18) + SL(30, -18, 30, -30) + SL(13, 5, 30, 18) + SL(30, 18, 30, 30) + '<path class="sfill2" d="M30 18 l-7 -1 l3 -5 z"/>' + T(-2, -5, "B", "spnum") + T(34, -24, "C", "spnum") + T(34, 28, "E", "spnum") + schLabel(p, 40, -4); } },
  sim: function(p, c){ c.npn("b", "c", "e", +p.props.beta || 200, "Q"); }
};

TYPES.ne555 = {
  name: "555タイマーIC", cat: "半導体", prefix: "IC",
  props: {},
  desc: "NE555。抵抗とコンデンサの組み合わせでパルスを作れる。ブレッドボードの溝をまたいで挿してね。",
  pins: [{ id: "1", x: 0, y: 0, name: "1 GND" }, { id: "2", x: 10, y: 0, name: "2 TRIG（トリガ）" }, { id: "3", x: 20, y: 0, name: "3 OUT（出力）" }, { id: "4", x: 30, y: 0, name: "4 RESET" },
         { id: "5", x: 30, y: -30, name: "5 CTRL" }, { id: "6", x: 20, y: -30, name: "6 THR（スレッショルド）" }, { id: "7", x: 10, y: -30, name: "7 DIS（放電）" }, { id: "8", x: 0, y: -30, name: "8 VCC" }],
  box: [-5, -30, 40, 30],
  bb: function(p){ return '<g data-body="1"><rect x="-5" y="-27" width="40" height="24" rx="1.5" fill="#26282b" stroke="#111"/><path d="M-5 -19 a4 4 0 0 1 0 8" fill="#3a3d41"/><circle cx="1" cy="-7" r="1.6" fill="#3a3d41"/><text x="15" y="-12.5" class="pcbtxt xs" text-anchor="middle">NE555</text></g>' +
      [0,10,20,30].map(function(x){ return '<rect x="' + (x - 1.6) + '" y="-4" width="3.2" height="4" fill="#bbb"/><rect x="' + (x - 1.6) + '" y="-30" width="3.2" height="4" fill="#bbb"/>'; }).join(""); },
  sch: { pins: { "8": [20, -10], "4": [40, -10], "7": [0, 20], "6": [0, 40], "2": [0, 60], "3": [80, 30], "5": [80, 60], "1": [40, 90] }, box: [0, -24, 90, 114],
    draw: function(p){ var s = ['<rect class="sbox" x="10" y="0" width="60" height="80"/>'];
      s.push(SL(20, -10, 20, 0), SL(40, -10, 40, 0), SL(0, 20, 10, 20), SL(0, 40, 10, 40), SL(0, 60, 10, 60), SL(70, 30, 80, 30), SL(70, 60, 80, 60), SL(40, 80, 40, 90));
      s.push(T(20, 9, "VCC", "spin", "middle"), T(43, 9, "RST", "spin", "middle"), T(13, 23, "DIS", "spin"), T(13, 43, "THR", "spin"), T(13, 63, "TRG", "spin"), T(67, 33, "OUT", "spin", "end"), T(67, 63, "CV", "spin", "end"), T(40, 77, "GND", "spin", "middle"));
      s.push(schLabel(p, 54, -14, "NE555")); return s.join(""); } },
  sim: function(p, c){ c.ic555(p.id); }
};

var SEG = { a: [[2,0],[12,0]], b: [[13,1],[12,9]], c: [[12,11],[11,19]], d: [[0,20],[10,20]], e: [[-1,11],[0,19]], f: [[0,1],[1,9]], g: [[1,10],[11,10]] };
TYPES.seg7 = {
  name: "7セグメントLED", cat: "出力", prefix: "7SEG",
  props: { color: "red" },
  ui: [{ k: "color", label: "色", type: "select", opts: [["red","赤"],["green","緑"],["blue","青"],["yellow","黄"]] }],
  desc: "カソードコモン。COM（3番・8番）をGNDへ、各セグメントに抵抗を入れてつなぐよ。",
  pins: [{ id: "e", x: 0, y: 0, name: "1 e" }, { id: "d", x: 10, y: 0, name: "2 d" }, { id: "c3", x: 20, y: 0, name: "3 COM" }, { id: "c", x: 30, y: 0, name: "4 c" }, { id: "dp", x: 40, y: 0, name: "5 DP" },
         { id: "b", x: 40, y: -60, name: "6 b" }, { id: "a", x: 30, y: -60, name: "7 a" }, { id: "c8", x: 20, y: -60, name: "8 COM" }, { id: "f", x: 10, y: -60, name: "9 f" }, { id: "g", x: 0, y: -60, name: "10 g" }],
  links: [["c3","c8"]],
  box: [-5, -60, 50, 60],
  bb: function(p){ var c = LED_COLORS[p.props.color] || LED_COLORS.red, s = ['<g data-body="1"><rect x="-5" y="-56" width="50" height="52" rx="2" fill="#1f2022" stroke="#0c0c0d"/>'];
    s.push('<g transform="translate(12 -42) skewX(-8)">');
    Object.keys(SEG).forEach(function(k){ var q = SEG[k]; s.push('<line id="seg-' + p.id + '-' + k + '" x1="' + q[0][0] + '" y1="' + q[0][1] + '" x2="' + q[1][0] + '" y2="' + q[1][1] + '" stroke="#333436" stroke-width="3.2" stroke-linecap="round" data-on="' + c.glow + '"/>'); });
    s.push('</g><circle id="seg-' + p.id + '-dp" cx="34" cy="-21" r="1.8" fill="#333436" data-on="' + c.glow + '"/>');
    s.push('</g>');
    [0,10,20,30,40].forEach(function(x){ s.push('<rect x="' + (x - 1.4) + '" y="-4" width="2.8" height="4" fill="#bbb"/><rect x="' + (x - 1.4) + '" y="-60" width="2.8" height="4" fill="#bbb"/>'); });
    return s.join(""); },
  sch: { pins: { a: [0, 0], b: [0, 10], c: [0, 20], d: [0, 30], e: [0, 40], f: [0, 50], g: [0, 60], dp: [0, 70], c3: [60, 80], c8: [40, 80] }, box: [0, -16, 60, 96],
    draw: function(p){ var s = ['<rect class="sbox" x="10" y="-8" width="50" height="82"/>'];
      ["a","b","c","d","e","f","g","dp"].forEach(function(k, i){ s.push(SL(0, i * 10, 10, i * 10), T(13, i * 10 + 3, k, "spin")); });
      s.push(SL(40, 74, 40, 80), SL(60, 74, 60, 80), T(50, 70, "COM", "spin", "middle"));
      s.push('<g transform="translate(34 12) scale(.8) skewX(-8)">'); Object.keys(SEG).forEach(function(k){ var q = SEG[k]; s.push('<line id="sseg-' + p.id + '-' + k + '" class="sseg" x1="' + q[0][0] + '" y1="' + q[0][1] + '" x2="' + q[1][0] + '" y2="' + q[1][1] + '"/>'); }); s.push('</g>');
      s.push(schLabel(p, 12, -12)); return s.join(""); } },
  sim: function(p, c){ var col = LED_COLORS[p.props.color] || LED_COLORS.red; ["a","b","c","d","e","f","g","dp"].forEach(function(k){ c.diode(k, "c3", col.vf, 20, k); }); }
};

TYPES.buzzer = {
  name: "ブザー（アクティブ）", cat: "出力", prefix: "BZ",
  props: {},
  desc: "電圧をかけるだけで鳴るタイプ。＋の足が長い。右上の「音」をONにすると実際に音が出るよ。",
  pins: [{ id: "p", x: 0, y: 0, name: "＋" }, { id: "n", x: 20, y: 0, name: "－" }],
  box: [-6, -34, 32, 38],
  bb: function(p){ return L(0, 0, 0, -6) + L(20, 0, 20, -6) + '<g data-body="1"><circle cx="10" cy="-19" r="15" fill="#1e1f21" stroke="#0b0b0c"/><circle cx="10" cy="-19" r="3" fill="#0b0b0c"/><text x="-1" y="-26" class="pcbtxt xs">+</text>' +
      '<g id="buzz-' + p.id + '" opacity="0"><path d="M30 -28 q5 9 0 18 M34 -32 q8 13 0 26" stroke="#e0a000" stroke-width="1.6" fill="none"/></g></g>'; },
  sch: { pins: { p: [0, 0], n: [40, 0] }, box: [0, -22, 40, 34], draw: function(p){ return SL(0, 0, 12, 0) + SL(28, 0, 40, 0) + '<path class="s" d="M12 0 V-12 H28 V0"/><path class="s" d="M14 -12 a6 6 0 0 1 12 0"/>' + T(4, -4, "+", "spin") + schLabel(p, 30, -14); } },
  sim: function(p, c){ c.diode("p", "n", 1.2, 140, "Z"); }
};

TYPES.motor = {
  name: "DCモーター", cat: "出力", prefix: "M",
  props: {},
  desc: "電流が流れると回る。向きを逆にすると逆回転。GPIOで直接回すのはNG（トランジスタを使おう）。",
  pins: [{ id: "1", x: 0, y: 0, name: "端子1" }, { id: "2", x: 20, y: 0, name: "端子2" }],
  box: [-14, -52, 48, 56],
  bb: function(p){ return P("M0 0 V-10 C 0 -14 2 -16 4 -18", "wired") + P("M20 0 V-10 C 20 -14 18 -16 16 -18", "wireb") + '<g data-body="1"><rect x="-12" y="-50" width="44" height="34" rx="6" fill="#c0c4c8" stroke="#7f858b"/><rect x="-12" y="-38" width="44" height="10" fill="#a9aeb3"/>' +
      '<circle cx="10" cy="-33" r="9" fill="#e9ecef" stroke="#7f858b"/><g id="rot-' + p.id + '"><rect x="8.6" y="-41" width="2.8" height="16" rx="1" fill="#c43a2a"/></g></g>'; },
  sch: { pins: { "1": [0, 0], "2": [40, 0] }, box: [0, -16, 40, 32], draw: function(p){ return SL(0, 0, 8, 0) + '<circle class="sbox" cx="20" cy="0" r="12"/>' + T(20, 4, "M", "smotor", "middle") + SL(32, 0, 40, 0) + schLabel(p, 34, -12); } },
  sim: function(p, c){ c.res("1", "2", 12, "M"); }
};

TYPES.servo = {
  name: "サーボモーター", cat: "出力", prefix: "SV",
  props: {},
  desc: "茶=GND、赤=5V、橙=信号。gpiozero の Servo / AngularServo で角度を指定できるよ。",
  pins: [{ id: "g", x: 0, y: 0, name: "GND（茶）" }, { id: "v", x: 10, y: 0, name: "VCC 5V（赤）" }, { id: "s", x: 20, y: 0, name: "信号（橙）" }],
  box: [-30, -88, 80, 92],
  bb: function(p){ return P("M0 0 V-14 C0 -20 6 -24 6 -30", "wirebrn") + P("M10 0 V-30", "wired") + P("M20 0 V-14 C20 -20 14 -24 14 -30", "wireorg") +
      '<g data-body="1"><rect x="-2" y="-8" width="24" height="8" fill="#222"/><rect x="-28" y="-80" width="76" height="46" rx="3" fill="#2d63b4" stroke="#1d4687"/><rect x="-34" y="-62" width="88" height="8" rx="2" fill="#2d63b4" stroke="#1d4687"/>' +
      '<circle cx="0" cy="-66" r="10" fill="#f3f3f0" stroke="#9a9a94"/><g id="horn-' + p.id + '" transform="rotate(0 0 -66)"><path d="M-3 -66 L-2 -90 a2 2 0 0 1 4 0 L3 -66 Z" fill="#f3f3f0" stroke="#9a9a94"/><circle cx="0" cy="-66" r="3" fill="#d8d8d2"/></g>' +
      '<text x="22" y="-44" class="pcbtxt xs" text-anchor="middle">SG90</text></g>'; },
  sch: { pins: { g: [0, 20], v: [0, 0], s: [0, 40] }, box: [0, -10, 70, 60], draw: function(p){ return '<rect class="sbox" x="10" y="-10" width="60" height="60"/>' + SL(0, 0, 10, 0) + SL(0, 20, 10, 20) + SL(0, 40, 10, 40) + T(13, 3, "VCC", "spin") + T(13, 23, "GND", "spin") + T(13, 43, "SIG", "spin") + T(54, 24, "M", "smotor", "middle") + schLabel(p, 12, -14); } },
  sim: function(p, c){ c.res("v", "g", 220, "V"); }
};


/* ===== 電子回路設計実習（課題1）用の部品 ===== */
TYPES.psu = {
  name: "直流電源（実習台）", cat: "電源", prefix: "PS",
  props: { v: 5 },
  ui: [{ k: "v", label: "電圧", type: "select", opts: [[3.3,"3.3V"],[5,"5V"],[9,"9V"],[12,"12V"]] }],
  desc: "実習台の安定化電源。上のピンが－（黒・GND）、下のピンが＋（赤）。ブレッドボードの下の－/＋ラインにそのまま挿せるよ。",
  pins: [{ id: "n", x: 0, y: 0, name: "－（黒・GND）" }, { id: "p", x: 0, y: 10, name: "＋（赤）" }],
  box: [-100, -34, 104, 70],
  bb: function(p){
    var s = ['<g data-body="1"><rect x="-100" y="-34" width="72" height="70" rx="5" fill="#d9dcd6" stroke="#8d918a"/>'];
    s.push('<rect x="-92" y="-26" width="56" height="22" rx="2" fill="#16241a"/><text x="-64" y="-11" class="pcbtxt" text-anchor="middle" style="fill:#7dff8a">' + (+p.props.v).toFixed(2) + 'V</text>');
    s.push('<circle cx="-82" cy="18" r="6" fill="#222" stroke="#000"/><circle cx="-56" cy="18" r="6" fill="#d22" stroke="#811"/><text x="-82" y="32" class="pcbtxt xs" text-anchor="middle" style="fill:#333">−</text><text x="-56" y="32" class="pcbtxt xs" text-anchor="middle" style="fill:#333">+</text>');
    s.push(P("M-82 18 C -50 -4 -24 0 -2 0", "wireb"), P("M-56 18 C -40 12 -20 10 -2 10", "wired"));
    return s.join("") + '</g>';
  },
  sch: { pins: { p: [0, 0], n: [0, 40] }, box: [-20, 0, 80, 40],
    draw: function(p){ return SL(0, 0, 0, 14) + SL(-12, 14, 12, 14) + '<line class="s thick" x1="-6" y1="22" x2="6" y2="22"/>' + SL(0, 22, 0, 40) + T(-14, 12, "+", "spin") + schLabel(p, 16, 10, p.props.v + "V"); } },
  sim: function(p, c){ c.src("p", "n", +p.props.v, 0.05, "src"); }
};

TYPES.sipr = {
  name: "SIP抵抗（4素子）", cat: "受動部品", prefix: "RA",
  props: { r: 4700 },
  ui: [{ k: "r", label: "抵抗値", type: "value", unit: "Ω", presets: [1000, 4700, 10000, 47000] }],
  desc: "1番ピン（白い帯の側）が共通。1番と2〜5番の間に同じ抵抗が1本ずつ入ってる。プルアップに使うよ。",
  pins: [{ id: "1", x: 0, y: 0, name: "1 共通（白帯）" }, { id: "2", x: 10, y: 0, name: "2" }, { id: "3", x: 20, y: 0, name: "3" }, { id: "4", x: 30, y: 0, name: "4" }, { id: "5", x: 40, y: 0, name: "5" }],
  box: [-5, -6, 50, 12],
  bb: function(p){ return '<g data-body="1"><rect x="-5" y="-4.5" width="50" height="9" rx="2" fill="#1d1e20" stroke="#000"/><rect x="-3.5" y="-3.5" width="3" height="7" fill="#f2f2f2"/></g>'; },
  sch: { pins: { "1": [0, 0], "2": [20, 50], "3": [40, 50], "4": [60, 50], "5": [80, 50] }, box: [0, -20, 84, 72],
    draw: function(p){ var s = [SL(0, 0, 80, 0)];
      [20, 40, 60, 80].forEach(function(x){ s.push(SL(x, 0, x, 12), '<rect class="sbox" x="' + (x - 4) + '" y="12" width="8" height="24"/>', SL(x, 36, x, 50), '<circle class="sjunc" cx="' + x + '" cy="0" r="2"/>'); });
      s.push(schLabel(p, 24, -8, fmtVal(p.props.r, "Ω") + "×4")); return s.join(""); } },
  sim: function(p, c){ var r = Math.max(1, +p.props.r); ["2","3","4","5"].forEach(function(k){ c.res("1", k, r, "R" + k); }); }
};

TYPES.rarr = {
  name: "集合抵抗（DIP・7素子）", cat: "受動部品", prefix: "RN",
  props: { r: 390 },
  ui: [{ k: "r", label: "抵抗値", type: "value", unit: "Ω", presets: [220, 330, 390, 470, 1000] }],
  desc: "899-3-R390 相当。向かい合うピン（1–14、2–13 …7–8）の間に1本ずつ抵抗が入ってる。溝をまたいで挿してね。",
  pins: (function(){ var a = []; for (var i = 1; i <= 7; i++) a.push({ id: String(i), x: (i - 1) * G, y: 0, name: String(i) }); for (var j = 8; j <= 14; j++) a.push({ id: String(j), x: (14 - j) * G, y: -30, name: String(j) }); return a; })(),
  box: [-5, -34, 70, 38],
  bb: function(p){ var s = ['<g data-body="1"><rect x="-5" y="-27" width="70" height="24" rx="1.5" fill="#f1efe8" stroke="#9a978c"/><circle cx="1" cy="-7" r="1.6" fill="#555"/><text x="30" y="-12.5" class="pcbtxt xs" text-anchor="middle" style="fill:#333">899-3-R' + Math.round(p.props.r) + '</text></g>'];
    for (var i = 0; i < 7; i++) s.push('<rect x="' + (i * 10 - 1.6) + '" y="-4" width="3.2" height="4" fill="#bbb"/><rect x="' + (i * 10 - 1.6) + '" y="-30" width="3.2" height="4" fill="#bbb"/>');
    return s.join(""); },
  sch: { pins: (function(){ var o = {}; for (var i = 1; i <= 7; i++){ o[String(i)] = [0, (i - 1) * 20]; o[String(15 - i)] = [60, (i - 1) * 20]; } return o; })(), box: [0, -20, 64, 144],
    draw: function(p){ var s = []; for (var i = 1; i <= 7; i++){ var y = (i - 1) * 20; s.push(SL(0, y, 18, y), '<rect class="sbox" x="18" y="' + (y - 4) + '" width="24" height="8"/>', SL(42, y, 60, y), T(-2, y - 3, String(i), "spnum", "end"), T(62, y - 3, String(15 - i), "spnum")); }
      s.push(schLabel(p, 8, -12, fmtVal(p.props.r, "Ω") + "×7")); return s.join(""); } },
  sim: function(p, c){ var r = Math.max(1, +p.props.r); for (var i = 1; i <= 7; i++) c.res(String(i), String(15 - i), r, "R" + i); }
};

TYPES.dipsw4 = {
  name: "ディップスイッチ（4bit）", cat: "入力", prefix: "SW",
  props: { s: [0, 0, 0, 0] },
  desc: "4個の独立したスイッチ。スイッチn は n番ピンと(9−n)番ピンをつなぐ。つまみをクリックでON/OFF。溝をまたいで挿してね。",
  pins: [{ id: "1", x: 0, y: 0, name: "1（SW1）" }, { id: "2", x: 10, y: 0, name: "2（SW2）" }, { id: "3", x: 20, y: 0, name: "3（SW3）" }, { id: "4", x: 30, y: 0, name: "4（SW4）" },
         { id: "8", x: 0, y: -30, name: "8（SW1）" }, { id: "7", x: 10, y: -30, name: "7（SW2）" }, { id: "6", x: 20, y: -30, name: "6（SW3）" }, { id: "5", x: 30, y: -30, name: "5（SW4）" }],
  box: [-6, -34, 42, 38],
  bb: function(p){ var st = p.props.s || [0,0,0,0], s = ['<g data-body="1"><rect x="-6" y="-28" width="42" height="26" rx="1.5" fill="#202124" stroke="#000"/><text x="-3.5" y="-4.5" class="pcbtxt xs">ON↑</text></g>'];
    for (var i = 0; i < 4; i++){ var x = i * 10, on = st[i]; s.push('<g data-act="dsw' + i + '" class="act"><rect x="' + (x - 3) + '" y="-25" width="6" height="16" rx="1" fill="#0d0d0e"/><rect x="' + (x - 2.6) + '" y="' + (on ? -24.5 : -16.5) + '" width="5.2" height="7" rx="1" fill="#f4f4f2"/><text x="' + x + '" y="-26.5" class="pcbtxt xs" text-anchor="middle" style="font-size:4.5px">' + (i + 1) + '</text></g>'); }
    for (var j = 0; j < 4; j++) s.push('<rect x="' + (j * 10 - 1.4) + '" y="-3" width="2.8" height="3" fill="#bbb"/><rect x="' + (j * 10 - 1.4) + '" y="-30" width="2.8" height="3" fill="#bbb"/>');
    return s.join(""); },
  sch: { pins: { "1": [0, 0], "8": [60, 0], "2": [0, 20], "7": [60, 20], "3": [0, 40], "6": [60, 40], "4": [0, 60], "5": [60, 60] }, box: [-14, -18, 78, 86],
    draw: function(p){ var st = p.props.s || [0,0,0,0], s = [];
      for (var i = 0; i < 4; i++){ var y = i * 20; s.push(SL(0, y, 20, y), SL(40, y, 60, y), '<circle class="sdot" cx="20" cy="' + y + '" r="2"/><circle class="sdot" cx="40" cy="' + y + '" r="2"/>', SL(20, y, 39, st[i] ? y : y - 8), T(-3, y + 3, "SW" + (i + 1), "spnum", "end"), '<g data-act="dsw' + i + '" class="act"><rect x="14" y="' + (y - 10) + '" width="32" height="16" fill="transparent"/></g>'); }
      s.push(schLabel(p, 4, -10)); return s.join(""); } },
  sim: function(p, c){ var st = p.props.s || []; for (var i = 0; i < 4; i++) if (st[i]) c.res(String(i + 1), String(8 - i), 0.02, "S" + (i + 1)); }
};

var NAND_GATES = [["1","2","3"],["4","5","6"],["9","10","8"],["12","13","11"]];
TYPES.hc00 = {
  name: "74HC00（2入力NAND×4）", cat: "半導体", prefix: "IC",
  props: {},
  desc: "2入力NANDが4個入ったIC。14番をVcc(+5V)、7番をGNDへ。切れ込みの左側（下の列の左端）が1番ピン。溝をまたいで挿してね。",
  pins: (function(){ var nm = { "1":"1A","2":"1B","3":"1Y","4":"2A","5":"2B","6":"2Y","7":"GND","8":"3Y","9":"3A","10":"3B","11":"4Y","12":"4A","13":"4B","14":"VCC" }, a = [];
    for (var i = 1; i <= 7; i++) a.push({ id: String(i), x: (i - 1) * G, y: 0, name: i + " " + nm[i] });
    for (var j = 8; j <= 14; j++) a.push({ id: String(j), x: (14 - j) * G, y: -30, name: j + " " + nm[j] });
    return a; })(),
  box: [-5, -34, 70, 38],
  bb: function(p){ var s = ['<g data-body="1"><rect x="-5" y="-27" width="70" height="24" rx="1.5" fill="#26282b" stroke="#111"/><path d="M-5 -19 a4 4 0 0 1 0 8" fill="#3a3d41"/><circle cx="1" cy="-7" r="1.6" fill="#3a3d41"/><text x="31" y="-12.5" class="pcbtxt xs" text-anchor="middle">74HC00</text></g>'];
    for (var i = 0; i < 7; i++) s.push('<rect x="' + (i * 10 - 1.6) + '" y="-4" width="3.2" height="4" fill="#bbb"/><rect x="' + (i * 10 - 1.6) + '" y="-30" width="3.2" height="4" fill="#bbb"/>');
    return s.join(""); },
  sch: { pins: (function(){ var o = { "14": [50, -20], "7": [50, 170] }; NAND_GATES.forEach(function(g, i){ o[g[0]] = [0, i * 40]; o[g[1]] = [0, i * 40 + 20]; o[g[2]] = [100, i * 40 + 10]; }); return o; })(), box: [0, -30, 104, 210],
    draw: function(p){ var s = ['<rect x="18" y="-10" width="64" height="170" rx="4" fill="none" stroke="var(--sch-ink-2)" stroke-width=".8" stroke-dasharray="3 2"/>'];
      NAND_GATES.forEach(function(g, i){ var y = i * 40;
        s.push(SL(0, y, 30, y), SL(0, y + 20, 30, y + 20), '<path class="sbox" d="M30 ' + (y - 5) + ' H46 A15 15 0 0 1 46 ' + (y + 25) + ' H30 Z"/>', '<circle class="sbox" cx="64" cy="' + (y + 10) + '" r="3"/>', SL(67, y + 10, 100, y + 10));
        s.push(T(4, y - 3, g[0], "spnum"), T(4, y + 17, g[1], "spnum"), T(96, y + 7, g[2], "spnum", "end"), T(38, y + 13, (i + 1) + "/4", "spnum", "middle")); });
      s.push(SL(50, -20, 50, -10), T(54, -13, "VCC 14", "spnum"), SL(50, 160, 50, 170), T(54, 168, "GND 7", "spnum"), schLabel(p, 0, -18, "74HC00"));
      return s.join(""); } },
  sim: function(p, c){ c.nand("14", "7", NAND_GATES); }
};

var SEGPIN_A = { a: "10", b: "9", c: "8", d: "5", e: "4", f: "2", g: "3", dp: "7" };
TYPES.seg7a = {
  name: "7セグLED（アノードコモン）", cat: "出力", prefix: "7SEG",
  props: { color: "red" },
  ui: [{ k: "color", label: "色", type: "select", opts: [["red","赤"],["green","緑"],["blue","青"],["yellow","黄"]] }],
  desc: "NAR141S-B 相当。1番・6番（アノード）を＋5Vへ。セグメントのピンを0（L）にすると光る（抵抗を忘れずに）。溝をまたいで挿してね。",
  pins: [{ id: "1", x: 0, y: 0, name: "1 アノード" }, { id: "2", x: 10, y: 0, name: "2 f" }, { id: "3", x: 20, y: 0, name: "3 g" }, { id: "4", x: 30, y: 0, name: "4 e" }, { id: "5", x: 40, y: 0, name: "5 d" },
         { id: "10", x: 0, y: -30, name: "10 a" }, { id: "9", x: 10, y: -30, name: "9 b" }, { id: "8", x: 20, y: -30, name: "8 c" }, { id: "7", x: 30, y: -30, name: "7 DP" }, { id: "6", x: 40, y: -30, name: "6 アノード" }],
  links: [["1","6"]],
  box: [-7, -40, 54, 48],
  bb: function(p){ var c = LED_COLORS[p.props.color] || LED_COLORS.red, s = ['<g data-body="1"><rect x="-7" y="-38" width="54" height="44" rx="2" fill="#1f2022" stroke="#0c0c0d"/>'];
    s.push('<g transform="translate(20 -16) rotate(-90) translate(-6.5 -10) skewX(-8)">');
    Object.keys(SEG).forEach(function(k){ var q = SEG[k]; s.push('<line id="seg-' + p.id + '-' + k + '" x1="' + q[0][0] + '" y1="' + q[0][1] + '" x2="' + q[1][0] + '" y2="' + q[1][1] + '" stroke="#333436" stroke-width="3.2" stroke-linecap="round" data-on="' + c.glow + '"/>'); });
    s.push('</g><circle id="seg-' + p.id + '-dp" cx="30.5" cy="-24.5" r="1.8" fill="#333436" data-on="' + c.glow + '"/></g>');
    return s.join(""); },
  sch: { pins: { "10": [0, 0], "9": [0, 10], "8": [0, 20], "5": [0, 30], "4": [0, 40], "2": [0, 50], "3": [0, 60], "7": [0, 70], "1": [40, -20], "6": [60, -20] }, box: [0, -30, 64, 118],
    draw: function(p){ var s = ['<rect class="sbox" x="10" y="-8" width="50" height="82"/>'];
      ["a","b","c","d","e","f","g","dp"].forEach(function(k, i){ s.push(SL(0, i * 10, 10, i * 10), T(13, i * 10 + 3, k, "spin")); });
      s.push(SL(40, -20, 40, -8), SL(60, -20, 60, -8), T(50, -1, "A(+)", "spin", "middle"));
      s.push('<g transform="translate(34 14) scale(.8) skewX(-8)">'); Object.keys(SEG).forEach(function(k){ var q = SEG[k]; s.push('<line id="sseg-' + p.id + '-' + k + '" class="sseg" x1="' + q[0][0] + '" y1="' + q[0][1] + '" x2="' + q[1][0] + '" y2="' + q[1][1] + '"/>'); }); s.push('</g>');
      s.push(schLabel(p, 12, 84, "アノードコモン")); return s.join(""); } },
  sim: function(p, c){ var col = LED_COLORS[p.props.color] || LED_COLORS.red; Object.keys(SEGPIN_A).forEach(function(k){ c.diode("1", SEGPIN_A[k], col.vf, 20, k); }); }
};

var MCP_PIN = { "1":"CH0","2":"CH1","3":"CH2","4":"CH3","5":"CH4","6":"CH5","7":"CH6","8":"CH7","9":"DGND","10":"CS/SHDN","11":"DIN","12":"DOUT","13":"CLK","14":"AGND","15":"VREF","16":"VDD" };
TYPES.mcp3208 = {
  name: "MCP3208（ADコンバータ）", cat: "半導体", prefix: "IC",
  props: {},
  desc: "12bit・8chのADコンバータ。VDDとVREFを3.3V、AGNDとDGNDをGNDへ。CLK→GPIO11、DOUT→GPIO9、DIN→GPIO10、CS→GPIO8（CE0）。切れ込みの左側（下の列の左端）が1番ピン（CH0）。溝をまたいで挿してね。",
  pins: (function(){ var a = [];
    for (var i = 1; i <= 8; i++) a.push({ id: String(i), x: (i - 1) * G, y: 0, name: i + " " + MCP_PIN[i] });
    for (var j = 9; j <= 16; j++) a.push({ id: String(j), x: (16 - j) * G, y: -30, name: j + " " + MCP_PIN[j] });
    return a; })(),
  box: [-5, -34, 80, 38],
  bb: function(p){ var s = ['<g data-body="1"><rect x="-5" y="-27" width="80" height="24" rx="1.5" fill="#26282b" stroke="#111"/><path d="M-5 -19 a4 4 0 0 1 0 8" fill="#3a3d41"/><circle cx="1" cy="-7" r="1.6" fill="#3a3d41"/><text x="36" y="-12.5" class="pcbtxt xs" text-anchor="middle">MCP3208</text></g>'];
    for (var i = 0; i < 8; i++) s.push('<rect x="' + (i * 10 - 1.6) + '" y="-4" width="3.2" height="4" fill="#bbb"/><rect x="' + (i * 10 - 1.6) + '" y="-30" width="3.2" height="4" fill="#bbb"/>');
    return s.join(""); },
  sch: { pins: (function(){ var o = {}; for (var k = 0; k < 8; k++) o[String(k + 1)] = [0, k * 20]; [16,15,14,13,12,11,10,9].forEach(function(n, i){ o[String(n)] = [100, i * 20]; }); return o; })(), box: [0, -42, 104, 198],
    draw: function(p){ var s = ['<rect class="sbox" x="10" y="-12" width="80" height="164"/>'];
      for (var k = 0; k < 8; k++) s.push(SL(0, k * 20, 10, k * 20), T(13, k * 20 + 3, "CH" + k, "spin"));
      [16,15,14,13,12,11,10,9].forEach(function(n, i){ var nm = MCP_PIN[n]; s.push(SL(90, i * 20, 100, i * 20), T(87, i * 20 + 3, nm, "spin " + (/GND/.test(nm) ? "pgnd" : /V/.test(nm) ? "ppow" : ""), "end")); });
      s.push(schLabel(p, 10, -30, "MCP3208"));
      return s.join(""); } },
  sim: function(p, c){ c.res("16", "9", 6600, "VDD"); c.res("15", "14", 33000, "VREF"); }
};

TYPES.lm35 = {
  name: "温度センサ（LM35）", cat: "入力", prefix: "U",
  props: {},
  desc: "温度に比例した電圧を出す（10mV/℃）。文字のある平らな面を手前にして、左から +Vs・Vout・GND。+Vsは4V以上が必要（実習では5V）。VoutをMCP3208のCHへ。",
  pins: [{ id: "1", x: 0, y: 0, name: "+Vs（電源 4〜30V）" }, { id: "2", x: 10, y: 0, name: "Vout（出力 10mV/℃）" }, { id: "3", x: 20, y: 0, name: "GND" }],
  box: [-5, -24, 30, 28],
  bb: function(p){ return L(0, 0, 0, -8) + L(10, 0, 10, -8) + L(20, 0, 20, -8) + '<g data-body="1"><path d="M-4 -8 V-16 a14 9 0 0 1 28 0 V-8 Z" fill="#2b2d30" stroke="#121314"/><text x="10" y="-11" class="pcbtxt xs" text-anchor="middle">LM35</text></g>'; },
  sch: { pins: { "1": [0, 0], "2": [0, 20], "3": [0, 40] }, box: [-2, -16, 70, 64],
    draw: function(p){ return '<rect class="sbox" x="10" y="-8" width="44" height="56"/>' + SL(0, 0, 10, 0) + SL(0, 20, 10, 20) + SL(0, 40, 10, 40) + T(13, 3, "+Vs", "spin ppow") + T(13, 23, "Vout", "spin") + T(13, 43, "GND", "spin pgnd") + schLabel(p, 10, -12, "LM35"); } },
  sim: function(p, c){
    var sup = (netVolt(p.id + ":1") || 0) - (netVolt(p.id + ":3") || 0);
    c.res("1", "3", 80000, "Q");
    if (sup >= 4) c.src("2", "3", Math.max(0, lm35Temp(p.id) * 0.01), 80, "out");
    else c.res("2", "3", 1e6, "R");
  }
};
TYPES.dht11 = {
  name: "温湿度センサ（DHT11）", cat: "入力", prefix: "U",
  props: {},
  desc: "温度と湿度を数値（デジタル）で送るセンサ。左から DATA・VCC・GND。DATAをGPIO14（8番ピン）などへ、VCCは3.3V。Pythonでは import dht11（DHT11_Pythonと同じ使い方）で読める。",
  pins: [{ id: "D", x: 0, y: 0, name: "DATA" }, { id: "V", x: 10, y: 0, name: "VCC（3.3〜5.5V）" }, { id: "G", x: 20, y: 0, name: "GND" }],
  box: [-8, -52, 36, 56],
  bb: function(p){
    var s = [L(0, 0, 0, -6) + L(10, 0, 10, -6) + L(20, 0, 20, -6) + '<g data-body="1"><rect x="-8" y="-50" width="36" height="44" rx="2" fill="#2f6fb5" stroke="#1d4c80"/><rect x="-4" y="-47" width="28" height="30" rx="1.5" fill="#4d8fd6" stroke="#2a5f9e"/>'];
    for (var i = 0; i < 4; i++) for (var j = 0; j < 5; j++) s.push('<rect x="' + (-1.5 + i * 6.5) + '" y="' + (-44.5 + j * 5.5) + '" width="4" height="3" fill="#1f5694"/>');
    s.push('<text x="10" y="-10" class="pcbtxt xs" text-anchor="middle">DHT11</text></g>');
    return s.join("");
  },
  sch: { pins: { D: [0, 0], V: [0, 20], G: [0, 40] }, box: [-2, -16, 78, 64],
    draw: function(p){ return '<rect class="sbox" x="10" y="-8" width="56" height="56"/>' + SL(0, 0, 10, 0) + SL(0, 20, 10, 20) + SL(0, 40, 10, 40) + T(13, 3, "DATA", "spin") + T(13, 23, "VCC", "spin ppow") + T(13, 43, "GND", "spin pgnd") + schLabel(p, 10, -12, "DHT11"); } },
  sim: function(p, c){ c.res("V", "G", 1300, "Q"); c.res("D", "V", 10000, "PU"); }
};
TYPES.cds.desc = "フォトレジスタ（MI527相当）。明るいほど抵抗が小さくなる（暗い: 約1MΩ → 明るい: 約1kΩ）。「まわりの明るさ」を下げると手で覆ったのと同じ。";

var C6 = { RED: "#d6322e", BLK: "#222222", BLU: "#2e6fd6", YEL: "#f1c21b", GRN: "#2e9e48", ORG: "#ef7d1a", PUR: "#8a5cc7" };
function mcpBase(d){
  var bb = mkPart(d, "breadboard", 250, 60, {}, { sx: 0, sy: 0 });
  var pi = mkPart(d, "rpi", 100, 100, {}, { sx: -40, sy: 0 });
  var adc = mkPart(d, "mcp3208", H(bb, "f8")[0], H(bb, "f8")[1], {}, { sx: 260, sy: 60 });
  mkWire(d, [[100, 100], [180, 100], [180, 60], [250, 60]], C6.RED);
  mkWire(d, [[110, 120], [190, 120], [190, 70], [260, 70]], C6.BLK);
  mkWire(d, [H(bb, "a8"), H(bb, "TP8")], C6.RED);
  mkWire(d, [H(bb, "a9"), H(bb, "TP9")], C6.RED);
  mkWire(d, [H(bb, "a10"), H(bb, "TN10")], C6.BLK);
  mkWire(d, [H(bb, "a15"), H(bb, "TN15")], C6.BLK);
  mkWire(d, [[100, 210], [230, 210], [230, 84], [350, 84], H(bb, "b11")], C6.BLU);
  mkWire(d, [[100, 200], [222, 200], [222, 81], [360, 81], H(bb, "c12")], C6.GRN);
  mkWire(d, [[100, 190], [214, 190], [214, 78], [370, 78], H(bb, "d13")], C6.ORG);
  mkWire(d, [[110, 210], [238, 210], [238, 87], [380, 87], H(bb, "b14")], C6.PUR);
  return { bb: bb, pi: pi, adc: adc };
}
function lm35On(d, bb){
  mkPart(d, "lm35", H(bb, "c20")[0], H(bb, "c20")[1], {}, { sx: 460, sy: 0 });
  mkWire(d, [[110, 110], [196, 110], [196, 40], [H(bb, "a20")[0], 40], H(bb, "a20")], C6.ORG);
  mkWire(d, [H(bb, "a22"), H(bb, "TN22")], C6.BLK);
  mkWire(d, [H(bb, "e21"), [H(bb, "e21")[0], 150], [300, 150], [300, 170], H(bb, "g8")], C6.YEL);
}

TYPES.adt7410 = {
  name: "温度センサ（ADT7410・I2C）", cat: "入力", prefix: "U",
  props: {},
  desc: "I2Cでつなぐ高精度の温度センサ（13bit、0.0625℃刻み）。アドレスは0x48。VDDを3.3V、GNDをGND、SDAをGPIO2（3番ピン）、SCLをGPIO3（5番ピン）へ。実物はモジュールの印字でピンの並びを確認してね。",
  pins: [{ id: "V", x: 0, y: 0, name: "VDD（3.3V）" }, { id: "G", x: 10, y: 0, name: "GND" }, { id: "D", x: 20, y: 0, name: "SDA" }, { id: "C", x: 30, y: 0, name: "SCL" }],
  box: [-6, -30, 42, 34],
  bb: function(p){ return L(0, 0, 0, -5) + L(10, 0, 10, -5) + L(20, 0, 20, -5) + L(30, 0, 30, -5) + '<g data-body="1"><rect x="-6" y="-29" width="42" height="24" rx="1.5" fill="#1f5f9e" stroke="#123d68"/><rect x="9" y="-24" width="12" height="10" rx="1" fill="#26282b"/><text x="15" y="-8" class="pcbtxt xs" text-anchor="middle">ADT7410</text><circle cx="-2" cy="-25" r="1.6" fill="#c9a24a"/><circle cx="32" cy="-25" r="1.6" fill="#c9a24a"/></g>'; },
  sch: { pins: { V: [0, 0], G: [0, 20], D: [0, 40], C: [0, 60] }, box: [-2, -16, 80, 84],
    draw: function(p){ return '<rect class="sbox" x="10" y="-8" width="58" height="76"/>' + SL(0, 0, 10, 0) + SL(0, 20, 10, 20) + SL(0, 40, 10, 40) + SL(0, 60, 10, 60) + T(13, 3, "VDD", "spin ppow") + T(13, 23, "GND", "spin pgnd") + T(13, 43, "SDA", "spin") + T(13, 63, "SCL", "spin") + schLabel(p, 10, -12, "ADT7410 0x48"); } },
  sim: function(p, c){ c.res("V", "G", 16000, "Q"); }
};
TYPES.lcd0802 = {
  name: "LCD 8文字×2行（ST7032・I2C）", cat: "出力", prefix: "LCD",
  props: {},
  desc: "I2Cでつなぐ8文字×2行の文字LCD（コントローラST7032、アドレス0x3e）。左から 3.3V・SDA・SCL・LED・GND・RST。授業ではRaspberry Piの1・3・5・7・9・11番ピンに直接挿す。初期化（setup_st7032）しないと何も表示されないよ。",
  pins: [{ id: "V", x: 0, y: 0, name: "3.3V" }, { id: "D", x: 10, y: 0, name: "SDA" }, { id: "C", x: 20, y: 0, name: "SCL" }, { id: "L", x: 30, y: 0, name: "LED（バックライト）" }, { id: "G", x: 40, y: 0, name: "GND" }, { id: "R", x: 50, y: 0, name: "RST（リセット）" }],
  box: [-8, -4, 66, 50],
  bb: function(p){
    var s = ['<g data-body="1"><rect x="-8" y="4" width="66" height="42" rx="2" fill="#2d6b3c" stroke="#1d4627"/><rect x="-5" y="7" width="60" height="30" rx="1.5" fill="#3a3d36" stroke="#22241f"/><rect id="lcdbl-' + p.id + '" x="-2" y="10" width="54" height="24" fill="#9fb53a"/>'];
    for (var r = 0; r < 2; r++) for (var i = 0; i < 8; i++){
      var x = -0.5 + i * 6.6, y = 11.5 + r * 11.4;
      s.push('<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="5.6" height="9" fill="#000" opacity=".07"/><text id="lcd-' + p.id + '-' + (r * 8 + i) + '" x="' + (x + 2.8).toFixed(1) + '" y="' + (y + 7.6).toFixed(1) + '" text-anchor="middle" font-family="ui-monospace, Menlo, Consolas, monospace" font-size="7.4" font-weight="700" fill="#1c2410"></text>');
    }
    s.push('<text x="25" y="42.5" class="pcbtxt xs" text-anchor="middle">AQM0802</text></g>');
    for (var k = 0; k < 6; k++) s.push('<rect x="' + (k * 10 - 1.4) + '" y="-1" width="2.8" height="6" fill="#bbb"/>');
    return s.join("");
  },
  sch: { pins: { V: [0, 0], D: [0, 20], C: [0, 40], L: [0, 60], G: [0, 80], R: [0, 100] }, box: [-2, -16, 96, 124],
    draw: function(p){ var s = ['<rect class="sbox" x="10" y="-8" width="74" height="116"/>'], nm = ["3.3V", "SDA", "SCL", "LED", "GND", "RST"], cl = ["ppow", "", "", "", "pgnd", ""];
      nm.forEach(function(n, i){ s.push(SL(0, i * 20, 10, i * 20), T(13, i * 20 + 3, n, "spin " + cl[i])); });
      s.push(schLabel(p, 10, -12, "LCD ST7032 0x3e")); return s.join(""); } },
  sim: function(p, c){ c.res("V", "G", 11000, "Q"); c.res("R", "V", 10000, "PU"); c.diode("L", "G", 2.0, 150, "BL"); }
};

function railH(bb, name, col){ if (col % 6 === 0) col -= 1; return H(bb, name + col); }
function i2cBase(d){
  var bb = mkPart(d, "breadboard", 250, 60, {}, { sx: 0, sy: 0 });
  var pi = mkPart(d, "rpi", 100, 100, {}, { sx: -40, sy: 0 });
  mkWire(d, [[100, 100], [180, 100], [180, 60], [250, 60]], C6.RED);
  mkWire(d, [[110, 120], [190, 120], [190, 70], [260, 70]], C6.BLK);
  return { bb: bb, pi: pi };
}
function i2cPiWires(d, bb, sdaCol, sclCol){
  mkWire(d, [[100, 110], [160, 116], [160, 150], [H(bb, "e" + sdaCol)[0], 150], H(bb, "e" + sdaCol)], C6.BLU);
  mkWire(d, [[100, 120], [154, 128], [154, 155], [H(bb, "e" + sclCol)[0], 155], H(bb, "e" + sclCol)], C6.YEL);
}
function adtOn(d, bb, col, sx, sy){
  mkPart(d, "adt7410", H(bb, "c" + col)[0], H(bb, "c" + col)[1], {}, { sx: sx, sy: sy });
  mkWire(d, [H(bb, "a" + col), railH(bb, "TP", col)], C6.RED);
  mkWire(d, [H(bb, "a" + (col + 1)), railH(bb, "TN", col + 1)], C6.BLK);
}
function lcdOn(d, bb, col, sdaCol, sclCol, sx, sy){
  mkPart(d, "lcd0802", H(bb, "c" + col)[0], H(bb, "c" + col)[1], {}, { sx: sx, sy: sy });
  mkWire(d, [H(bb, "a" + col), railH(bb, "TP", col)], C6.RED);
  mkWire(d, [H(bb, "b" + (col + 1)), H(bb, "b" + sdaCol)], C6.BLU);
  mkWire(d, [H(bb, "a" + (col + 2)), H(bb, "a" + sclCol)], C6.YEL);
  mkWire(d, [H(bb, "a" + (col + 4)), railH(bb, "TN", col + 4)], C6.BLK);
  mkWire(d, [H(bb, "a" + (col + 5)), railH(bb, "TP", col + 5)], C6.RED);
}
function bottomRails(d, bb){
  mkWire(d, [H(bb, "TP29"), [H(bb, "TP29")[0] + 18, H(bb, "TP29")[1]], [H(bb, "BP29")[0] + 18, H(bb, "BP29")[1]], H(bb, "BP29")], C6.RED);
  mkWire(d, [H(bb, "TN29"), [H(bb, "TN29")[0] + 26, H(bb, "TN29")[1]], [H(bb, "BN29")[0] + 26, H(bb, "BN29")[1]], H(bb, "BN29")], C6.BLK);
}

var CATS = ["基本","マイコン","電源","受動部品","入力","出力","半導体"];
var LIB_ORDER = ["breadboard","rpi","arduino","psu","battery","resistor","sipr","rarr","pot","ccap","ecap","tact","slide","dipsw4","cds","led","seg7","seg7a","buzzer","motor","servo","npn","ne555","hc00","mcp3208","lm35","dht11","adt7410","lcd0802"];
function pinsOf(p){ var t = TYPES[p.type]; return t.pinsOf ? t.pinsOf(p) : t.pins; }
function boxOf(p){ var t = TYPES[p.type]; return typeof t.box === "function" ? t.box(p) : t.box; }

/* ===== ネットリスト ===== */
function UF(){ this.p = {}; }
UF.prototype.find = function(a){ var p = this.p; if (!(a in p)){ p[a] = a; return a; } while (p[a] !== a){ p[a] = p[p[a]]; a = p[a]; } return a; };
UF.prototype.union = function(a, b){ var x = this.find(a), y = this.find(b); if (x !== y) this.p[x] = y; };

function partWorldPins(p, view){
  var t = TYPES[p.type], out = [];
  if (view === "bb"){
    var ps = pinsOf(p);
    for (var i = 0; i < ps.length; i++){ var q = rotPt(ps[i].x, ps[i].y, p.r || 0); out.push({ id: ps[i].id, x: p.x + q[0], y: p.y + q[1], kind: ps[i].kind || t.kind || "lead", name: ps[i].name, bus: ps[i].bus }); }
  } else if (t.sch){
    var sp = t.sch.pins, names = {};
    pinsOf(p).forEach(function(pp){ names[pp.id] = pp.name; });
    Object.keys(sp).forEach(function(id){ var q = rotPt(sp[id][0], sp[id][1], p.sr || 0); out.push({ id: id, x: p.sx + q[0], y: p.sy + q[1], kind: "sch", name: names[id] || id }); });
  }
  return out;
}
function key(x, y){ return Math.round(x / G) + "," + Math.round(y / G); }

var NET = null;
function buildNetlist(doc){
  var all = new UF(), ufv = { bb: new UF(), sch: new UF() };
  var pts = { bb: {}, sch: {} }, info = {};
  function U(view, a, b){ all.union(a, b); if (view) ufv[view].union(a, b); else { ufv.bb.union(a, b); ufv.sch.union(a, b); } }
  doc.parts.forEach(function(p){
    var t = TYPES[p.type];
    ["bb","sch"].forEach(function(view){
      if (view === "sch" && !t.sch) return;
      partWorldPins(p, view).forEach(function(w){
        var ref = p.id + ":" + w.id;
        all.find(ref); ufv.bb.find(ref); ufv.sch.find(ref);
        var k = key(w.x, w.y); (pts[view][k] = pts[view][k] || []).push({ ref: ref, kind: w.kind, part: p.id, pin: w.id, x: w.x, y: w.y, board: !!t.isBoard });
        if (view === "bb") info[ref] = { part: p, pin: w.id, name: w.name, board: !!t.isBoard, bus: w.bus, x: w.x, y: w.y };
        else if (info[ref]) { info[ref].sx = w.x; info[ref].sy = w.y; }
      });
    });
    if (t.links) t.links.forEach(function(g){ for (var i = 1; i < g.length; i++) U(null, p.id + ":" + g[0], p.id + ":" + g[i]); });
    if (t.isBoard){ var first = {}; pinsOf(p).forEach(function(h){ var ref = p.id + ":" + h.id; if (first[h.bus]) U("bb", first[h.bus], ref); else first[h.bus] = ref; }); }
  });
  doc.wires.forEach(function(w){
    var v = w.view, a = w.id + ":0", b = w.id + ":1", e = [w.pts[0], w.pts[w.pts.length - 1]];
    U(v, a, b);
    [a, b].forEach(function(ref, i){ var k = key(e[i][0], e[i][1]); (pts[v][k] = pts[v][k] || []).push({ ref: ref, kind: "wire", wire: w.id, end: i, x: e[i][0], y: e[i][1] }); });
  });
  ["bb","sch"].forEach(function(view){
    var P = pts[view];
    Object.keys(P).forEach(function(k){
      var L = P[k]; if (L.length < 2) return;
      for (var i = 0; i < L.length; i++) for (var j = i + 1; j < L.length; j++){
        var a = L[i], b = L[j];
        if (a.part && a.part === b.part) continue;
        var ok;
        if (view === "sch") ok = true;
        else if (a.kind === "wire" || b.kind === "wire") ok = true;
        else ok = (a.kind === "lead" && b.kind === "female") || (a.kind === "female" && b.kind === "lead");
        if (ok) U(view, a.ref, b.ref);
      }
    });
  });
  var nets = {};
  Object.keys(all.p).forEach(function(r){ var root = all.find(r); (nets[root] = nets[root] || []).push(r); });
  NET = { all: all, uf: ufv, pts: pts, nets: nets, info: info };
  return NET;
}
function netOf(ref){ return NET ? NET.all.find(ref) : ref; }

/* 未配線の接続（ラッツネスト）をビューごとに計算 */
function ratsnest(view){
  if (!NET) return [];
  var lines = [], byId = {};
  DOC.parts.forEach(function(p){ byId[p.id] = p; });
  Object.keys(NET.nets).forEach(function(root){
    var refs = NET.nets[root], pins = [];
    refs.forEach(function(r){
      var inf = NET.info[r]; if (!inf || inf.board) return;
      if (view === "bb") pins.push({ ref: r, x: inf.x, y: inf.y });
      else if (inf.sx != null) pins.push({ ref: r, x: inf.sx, y: inf.sy });
    });
    if (pins.length < 2) return;
    var groups = {};
    pins.forEach(function(p){ var g = NET.uf[view].find(p.ref); (groups[g] = groups[g] || []).push(p); });
    var gs = Object.keys(groups).map(function(k){ return groups[k]; });
    if (gs.length < 2) return;
    var inTree = [gs[0]], rest = gs.slice(1);
    while (rest.length){
      var best = null;
      for (var i = 0; i < inTree.length; i++) for (var j = 0; j < rest.length; j++)
        inTree[i].forEach(function(a){ rest[j].forEach(function(b){ var d = (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y); if (!best || d < best.d) best = { d: d, a: a, b: b, j: j }; }); });
      lines.push({ x1: best.a.x, y1: best.a.y, x2: best.b.x, y2: best.b.y, net: root, ra: best.a.ref, rb: best.b.ref });
      inTree.push(rest[best.j]); rest.splice(best.j, 1);
    }
  });
  return lines;
}

/* ===== 回路シミュレーション（修正節点解析・区分線形） ===== */
var HW = { gpio: {}, manual: {} };
var SIM = { on: true, dirty: true, dynamic: false, t: 0, V: {}, info: {}, state: {}, warnings: [], nodeOf: {}, n: 0, readLv: {}, lastI: {} };

function prepareCircuit(){
  // ネット → ノード番号。GND（ラズパイ/ArduinoのGND）を基準にする
  var nodeOf = {}, n = 0, groundRoots = {};
  DOC.parts.forEach(function(p){
    var t = TYPES[p.type]; if (t.isBoard) return;
    pinsOf(p).forEach(function(pp){
      var root = netOf(p.id + ":" + pp.id);
      if (!(root in nodeOf)) nodeOf[root] = n++;
      if ((p.type === "rpi" && PI_PINS[pp.id] === "GND") || (p.type === "arduino" && pp.name === "GND")) groundRoots[root] = true;
    });
  });
  SIM.nodeOf = nodeOf; SIM.n = n; SIM.groundRoots = groundRoots;
  DOC.parts.forEach(function(p){ if (p.type === "hc00" && SIM.state[p.id]) SIM.state[p.id].vcc = 0; });
  SIM.dynamic = DOC.parts.some(function(p){ return p.type === "ccap" || p.type === "ecap" || p.type === "ne555"; });
  SIM.dirty = true;
  SIM.refs = null;
}

function Stamp(n){ this.n = n; this.A = new Float64Array(n * n); this.b = new Float64Array(n); }
Stamp.prototype.g = function(a, b, g){ var n = this.n, A = this.A; if (a >= 0){ A[a * n + a] += g; } if (b >= 0){ A[b * n + b] += g; } if (a >= 0 && b >= 0){ A[a * n + b] -= g; A[b * n + a] -= g; } };
Stamp.prototype.i = function(a, b, x){ if (a >= 0) this.b[a] += x; if (b >= 0) this.b[b] -= x; };
Stamp.prototype.m = function(r, c, v){ if (r >= 0 && c >= 0) this.A[r * this.n + c] += v; };
Stamp.prototype.solve = function(){
  var n = this.n, A = this.A, b = this.b, x = new Float64Array(n);
  for (var k = 0; k < n; k++){
    var piv = k, mx = Math.abs(A[k * n + k]);
    for (var i = k + 1; i < n; i++){ var v = Math.abs(A[i * n + k]); if (v > mx){ mx = v; piv = i; } }
    if (mx < 1e-18) continue;
    if (piv !== k){ for (var j = 0; j < n; j++){ var t = A[k * n + j]; A[k * n + j] = A[piv * n + j]; A[piv * n + j] = t; } var tb = b[k]; b[k] = b[piv]; b[piv] = tb; }
    for (var i2 = k + 1; i2 < n; i2++){ var f = A[i2 * n + k] / A[k * n + k]; if (f === 0) continue; for (var j2 = k; j2 < n; j2++) A[i2 * n + j2] -= f * A[k * n + j2]; b[i2] -= f * b[k]; }
  }
  for (var r = n - 1; r >= 0; r--){ var s = b[r]; for (var c = r + 1; c < n; c++) s -= A[r * n + c] * x[c]; x[r] = Math.abs(A[r * n + r]) < 1e-18 ? 0 : s / A[r * n + r]; }
  return x;
};

function buildElements(t, dt){
  var els = [], idx = SIM.nodeOf;
  DOC.parts.forEach(function(p){
    var ty = TYPES[p.type]; if (!ty.sim) return;
    var st = SIM.state[p.id] = SIM.state[p.id] || {};
    function nd(pin){ var r = netOf(p.id + ":" + pin); return r in idx ? idx[r] : -1; }
    var c = {
      t: t,
      pressed: function(id){ return !!UI.pressed[id]; },
      res: function(a, b, r, tag){ els.push({ k: "R", a: nd(a), b: nd(b), g: 1 / r, p: p.id, tag: tag }); },
      src: function(a, b, e, rs, tag){ els.push({ k: "S", a: nd(a), b: nd(b), e: e, g: 1 / rs, p: p.id, tag: tag }); },
      diode: function(a, b, vf, rs, tag){ var key = "d_" + tag; els.push({ k: "D", a: nd(a), b: nd(b), vf: vf, g: 1 / rs, p: p.id, tag: tag, st: st, key: key }); },
      cap: function(a, b, C, tag){ var key = "c_" + tag; if (st[key] == null) st[key] = 0; els.push({ k: "C", a: nd(a), b: nd(b), C: C, dt: dt, p: p.id, tag: tag, st: st, key: key }); },
      npn: function(b, cc, e, beta, tag){ els.push({ k: "Q", b: nd(b), c: nd(cc), e: nd(e), beta: beta, p: p.id, tag: tag, st: st }); },
      nand: function(vcc, gnd, gates){ var n = { vcc: nd(vcc), gnd: nd(gnd) }; gates.forEach(function(g, i){ n["a" + i] = nd(g[0]); n["b" + i] = nd(g[1]); n["y" + i] = nd(g[2]); }); if (!st.q) st.q = [0,0,0,0]; els.push({ k: "G", n: n, p: p.id, tag: "IC", st: st, cnt: gates.length }); },
      ic555: function(){ els.push({ k: "555", n: { gnd: nd("1"), trg: nd("2"), out: nd("3"), rst: nd("4"), thr: nd("6"), dis: nd("7"), vcc: nd("8") }, p: p.id, tag: "IC", st: st }); }
    };
    ty.sim(p, c);
  });
  return els;
}

function stampAll(S, els, V){
  for (var i = 0; i < els.length; i++){
    var e = els[i];
    switch (e.k){
      case "R": S.g(e.a, e.b, e.g); break;
      case "S": S.g(e.a, e.b, e.g); S.i(e.a, e.b, e.e * e.g); break;
      case "D": if (e.st[e.key]){ S.g(e.a, e.b, e.g); S.i(e.a, e.b, e.vf * e.g); } else S.g(e.a, e.b, 1e-9); break;
      case "C": if (e.dt > 0){ var gc = e.C / e.dt; S.g(e.a, e.b, gc); S.i(e.a, e.b, gc * e.st[e.key]); } else S.g(e.a, e.b, 1e-9); break;
      case "Q": {
        var m = e.st.m || "off", gbe = 1 / 20;
        S.g(e.c, e.e, 1e-8);
        if (m === "off"){ S.g(e.b, e.e, 1e-9); break; }
        S.g(e.b, e.e, gbe); S.i(e.b, e.e, 0.65 * gbe);
        if (m === "act"){ var gm = e.beta * gbe; S.m(e.c, e.b, gm); S.m(e.c, e.e, -gm); S.m(e.e, e.b, -gm); S.m(e.e, e.e, gm); S.i(e.c, e.e, gm * 0.65); }
        else { S.g(e.c, e.e, 0.5); S.i(e.c, e.e, 0.1 * 0.5); }
        break;
      }
      case "G": {
        var ng = e.n, sg = e.st, vg = sg.vcc || 0;
        S.g(ng.vcc, ng.gnd, 1 / 20000);
        for (var gi = 0; gi < e.cnt; gi++){ S.g(ng["y" + gi], ng.gnd, 1 / 25); S.i(ng["y" + gi], ng.gnd, (sg.q[gi] ? vg : 0) / 25); }
        break;
      }
      case "555": {
        var n = e.n, st = e.st, vcc = st.vcc || 0;
        S.g(n.vcc, n.gnd, 1 / 8000);
        S.g(n.out, n.gnd, 1 / 10); S.i(n.out, n.gnd, (st.q ? Math.max(0, vcc - 1.5) : 0) / 10);
        if (!st.q) S.g(n.dis, n.gnd, 1 / 15);
        break;
      }
    }
  }
}
function vOf(V, i){ return i < 0 ? 0 : V[i]; }
function updateModes(els, V){
  var ch = false;
  for (var i = 0; i < els.length; i++){
    var e = els[i];
    if (e.k === "D"){
      var vd = vOf(V, e.a) - vOf(V, e.b), on = e.st[e.key];
      if (on){ if ((vd - e.vf) * e.g < -1e-9){ e.st[e.key] = false; ch = true; } }
      else if (vd > e.vf + 1e-6){ e.st[e.key] = true; ch = true; }
    } else if (e.k === "Q"){
      var vbe = vOf(V, e.b) - vOf(V, e.e), vce = vOf(V, e.c) - vOf(V, e.e), m = e.st.m || "off", nm = m;
      var ib = (vbe - 0.65) / 20;
      if (m === "off"){ if (vbe > 0.65 + 1e-6) nm = "act"; }
      else if (ib < -1e-9) nm = "off";
      else if (m === "act"){ if (vce < 0.12) nm = "sat"; }
      else if (m === "sat"){ var ic = (vce - 0.1) * 0.5; if (ic > e.beta * ib * 1.0001 || ic < 0) nm = "act"; }
      if (nm !== m){ e.st.m = nm; ch = true; }
    } else if (e.k === "G"){
      var g0 = vOf(V, e.n.gnd), vc = vOf(V, e.n.vcc) - g0;
      if (Math.abs(vc - (e.st.vcc || 0)) > 0.01){ e.st.vcc = vc; ch = true; }
      for (var q = 0; q < e.cnt; q++){
        var hiA = vOf(V, e.n["a" + q]) - g0 > vc / 2, hiB = vOf(V, e.n["b" + q]) - g0 > vc / 2;
        var out = vc > 2 ? ((hiA && hiB) ? 0 : 1) : 0;
        if (e.st.q[q] !== out){ e.st.q[q] = out; ch = true; }
      }
    }
  }
  return ch;
}
function elCurrent(e, V){
  switch (e.k){
    case "R": return (vOf(V, e.a) - vOf(V, e.b)) * e.g;
    case "S": return (e.e - (vOf(V, e.a) - vOf(V, e.b))) * e.g;
    case "D": return e.st[e.key] ? Math.max(0, (vOf(V, e.a) - vOf(V, e.b) - e.vf) * e.g) : 0;
    case "C": return e.dt > 0 ? (vOf(V, e.a) - vOf(V, e.b) - e.st[e.key]) * e.C / e.dt : 0;
    case "Q": { var m = e.st.m || "off"; if (m === "off") return 0; var ib = Math.max(0, (vOf(V, e.b) - vOf(V, e.e) - 0.65) / 20); return m === "act" ? e.beta * ib : Math.max(0, (vOf(V, e.c) - vOf(V, e.e) - 0.1) * 0.5); }
  }
  return 0;
}

function solveStep(t, dt){
  var n = SIM.n;
  var els = buildElements(t, dt);
  // 基準（GND）を決める：GNDにつながっていない回路は、電池の－や最初のノードを基準にする
  var uf = new UF(), gRoot = {};
  for (var i = 0; i < n; i++) uf.find(i);
  els.forEach(function(e){ var ns = e.k === "Q" ? [e.b, e.c, e.e] : e.n ? Object.keys(e.n).map(function(k){ return e.n[k]; }) : [e.a, e.b]; ns = ns.filter(function(x){ return x >= 0; }); for (var j = 1; j < ns.length; j++) uf.union(ns[0], ns[j]); });
  var gnd = {};
  Object.keys(SIM.groundRoots).forEach(function(r){ if (r in SIM.nodeOf) gnd[SIM.nodeOf[r]] = true; });
  var compHasG = {};
  Object.keys(gnd).forEach(function(g){ compHasG[uf.find(+g)] = true; });
  els.forEach(function(e){ if (e.k === "S" && e.b >= 0){ var c = uf.find(e.b); if (!compHasG[c]){ compHasG[c] = true; gnd[e.b] = true; } } });
  for (var k = 0; k < n; k++){ var cr = uf.find(k); if (!compHasG[cr]){ compHasG[cr] = true; gnd[k] = true; } }
  // ノード番号を圧縮（GNDノードは -1）
  var map = new Int32Array(n), m = 0;
  for (var q = 0; q < n; q++) map[q] = gnd[q] ? -1 : m++;
  function R(x){ return x < 0 ? -1 : map[x]; }
  els.forEach(function(e){ if (e.k === "Q"){ e.b = R(e.b); e.c = R(e.c); e.e = R(e.e); } else if (e.n){ Object.keys(e.n).forEach(function(kk){ e.n[kk] = R(e.n[kk]); }); } else { e.a = R(e.a); e.b = R(e.b); } });
  var V = new Float64Array(m), it;
  for (it = 0; it < 60; it++){
    var S = new Stamp(m);
    for (var d = 0; d < m; d++) S.A[d * m + d] += 1e-9;
    stampAll(S, els, V);
    V = S.solve();
    if (!updateModes(els, V)) break;
  }
  // 状態の更新（コンデンサ・555）
  els.forEach(function(e){
    if (e.k === "C" && dt > 0) e.st[e.key] = vOf(V, e.a) - vOf(V, e.b);
    if (e.k === "555"){
      var g = vOf(V, e.n.gnd), vcc = vOf(V, e.n.vcc) - g, st = e.st;
      st.vcc = vcc;
      if (vcc < 1.5 || vOf(V, e.n.rst) - g < 0.7) st.q = false;
      else if (vOf(V, e.n.trg) - g < vcc / 3) st.q = true;
      else if (vOf(V, e.n.thr) - g > vcc * 2 / 3) st.q = false;
    }
  });
  return { V: V, map: map, els: els };
}

function simulate(dtReal){
  if (!NET) return;
  var pwm = Object.keys(HW.gpio).some(function(k){ var g = HW.gpio[k]; return g.mode === "out" && g.level > 0 && g.level < 1; });
  var K = 1, h = 0;
  if (SIM.dynamic || pwm){ K = clamp(Math.ceil(dtReal / 0.001), 1, 24); h = dtReal / K; }
  else h = SIM.dynamic ? dtReal : 0;
  var acc = {}, last = null;
  for (var s = 0; s < K; s++){
    SIM.t += (SIM.dynamic || pwm) ? h : dtReal;
    var r = solveStep(SIM.t, SIM.dynamic ? h : 0);
    r.els.forEach(function(e){ var id = e.p + "|" + e.tag; acc[id] = (acc[id] || 0) + elCurrent(e, r.V) / K; if (e.k === "Q") acc[e.p + "|mode"] = e.st.m || "off"; });
    last = r;
    readGpio(r);
    window.LabScope?.step(r);
  }
  SIM.I = acc; SIM.last = last;
  // ネット電圧
  var Vn = {};
  Object.keys(SIM.nodeOf).forEach(function(root){ var i = SIM.nodeOf[root], j = last.map[i]; Vn[root] = j < 0 ? 0 : last.V[j]; });
  SIM.V = Vn;
  SIM.dirty = false;
  computeWarnings();
}
function netVolt(ref){ var r = netOf(ref); return r in SIM.V ? SIM.V[r] : null; }
function readGpio(r){
  var pi = DOC.parts.filter(function(p){ return p.type === "rpi"; })[0];
  Object.keys(HW.gpio).forEach(function(k){
    var b = +k, g = HW.gpio[b]; if (g.mode !== "in") return;
    var v = 0;
    if (pi){ var root = netOf(pi.id + ":" + BCM_TO_PHYS[b]); var i = SIM.nodeOf[root]; if (i != null){ var j = r.map[i]; v = j < 0 ? 0 : r.V[j]; } }
    var prev = g.read, lv = prev == null ? (v > 1.6 ? 1 : 0) : (v > 1.8 ? 1 : v < 1.2 ? 0 : prev);
    g.volt = v;
    if (prev != null && lv !== prev){
      if (UI.chatter){ var other = 1 - lv; [lv, other, lv, other, lv].forEach(function(x, i){ PyEngine.pushEdge(b, x, i * 0.0015); }); }
      else PyEngine.pushEdge(b, lv);
    }
    g.read = lv;
  });
}

function computeWarnings(){
  var w = [], I = SIM.I || {};
  DOC.parts.forEach(function(p){
    var g = function(tag){ return I[p.id + "|" + tag] || 0; };
    if (p.type === "led"){ var a = g("D"); if (a > 0.03) w.push({ p: p.id, lv: "bad", t: p.label + " に " + fmtI(a) + " 流れてる。LEDが壊れるレベル！抵抗を入れよう" }); else if (a > 0.021) w.push({ p: p.id, lv: "warn", t: p.label + " の電流が大きめ（" + fmtI(a) + "）" });
      var va = netVolt(p.id + ":a"), vk = netVolt(p.id + ":k"); if (va != null && vk != null && vk - va > 1.2) w.push({ p: p.id, lv: "warn", t: p.label + " が逆向きかも（長い足を＋側に）" }); }
    if (p.type === "seg7" || p.type === "seg7a"){ ["a","b","c","d","e","f","g","dp"].forEach(function(k){ if (g(k) > 0.03) w.push({ p: p.id, lv: "bad", t: p.label + " の " + k + " に " + fmtI(g(k)) + "。各セグメントに抵抗が必要" }); }); }
    if (p.type === "resistor"){ var ir = g("R"), pw = ir * ir / (1 / Math.max(0.01, p.props.r)) ; pw = ir * ir * p.props.r; if (pw > 0.25) w.push({ p: p.id, lv: pw > 0.5 ? "bad" : "warn", t: p.label + " の消費電力 " + (pw * 1000).toFixed(0) + "mW（1/4W抵抗の上限は250mW）" }); }
    if (p.type === "psu" && g("src") > 1.0) w.push({ p: p.id, lv: "bad", t: p.label + " がショートしてる（" + fmtI(g("src")) + "）" });
    if (p.type === "battery" && g("src") > 1.0) w.push({ p: p.id, lv: "bad", t: p.label + " がショートしてる（" + fmtI(g("src")) + "）" });
    if (p.type === "rpi"){
      if (g("3v3") > 0.5) w.push({ p: p.id, lv: "bad", t: "3.3V がショートしてる！（" + fmtI(g("3v3")) + "）" });
      if (g("5v") > 1.0) w.push({ p: p.id, lv: "bad", t: "5V がショートしてる！（" + fmtI(g("5v")) + "）" });
      for (var b = 0; b <= 27; b++){ var gi = Math.abs(g("g" + b)), gs = HW.gpio[b]; if (gs && gs.mode === "out"){ if (gi > 0.05) w.push({ p: p.id, lv: "bad", t: "GPIO" + b + " に " + fmtI(gi) + "。ショート寸前（GPIOは16mAまで）" }); else if (gi > 0.016) w.push({ p: p.id, lv: "warn", t: "GPIO" + b + " の電流が大きい（" + fmtI(gi) + "、目安16mAまで）" }); } }
    }
    if (p.type === "arduino" && g("5v") > 1.0) w.push({ p: p.id, lv: "bad", t: "Arduinoの5Vがショートしてる！" });
    if (p.type === "ecap"){ var vp = netVolt(p.id + ":p"), vn = netVolt(p.id + ":n"); if (vp != null && vn != null && vn - vp > 0.5) w.push({ p: p.id, lv: "bad", t: p.label + " の＋－が逆！電解コンデンサは極性に注意" }); }
    if (p.type === "motor" || p.type === "buzzer"){
      DOC.parts.forEach(function(pi){ if (pi.type !== "rpi") return; for (var b2 = 0; b2 <= 27; b2++){ var r1 = netOf(pi.id + ":" + BCM_TO_PHYS[b2]); if (p.type === "motor" && (netOf(p.id + ":1") === r1 || netOf(p.id + ":2") === r1) && HW.gpio[b2] && HW.gpio[b2].mode === "out") w.push({ p: p.id, lv: "warn", t: p.label + " をGPIOで直接動かしてる。トランジスタ経由にしよう" }); } });
    }
  });
  var piw = DOC.parts.filter(function(q){ return q.type === "rpi"; })[0];
  DOC.parts.forEach(function(p){ if (p.type !== "mcp3208") return;
    if (piw){ var m = mcpSpiCheck(p, piw, 0); if (m.length) w.push({ p: p.id, lv: "warn", t: p.label + "（MCP3208）のSPI配線が足りない: " + m[0] + (m.length > 1 ? " ほか" + (m.length - 1) + "本" : "") }); }
    var vd = (netVolt(p.id + ":16") || 0) - (netVolt(p.id + ":9") || 0); if (vd < 2.7) w.push({ p: p.id, lv: "warn", t: p.label + "（MCP3208）のVDD（16番）とDGND（9番）に3.3Vをつないでね" });
  });
  DOC.parts.forEach(function(p){
    if (p.type === "lm35"){ var sv = (netVolt(p.id + ":1") || 0) - (netVolt(p.id + ":3") || 0); if (sv < 4) w.push({ p: p.id, lv: "warn", t: p.label + "（LM35）の+Vs（左の足）に4V以上が必要。実習では5V（2番・4番ピン）につなごう" }); }
    if (p.type === "dht11"){
      var dv = (netVolt(p.id + ":V") || 0) - (netVolt(p.id + ":G") || 0); if (dv < 3) w.push({ p: p.id, lv: "warn", t: p.label + "（DHT11）のVCCとGNDに3.3Vをつないでね" });
      if (piw){ var dr = netOf(p.id + ":D"), okd = false; for (var b6 = 0; b6 <= 27; b6++) if (netOf(piw.id + ":" + BCM_TO_PHYS[b6]) === dr) okd = true; if (!okd) w.push({ p: p.id, lv: "warn", t: p.label + "（DHT11）のDATAがGPIOにつながってないよ（例: GPIO14＝8番ピン）" }); }
    }
  });
  DOC.parts.forEach(function(p){
    if (I2C_ADDR[p.type] == null || !piw) return;
    if (i2cFind(I2C_ADDR[p.type]) !== p) w.push({ p: p.id, lv: "warn", t: p.label + "（I2C 0x" + I2C_ADDR[p.type].toString(16) + "）: " + i2cMiss(I2C_ADDR[p.type]) });
  });
  SIM.warnings = w;
}

/* ===== アプリ本体 ===== */
var DOC = null;
var UI = { view: "bb", sel: null, cam: { bb: { s: 1.6, x: 40, y: 20 }, sch: { s: 1.3, x: 40, y: 40 } }, pressed: {}, chatter: false, sound: false, showVolt: true, hover: null, tab: "prop", showAllGpio: false, adcNoise: true };
var UNDO = [], REDO = [];
var STORE_KEY = "haisen-lab:autosave", SAVES_KEY = "haisen-lab:saves";

var CODE_SAMPLES = {
  ex51: { name: "ex5-1 AD変換（MCP3208）", code:
"from gpiozero import MCP3208\nfrom time import sleep\n\nadc0 = MCP3208(0)\n\ntry:\n    while True:\n        inputVal0 = adc0.value\n        print(\"value:{:.3f} raw:{} voltage:{:.2f}V\".format(inputVal0, round(inputVal0 * 4095), inputVal0 * 3.3))\n        sleep(0.2)\nexcept KeyboardInterrupt:\n    pass\n\nadc0.close()\n" },
  ex52: { name: "ex5-2 matplotlib（乱数のグラフ）", code:
"# 事前にsudo apt install fonts-noto-cjk を実行しておくこと\nimport matplotlib.pyplot as plt\nfrom matplotlib.animation import FuncAnimation\nimport random\n\n# 日本語フォントの指定(グラフの日本語表示用)\nplt.rcParams[\"font.family\"] = \"Noto Sans CJK JP\"\n\n# グラフに表示するデータの個数\nMAX_ITEMS = 50\n# データを保存するリスト（最初は0で埋める）\ndata_list = [0] * MAX_ITEMS\n\n# グラフの準備\nfig, ax = plt.figure(), plt.subplot()\n# グラフの線オブジェクト\nline, = ax.plot(range(MAX_ITEMS), data_list)\n\n# 軸の固定\nax.set_ylim(0, 1)  # Y軸は0.0～1.0の範囲\nax.set_xlabel(\"データ番号(右ほど新しい)\")\nax.set_ylabel(\"値(0.0〜1.0)\")\n\n# 更新用関数\n# この関数が一定時間ごとに繰り返し呼ばれる\ndef update(frame):\n    # 1. データを生成\n    # 今回はテスト用に0.0～1.0の乱数を作る\n    value = random.random()\n\n    # 2. データの更新（一番古いものを消して、新しいものを追加）\n    data_list.pop(0)\n    data_list.append(value)\n\n    # 3. グラフへの反映\n    line.set_ydata(data_list)\n\n    print(f\"現在の値: {value:.3f}\")  # 確認用\n\n# アニメーション開始\n# interval=200 は 200ミリ秒（0.2秒）ごとにupdateを呼ぶ\nani = FuncAnimation(fig, update, interval=200)\n\n# グラフを表示する（ここでプログラムがループする）\nplt.show()\n" },
  k51: { name: "課題5-1 可変抵抗の電圧をグラフ化", code:
"import matplotlib.pyplot as plt\nfrom matplotlib.animation import FuncAnimation\nfrom gpiozero import MCP3208\n\nplt.rcParams[\"font.family\"] = \"Noto Sans CJK JP\"\n\nMAX_ITEMS = 50\ndata_list = [0] * MAX_ITEMS\nadc0 = MCP3208(0)\n\nfig, ax = plt.figure(), plt.subplot()\nline, = ax.plot(range(MAX_ITEMS), data_list)\nax.set_ylim(0, 3.3)\nax.set_xlabel(\"データ番号(右ほど新しい)\")\nax.set_ylabel(\"電圧[V]\")\n\ndef update(frame):\n    voltage = adc0.value * 3.3\n    data_list.pop(0)\n    data_list.append(voltage)\n    line.set_ydata(data_list)\n    print(f\"電圧: {voltage:.2f}V\")\n\nani = FuncAnimation(fig, update, interval=200)\nplt.show()\nadc0.close()\n" },
  k52: { name: "発展5-2 測定値のばらつき", code:
"from gpiozero import MCP3208\nfrom time import sleep\n\nCOUNT = 100\nSTEP = 3.3 / 4096\n\nadc0 = MCP3208(0)\nvoltages = []\n\nfor i in range(COUNT):\n    voltage = adc0.value * 3.3\n    voltages.append(voltage)\n    print(f\"{i + 1:3d}: {voltage:.5f}V\")\n    sleep(0.2)\n\nadc0.close()\n\naverage = sum(voltages) / len(voltages)\nv_min = min(voltages)\nv_max = max(voltages)\nspread = v_max - v_min\n\nprint(f\"平均: {average:.5f}V\")\nprint(f\"最小: {v_min:.5f}V\")\nprint(f\"最大: {v_max:.5f}V\")\nprint(f\"最大-最小: {spread:.5f}V ({spread * 1000:.3f}mV)\")\nprint(f\"1段階分の電圧: {STEP:.6f}V\")\nprint(f\"最大-最小は1段階の {spread / STEP:.2f} 倍\")\n" },
  k53: { name: "発展5-3 移動平均でなめらかに", code:
"import matplotlib.pyplot as plt\nfrom matplotlib.animation import FuncAnimation\nfrom gpiozero import MCP3208\n\nplt.rcParams[\"font.family\"] = \"Noto Sans CJK JP\"\n\nMAX_ITEMS = 50\nraw_list = [0] * MAX_ITEMS\navg5_list = [0] * MAX_ITEMS\navg10_list = [0] * MAX_ITEMS\nhistory = []\nadc0 = MCP3208(0)\n\nfig, ax = plt.figure(), plt.subplot()\nline_raw, = ax.plot(range(MAX_ITEMS), raw_list, color=\"blue\", label=\"生の電圧\")\nline_avg5, = ax.plot(range(MAX_ITEMS), avg5_list, color=\"orange\", label=\"5点の移動平均\")\nline_avg10, = ax.plot(range(MAX_ITEMS), avg10_list, color=\"green\", label=\"10点の移動平均\")\nax.set_ylim(0, 3.3)\nax.set_xlabel(\"データ番号(右ほど新しい)\")\nax.set_ylabel(\"電圧[V]\")\nax.legend(loc=\"upper left\")\n\ndef moving_average(n):\n    recent = history[-n:]\n    return sum(recent) / len(recent)\n\ndef update(frame):\n    voltage = adc0.value * 3.3\n    history.append(voltage)\n    if len(history) > 10:\n        history.pop(0)\n    avg5 = moving_average(5)\n    avg10 = moving_average(10)\n    for data, value in ((raw_list, voltage), (avg5_list, avg5), (avg10_list, avg10)):\n        data.pop(0)\n        data.append(value)\n    line_raw.set_ydata(raw_list)\n    line_avg5.set_ydata(avg5_list)\n    line_avg10.set_ydata(avg10_list)\n    print(f\"生: {voltage:.5f}V  5点: {avg5:.5f}V  10点: {avg10:.5f}V\")\n\nani = FuncAnimation(fig, update, interval=200)\nplt.show()\nadc0.close()\n" },
  k54: { name: "発展5-4 しきい値（ルールA/B）", code:
"from gpiozero import MCP3208\nfrom time import sleep\n\nRULE = \"A\"\n\nadc0 = MCP3208(0)\nstate = \"LOW\"\n\ntry:\n    while True:\n        voltage = adc0.value * 3.3\n        if RULE == \"A\":\n            if voltage >= 1.65:\n                state = \"HIGH\"\n            else:\n                state = \"LOW\"\n        else:\n            if state == \"LOW\" and voltage >= 1.8:\n                state = \"HIGH\"\n            elif state == \"HIGH\" and voltage <= 1.5:\n                state = \"LOW\"\n        print(f\"{voltage:.3f}V {state}\")\n        sleep(0.2)\nexcept KeyboardInterrupt:\n    pass\n\nadc0.close()\n" },
  ex61: { name: "ex6-1 明るさでLEDを制御（CdS）", code:
"from gpiozero import MCP3208, LED\nfrom time import sleep\n\nadc0 = MCP3208(0)\nled = LED(25)\n\ntry:\n    while True:\n        inputVal0 = adc0.value\n        if inputVal0 < 0.5:\n            led.on()\n        else:\n            led.off()\n        print(inputVal0)\n        sleep(0.2)\n\nexcept KeyboardInterrupt:\n    pass\nfinally:\n    adc0.close()\n    led.close()\n" },
  ex62: { name: "ex6-2 LM35の温度測定", code:
"from gpiozero import MCP3208\nfrom time import sleep\n\n# --- 設定 ---\n# MCP3208のチャンネル0を使用\nadc = MCP3208(0)\n\n# 基準電圧 (ラズパイの3.3V)\nVREF = 3.3\n\ntry:\n    while True:\n        # adc.value は 0.0 〜 1.0 の割合で返ってくる\n        # これに基準電圧(3.3V)を掛けて、実際の電圧値を出す\n        voltage = adc.value * VREF\n\n        # LM35の仕様: 10mV(0.01V) = 1℃\n        # 電圧 / 0.01 = 温度\n        temperature = voltage / 0.01\n\n        print(f\"電圧: {voltage:.3f}V, 温度: {temperature:.1f}℃\")\n\n        sleep(1)\n\nexcept KeyboardInterrupt:\n    print(\"end\")\nfinally:\n    adc.close()\n" },
  ex63: { name: "ex6-3 DHT11の温湿度（example.py）", code:
"# DHT11_Python の example.py と同じ動き（配線ラボでは git clone しなくても import dht11 が使える）\nimport RPi.GPIO as GPIO\nimport dht11\nimport time\nimport datetime\n\n# initialize GPIO\nGPIO.setwarnings(True)\nGPIO.setmode(GPIO.BCM)\n\n# read data using pin 14\ninstance = dht11.DHT11(pin=14)\n\ntry:\n    while True:\n        result = instance.read()\n        if result.is_valid():\n            print(\"Last valid input: \" + str(datetime.datetime.now()))\n\n            print(\"Temperature: %-3.1f C\" % result.temperature)\n            print(\"Humidity: %-3.1f %%\" % result.humidity)\n\n        time.sleep(6)\n\nexcept KeyboardInterrupt:\n    print(\"Cleanup\")\n    GPIO.cleanup()\n" },
  ex6g: { name: "2つのグラフを同時に出す（乱数）", code:
"import matplotlib.pyplot as plt\nfrom matplotlib.animation import FuncAnimation\nimport random\n\n# グラフに表示するデータの個数\nMAX_ITEMS = 50\n\n# 1. データを保存するリストを2つ用意する\ndata_list1 = [0] * MAX_ITEMS\ndata_list2 = [0] * MAX_ITEMS\n\n# グラフの準備\nfig, ax = plt.subplots()\n\n# 2. グラフの線オブジェクトを2つ作成する\n# 見分けやすいようにラベル(label)と色(color)を指定\nline1, = ax.plot(range(MAX_ITEMS), data_list1, label='graph1', color='blue')\nline2, = ax.plot(range(MAX_ITEMS), data_list2, label='graph2', color='orange')\n\n# 軸の固定\nax.set_ylim(0, 1)\nax.legend(loc='upper right')  # 凡例（ラベル）を右上に表示\n\n# 更新用関数\ndef update(frame):\n    # --- 1つ目のデータ更新 ---\n    value1 = random.random()\n    data_list1.pop(0)\n    data_list1.append(value1)\n\n    # --- 2つ目のデータ更新 ---\n    value2 = random.random()\n    data_list2.pop(0)\n    data_list2.append(value2)\n\n    # --- 3. グラフへの反映（両方の線を更新） ---\n    line1.set_ydata(data_list1)\n    line2.set_ydata(data_list2)\n\n    # 確認用出力\n    print(f\"値1: {value1:.3f}, 値2: {value2:.3f}\")\n\n# --- アニメーション開始 ---\nani = FuncAnimation(fig, update, interval=200)\n\n# グラフを表示する\nplt.show()\n" },
  k61: { name: "課題6-1 2種類の温度センサを比較", code:
"import time\nimport matplotlib.pyplot as plt\nfrom matplotlib.animation import FuncAnimation\nfrom gpiozero import MCP3208\nimport RPi.GPIO as GPIO\nimport dht11\n\nplt.rcParams[\"font.family\"] = \"Noto Sans CJK JP\"\n\nVREF = 3.3\nINTERVAL = 6\n\nGPIO.setwarnings(False)\nGPIO.setmode(GPIO.BCM)\n\nadc = MCP3208(0)\nsensor = dht11.DHT11(pin=14)\n\ntimes = []\ntemp_lm35 = []\ntemp_dht11 = []\n\nfig, ax = plt.subplots()\nline1, = ax.plot([], [], label=\"LM35\", color=\"blue\", marker=\"o\")\nline2, = ax.plot([], [], label=\"DHT11\", color=\"orange\", marker=\"o\")\nax.set_xlabel(\"経過時間[s]\")\nax.set_ylabel(\"温度[℃]\")\nax.legend(loc=\"upper left\")\nax.grid(True)\n\nstart = time.monotonic()\n\ndef update(frame):\n    elapsed = time.monotonic() - start\n    t1 = adc.value * VREF / 0.01\n    result = sensor.read()\n    if result.is_valid():\n        t2 = result.temperature\n        text = f\"{t2:.1f}℃\"\n    else:\n        t2 = float(\"nan\")\n        text = \"読み取り失敗\"\n    times.append(elapsed)\n    temp_lm35.append(t1)\n    temp_dht11.append(t2)\n    line1.set_data(times, temp_lm35)\n    line2.set_data(times, temp_dht11)\n    ax.relim()\n    ax.autoscale_view()\n    print(f\"{elapsed:6.1f}s  LM35: {t1:.1f}℃  DHT11: {text}\")\n\nani = FuncAnimation(fig, update, interval=INTERVAL * 1000, cache_frame_data=False)\nplt.show()\nadc.close()\nGPIO.cleanup()\n" },
  k62: { name: "発展6-2 値の差とばらつきを数値化", code:
"import math\nimport time\nimport matplotlib.pyplot as plt\nfrom matplotlib.animation import FuncAnimation\nfrom gpiozero import MCP3208\nimport RPi.GPIO as GPIO\nimport dht11\n\nplt.rcParams[\"font.family\"] = \"Noto Sans CJK JP\"\n\nVREF = 3.3\nINTERVAL = 6\nROOM_TIME = 120\n\nGPIO.setwarnings(False)\nGPIO.setmode(GPIO.BCM)\n\nadc = MCP3208(0)\nsensor = dht11.DHT11(pin=14)\n\ntimes = []\ntemp_lm35 = []\ntemp_dht11 = []\nsummarized = False\n\nfig, ax = plt.subplots()\nline1, = ax.plot([], [], label=\"LM35\", color=\"blue\", marker=\"o\")\nline2, = ax.plot([], [], label=\"DHT11\", color=\"orange\", marker=\"o\")\nax.set_xlabel(\"経過時間[s]\")\nax.set_ylabel(\"温度[℃]\")\nax.legend(loc=\"upper left\")\nax.grid(True)\n\ndef show_stats(name, values):\n    if len(values) == 0:\n        print(f\"{name}: 有効データなし\")\n        return\n    average = sum(values) / len(values)\n    v_min = min(values)\n    v_max = max(values)\n    print(f\"{name}: 有効{len(values)}件 平均 {average:.2f}℃ 最小 {v_min:.2f}℃ 最大 {v_max:.2f}℃ 最大-最小 {v_max - v_min:.2f}℃\")\n\ndef summarize():\n    room = [i for i in range(len(times)) if times[i] <= ROOM_TIME]\n    lm35_values = [temp_lm35[i] for i in room]\n    dht11_values = [temp_dht11[i] for i in room if not math.isnan(temp_dht11[i])]\n    diffs = [temp_lm35[i] - temp_dht11[i] for i in room if not math.isnan(temp_dht11[i])]\n    print(f\"--- 室温{ROOM_TIME}秒間の集計（{len(room)}周期） ---\")\n    show_stats(\"LM35\", lm35_values)\n    show_stats(\"DHT11\", dht11_values)\n    if len(diffs) == 0:\n        print(\"LM35-DHT11: 有効データなし\")\n    else:\n        print(f\"LM35-DHT11の平均: {sum(diffs) / len(diffs):.2f}℃（有効{len(diffs)}組）\")\n\nstart = time.monotonic()\n\ndef update(frame):\n    global summarized\n    elapsed = time.monotonic() - start\n    if not summarized and elapsed > ROOM_TIME:\n        summarize()\n        summarized = True\n    t1 = adc.value * VREF / 0.01\n    result = sensor.read()\n    if result.is_valid():\n        t2 = result.temperature\n        text = f\"{t2:.1f}℃\"\n    else:\n        t2 = float(\"nan\")\n        text = \"読み取り失敗\"\n    times.append(elapsed)\n    temp_lm35.append(t1)\n    temp_dht11.append(t2)\n    line1.set_data(times, temp_lm35)\n    line2.set_data(times, temp_dht11)\n    ax.relim()\n    ax.autoscale_view()\n    print(f\"{elapsed:6.1f}s  LM35: {t1:.1f}℃  DHT11: {text}\")\n\nani = FuncAnimation(fig, update, interval=INTERVAL * 1000, cache_frame_data=False)\nplt.show()\nadc.close()\nGPIO.cleanup()\n" },
  ex71: { name: "ex7-1 ADT7410の温度を読む", code:
"import smbus\nfrom time import sleep\n\ndef read_adt7410():\n    word_data = bus.read_word_data(address_adt7410, register_adt7410)\n    data = (word_data & 0xff00)>>8 | (word_data & 0xff)<<8\n    data = data>>3  # 13ビットデータ\n    if data & 0x1000 == 0:  # 温度が正または0の場合\n        temperature = data*0.0625\n    else:  # 温度が負の場合、絶対値を取ってからマイナスをかける\n        temperature = ( (~data&0x1fff) + 1)*-0.0625\n    return temperature\n\nbus = smbus.SMBus(1)\naddress_adt7410 = 0x48\nregister_adt7410 = 0x00\n\ntry:\n    while True:\n        inputValue = read_adt7410()\n        print(inputValue)\n        sleep(0.5)\n\nexcept KeyboardInterrupt:\n    pass\n" },
  ex72: { name: "ex7-2 LCDに文字を表示", code:
"import smbus\nimport sys\nfrom time import sleep\n\ndef setup_st7032():\n    trials = 5\n    for i in range(trials):\n        try:\n            c_lower = (contrast & 0xf)\n            c_upper = (contrast & 0x30)>>4\n            bus.write_i2c_block_data(address_st7032, register_setting, [0x38, 0x39, 0x14, 0x70|c_lower, 0x54|c_upper, 0x6c])\n            sleep(0.2)\n            bus.write_i2c_block_data(address_st7032, register_setting, [0x38, 0x0d, 0x01])\n            sleep(0.001)\n            break\n        except IOError:\n            if i==trials-1:\n                sys.exit()\n\ndef clear():\n    global position\n    global line\n    position = 0\n    line = 0\n    bus.write_byte_data(address_st7032, register_setting, 0x01)\n    sleep(0.001)\n\ndef newline():\n    global position\n    global line\n    if line == display_lines-1:\n        clear()\n    else:\n        line += 1\n        position = chars_per_line*line\n        bus.write_byte_data(address_st7032, register_setting, 0xc0)\n        sleep(0.001)\n\ndef write_string(s):\n    for c in list(s):\n        write_char(ord(c))\n\ndef write_char(c):\n    global position\n    byte_data = check_writable(c)\n    if position == display_chars:\n        clear()\n    elif position == chars_per_line*(line+1):\n        newline()\n    bus.write_byte_data(address_st7032, register_display, byte_data)\n    position += 1\n\ndef check_writable(c):\n    if c >= 0x06 and c <= 0xff :\n        return c\n    else:\n        return 0x20 # 空白文字\n\nbus = smbus.SMBus(1)\naddress_st7032 = 0x3e\nregister_setting = 0x00\nregister_display = 0x40\n\ncontrast = 32 # 0から63のコントラスト。30から40程度を推奨\nchars_per_line = 8  # LCDの横方向の文字数\ndisplay_lines = 2   # LCDの行数\n\ndisplay_chars = chars_per_line*display_lines\n\nposition = 0\nline = 0\n\nsetup_st7032()\n\nif len(sys.argv)==1:\n    # アルファベットと記号は「''」でくくってそのまま表示可能\n    write_string('Hello World')\n\n    # カタカナや特殊記号は文字コードを一文字ずつ入力\n    # 以下は「ラズベリー パイ」と表示する例\n    #s = chr(0xd7)+chr(0xbd)+chr(0xde)+chr(0xcd)+chr(0xde)+chr(0xd8)+chr(0xb0)+' '+chr(0xca)+chr(0xdf)+chr(0xb2)\n    #write_string(s)\nelse:\n    write_string(sys.argv[1])\n" },
  ex73: { name: "ex7-3 デジタル温度計", code:
"import smbus\nimport sys\nfrom time import sleep\n\ndef read_adt7410():\n    word_data = bus.read_word_data(address_adt7410, register_adt7410)\n    data = (word_data & 0xff00)>>8 | (word_data & 0xff)<<8\n    data = data>>3  # 13ビットデータ\n    if data & 0x1000 == 0:  # 温度が正または0の場合\n        temperature = data*0.0625\n    else:  # 温度が負の場合、絶対値を取ってからマイナスをかける\n        temperature = ( (~data&0x1fff) + 1)*-0.0625\n    return temperature\n\ndef setup_st7032():\n    trials = 5\n    for i in range(trials):\n        try:\n            c_lower = (contrast & 0xf)\n            c_upper = (contrast & 0x30)>>4\n            bus.write_i2c_block_data(address_st7032, register_setting, [0x38, 0x39, 0x14, 0x70|c_lower, 0x54|c_upper, 0x6c])\n            sleep(0.2)\n            bus.write_i2c_block_data(address_st7032, register_setting, [0x38, 0x0d, 0x01])\n            sleep(0.001)\n            break\n        except IOError:\n            if i==trials-1:\n                sys.exit()\n\ndef clear():\n    global position\n    global line\n    position = 0\n    line = 0\n    bus.write_byte_data(address_st7032, register_setting, 0x01)\n    sleep(0.001)\n\ndef newline():\n    global position\n    global line\n    if line == display_lines-1:\n        clear()\n    else:\n        line += 1\n        position = chars_per_line*line\n        bus.write_byte_data(address_st7032, register_setting, 0xc0)\n        sleep(0.001)\n\ndef write_string(s):\n    for c in list(s):\n        write_char(ord(c))\n\ndef write_char(c):\n    global position\n    byte_data = check_writable(c)\n    if position == display_chars:\n        clear()\n    elif position == chars_per_line*(line+1):\n        newline()\n    bus.write_byte_data(address_st7032, register_display, byte_data)\n    position += 1\n\ndef check_writable(c):\n    if c >= 0x06 and c <= 0xff :\n        return c\n    else:\n        return 0x20 # 空白文字\n\nbus = smbus.SMBus(1)\naddress_adt7410 = 0x48\nregister_adt7410 = 0x00\n\naddress_st7032 = 0x3e\nregister_setting = 0x00\nregister_display = 0x40\n\ncontrast = 32 # 0から63のコントラスト。30から40程度を推奨\nchars_per_line = 8  # LCDの横方向の文字数\ndisplay_lines = 2   # LCDの行数\n\ndisplay_chars = chars_per_line*display_lines\n\nposition = 0\nline = 0\n\nsetup_st7032()\n\ntry:\n    while True:\n        inputValue = read_adt7410()\n        try:\n            clear()\n            s = str(inputValue)\n            write_string(s)\n        except IOError:\n            print('接続エラースキップ')\n        sleep(1)\n\nexcept KeyboardInterrupt:\n    pass\n" },
  k71: { name: "課題7-1 最高・最低温度の記録", code:
"import smbus\nimport sys\nfrom time import sleep\n\ndef read_adt7410():\n    word_data = bus.read_word_data(address_adt7410, register_adt7410)\n    data = (word_data & 0xff00)>>8 | (word_data & 0xff)<<8\n    data = data>>3\n    if data & 0x1000 == 0:\n        temperature = data*0.0625\n    else:\n        temperature = ( (~data&0x1fff) + 1)*-0.0625\n    return temperature\n\ndef setup_st7032():\n    trials = 5\n    for i in range(trials):\n        try:\n            c_lower = (contrast & 0xf)\n            c_upper = (contrast & 0x30)>>4\n            bus.write_i2c_block_data(address_st7032, register_setting, [0x38, 0x39, 0x14, 0x70|c_lower, 0x54|c_upper, 0x6c])\n            sleep(0.2)\n            bus.write_i2c_block_data(address_st7032, register_setting, [0x38, 0x0d, 0x01])\n            sleep(0.001)\n            break\n        except IOError:\n            if i==trials-1:\n                sys.exit()\n\ndef clear():\n    global position\n    global line\n    position = 0\n    line = 0\n    bus.write_byte_data(address_st7032, register_setting, 0x01)\n    sleep(0.001)\n\ndef newline():\n    global position\n    global line\n    if line == display_lines-1:\n        clear()\n    else:\n        line += 1\n        position = chars_per_line*line\n        bus.write_byte_data(address_st7032, register_setting, 0xc0)\n        sleep(0.001)\n\ndef write_string(s):\n    for c in list(s):\n        write_char(ord(c))\n\ndef write_char(c):\n    global position\n    byte_data = check_writable(c)\n    if position == display_chars:\n        clear()\n    elif position == chars_per_line*(line+1):\n        newline()\n    bus.write_byte_data(address_st7032, register_display, byte_data)\n    position += 1\n\ndef check_writable(c):\n    if c >= 0x06 and c <= 0xff :\n        return c\n    else:\n        return 0x20\n\ndef show(line1, line2):\n    clear()\n    write_string(line1[:chars_per_line].ljust(chars_per_line))\n    write_string(line2[:chars_per_line])\n\nbus = smbus.SMBus(1)\naddress_adt7410 = 0x48\nregister_adt7410 = 0x00\n\naddress_st7032 = 0x3e\nregister_setting = 0x00\nregister_display = 0x40\n\ncontrast = 32\nchars_per_line = 8\ndisplay_lines = 2\n\ndisplay_chars = chars_per_line*display_lines\n\nposition = 0\nline = 0\n\nsetup_st7032()\n\nt_max = None\nt_min = None\n\ntry:\n    while True:\n        try:\n            t = read_adt7410()\n        except IOError:\n            print('温度センサ読み取りエラースキップ')\n            sleep(0.5)\n            continue\n        if t_max is None:\n            t_max = t\n            t_min = t\n        if t > t_max:\n            t_max = t\n        if t < t_min:\n            t_min = t\n        print(f'現在 {t:.4f}℃  最高 {t_max:.4f}℃  最低 {t_min:.4f}℃')\n        try:\n            show(f'T:{t:.1f}C', f'H{round(t_max)} L{round(t_min)}')\n        except IOError:\n            print('接続エラースキップ')\n        sleep(0.5)\n\nexcept KeyboardInterrupt:\n    pass\n" },
  k72: { name: "応用7-2 温度と明るさの同時表示", code:
"import smbus\nimport sys\nfrom time import sleep\nfrom gpiozero import MCP3208\n\ndef read_adt7410():\n    word_data = bus.read_word_data(address_adt7410, register_adt7410)\n    data = (word_data & 0xff00)>>8 | (word_data & 0xff)<<8\n    data = data>>3\n    if data & 0x1000 == 0:\n        temperature = data*0.0625\n    else:\n        temperature = ( (~data&0x1fff) + 1)*-0.0625\n    return temperature\n\ndef setup_st7032():\n    trials = 5\n    for i in range(trials):\n        try:\n            c_lower = (contrast & 0xf)\n            c_upper = (contrast & 0x30)>>4\n            bus.write_i2c_block_data(address_st7032, register_setting, [0x38, 0x39, 0x14, 0x70|c_lower, 0x54|c_upper, 0x6c])\n            sleep(0.2)\n            bus.write_i2c_block_data(address_st7032, register_setting, [0x38, 0x0d, 0x01])\n            sleep(0.001)\n            break\n        except IOError:\n            if i==trials-1:\n                sys.exit()\n\ndef clear():\n    global position\n    global line\n    position = 0\n    line = 0\n    bus.write_byte_data(address_st7032, register_setting, 0x01)\n    sleep(0.001)\n\ndef newline():\n    global position\n    global line\n    if line == display_lines-1:\n        clear()\n    else:\n        line += 1\n        position = chars_per_line*line\n        bus.write_byte_data(address_st7032, register_setting, 0xc0)\n        sleep(0.001)\n\ndef write_string(s):\n    for c in list(s):\n        write_char(ord(c))\n\ndef write_char(c):\n    global position\n    byte_data = check_writable(c)\n    if position == display_chars:\n        clear()\n    elif position == chars_per_line*(line+1):\n        newline()\n    bus.write_byte_data(address_st7032, register_display, byte_data)\n    position += 1\n\ndef check_writable(c):\n    if c >= 0x06 and c <= 0xff :\n        return c\n    else:\n        return 0x20\n\ndef show(line1, line2):\n    clear()\n    write_string(line1[:chars_per_line].ljust(chars_per_line))\n    write_string(line2[:chars_per_line])\n\nbus = smbus.SMBus(1)\naddress_adt7410 = 0x48\nregister_adt7410 = 0x00\n\naddress_st7032 = 0x3e\nregister_setting = 0x00\nregister_display = 0x40\n\ncontrast = 32\nchars_per_line = 8\ndisplay_lines = 2\n\ndisplay_chars = chars_per_line*display_lines\n\nposition = 0\nline = 0\n\nsetup_st7032()\n\nadc = MCP3208(0)\n\ntry:\n    while True:\n        try:\n            t = read_adt7410()\n        except IOError:\n            print('温度センサ読み取りエラースキップ')\n            sleep(0.5)\n            continue\n        light = adc.value * 100\n        print(f'温度 {t:.4f}℃  ADC {light:.1f}%')\n        try:\n            show(f'T:{t:.1f}C', f'ADC{light:3.0f}%')\n        except IOError:\n            print('接続エラースキップ')\n        sleep(0.5)\n\nexcept KeyboardInterrupt:\n    pass\nfinally:\n    adc.close()\n" },
  k73: { name: "発展7-3 温度の警告表示", code:
"import smbus\nimport sys\nimport time\nfrom time import sleep\nfrom gpiozero import LED\n\ndef read_adt7410():\n    word_data = bus.read_word_data(address_adt7410, register_adt7410)\n    data = (word_data & 0xff00)>>8 | (word_data & 0xff)<<8\n    data = data>>3\n    if data & 0x1000 == 0:\n        temperature = data*0.0625\n    else:\n        temperature = ( (~data&0x1fff) + 1)*-0.0625\n    return temperature\n\ndef setup_st7032():\n    trials = 5\n    for i in range(trials):\n        try:\n            c_lower = (contrast & 0xf)\n            c_upper = (contrast & 0x30)>>4\n            bus.write_i2c_block_data(address_st7032, register_setting, [0x38, 0x39, 0x14, 0x70|c_lower, 0x54|c_upper, 0x6c])\n            sleep(0.2)\n            bus.write_i2c_block_data(address_st7032, register_setting, [0x38, 0x0d, 0x01])\n            sleep(0.001)\n            break\n        except IOError:\n            if i==trials-1:\n                sys.exit()\n\ndef clear():\n    global position\n    global line\n    position = 0\n    line = 0\n    bus.write_byte_data(address_st7032, register_setting, 0x01)\n    sleep(0.001)\n\ndef newline():\n    global position\n    global line\n    if line == display_lines-1:\n        clear()\n    else:\n        line += 1\n        position = chars_per_line*line\n        bus.write_byte_data(address_st7032, register_setting, 0xc0)\n        sleep(0.001)\n\ndef write_string(s):\n    for c in list(s):\n        write_char(ord(c))\n\ndef write_char(c):\n    global position\n    byte_data = check_writable(c)\n    if position == display_chars:\n        clear()\n    elif position == chars_per_line*(line+1):\n        newline()\n    bus.write_byte_data(address_st7032, register_display, byte_data)\n    position += 1\n\ndef check_writable(c):\n    if c >= 0x06 and c <= 0xff :\n        return c\n    else:\n        return 0x20\n\ndef show(line1, line2):\n    clear()\n    write_string(line1[:chars_per_line].ljust(chars_per_line))\n    write_string(line2[:chars_per_line])\n\nbus = smbus.SMBus(1)\naddress_adt7410 = 0x48\nregister_adt7410 = 0x00\n\naddress_st7032 = 0x3e\nregister_setting = 0x00\nregister_display = 0x40\n\nLIMIT = 28.0\n\ncontrast = 32\nchars_per_line = 8\ndisplay_lines = 2\n\ndisplay_chars = chars_per_line*display_lines\n\nposition = 0\nline = 0\n\nsetup_st7032()\n\nled = LED(25)\nwarning = False\nfirst = True\nswitches = 0\nstart = time.monotonic()\n\ntry:\n    while True:\n        try:\n            t = read_adt7410()\n        except IOError:\n            print('温度センサ読み取りエラースキップ')\n            sleep(0.5)\n            continue\n        before = warning\n        if t > LIMIT:\n            warning = True\n        elif t < LIMIT:\n            warning = False\n        if not first and warning != before:\n            switches += 1\n        first = False\n        if warning:\n            led.on()\n        else:\n            led.off()\n        state = '警告' if warning else '通常'\n        print(f'{time.monotonic() - start:6.1f}s  {t:.4f}℃  {state}  切り替わり{switches}回')\n        try:\n            if warning:\n                show(f'T:{t:.1f}C', 'WARNING!')\n            else:\n                show(f'T:{t:.1f}C', '')\n        except IOError:\n            print('接続エラースキップ')\n        sleep(0.5)\n\nexcept KeyboardInterrupt:\n    pass\nfinally:\n    led.off()\n    led.close()\n" },
  ex41: { name: "ex4-1 ポーリング（スイッチとLED）", code:
"from gpiozero import LED, Button\nfrom time import sleep\n\nled = LED(25)\nbtn = Button(27, pull_up=False)\n\ntry:\n    while True:\n        if btn.value == 1:  # if btn.is_pressed: とも書ける\n            led.on()\n        else:\n            led.off()\n        sleep(1)\nexcept KeyboardInterrupt:\n    pass\n\nled.close()\nbtn.close()\n" },
  ex42: { name: "ex4-2 イベントドリブン（コールバック）", code:
"from gpiozero import LED, Button\nfrom signal import pause\n\nled = LED(25)\nbtn = Button(27, pull_up=False)\n\ndef led_on_callback():\n    led.on()\n\ndef led_off_callback():\n    led.off()\n\ntry:\n    btn.when_pressed = led_on_callback\n    btn.when_released = led_off_callback\n    pause()\nexcept KeyboardInterrupt:\n    print(\"\\n終了します。\")\nfinally:\n    led.close()\n    btn.close()\n" },
  counter: { name: "global と bounce_time（カウンター）", code:
"from gpiozero import Button\nfrom signal import pause\n\nbtn = Button(27, pull_up=False, bounce_time=0.05)\ncounter = 0\n\ndef count_up():\n    global counter  # 関数の外のcounterを書き換える\n    counter += 1\n    print(\"counter:\" + str(counter))\n\nbtn.when_pressed = count_up\npause()\n" },
  blink: { name: "LチカとPWM（blink / pulse）", code:
"from gpiozero import PWMLED\nfrom time import sleep\n\nled = PWMLED(25)\n\nprint(\"点滅\")\nled.blink(on_time=0.3, off_time=0.3, n=4, background=False)\n\nprint(\"明るさを変える\")\nfor v in [0.1, 0.3, 0.6, 1.0]:\n    led.value = v\n    print(\"value =\", v)\n    sleep(0.8)\n\nprint(\"ふわっと点滅（Ctrl+C の代わりに停止ボタン）\")\nled.pulse()\nfrom signal import pause\npause()\n" },
  empty: { name: "空のファイル", code: "from gpiozero import LED, Button\nfrom time import sleep\n\n" }
};

/* ---------- ドキュメント ---------- */
function newDoc(){ return { v: 1, name: "無題の回路", parts: [], wires: [], code: CODE_SAMPLES.ex41.code, next: 1 }; }
function nid(prefix){ return prefix + (DOC.next++); }
function nextLabel(type){
  var pre = TYPES[type].prefix, n = 1, used = {};
  DOC.parts.forEach(function(p){ used[p.label] = 1; });
  if (type === "rpi" || type === "arduino") return used[pre] ? pre + "2" : pre;
  while (used[pre + n]) n++;
  return pre + n;
}
function partById(id){ for (var i = 0; i < DOC.parts.length; i++) if (DOC.parts[i].id === id) return DOC.parts[i]; return null; }
function wireById(id){ for (var i = 0; i < DOC.wires.length; i++) if (DOC.wires[i].id === id) return DOC.wires[i]; return null; }
function clone(o){ return JSON.parse(JSON.stringify(o)); }

function snapshot(){ return JSON.stringify(DOC); }
var _before = null;
function begin(){ _before = snapshot(); }
function commit(){ if (_before == null) return; var now = snapshot(); if (now !== _before){ UNDO.push(_before); if (UNDO.length > 120) UNDO.shift(); REDO = []; } _before = null; changed(); }
function applyHistory(from,to,label){
  if (!from.length || GS) return;
  var prior=JSON.parse(from.pop()), current=JSON.parse(snapshot());
  if (prior._codeAction){
    delete prior._codeAction; current._codeAction = true;
    $("#code").value = prior.code || ""; codeChanged(); clearErrLine();
  } else prior.code = current.code; // native textarea history stays independent
  to.push(JSON.stringify(current));
  DOC=prior; UI.sel=null; SIM.state={}; _before=null;
  // A wire edit must not release a latched switch. Drop only removed switches.
  for (var key of Object.keys(UI.pressed)){
    if (!DOC.parts.some(p=>String(p.id)===key && p.type==='tact')) delete UI.pressed[key];
  }
  changed(); toast(label);
}
function undo(){ applyHistory(UNDO,REDO,"元に戻しました"); }
function redo(){ applyHistory(REDO,UNDO,"やり直しました"); }
function changed(){ window.Workbench?.clearWire(); buildNetlist(DOC); prepareCircuit(); render(); refreshInspector(); scheduleSave(); updateToolbar(); }

var _saveT = 0, lastLocal=null, seenAuto=null;
function saveNow(){
  clearTimeout(_saveT);_saveT=0;
  if(!DOC)return;
  try{
    var raw=snapshot(), main=STORE_KEY==="haisen-lab:autosave";
    if(main&&raw===lastLocal){window.Workbench?.saved(true);return;}
    if(main){
      var previous=localStorage.getItem(STORE_KEY);
      if(previous && previous!==raw && previous!==seenAuto){
        // Preserve the other tab's work before updating the shared autosave.
        if(!window.Workbench.archive(previous,true))throw Error("No space for the other tab's version");
      }
    }
    localStorage.setItem(STORE_KEY,raw);
    if(main){seenAuto=lastLocal=raw;}
    window.Workbench?.saved(true);
  }catch(e){window.Workbench?.saved(false);}
}
function scheduleSave(){
  clearTimeout(_saveT);
  window.Workbench?.saved(null);
  _saveT=setTimeout(function(){if(GS)scheduleSave();else saveNow();},400);
}
function loadSaves(){ try { return JSON.parse(localStorage.getItem(SAVES_KEY) || "{}") || {}; } catch (e) { return {}; } }
function writeSaves(o){ try { localStorage.setItem(SAVES_KEY, JSON.stringify(o)); return true; } catch (e) { return false; } }

/* ---------- 部品の追加 ---------- */
function viewCenter(view){ var r = $("#cv").getBoundingClientRect(), c = UI.cam[view]; return [snap((r.width / 2 - c.x) / c.s), snap((r.height / 2 - c.y) / c.s)]; }
function schFreeSpot(type, near){
  var t = TYPES[type]; if (!t.sch) return [0, 0];
  var b = t.sch.box, boxes = DOC.parts.filter(function(p){ return TYPES[p.type].sch; }).map(function(p){ return worldBox(p, "sch"); });
  var c0 = near || viewCenter("sch");
  for (var ring = 0; ring < 30; ring++){
    for (var dx = -ring; dx <= ring; dx++) for (var dy = -ring; dy <= ring; dy++){
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
      var x = snap(c0[0] + dx * 40), y = snap(c0[1] + dy * 40);
      var bb = [x + b[0] - 20, y + b[1] - 20, b[2] + 40, b[3] + 40];
      if (!boxes.some(function(o){ return !(o[0] > bb[0] + bb[2] || o[0] + o[2] < bb[0] || o[1] > bb[1] + bb[3] || o[1] + o[3] < bb[1]); })) return [x, y];
    }
  }
  return c0;
}
function addPart(type, at){
  var t = TYPES[type];
  window.LabLens?.edit();
  if (!t.sch && UI.view === "sch"){ setView("bb"); at = null; }
  if (t.single && DOC.parts.some(function(p){ return p.type === type; })){ toast(t.name + " は1台までだよ"); return null; }
  begin();
  var p = { id: nid("p"), type: type, label: nextLabel(type), x: 0, y: 0, r: 0, sx: 0, sy: 0, sr: 0, props: clone(t.props || {}) };
  var c = at && UI.view === "bb" ? at : viewCenter("bb");
  p.x = snap(c[0]); p.y = snap(c[1]);
  var s = schFreeSpot(type, at && UI.view === "sch" ? at : null); p.sx = s[0]; p.sy = s[1];
  if (t.isBoard){ DOC.parts.unshift(p); } else if (type === "rpi" || type === "arduino"){ var i = 0; while (i < DOC.parts.length && TYPES[DOC.parts[i].type].isBoard) i++; DOC.parts.splice(i, 0, p); } else DOC.parts.push(p);
  UI.sel = p.id;
  commit();
  return p;
}

/* ---------- 座標系 ---------- */
function worldBox(p, view){
  var t = TYPES[p.type], b, x, y, r;
  if (view === "bb"){ b = boxOf(p); x = p.x; y = p.y; r = p.r || 0; } else { b = t.sch.box; x = p.sx; y = p.sy; r = p.sr || 0; }
  var c = [[b[0], b[1]], [b[0] + b[2], b[1]], [b[0], b[1] + b[3]], [b[0] + b[2], b[1] + b[3]]].map(function(q){ return rotPt(q[0], q[1], r); });
  var xs = c.map(function(q){ return q[0]; }), ys = c.map(function(q){ return q[1]; });
  var x0 = Math.min.apply(null, xs), y0 = Math.min.apply(null, ys);
  return [x + x0, y + y0, Math.max.apply(null, xs) - x0, Math.max.apply(null, ys) - y0];
}
function toWorld(e){ var r = $("#cv").getBoundingClientRect(), c = UI.cam[UI.view]; return [(e.clientX - r.left - c.x) / c.s, (e.clientY - r.top - c.y) / c.s]; }
function connAt(w, view){
  if (!NET) return null;
  var k = key(w[0], w[1]), L = NET.pts[view][k]; if (!L || !L.length) return null;
  var gx = snap(w[0]), gy = snap(w[1]), d = Math.hypot(w[0] - gx, w[1] - gy);
  var rad = Math.min(5, Math.max(3.2, 6 / UI.cam[view].s));
  if (d > rad) return null;
  var best = L.filter(function(c){ return c.kind === "wire"; })[0] || L.filter(function(c){ return !c.board; })[0] || L[0];
  return { x: gx, y: gy, c: best, list: L };
}

/* ---------- 描画 ---------- */
function partSvg(p, view){
  var t = TYPES[p.type], pressed = !!UI.pressed[p.id], sel = UI.sel === p.id;
  if (view === "bb"){ var xr = UI.xray && XRAY[p.type] ? XRAY[p.type](p) : "";
    return '<g class="part' + (sel ? " sel" : "") + (t.isBoard ? " board" : "") + (UI.xray && !t.isBoard ? " xr-on" : "") + '" data-pid="' + p.id + '" transform="translate(' + p.x + " " + p.y + ") rotate(" + ((p.r || 0) * 90) + ')">' + t.bb(p, pressed) + (xr ? '<g class="xr">' + xr + '</g>' : "") + '</g>'; }
  if (!t.sch) return "";
  var body = t.sch.draw(p, pressed), sr = p.sr || 0;
  if (sr) body = body.replace(/<g data-lbl="([-\d.]+),([-\d.]+)">/g, function(m, x, y){
    var q = rotPt(+x, +y - 4, sr), end = q[0] < -4;
    return '<g transform="rotate(' + (-sr * 90) + ' ' + x + ' ' + (y - 4) + ')"' + (end ? ' text-anchor="end"' : "") + '>';
  }).replace(/<text class="((?:(?!lb)[^"])*)" x="([-\d.]+)" y="([-\d.]+)"(?: text-anchor="(\w+)")?/g, function(m, c, x, y, a){
    var bx = +x, by = +y - 3, q = rotPt(bx, by, sr), anchor = a || "start";
    return '<text class="' + c + '" x="' + bx + '" y="' + y + '" text-anchor="' + anchor + '" transform="rotate(' + (-sr * 90) + ' ' + bx + ' ' + by + ')"';
  });
  return '<g class="sym' + (sel ? " sel" : "") + '" data-pid="' + p.id + '" transform="translate(' + p.sx + " " + p.sy + ") rotate(" + (sr * 90) + ')"><rect class="symhit" x="' + t.sch.box[0] + '" y="' + t.sch.box[1] + '" width="' + t.sch.box[2] + '" height="' + t.sch.box[3] + '"/>' + body + '</g>';
}
function wireSvg(w){
  var d = w.pts.map(function(q, i){ return (i ? "L" : "M") + q[0] + " " + q[1]; }).join(" ");
  var sel = UI.sel === w.id, s = '<g class="wire' + (sel ? " sel" : "") + '" data-wid="' + w.id + '">';
  if (w.view === "bb"){
    s += '<path class="w-sh" d="' + d + '"/><path class="w-out" d="' + d + '" style="stroke:' + shade(w.color, -0.45) + '"/><path class="w-in" d="' + d + '" style="stroke:' + w.color + '"/><path class="w-hl" d="' + d + '"/>';
    var a = w.pts[0], b = w.pts[w.pts.length - 1];
    s += '<rect class="w-end" x="' + (a[0] - 2) + '" y="' + (a[1] - 2) + '" width="4" height="4" style="fill:' + shade(w.color, -0.3) + '"/><rect class="w-end" x="' + (b[0] - 2) + '" y="' + (b[1] - 2) + '" width="4" height="4" style="fill:' + shade(w.color, -0.3) + '"/>';
  } else s += '<path class="sw" d="' + d + '"/>';
  if (UI.sig) s += '<path class="w-sig" data-wr="' + w.id + ':0" d="' + d + '"/>';
  s += '<path class="w-hit" d="' + d + '"/>';
  if (sel){
    w.pts.forEach(function(q, i){
      var end = i === 0 || i === w.pts.length - 1;
      s += end ? '<circle class="h-end" data-wend="' + (i ? 1 : 0) + '" cx="' + q[0] + '" cy="' + q[1] + '" r="3.6"/>' : '<circle class="h-bend" data-bend="' + i + '" cx="' + q[0] + '" cy="' + q[1] + '" r="2.8"/>';
    });
  }
  return s + '</g>';
}
function shade(hex, f){
  var m = hex.replace("#", ""); if (m.length === 3) m = m.split("").map(function(c){ return c + c; }).join("");
  var r = parseInt(m.slice(0, 2), 16), g = parseInt(m.slice(2, 4), 16), b = parseInt(m.slice(4, 6), 16);
  function t(v){ return Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f); }
  return "rgb(" + t(r) + "," + t(g) + "," + t(b) + ")";
}

function paintCamera(){
  if(UI.view==="3d")return;
  var cam=UI.cam[UI.view], t="translate("+cam.x+" "+cam.y+") scale("+cam.s+")";
  $("#world").setAttribute("transform",t);
  $("#gridBB").setAttribute("patternTransform",t);
  $("#gridSCH").setAttribute("patternTransform",t);
  $("#scaleLab").textContent=Math.round(cam.s*100)+"%";
  if(UI.hover){ UI.hover=null; drawHover(); }
}
function render(){
  var view = UI.view, s = [];
  if (view === "3d"){
    $("#cv").style.visibility = "hidden"; $("#v3d").hidden = false;
    $("#emptyHint").hidden = !!DOC.parts.length; $("#routeBtn").hidden = true;
    $("#ratsInfo").textContent = "ドラッグで回転・ピンチ（ホイール）で拡大・2本指（Shift+ドラッグ）で移動。スイッチはタップで切り替え";
    $("#tip").hidden = true;
    window.LabLens?.view();
    View3D.show(); return;
  }
  $("#cv").style.visibility = ""; $("#v3d").hidden = true;
  paintCamera();
  $("#bgrect").setAttribute("fill", view === "bb" ? "url(#gridBB)" : "url(#gridSCH)");
  $("#cv").setAttribute("data-view", view);
  if (view === "bb"){
    DOC.parts.forEach(function(p){ if (TYPES[p.type].isBoard) s.push(partSvg(p, "bb")); });
    var GD = guideState();
    if (!GD) s.push('<g class="occ">' + occupancySvg() + '</g>');
    DOC.parts.forEach(function(p){ if (!TYPES[p.type].isBoard && (!GD || GD.vis[p.id])) s.push(partSvg(p, "bb")); });
    if (!GD) s.push('<g class="pinmk">' + pinMarkersSvg() + '</g>');
    DOC.wires.forEach(function(w){ if (w.view === "bb" && (!GD || GD.vis[w.id])) s.push(wireSvg(w)); });
    if (GD && GD.cur){ var cw = wireById(GD.cur), cp = partById(GD.cur);
      if (cw){ s.push('<path class="gd-hl" d="' + cw.pts.map(function(q, i){ return (i ? "L" : "M") + q[0] + " " + q[1]; }).join(" ") + '"/>'); [cw.pts[0], cw.pts[cw.pts.length - 1]].forEach(function(q){ s.push('<circle class="gd-pt" cx="' + q[0] + '" cy="' + q[1] + '" r="3.4"/>'); }); }
      else if (cp){ var gb = worldBox(cp, "bb"); s.push('<rect class="gd-hl" x="' + (gb[0] - 5) + '" y="' + (gb[1] - 5) + '" width="' + (gb[2] + 10) + '" height="' + (gb[3] + 10) + '" rx="4"/>'); } }
    s.push(piTagsSvg());
  } else {
    DOC.parts.forEach(function(p){ s.push(partSvg(p, "sch")); });
    DOC.wires.forEach(function(w){ if (w.view === "sch") s.push(wireSvg(w)); });
    s.push('<g class="pinmk">' + schPinSvg() + '</g>');
  }
  if (!(view === "bb" && guideState())) s.push('<g class="rats">' + ratsnest(view).map(function(l){ return '<line x1="' + l.x1 + '" y1="' + l.y1 + '" x2="' + l.x2 + '" y2="' + l.y2 + '"/>'; }).join("") + '</g>');
  if (view === "sch" && UI.showVolt) s.push('<g id="vlabels">' + voltLabelsSvg() + '</g>');
  if (UI.sel && partById(UI.sel) && (view==="bb" || TYPES[partById(UI.sel).type].sch)){ var b = worldBox(partById(UI.sel), view); s.push('<rect class="selbox" x="' + (b[0] - 4) + '" y="' + (b[1] - 4) + '" width="' + (b[2] + 8) + '" height="' + (b[3] + 8) + '" rx="3"/>'); }
  s.push('<g id="hoverlay"></g><g id="templayer"></g>');
  $("#world").innerHTML = s.join("");
  window.LabLens?.view();
  window.Workbench?.wireMarker();
  drawHover();
  updateDynamic(0);
  var empty = !DOC.parts.length;
  $("#emptyHint").hidden = !empty;
  var rc = ratsnest(view).length;
  $("#routeBtn").hidden = !(view === "sch" && rc > 0);
  $("#ratsInfo").textContent = rc ? "未配線のつながり " + rc + " 本（点線）" : "";
}

function occupancySvg(){
  if (!NET) return "";
  var occ = {}, s = [];
  Object.keys(NET.pts.bb).forEach(function(k){
    var L = NET.pts.bb[k], holes = L.filter(function(c){ return c.board; });
    if (!holes.length) return;
    var others = L.filter(function(c){ return !c.board && (c.kind === "lead" || c.kind === "wire"); });
    if (others.length) holes.forEach(function(h){ var inf = NET.info[h.ref]; occ[h.part + "|" + inf.bus] = true; });
  });
  DOC.parts.forEach(function(p){
    if (!TYPES[p.type].isBoard) return;
    var d = [];
    partWorldPins(p, "bb").forEach(function(h){ if (occ[p.id + "|" + h.bus]) d.push("M" + (h.x - 2.4) + " " + (h.y - 2.4) + "h4.8v4.8h-4.8z"); });
    if (d.length) s.push('<path d="' + d.join("") + '" fill="#2fbf57" opacity=".75"/>');
  });
  return s.join("");
}
function pinMarkersSvg(){
  if (!NET) return "";
  var s = [];
  DOC.parts.forEach(function(p){
    var t = TYPES[p.type]; if (t.isBoard) return;
    partWorldPins(p, "bb").forEach(function(w){
      var L = NET.pts.bb[key(w.x, w.y)] || [], ok = L.some(function(c){ if (c.part === p.id) return false; if (c.kind === "wire") return true; return w.kind === "lead" ? c.kind === "female" : (w.kind === "female" && c.kind === "lead"); });
      if (w.kind === "lead") s.push('<rect class="' + (ok ? "pin-ok" : "pin-ng") + '" x="' + (w.x - 1.8) + '" y="' + (w.y - 1.8) + '" width="3.6" height="3.6"/>');
      else if (ok) s.push('<rect class="pin-ok" x="' + (w.x - 2.2) + '" y="' + (w.y - 2.2) + '" width="4.4" height="4.4"/>');
    });
  });
  return s.join("");
}
function piTagsSvg(){
  var s = [];
  DOC.parts.forEach(function(p){
    if (p.type !== "rpi" || !NET) return;
    var r = p.r || 0;
    partWorldPins(p, "bb").forEach(function(w){
      var L = NET.pts.bb[key(w.x, w.y)] || [];
      if (!L.some(function(c){ return c.kind === "wire"; })) return;
      var n = +w.id, nm = PI_PINS[n].replace("GPIO", "GPIO "), left = n % 2 === 1;
      var dir = rotPt(left ? -1 : 1, 0, r), tx = w.x + dir[0] * 8, ty = w.y + dir[1] * 8;
      var wdt = nm.length * 4.6 + 8, cls = PI_PINS[n] === "GND" ? "tag-gnd" : /V/.test(PI_PINS[n]) ? "tag-pow" : "tag-gpio";
      var horiz = dir[1] === 0, anchorEnd = horiz ? dir[0] < 0 : false;
      var x0 = horiz ? (anchorEnd ? tx - wdt : tx) : tx - wdt / 2, y0 = horiz ? ty - 5 : (dir[1] < 0 ? ty - 10 : ty);
      s.push('<g class="pitag ' + cls + '"><rect x="' + x0 + '" y="' + y0 + '" width="' + wdt + '" height="10" rx="2"/><text x="' + (x0 + wdt / 2) + '" y="' + (y0 + 7.3) + '" text-anchor="middle">' + nm + '</text></g>');
    });
  });
  return s.join("");
}
function schPinSvg(){
  if (!NET) return "";
  var s = [], cnt = {};
  Object.keys(NET.pts.sch).forEach(function(k){ cnt[k] = NET.pts.sch[k].length; });
  DOC.wires.forEach(function(w){ if (w.view !== "sch") return; for (var i = 1; i < w.pts.length - 1; i++){ var k = key(w.pts[i][0], w.pts[i][1]); if (cnt[k]) cnt[k] += 2; } });
  Object.keys(NET.pts.sch).forEach(function(k){
    var L = NET.pts.sch[k];
    if (L.length >= 3 || cnt[k] >= 3) s.push('<circle class="sjunc" cx="' + L[0].x + '" cy="' + L[0].y + '" r="2.4"/>');
    L.forEach(function(c){
      if (c.kind !== "sch") return;
      var linked = L.length > 1;
      var pt = partById(c.part); if (pt && (pt.type === "rpi" || pt.type === "arduino") && !linked && NET.nets[netOf(c.ref)].filter(function(r){ var i3 = NET.info[r]; return i3 && !i3.board; }).length < 2) return;
      if (!linked){ var inf = NET.info[c.ref]; var root = netOf(c.ref); var cnt2 = NET.nets[root].filter(function(r){ var i2 = NET.info[r]; return i2 && !i2.board; }).length; s.push('<rect class="' + (cnt2 > 1 ? "spin-rats" : "spin-ng") + '" x="' + (c.x - 1.8) + '" y="' + (c.y - 1.8) + '" width="3.6" height="3.6"/>'); }
    });
  });
  return s.join("");
}
function voltLabelsSvg(){
  if (!NET) return "";
  var s = [], done = {};
  DOC.parts.forEach(function(p){
    var t = TYPES[p.type]; if (!t.sch) return;
    partWorldPins(p, "sch").forEach(function(w){
      var root = netOf(p.id + ":" + w.id); if (done[root]) return;
      if (!(root in SIM.nodeOf)) return;
      var members = NET.nets[root].filter(function(r){ var i = NET.info[r]; return i && !i.board; });
      if (members.length < 2) return;
      done[root] = true;
      var bx = worldBox(p, "sch"), left = w.x <= bx[0] + 2, lx = left ? w.x - 46 : w.x + 3;
      s.push('<g class="vlab" data-root="' + esc(root) + '"><rect x="' + lx + '" y="' + (w.y - 13) + '" width="34" height="10" rx="2"/><text x="' + (lx + 17) + '" y="' + (w.y - 5.6) + '" text-anchor="middle"></text></g>');
    });
  });
  return s.join("");
}

/* ---------- 動的表示（シミュレーション結果） ---------- */
var _motorAng = {}, _hornAng = {}, _tLast = 0;

/* ===== 透視：部品の中身（ブレッドボード上の座標で描く） ===== */
function xrSeg(pid, pin, d){ return '<path data-pr="' + pid + ':' + pin + '" d="' + d + '"/>'; }
function xrGate(pid, ia, ib, out, top){
  // ia/ib/out: [ピン番号, x]。上の列(top)は y=-30、下の列は y=0
  var py = top ? -30 : 0, sgn = top ? 1 : -1, yc = top ? -20.5 : -9.5, xa = ia[1], gx = xa + 3, s = "";
  var y1 = yc - 1.8, y2 = yc + 1.8, mid = top ? -26 : -4;
  s += xrSeg(pid, ia[0], "M" + xa + " " + (py + sgn) + " V" + (top ? y2 : y1) + " H" + gx);
  s += xrSeg(pid, ib[0], "M" + ib[1] + " " + (py + sgn) + " V" + mid + " H" + (xa + 1.6) + " V" + (top ? y1 : y2) + " H" + gx);
  s += '<path class="xg" d="M' + gx + ' ' + (yc - 3.4) + ' H' + (gx + 3.6) + ' A3.4 3.4 0 0 1 ' + (gx + 3.6) + ' ' + (yc + 3.4) + ' H' + gx + ' Z"/><circle class="xg" cx="' + (gx + 7.9) + '" cy="' + yc + '" r="0.9"/>';
  s += xrSeg(pid, out[0], "M" + (gx + 8.8) + " " + yc + " H" + out[1] + " V" + (py + sgn));
  return s;
}
var XRAY = {
  hc00: function(p){
    var s = xrGate(p.id, ["1", 0], ["2", 10], ["3", 20], false) + xrGate(p.id, ["4", 30], ["5", 40], ["6", 50], false) +
            xrGate(p.id, ["10", 40], ["9", 50], ["8", 60], true) + xrGate(p.id, ["13", 10], ["12", 20], ["11", 30], true);
    s += '<text x="-3.5" y="-14.5">VCC14</text><text x="58.5" y="-5.2" text-anchor="end">GND7</text>';
    s += xrSeg(p.id, "14", "M0 -29 V-26") + xrSeg(p.id, "7", "M60 -1 V-4");
    return s;
  },
  rarr: function(p){
    var s = ""; for (var i = 1; i <= 7; i++){ var x = (i - 1) * 10; s += xrSeg(p.id, String(i), "M" + x + " -1 V-9") + '<rect class="xres" x="' + (x - 2) + '" y="-21" width="4" height="12" rx="1"/>' + xrSeg(p.id, String(15 - i), "M" + x + " -21 V-29"); }
    return s + '<text x="30" y="-24.5" text-anchor="middle">' + Math.round(p.props.r) + 'Ω×7</text>';
  },
  dipsw4: function(p){
    var st = p.props.s || [], s = "";
    for (var i = 0; i < 4; i++){ var x = i * 10; s += xrSeg(p.id, String(i + 1), "M" + x + " -1 V-11") + xrSeg(p.id, String(8 - i), "M" + x + " -29 V-19");
      s += st[i] ? xrSeg(p.id, String(i + 1), "M" + x + " -11 V-19") : '<path d="M' + x + ' -11 L' + (x + 4) + ' -18"/>'; }
    return s;
  },
  sipr: function(p){
    var s = '<path d="M0 -3 H40"/>'; for (var k = 1; k <= 4; k++){ var x = k * 10; s += '<rect class="xres" x="' + (x - 4) + '" y="-4" width="6" height="2.4" rx=".6"/>'; }
    return s;
  }
};
function toggleXray(){ window.LabLens.toggle(); }

function updateSig(){
  document.querySelectorAll(".xr [data-pr]").forEach(function(el){
    var v = UI.sig && SIM.on ? netVolt(el.getAttribute("data-pr")) : null;
    el.setAttribute("class", v === null ? "" : v > 2.5 ? "hi" : "lo");
  });
  if (!UI.sig) return;
  document.querySelectorAll(".w-sig").forEach(function(el){
    var v = SIM.on ? netVolt(el.getAttribute("data-wr")) : null, hi = v !== null && v > 2.5;
    el.setAttribute("class","w-sig "+(v==null?"unknown":hi?"hi":"lo"));
  });
}
var SIG_EXPL = {
  "練習1 g だけ": ["練習1：g だけ（NAND 1個）", ["SW2（B）を、NANDの入口2本の両方に入れる。入口が同じだから、出口は B の反転（B̄）になる。", "出口が0のとき、7セグの g に電気が流れて光る。つまり B=1（SW2 OFF）のとき g が光る。", "SW2を切り替えて、線の色（オレンジ⇔グレー）と g の光り方を見比べてみよう。SW1を動かしても何も変わらないのも確認してね。"]],
  "練習2 g と a": ["練習2：g と a（NAND 3個）", ["g は練習1と同じ。", "2個目のNANDに A と B̄ を入れる → 「A=1 かつ B=0」のときだけ出口が0。", "3個目のNANDで反転 → 「A=1 かつ B=0」のときだけ1 → そのときだけ a が消える（数字の1のときに上を消す）。", "SW1 OFF・SW2 ON（A=1,B=0）のときだけ a が消えるか確かめよう。"]],
  "課題1 パターン① 7セグ": ["パターン①（0〜3）NAND 7個・IC 2個", ["IC1 1/4 でBを反転してB̄、IC1 4/4 でAを反転してĀを作る。B̄はそのまま g に使う。", "IC1 2/4 で NAND(A, B̄)、IC1 3/4 でもう1回反転 →「A=1かつB=0（数字の1）」のときだけ1 → a と d（上と下を消す）。", "IC2 1/4 で NAND(Ā, B)、IC2 2/4 で反転 →「A=0かつB=1（数字の2）」のときだけ1 → c。", "IC2 3/4 は NAND(Ā, B̄) ＝ A+B（ド・モルガン）→ f。e は A をそのまま使う。b は常に光るので GND。"]],
  "課題1 パターン② 7セグ": ["パターン②（4〜7）NAND 11個・IC 3個", ["IC1 で Ā、B̄、X＝NAND(Ā,B̄)＝A+B、Y＝NAND(A,B) の4つを先に作って使い回す。", "a＝Xの反転（両方0のとき1）、g＝Yの反転（両方1のとき1）、e＝NAND(Ā,B)＝A+B̄。", "b は AとBが違うとき1（XOR）。IC2 4/4 の NAND(A,Y)、IC3 1/4 の NAND(B,Y)、IC3 2/4 でまとめる。", "d は AとBが同じとき1。IC3 3/4 で NAND(X,Y)。c・f は常に光るので GND。"]],
  "課題1 パターン③ 7セグ": ["パターン③（8・9・A・b）NAND 8個・IC 2個", ["8は全部光る。そこから「消す場所」だけを作ればいい。", "IC1 1/4 で NAND(A,B)、IC1 2/4 で反転 → 両方1（数字のb）のとき1 → a と b を消す。", "IC1 3/4 で Ā、IC1 4/4 で NAND(Ā,B)、IC2 1/4 で反転 → 数字のAのとき d を消す。", "IC2 2/4 で B̄、IC2 3/4 で NAND(A,B̄)、IC2 4/4 で反転 → 数字の9のとき e を消す。c・f・g は GND。"]]
};
function renderSigInfo(){
  var box = $("#sigInfo"); $("#sigBtn").style.color = UI.sig ? "var(--accent)" : "";
  if(!UI.sig||UI.view==="3d"){box.hidden=true;return;}
  box.hidden=false;
  var ex=SIG_EXPL[DOC.name];
  var h='<div class="lg"><span style="color:var(--high-logic)">2.5 V 超</span><span>2.5 V 以下</span><button id="sigOff" aria-label="信号表示を終了">×</button></div>';
  if(!SIM.on)h+='<p>計算を停止中です。</p>';
  if(ex)h+='<details><summary>'+esc(ex[0])+' の解説</summary>'+ex[1].map(function(t){return "<p>"+esc(t)+"</p>"}).join("")+'</details>';
  box.innerHTML=h;
  $("#sigOff").onclick=toggleSig;
}
function toggleSig(){
  if(UI.view==="3d"){setView("bb");UI.sig=false;}
  UI.sig = !UI.sig; try { localStorage.setItem("haisen-lab:sig", UI.sig ? "1" : ""); } catch (e) {}
  render(); renderSigInfo(); updateSig();
}
function updateDynamic(dt){
  updateSig();
  var I = SIM.on ? (SIM.I || {}) : {};
  var buzzOn = false;
  DOC.parts.forEach(function(p){
    var id = p.id, el;
    if (p.type === "led"){
      var a = I[id + "|D"] || 0, b = clamp(Math.sqrt(a / 0.012), 0, 1);
      if ((el = document.getElementById("glow-" + id))) el.setAttribute("opacity", (b * 0.95).toFixed(2));
      if ((el = document.getElementById("core-" + id))) el.setAttribute("opacity", (b * 0.75).toFixed(2));
      if ((el = document.getElementById("sglow-" + id))) el.classList.toggle("lit", b > 0.08);
    } else if (p.type === "seg7" || p.type === "seg7a"){
      ["a","b","c","d","e","f","g","dp"].forEach(function(k){
        var a2 = I[id + "|" + k] || 0, b2 = clamp(Math.sqrt(a2 / 0.01), 0, 1), e1 = document.getElementById("seg-" + id + "-" + k), e2 = document.getElementById("sseg-" + id + "-" + k);
        if (e1){ var on = e1.getAttribute("data-on"); var col = b2 > 0.05 ? on : "#333436"; if (k === "dp") e1.setAttribute("fill", col); else e1.setAttribute("stroke", col); e1.style.opacity = b2 > 0.05 ? (0.55 + 0.45 * b2).toFixed(2) : "1"; e1.style.filter = b2 > 0.3 ? "drop-shadow(0 0 2px " + on + ")" : ""; }
        if (e2) e2.classList.toggle("lit", b2 > 0.05);
      });
    } else if (p.type === "buzzer"){
      var z = I[id + "|Z"] || 0, on2 = z > 0.004;
      if (on2) buzzOn = true;
      if ((el = document.getElementById("buzz-" + id))) el.setAttribute("opacity", on2 ? (0.5 + 0.5 * Math.abs(Math.sin(performance.now() / 60))).toFixed(2) : "0");
    } else if (p.type === "motor"){
      var im = I[id + "|M"] || 0;
      _motorAng[id] = ((_motorAng[id] || 0) + clamp(im / 0.15, -1.5, 1.5) * 900 * dt) % 360;
      if ((el = document.getElementById("rot-" + id))) el.setAttribute("transform", "rotate(" + _motorAng[id].toFixed(1) + " 10 -33)");
    } else if (p.type === "servo"){
      var target = _hornAng[id] || 0, pi = DOC.parts.filter(function(q){ return q.type === "rpi"; })[0];
      var powered = (netVolt(id + ":v") || 0) - (netVolt(id + ":g") || 0) > 3.5;
      if (pi && powered){ var sn = netOf(id + ":s"); Object.keys(HW.gpio).forEach(function(k){ var g = HW.gpio[k]; if (g.servo != null && netOf(pi.id + ":" + BCM_TO_PHYS[k]) === sn) target = g.servo * 90; }); }
      var cur = _hornAng[id + "_c"] || 0; cur += clamp(target - cur, -400 * dt, 400 * dt); _hornAng[id + "_c"] = cur; _hornAng[id] = target;
      if ((el = document.getElementById("horn-" + id))) el.setAttribute("transform", "rotate(" + cur.toFixed(1) + " 0 -66)");
    }
  });
  if (UI.view === "sch" && UI.showVolt){
    document.querySelectorAll("#vlabels .vlab").forEach(function(g){
      var r = g.getAttribute("data-root"), v = SIM.V[r];
      var t = g.querySelector("text"); t.textContent = v == null || !SIM.on ? "—" : v.toFixed(2) + "V";
      g.classList.toggle("hot", v != null && v > 0.5);
    });
  }
  sound(buzzOn && UI.sound && SIM.on);
}
var _ac = null, _osc = null, _gain = null;
function sound(on){
  if (!on && !_gain) return;
  try {
    if (on && !_ac){ _ac = new (window.AudioContext || window.webkitAudioContext)(); _osc = _ac.createOscillator(); _gain = _ac.createGain(); _osc.type = "square"; _osc.frequency.value = 2400; _gain.gain.value = 0; _osc.connect(_gain).connect(_ac.destination); _osc.start(); }
    if (_gain) _gain.gain.setTargetAtTime(on ? 0.04 : 0, _ac.currentTime, 0.01);
  } catch (e) {}
}

/* ---------- ホバー（接続先のハイライト・ツールチップ） ---------- */
function drawHover(){
  var g = $("#hoverlay"); if (!g) return;
  var h = UI.hover, tip = $("#tip");
  window.LabLens?.highlight(h?.c.ref);
  if (!h || !NET){ g.innerHTML = ""; tip.hidden = true; return; }
  var root = netOf(h.c.ref), s = [];
  var refs = NET.nets[root] || [h.c.ref];
  var view = UI.view, P = NET.pts[view];
  if (refs.length > 1){
    Object.keys(P).forEach(function(k){ P[k].forEach(function(c){ if (netOf(c.ref) === root) s.push('<circle class="netring" cx="' + c.x + '" cy="' + c.y + '" r="3.6"/>'); }); });
  }
  s.push('<circle class="hovring" cx="' + h.x + '" cy="' + h.y + '" r="4.4"/>');
  g.innerHTML = s.join("");
  var name = connName(h.c), v = SIM.on ? netVolt(h.c.ref) : null;
  var others = refs.filter(function(r){ var i = NET.info[r]; return i && !i.board && r !== h.c.ref; }).map(function(r){ var i = NET.info[r]; return i.part.label + " " + shortPin(i); });
  tip.innerHTML = '<b>' + esc(name) + '</b>' + (v != null ? '<span class="tv">' + v.toFixed(2) + ' V</span>' : "") + (others.length ? '<div class="tc">つながり: ' + esc(others.slice(0, 6).join("、")) + (others.length > 6 ? " ほか" : "") + '</div>' : '<div class="tc">ほかの部品への接続なし</div>');
  var r = $("#cv").getBoundingClientRect(), c = UI.cam[view];
  tip.hidden = false;
  var px=h.x*c.s+c.x, py=h.y*c.s+c.y, tw=tip.offsetWidth, th=tip.offsetHeight;
  tip.style.left= Math.max(6,px+tw+22>r.width ? px-tw-13 : px+13)+"px";
  tip.style.top= Math.max(6,py+th+22>r.height ? py-th-13 : py+13)+"px";
}
function shortPin(i){ var n = i.name || i.pin; return n.replace(/（.*?）/g, ""); }
function connName(c){
  if (c.kind === "wire") return "ワイヤーの端";
  var i = NET.info[c.ref]; if (!i) return c.ref;
  if (i.board) return "ブレッドボード " + i.name;
  return i.part.label + "：" + i.name;
}

/* ---------- ポインタ操作 ---------- */
var GS = null, _raf = 0, _pointers = {};
function rafRender(){ if (_raf) return; _raf = requestAnimationFrame(function(){ _raf = 0; buildNetlist(DOC); render(); }); }

function carriedEnds(points, view, excludeWire){
  var keys = {}; points.forEach(function(q){ keys[key(q[0], q[1])] = true; });
  var ends = [];
  DOC.wires.forEach(function(w){ if (w.view !== view || w.id === excludeWire) return; [0, w.pts.length - 1].forEach(function(i){ if (keys[key(w.pts[i][0], w.pts[i][1])]) ends.push({ w: w, i: i, x: w.pts[i][0], y: w.pts[i][1] }); }); });
  return ends;
}
function attachedGroup(p, view){
  var parts = [p], pins = partWorldPins(p, view).map(function(q){ return [q.x, q.y]; });
  if (view === "bb" && TYPES[p.type].isBoard){
    var holeKeys = {}; pins.forEach(function(q){ holeKeys[key(q[0], q[1])] = true; });
    DOC.parts.forEach(function(o){ if (o === p || TYPES[o.type].isBoard) return; var wp = partWorldPins(o, "bb"); if (wp.some(function(q){ return q.kind === "lead" && holeKeys[key(q.x, q.y)]; })){ parts.push(o); wp.forEach(function(q){ pins.push([q.x, q.y]); }); } });
  }
  var ends = carriedEnds(pins, view);
  var byWire = {}; ends.forEach(function(e){ (byWire[e.w.id] = byWire[e.w.id] || []).push(e); });
  var whole = [];
  Object.keys(byWire).forEach(function(id){ if (byWire[id].length >= 2){ var wr = wireById(id); whole.push({ w: wr, pts: clone(wr.pts) }); } });
  var wholeIds = {}; whole.forEach(function(x){ wholeIds[x.w.id] = true; });
  return {parts:parts, whole:whole, ends:ends.filter(function(e){return !wholeIds[e.w.id];})};
}
function startMove(p, w){
  var view=UI.view, group=attachedGroup(p,view);
  GS = { type: "move", start: w, parts: group.parts.map(function(q){ return { p: q, x: view === "bb" ? q.x : q.sx, y: view === "bb" ? q.y : q.sy }; }), ends: group.ends, whole: group.whole, moved: false };
}
function onDown(e){
  if (e.pointerType === "mouse" && e.button !== 0 && e.button !== 1) return;
  if (e.defaultPrevented) return;
  if(e.pointerType==="touch")UI.hover=null;
  if(Object.keys(_pointers).length>=2)return;
  $("#cv").setPointerCapture(e.pointerId);
  _pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
  var ids = Object.keys(_pointers);
  if (ids.length === 2){ if(_before){DOC=JSON.parse(_before);_before=null;buildNetlist(DOC);prepareCircuit();render();}
    if(GS?.type==="press"){delete UI.pressed[GS.p.id]; SIM.dirty=true;}
    GS = { type: "pinch", d0: Math.max(1,dist2()), s0: UI.cam[UI.view].s, cam0: clone(UI.cam[UI.view]), mid0: mid2() }; return; }
  closeMenus();
  var w = toWorld(e), view = UI.view;
  if (e.button === 1 || e.altKey){ GS = { type: "pan", sx: e.clientX, sy: e.clientY, cam0: clone(UI.cam[view]) }; return; }
  // Commit taps on release, so a second finger can still start a pinch.
  var tapMode=window.Workbench?.isTap();
  var probe=!tapMode&&window.LabLens?.target(e,w);
  if(tapMode||probe){
    GS={type:"pick", probe:probe, sx:e.clientX, sy:e.clientY, cam0:clone(UI.cam[view])};
    return;
  }
  var t = e.target.closest ? e.target.closest("[data-wend],[data-bend],[data-act],[data-wid],[data-pid]") : null;
  var wg = t && t.closest("[data-wid]"), pg = t && t.closest("[data-pid]");
  if (t && t.hasAttribute("data-wend")){ var wr = wireById(wg.getAttribute("data-wid")); begin(); GS = { type: "wend", w: wr, i: +t.getAttribute("data-wend") ? wr.pts.length - 1 : 0 }; return; }
  if (t && t.hasAttribute("data-bend")){ var wb = wireById(wg.getAttribute("data-wid")); begin(); GS = { type: "bend", w: wb, i: +t.getAttribute("data-bend"), moved: false }; return; }
  if (t && t.hasAttribute("data-act")){
    var p = partById(pg.getAttribute("data-pid")), act = t.getAttribute("data-act");
    if (act === "press"){ UI.pressed[p.id] = true; SIM.dirty = true; GS = { type: "press", p: p }; rafRender(); return; }
    if (act === "toggle"){ begin(); p.props.pos = p.props.pos ? 0 : 1; commit(); GS = { type: "noop" }; return; }
    if (act.indexOf("dsw") === 0){ begin(); var si = +act.slice(3), arr = (p.props.s || [0,0,0,0]).slice(); arr[si] = arr[si] ? 0 : 1; p.props.s = arr; UI.sel = p.id; commit(); GS = { type: "noop" }; return; }
    if (act === "knob"){ begin(); UI.sel = p.id; GS = { type: "knob", p: p, y0: e.clientY, v0: p.props.pos }; refreshInspector(); return; }
  }
  if (wg && !pg){
    var ww = wireById(wg.getAttribute("data-wid"));
    var cw = connAt(w, view);
    if (cw && cw.c.kind === "wire" && cw.c.wire === ww.id){ begin(); GS = { type: "wend", w: ww, i: cw.c.end ? ww.pts.length - 1 : 0, clickSel: true }; return; }
    UI.sel = ww.id; refreshInspector(); render();
    begin(); GS = { type: "wseg", w: ww, seg: nearestSeg(ww, w), start: w, moved: false };
    return;
  }
  var cn = connAt(w, view);
  var pid = pg ? pg.getAttribute("data-pid") : null, pp = pid ? partById(pid) : null;
  if (cn && (!pp || TYPES[pp.type].isBoard || cn.c.part === pid)){
    begin();
    var color = autoColor(cn);
    var nw = { id: nid("w"), view: view, pts: [[cn.x, cn.y], [cn.x, cn.y]], color: color };
    DOC.wires.push(nw);
    GS = { type: "newwire", w: nw, from: cn };
    return;
  }
  if (pp){
    if (UI.sel !== pp.id){ UI.sel = pp.id; refreshInspector(); render(); }
    begin(); startMove(pp, w); return;
  }
  if (UI.sel){ UI.sel = null; refreshInspector(); render(); }
  GS = { type: "pan", sx: e.clientX, sy: e.clientY, cam0: clone(UI.cam[view]), click: true };
}
function autoColor(cn){
  var refs = NET ? (NET.nets[netOf(cn.c.ref)] || []) : [];
  var names = refs.map(function(r){ var i = NET.info[r]; return i ? (i.board ? i.bus : (i.part.type === "rpi" ? PI_PINS[i.pin] : i.name)) : ""; });
  if (names.some(function(n){ return n === "GND" || n === "TN" || n === "BN" || n === "－"; })) return "#222222";
  if (names.some(function(n){ return /^(3V3|5V|3\.3V|VIN|TP|BP|＋)$/.test(n); })) return "#d6322e";
  return "#2e6fd6";
}
function nearestSeg(w, pt){ var best = 0, bd = 1e9; for (var i = 0; i < w.pts.length - 1; i++){ var d = segDist(pt, w.pts[i], w.pts[i + 1]); if (d < bd){ bd = d; best = i; } } return best; }
function segDist(p, a, b){ var dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l, 0, 1) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); }
function dist2(){ var a = Object.keys(_pointers).map(function(k){ return _pointers[k]; }); return Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); }
function mid2(){ var a = Object.keys(_pointers).map(function(k){ return _pointers[k]; }); return { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 }; }

function onMove(e){
  if (_pointers[e.pointerId]){ _pointers[e.pointerId] = { x: e.clientX, y: e.clientY }; }
  if (!GS){
    if(e.pointerType==="touch"||UI.view==="3d")return;
    if (e.target.closest && e.target.closest("#cv")){
      var w0 = toWorld(e), cn = connAt(w0, UI.view);
      var nh = cn ? { x: cn.x, y: cn.y, c: cn.c } : null;
      if ((nh && (!UI.hover || UI.hover.c.ref !== nh.c.ref)) || (!nh && UI.hover)){ UI.hover = nh; drawHover(); }
    }
    return;
  }
  var w = toWorld(e), view = UI.view, cam = UI.cam[view];
  if (GS.type==="pick"){
    if (Math.hypot(e.clientX-GS.sx,e.clientY-GS.sy)<8)return;
    GS.type="pan"; GS.click=false;
  }
  switch (GS.type){
    case "pinch": {
      var d = dist2(), m = mid2(), r = $("#cv").getBoundingClientRect(), s = clamp(GS.s0 * d / GS.d0, 0.3, 6);
      var wx = (GS.mid0.x - r.left - GS.cam0.x) / GS.cam0.s, wy = (GS.mid0.y - r.top - GS.cam0.y) / GS.cam0.s;
      cam.s = s; cam.x = m.x - r.left - wx * s; cam.y = m.y - r.top - wy * s; paintCamera(); break;
    }
    case "pan": cam.x = GS.cam0.x + e.clientX - GS.sx; cam.y = GS.cam0.y + e.clientY - GS.sy; if (Math.abs(e.clientX - GS.sx) + Math.abs(e.clientY - GS.sy) > 3) GS.click = false; paintCamera(); break;
    case "move": {
      var dx = snap(w[0] - GS.start[0]), dy = snap(w[1] - GS.start[1]);
      if (!dx && !dy && !GS.moved) break;
      GS.moved = true;
      GS.parts.forEach(function(q){ if (view === "bb"){ q.p.x = q.x + dx; q.p.y = q.y + dy; } else { q.p.sx = q.x + dx; q.p.sy = q.y + dy; } });
      GS.ends.forEach(function(en){ en.w.pts[en.i] = [en.x + dx, en.y + dy]; });
      GS.whole.forEach(function(x){ x.w.pts = x.pts.map(function(q){ return [q[0] + dx, q[1] + dy]; }); });
      UI.hover = null; rafRender(); break;
    }
    case "newwire": case "wend": {
      var i = GS.type === "newwire" ? 1 : GS.i, sx = snap(w[0]), sy = snap(w[1]);
      GS.w.pts[i] = [sx, sy]; GS.moved = true;
      var c2 = connAt(w, view); UI.hover = c2 && c2.c.ref !== GS.w.id + ":" + (i ? 1 : 0) ? { x: c2.x, y: c2.y, c: c2.list.filter(function(c){ return c.wire !== GS.w.id; })[0] || c2.c } : null;
      rafRender(); break;
    }
    case "bend": GS.w.pts[GS.i] = [snap(w[0]), snap(w[1])]; GS.moved = true; rafRender(); break;
    case "wseg":
      if (Math.hypot(w[0] - GS.start[0], w[1] - GS.start[1]) * cam.s > 5){ GS.w.pts.splice(GS.seg + 1, 0, [snap(w[0]), snap(w[1])]); GS = { type: "bend", w: GS.w, i: GS.seg + 1, moved: true }; UI.sel = GS.w.id; rafRender(); }
      break;
    case "knob": GS.p.props.pos = clamp(GS.v0 + (GS.y0 - e.clientY) / 120, 0, 1); SIM.dirty = true; rafRender(); updateLiveSoon(); break;
  }
}
function onUp(e){
  if (!Object.prototype.hasOwnProperty.call(_pointers,e.pointerId))return;
  delete _pointers[e.pointerId];
  if (!GS) return;
  if(e.type==="pointercancel" && _before){DOC=JSON.parse(_before);_before=null;GS=null;UI.sel=null;changed();return;}
  var g = GS; GS = null;
  switch (g.type){
    case "pick":
      UI.hover=null;
      if(e.type!=="pointercancel"&&Math.hypot(e.clientX-g.sx,e.clientY-g.sy)<8){
        if(g.probe)window.LabLens.pin(g.probe);
        else window.Workbench.pick({clientX:g.sx,clientY:g.sy,button:0,preventDefault:function(){}});
      }
      break;
    case "pinch": GS = null; break;
    case "press": delete UI.pressed[g.p.id]; SIM.dirty = true; if (UI.sel !== g.p.id){ UI.sel = g.p.id; refreshInspector(); } rafRender(); break;
    case "newwire": {
      var a = g.w.pts[0], b = g.w.pts[1];
      if (a[0] === b[0] && a[1] === b[1]){
        DOC.wires.splice(DOC.wires.indexOf(g.w), 1); DOC.next--; _before = null;
        if (g.from.c.part && !g.from.c.board){ UI.sel = g.from.c.part; refreshInspector(); }
        buildNetlist(DOC); render();
      } else { UI.sel = g.w.id; commit(); }
      break;
    }
    case "wend": if (g.clickSel && !g.moved){ UI.sel = g.w.id; _before = null; refreshInspector(); render(); } else { cleanupWire(g.w); commit(); } break;
    case "bend": cleanupWire(g.w); commit(); break;
    case "wseg": _before = null; break;
    case "move": if (g.moved) commit(); else { _before = null; render(); } break;
    case "knob": commit(); break;
    case "pan": if (g.click && UI.hover == null){} break;
  }
  UI.hover = null; drawHover();
}
function cleanupWire(w){
  var p = w.pts, out = [p[0]];
  for (var i = 1; i < p.length; i++){ var q = p[i], l = out[out.length - 1]; if (q[0] === l[0] && q[1] === l[1] && i !== p.length - 1) continue; out.push(q); }
  for (var j = out.length - 2; j >= 1; j--){ var A = out[j - 1], B = out[j], C = out[j + 1]; if ((A[0] === B[0] && B[0] === C[0]) || (A[1] === B[1] && B[1] === C[1]) || (B[0] === C[0] && B[1] === C[1])) out.splice(j, 1); }
  w.pts = out;
  if (out.length >= 2 && out[0][0] === out[out.length - 1][0] && out[0][1] === out[out.length - 1][1] && out.length === 2 && DOC.wires.indexOf(w) >= 0){ DOC.wires.splice(DOC.wires.indexOf(w), 1); if (UI.sel === w.id) UI.sel = null; }
}
function onWheel(e){
  e.preventDefault();
  var cam = UI.cam[UI.view], r = $("#cv").getBoundingClientRect();
  var mouseLike = e.deltaMode !== 0 || (e.deltaX === 0 && Math.abs(e.deltaY) >= 40 && Math.abs(e.deltaY) % 1 === 0);
  if (e.ctrlKey || mouseLike){
    var f = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018)), s = clamp(cam.s * f, 0.3, 6);
    var mx = e.clientX - r.left, my = e.clientY - r.top, wx = (mx - cam.x) / cam.s, wy = (my - cam.y) / cam.s;
    cam.s = s; cam.x = mx - wx * s; cam.y = my - wy * s;
  } else { cam.x -= e.deltaX; cam.y -= e.deltaY; }
  paintCamera();
}
function onDbl(e){
  if (window.Workbench?.isTap() || (UI.xray && window.LabLens?.probing())) return;
  var t = e.target.closest && e.target.closest("[data-bend]");
  if (t){ var w = wireById(t.closest("[data-wid]").getAttribute("data-wid")); begin(); w.pts.splice(+t.getAttribute("data-bend"), 1); commit(); return; }
  var pg = e.target.closest && e.target.closest("[data-pid]");
  if (pg){ UI.sel = pg.getAttribute("data-pid"); setTab("prop"); refreshInspector(); updateToolbar(); }
}
function zoomBy(f){ if (UI.view === "3d"){ View3D.zoom(f); return; } var cam = UI.cam[UI.view], r = $("#cv").getBoundingClientRect(), mx = r.width / 2, my = r.height / 2, wx = (mx - cam.x) / cam.s, wy = (my - cam.y) / cam.s; cam.s = clamp(cam.s * f, 0.3, 6); cam.x = mx - wx * cam.s; cam.y = my - wy * cam.s; paintCamera(); }
function fitView(view){
  view = view || UI.view;
  if (view === "3d"){ View3D.fit(); return; }
  var boxes = DOC.parts.filter(function(p){ return view === "bb" || TYPES[p.type].sch; }).map(function(p){ return worldBox(p, view); });
  DOC.wires.forEach(function(w){ if (w.view === view) w.pts.forEach(function(q){ boxes.push([q[0], q[1], 0, 0]); }); });
  var r = $("#cv").getBoundingClientRect(), cam = UI.cam[view];
  if (!boxes.length || r.width < 10){ cam.s = 1.6; cam.x = r.width / 2; cam.y = r.height / 2; if (view === UI.view) render(); return; }
  var x0 = Math.min.apply(null, boxes.map(function(b){ return b[0]; })), y0 = Math.min.apply(null, boxes.map(function(b){ return b[1]; }));
  var x1 = Math.max.apply(null, boxes.map(function(b){ return b[0] + b[2]; })), y1 = Math.max.apply(null, boxes.map(function(b){ return b[1] + b[3]; }));
  var pad = r.width < 520 ? 20 : 42, s = clamp(Math.min((r.width - pad * 2) / Math.max(40, x1 - x0), (r.height - pad * 2) / Math.max(40, y1 - y0)), 0.3, 3);
  cam.s = s; cam.x = r.width / 2 - (x0 + x1) / 2 * s; cam.y = r.height / 2 - (y0 + y1) / 2 * s;
  if (view === UI.view) render();
}

/* ---------- 編集コマンド ---------- */
function rotateSel(){
  var p = partById(UI.sel); if (!p || GS || (UI.view==="sch"&&!TYPES[p.type].sch)) return;
  begin();
  if (TYPES[p.type].isBoard){
    // Rotate mounted components, internal jumpers and attached ends together.
    var group=attachedGroup(p,"bb"), b=boxOf(p);
    // Snap in local coordinates so even half-pitch centers do not creep.
    var pivot=rotPt(snap(b[0]+b[2]/2),snap(b[1]+b[3]/2),p.r||0);
    var x=p.x+pivot[0], y=p.y+pivot[1];
    var turn=function(pt){return [x-(pt[1]-y),y+(pt[0]-x)];};
    group.parts.forEach(function(q){
      var pos=turn([q.x,q.y]); q.x=pos[0];q.y=pos[1];q.r=((q.r||0)+1)%4;
    });
    group.whole.forEach(function(a){a.w.pts=a.pts.map(turn);});
    group.ends.forEach(function(a){a.w.pts[a.i]=turn([a.x,a.y]);});
    commit();return;
  }
  var view = UI.view === "3d" ? "bb" : UI.view, before = partWorldPins(p, view);
  if (view === "bb") p.r = ((p.r || 0) + 1) % 4; else p.sr = ((p.sr || 0) + 1) % 4;
  var after = partWorldPins(p, view), map = {};
  after.forEach(function(q){ map[q.id] = q; });
  var ends = carriedEnds(before.map(function(q){ return [q.x, q.y]; }), view);
  ends.forEach(function(en){ var src = before.filter(function(q){ return q.x === en.x && q.y === en.y; })[0]; if (src && map[src.id]) en.w.pts[en.i] = [map[src.id].x, map[src.id].y]; });
  commit();
}
function deleteSel(){
  if (!UI.sel) return;
  begin();
  var p = partById(UI.sel);
  if (p) DOC.parts.splice(DOC.parts.indexOf(p), 1);
  else { var w = wireById(UI.sel); if (w) DOC.wires.splice(DOC.wires.indexOf(w), 1); }
  UI.sel = null; commit();
}
function duplicateSel(){
  var p = partById(UI.sel); if (!p) return;
  if (TYPES[p.type].single){ toast(TYPES[p.type].name + " は1台までだよ"); return; }
  begin();
  var q = clone(p); q.id = nid("p"); q.label = nextLabel(p.type); q.x += 20; q.y += 20; var s = schFreeSpot(p.type, [p.sx + 60, p.sy]); q.sx = s[0]; q.sy = s[1];
  DOC.parts.push(q); UI.sel = q.id; commit();
}
function pinNormal(ref){
  var inf = NET.info[ref]; if (!inf) return [0, 0];
  var b = worldBox(inf.part, "sch"), x = inf.sx, y = inf.sy;
  var d = [[Math.abs(x - b[0]), [-1, 0]], [Math.abs(x - b[0] - b[2]), [1, 0]], [Math.abs(y - b[1]), [0, -1]], [Math.abs(y - b[1] - b[3]), [0, 1]]];
  d.sort(function(p, q){ return p[0] - q[0]; });
  return d[0][1];
}
function segHits(a, b, box){
  var x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
  return x1 > box[0] + 1 && x0 < box[0] + box[2] - 1 && y1 > box[1] + 1 && y0 < box[1] + box[3] - 1;
}
function routePath(a, na, b, nb, obs){
  var s1 = [a[0] + na[0] * 10, a[1] + na[1] * 10], s2 = [b[0] + nb[0] * 10, b[1] + nb[1] * 10];
  var c = [[s1, [s2[0], s1[1]], s2], [s1, [s1[0], s2[1]], s2]];
  obs.forEach(function(o){
    [snap(o[1] - 20), snap(o[1] + o[3] + 20)].forEach(function(y){ c.push([s1, [s1[0], y], [s2[0], y], s2]); });
    [snap(o[0] - 20), snap(o[0] + o[2] + 20)].forEach(function(x){ c.push([s1, [x, s1[1]], [x, s2[1]], s2]); });
  });
  var best = null;
  c.forEach(function(path){
    var full = [a].concat(path, [b]), hits = 0, len = 0;
    for (var i = 0; i < full.length - 1; i++){
      len += Math.abs(full[i][0] - full[i + 1][0]) + Math.abs(full[i][1] - full[i + 1][1]);
      if (i === 0 || i === full.length - 2) continue;
      obs.forEach(function(o){ if (segHits(full[i], full[i + 1], o)) hits++; });
    }
    var sc = hits * 100000 + len + full.length * 5;
    if (!best || sc < best.sc) best = { sc: sc, pts: full };
  });
  return best.pts;
}
function routeRats(){
  var L = ratsnest("sch"); if (!L.length) return;
  begin();
  var obs = DOC.parts.filter(function(p){ return TYPES[p.type].sch; }).map(function(p){ return worldBox(p, "sch"); });
  L.forEach(function(l){
    var pts = routePath([l.x1, l.y1], pinNormal(l.ra), [l.x2, l.y2], pinNormal(l.rb), obs);
    var w = { id: nid("w"), view: "sch", pts: pts, color: "#000" };
    cleanupWire(w); DOC.wires.push(w);
  });
  commit(); toast("点線 " + L.length + " 本を配線にしたよ。線の途中をドラッグで曲げられる");
}

/* ---------- サンプル回路 ---------- */
function H(bb, id){ var h = bbLayout(bb.props.size).byId[id]; return [bb.x + h.x, bb.y + h.y]; }
function mkPart(d, type, x, y, props, extra){ var t = TYPES[type]; var p = { id: "p" + (d.next++), type: type, label: "", x: x, y: y, r: 0, sx: 0, sy: 0, sr: 0, props: Object.assign(clone(t.props || {}), props || {}) }; var lbl = extra && extra.label; if (extra) Object.assign(p, extra); var save = DOC; DOC = d; p.label = lbl || nextLabel(type); DOC = save; d.parts.push(p); return p; }
function mkWire(d, pts, color){ d.wires.push({ id: "w" + (d.next++), view: "bb", pts: pts, color: color || "#2e6fd6" }); }
var SAMPLES = {
  ex5: { name: "例題5 AD変換（MCP3208＋可変抵抗）", desc: "MCP3208のCH0で可変抵抗の電圧を読む。SPIはCLK→GPIO11、DOUT→GPIO9、DIN→GPIO10、CS→GPIO8", make: function(){
    var d = newDoc(); d.name = "例題5 AD変換";
    var bb = mkPart(d, "breadboard", 250, 60, {}, { sx: 0, sy: 0 });
    var pi = mkPart(d, "rpi", 100, 100, {}, { sx: -40, sy: 0 });
    var adc = mkPart(d, "mcp3208", H(bb, "f8")[0], H(bb, "f8")[1], {}, { sx: 260, sy: 60 });
    var vr = mkPart(d, "pot", H(bb, "c20")[0], H(bb, "c20")[1], { r: 10000, pos: 0.5 }, { sx: 460, sy: 20, sr: 1 });
    var RED = "#d6322e", BLK = "#222222", BLU = "#2e6fd6", YEL = "#f1c21b", GRN = "#2e9e48", ORG = "#ef7d1a", PUR = "#8a5cc7";
    mkWire(d, [[100, 100], [180, 100], [180, 60], [250, 60]], RED);
    mkWire(d, [[110, 120], [190, 120], [190, 70], [260, 70]], BLK);
    mkWire(d, [H(bb, "a8"), H(bb, "TP8")], RED);
    mkWire(d, [H(bb, "a9"), H(bb, "TP9")], RED);
    mkWire(d, [H(bb, "a10"), H(bb, "TN10")], BLK);
    mkWire(d, [H(bb, "a15"), H(bb, "TN15")], BLK);
    mkWire(d, [[100, 210], [230, 210], [230, 84], [350, 84], H(bb, "b11")], BLU);
    mkWire(d, [[100, 200], [222, 200], [222, 81], [360, 81], H(bb, "c12")], GRN);
    mkWire(d, [[100, 190], [214, 190], [214, 78], [370, 78], H(bb, "d13")], ORG);
    mkWire(d, [[110, 210], [238, 210], [238, 87], [380, 87], H(bb, "b14")], PUR);
    mkWire(d, [H(bb, "a20"), H(bb, "TP20")], RED);
    mkWire(d, [H(bb, "a22"), H(bb, "TN22")], BLK);
    mkWire(d, [H(bb, "d21"), [450, 150], [300, 150], [300, 170], H(bb, "g8")], YEL);
    d.code = CODE_SAMPLES.ex51.code;
    return d; } },
  ex61: { name: "例題6-1 明るさでLEDを制御（CdS＋MCP3208）", desc: "CdSと10kΩの分圧をCH0で読む。暗くなる（値が0.5未満）とGPIO25のLEDが点く。CdSの「まわりの明るさ」を下げると手で覆ったのと同じ", make: function(){
    var d = newDoc(); d.name = "例題6-1 明るさでLED"; var b = mcpBase(d), bb = b.bb;
    mkPart(d, "cds", H(bb, "c20")[0], H(bb, "c20")[1], { light: 0.75 }, { sx: 460, sy: 0 });
    mkPart(d, "resistor", H(bb, "d21")[0], H(bb, "d21")[1], { r: 10000 }, { sx: 460, sy: 90, sr: 1 });
    mkWire(d, [H(bb, "a20"), H(bb, "TP20")], C6.RED);
    mkWire(d, [H(bb, "a25"), H(bb, "TN25")], C6.BLK);
    mkWire(d, [H(bb, "e21"), [H(bb, "e21")[0], 150], [300, 150], [300, 170], H(bb, "g8")], C6.YEL);
    mkPart(d, "resistor", H(bb, "h20")[0], H(bb, "h20")[1], { r: 330 }, { sx: 400, sy: 200 });
    mkPart(d, "led", H(bb, "g24")[0], H(bb, "g24")[1], { color: "red" }, { sx: 480, sy: 200, sr: 1 });
    mkWire(d, [[110, 200], [246, 252], [H(bb, "j20")[0] - 4, 252], H(bb, "j20")], C6.GRN);
    mkWire(d, [H(bb, "j25"), H(bb, "BN25")], C6.BLK);
    mkWire(d, [H(bb, "TN29"), [H(bb, "TN29")[0] + 22, H(bb, "TN29")[1]], [H(bb, "BN29")[0] + 22, H(bb, "BN29")[1]], H(bb, "BN29")], C6.BLK);
    d.code = CODE_SAMPLES.ex61.code;
    return d; } },
  ex62: { name: "例題6-2 LM35の温度測定", desc: "LM35の+Vsを5V（2番・4番ピン）、VoutをMCP3208のCH0へ。右上の「環境」で室温を変えたり手をかざしたりできる", make: function(){
    var d = newDoc(); d.name = "例題6-2 LM35"; var b = mcpBase(d), bb = b.bb;
    lm35On(d, bb);
    d.code = CODE_SAMPLES.ex62.code;
    return d; } },
  ex63: { name: "例題6-3 DHT11の温湿度測定", desc: "DHT11のDATAをGPIO14（8番ピン）、VCCを3.3V、GNDをGNDへ。git cloneしなくても import dht11 で読める", make: function(){
    var d = newDoc(); d.name = "例題6-3 DHT11";
    var bb = mkPart(d, "breadboard", 250, 60, {}, { sx: 0, sy: 0 });
    mkPart(d, "rpi", 100, 100, {}, { sx: -40, sy: 0 });
    mkWire(d, [[100, 100], [180, 100], [180, 60], [250, 60]], C6.RED);
    mkWire(d, [[110, 120], [190, 120], [190, 70], [260, 70]], C6.BLK);
    mkPart(d, "dht11", H(bb, "c10")[0], H(bb, "c10")[1], {}, { sx: 300, sy: 40 });
    mkWire(d, [[110, 130], [205, 130], [205, 152], [H(bb, "e10")[0], 152], H(bb, "e10")], C6.GRN);
    mkWire(d, [H(bb, "a11"), H(bb, "TP11")], C6.RED);
    mkWire(d, [H(bb, "a12"), H(bb, "TN13")], C6.BLK);
    d.code = CODE_SAMPLES.ex63.code;
    return d; } },
  k61: { name: "課題6-1 LM35とDHT11の比較", desc: "LM35（CH0）とDHT11（GPIO14）を近くに置いて、6秒ごとに同じグラフへ。右上の「環境」で手をかざす操作ができる（操作した時刻が出力欄に出る）", make: function(){
    var d = newDoc(); d.name = "課題6-1 温度センサの比較"; var b = mcpBase(d), bb = b.bb;
    lm35On(d, bb);
    mkPart(d, "dht11", H(bb, "c25")[0], H(bb, "c25")[1], {}, { sx: 460, sy: 120 });
    mkWire(d, [[110, 130], [205, 130], [205, 156], [H(bb, "e25")[0], 156], H(bb, "e25")], C6.GRN);
    mkWire(d, [H(bb, "a26"), H(bb, "TP26")], C6.RED);
    mkWire(d, [H(bb, "a27"), H(bb, "TN27")], C6.BLK);
    d.code = CODE_SAMPLES.k61.code;
    return d; } },
  ex71: { name: "例題7-1 ADT7410の温度（I2C）", desc: "ADT7410のVDDを3.3V、GNDをGND、SDAをGPIO2（3番ピン）、SCLをGPIO3（5番ピン）へ。左下の「i2cdetect -y 1」で48が見えるか確認しよう", make: function(){
    var d = newDoc(); d.name = "例題7-1 ADT7410"; var b = i2cBase(d), bb = b.bb;
    adtOn(d, bb, 10, 300, 20); i2cPiWires(d, bb, 12, 13);
    d.code = CODE_SAMPLES.ex71.code; return d; } },
  ex72: { name: "例題7-2 LCDの表示（I2C）", desc: "LCDの3.3V・SDA・SCL・LED・GND・RSTを1・3・5・7・9・11番ピンへ。実物はGPIOに直接挿すけど、ラボでは線でつないでいる", make: function(){
    var d = newDoc(); d.name = "例題7-2 LCD"; var b = i2cBase(d), bb = b.bb;
    mkPart(d, "lcd0802", H(bb, "c20")[0], H(bb, "c20")[1], {}, { sx: 300, sy: 20 });
    mkWire(d, [H(bb, "a20"), H(bb, "TP20")], C6.RED);
    [[110, 21, 36, C6.BLU], [120, 22, 40, C6.YEL], [130, 23, 44, C6.GRN], [150, 25, 48, C6.PUR]].forEach(function(w, k){ mkWire(d, [[100, w[0]], [166 + k * 4, w[0] + 3], [166 + k * 4, w[2]], [H(bb, "b" + w[1])[0], w[2]], H(bb, "b" + w[1])], w[3]); });
    mkWire(d, [H(bb, "a24"), H(bb, "TN23")], C6.BLK);
    d.code = CODE_SAMPLES.ex72.code; return d; } },
  ex73: { name: "例題7-3 デジタル温度計（ADT7410＋LCD）", desc: "温度センサとLCDが同じSDA・SCLを共有する。i2cdetectで3eと48の2つが見えればOK", make: function(){
    var d = newDoc(); d.name = "例題7-3 デジタル温度計"; var b = i2cBase(d), bb = b.bb;
    adtOn(d, bb, 10, 300, 20); i2cPiWires(d, bb, 12, 13); lcdOn(d, bb, 20, 12, 13, 460, 20);
    d.code = CODE_SAMPLES.ex73.code; return d; } },
  k71: { name: "課題7-1 最高・最低温度の記録", desc: "例題7-3と同じ回路。左下の「指・手で温める」で温度を上げ下げできる。温めた状態で実行すると、最低温度の更新も確かめられる", make: function(){
    var d = newDoc(); d.name = "課題7-1 最高・最低"; var b = i2cBase(d), bb = b.bb;
    adtOn(d, bb, 10, 300, 20); i2cPiWires(d, bb, 12, 13); lcdOn(d, bb, 20, 12, 13, 460, 20);
    d.code = CODE_SAMPLES.k71.code; return d; } },
  k72: { name: "応用7-2 温度と明るさ（I2C＋SPI）", desc: "ADT7410とLCDはI2C、CdSはMCP3208（SPI）のCH0。CdSの「まわりの明るさ」を下げると覆ったのと同じ", make: function(){
    var d = newDoc(); d.name = "応用7-2 温度と明るさ"; var b = mcpBase(d), bb = b.bb;
    adtOn(d, bb, 17, 420, -20); i2cPiWires(d, bb, 19, 20); lcdOn(d, bb, 22, 19, 20, 540, -20);
    bottomRails(d, bb);
    mkPart(d, "cds", H(bb, "i18")[0], H(bb, "i18")[1], { light: 0.75 }, { sx: 420, sy: 120 });
    mkWire(d, [H(bb, "j18"), H(bb, "BP17")], C6.RED);
    mkPart(d, "resistor", H(bb, "h19")[0], H(bb, "h19")[1], { r: 10000 }, { sx: 420, sy: 200, sr: 1 });
    mkWire(d, [H(bb, "j23"), H(bb, "BN23")], C6.BLK);
    mkWire(d, [H(bb, "g19"), H(bb, "g8")], C6.ORG);
    d.code = CODE_SAMPLES.k72.code; return d; } },
  k73: { name: "発展7-3 温度の警告表示", desc: "例題7-3の回路にGPIO25のLED（第6回と同じ）を追加。プログラムのLIMITを室温より少し高くして試そう", make: function(){
    var d = newDoc(); d.name = "発展7-3 警告表示"; var b = i2cBase(d), bb = b.bb;
    adtOn(d, bb, 10, 300, 20); i2cPiWires(d, bb, 12, 13); lcdOn(d, bb, 20, 12, 13, 460, 20);
    bottomRails(d, bb);
    mkPart(d, "resistor", H(bb, "h20")[0], H(bb, "h20")[1], { r: 330 }, { sx: 400, sy: 200 });
    mkPart(d, "led", H(bb, "g24")[0], H(bb, "g24")[1], { color: "red" }, { sx: 480, sy: 200, sr: 1 });
    mkWire(d, [[110, 200], [246, 252], [H(bb, "j20")[0] - 4, 252], H(bb, "j20")], C6.GRN);
    mkWire(d, [H(bb, "j25"), H(bb, "BN25")], C6.BLK);
    d.code = CODE_SAMPLES.k73.code.replace("LIMIT = 28.0", "LIMIT = 24.0"); return d; } },
  kadai3: { name: "電子回路設計実習 課題1 パターン③（8・9・A・b）", desc: "74HC00×2で7セグに8・9・A・bを表示。①と同じ配置（IC3は使わない）", make: function(){
    var d = newDoc(); d.name = "課題1 パターン③ 7セグ";
    var bb = mkPart(d, "breadboard", 140, 60, { size: "full", lab: "srh" });
    var h = function(id){ return H(bb, id); };
    mkPart(d, "psu", h("BN1")[0], h("BN1")[1], { v: 5 }, { sx: -120, sy: 40 });
    mkPart(d, "sipr", h("i21")[0], h("i21")[1], { r: 4700 }, { r: 2, sx: -60, sy: -20 });
    mkPart(d, "dipsw4", h("f17")[0], h("f17")[1], { s: [0, 0, 0, 0] }, { sx: -60, sy: 110, sr: 0 });
    mkPart(d, "hc00", h("f25")[0], h("f25")[1], {}, { label: "IC1", sx: 120, sy: 0 });
    mkPart(d, "hc00", h("f35")[0], h("f35")[1], {}, { label: "IC2", sx: 330, sy: 0 });
    mkPart(d, "rarr", h("f44")[0], h("f44")[1], { r: 390 }, { sx: 540, sy: 0 });
    mkPart(d, "seg7a", h("f56")[0], h("f56")[1], { color: "red" }, { sx: 680, sy: 20 });
    var RED = "#d6322e", BLK = "#222222", BLU = "#2e6fd6", YEL = "#f1c21b", GRN = "#2e9e48", ORG = "#ef7d1a", PUR = "#8a5cc7", WHT = "#f2f2f2";
    var k = 0, NOTE = "";
    function w(a, b, col){ var A = h(a), B = h(b), ua = A[1] < bb.y + 85, ub = B[1] < bb.y + 85, pts;
      if (Math.abs(A[0] - B[0]) <= 10 || /^(T|B)[PN]/.test(a) || /^(T|B)[PN]/.test(b)) pts = [A, B];
      else if (ua && ub){ var yu = bb.y + 21 - (k % 3) * 2.5; pts = [A, [A[0], yu], [B[0], yu], B]; }
      else if (!ua && !ub){ var yl = bb.y + 147 + (k % 3) * 2.5; pts = [A, [A[0], yl], [B[0], yl], B]; }
      else pts = [A, B];
      k++; mkWire(d, pts, col); d.wires[d.wires.length - 1].note = NOTE; }
    function around(a, b, col, off){ var A = h(a), B = h(b), x = bb.x - 16 - off; mkWire(d, [A, [x, A[1]], [x, B[1]], B], col); d.wires[d.wires.length - 1].note = NOTE; }
    NOTE = "電源ライン（上下の＋/－をつなぐ）";
    around("TN2", "BN2", BLK, 8); around("TP3", "BP3", RED, 16);
    NOTE = "入力：SIP抵抗（プルアップ）とディップスイッチ";
    w("j21", "BP21", RED);
    w("b17", "b18", RED); w("b18", "b19", RED); w("b19", "b20", RED); w("a20", "TN21", BLU);
    NOTE = "ICの電源";
    w("a25", "TP25", RED); w("j31", "BN31", BLK);
    w("a35", "TP35", RED); w("j41", "BN41", BLK);
    NOTE = "A（SW1・17行）";
    w("g17", "g25", YEL); w("h17", "d30", YEL); w("c29", "c30", YEL); w("j17", "d40", YEL);
    NOTE = "B（SW2・18行）";
    w("g18", "g26", WHT); w("h18", "d26", WHT); w("j18", "g38", WHT); w("h38", "h39", WHT);
    NOTE = "Y = NOT(A・B)（IC1 3番）→ 反転して a・b";
    w("g27", "g28", BLU); w("h28", "h29", BLU); w("g30", "g44", BLU); w("h30", "g45", BLU);
    NOTE = "Ā（IC1 8番）→ m = NOT(Ā・B)（IC1 11番）";
    w("d31", "d27", ORG);
    NOTE = "m を反転して d（IC2 1・2番 → 3番）";
    w("d28", "g35", BLU); w("h35", "h36", BLU); w("g37", "g47", BLU);
    NOTE = "B̄（IC2 6番）→ k = NOT(A・B̄)（IC2 8番）";
    w("g40", "d39", PUR);
    NOTE = "k を反転して e（IC2 12・13番 → 11番）";
    w("d41", "d37", BLU); w("c36", "c37", BLU); w("d38", "g48", BLU);
    NOTE = "c・f・g は GND（常に点灯）";
    w("j46", "BN46", BLK); w("j49", "BN49", BLK); w("j50", "BN50", BLK);
    NOTE = "集合抵抗 → 7セグ";
    var SG = "#9aa0a6"; w("a44", "a56", SG); w("a45", "a57", SG); w("a46", "a58", SG); w("b47", "j60", SG); w("b48", "i59", SG); w("b49", "h57", SG); w("b50", "g58", SG);
    NOTE = "7セグのアノード";
    w("a60", "TP61", GRN);
    d.code = CODE_SAMPLES.empty.code; d.autoRoute = true;
    return d; } },
  kadai2: { name: "電子回路設計実習 課題1 パターン②（4〜7）", desc: "74HC00×3で7セグに4〜7を表示。①と同じ配置に、IC3を6〜12行に追加", make: function(){
    var d = newDoc(); d.name = "課題1 パターン② 7セグ";
    var bb = mkPart(d, "breadboard", 140, 60, { size: "full", lab: "srh" });
    var h = function(id){ return H(bb, id); };
    mkPart(d, "psu", h("BN1")[0], h("BN1")[1], { v: 5 }, { sx: -120, sy: 40 });
    mkPart(d, "sipr", h("i21")[0], h("i21")[1], { r: 4700 }, { r: 2, sx: -60, sy: -20 });
    mkPart(d, "dipsw4", h("f17")[0], h("f17")[1], { s: [0, 0, 0, 0] }, { sx: -60, sy: 110, sr: 0 });
    mkPart(d, "hc00", h("f6")[0], h("f6")[1], {}, { label: "IC3", sx: 120, sy: 260 });
    mkPart(d, "hc00", h("f25")[0], h("f25")[1], {}, { label: "IC1", sx: 120, sy: 0 });
    mkPart(d, "hc00", h("f35")[0], h("f35")[1], {}, { label: "IC2", sx: 330, sy: 0 });
    mkPart(d, "rarr", h("f44")[0], h("f44")[1], { r: 390 }, { sx: 540, sy: 0 });
    mkPart(d, "seg7a", h("f56")[0], h("f56")[1], { color: "red" }, { sx: 680, sy: 20 });
    var RED = "#d6322e", BLK = "#222222", BLU = "#2e6fd6", YEL = "#f1c21b", GRN = "#2e9e48", ORG = "#ef7d1a", PUR = "#8a5cc7", WHT = "#f2f2f2";
    var k = 0, NOTE = "";
    function w(a, b, col){ var A = h(a), B = h(b), ua = A[1] < bb.y + 85, ub = B[1] < bb.y + 85, pts;
      if (Math.abs(A[0] - B[0]) <= 10 || /^(T|B)[PN]/.test(a) || /^(T|B)[PN]/.test(b)) pts = [A, B];
      else if (ua && ub){ var yu = bb.y + 21 - (k % 3) * 2.5; pts = [A, [A[0], yu], [B[0], yu], B]; }
      else if (!ua && !ub){ var yl = bb.y + 147 + (k % 3) * 2.5; pts = [A, [A[0], yl], [B[0], yl], B]; }
      else pts = [A, B];
      k++; mkWire(d, pts, col); d.wires[d.wires.length - 1].note = NOTE; }
    function around(a, b, col, off){ var A = h(a), B = h(b), x = bb.x - 16 - off; mkWire(d, [A, [x, A[1]], [x, B[1]], B], col); d.wires[d.wires.length - 1].note = NOTE; }
    NOTE = "電源ライン（上下の＋/－をつなぐ）";
    around("TN2", "BN2", BLK, 8); around("TP3", "BP3", RED, 16);
    NOTE = "入力：SIP抵抗（プルアップ）とディップスイッチ";
    w("j21", "BP21", RED);
    w("b17", "b18", RED); w("b18", "b19", RED); w("b19", "b20", RED); w("a20", "TN21", BLU);
    NOTE = "ICの電源（IC3は6〜12行）";
    w("a6", "TP7", RED); w("j12", "BN13", BLK);
    w("a25", "TP25", RED); w("j31", "BN31", BLK);
    w("a35", "TP35", RED); w("j41", "BN41", BLK);
    NOTE = "IC3の使わない入力（12・13番）はGNDへ";
    w("b7", "b8", BLK); w("a8", "TN8", BLK);
    NOTE = "A（SW1・17行）";
    w("g17", "g25", YEL); w("h25", "h26", YEL); w("h17", "d27", YEL); w("j17", "d37", YEL);
    NOTE = "B（SW2・18行）";
    w("g18", "g28", WHT); w("h28", "h29", WHT); w("h18", "d26", WHT); w("j18", "c39", WHT); w("i28", "g6", WHT);
    NOTE = "Ā（IC1 3番）";
    w("g27", "d30", ORG); w("h27", "d40", ORG);
    NOTE = "B̄（IC1 6番）";
    w("g30", "d29", PUR);
    NOTE = "X = A+B（IC1 8番）";
    w("d31", "g35", BLU); w("h35", "h36", BLU); w("c31", "d11", BLU);
    NOTE = "Y = NOT(A・B)（IC1 11番）";
    w("d28", "g38", BLU); w("h38", "h39", BLU); w("c28", "d36", BLU); w("b28", "g7", BLU); w("a28", "d10", BLU);
    NOTE = "セグメント a・g・e（IC2）";
    w("g37", "g44", BLU); w("g40", "g50", BLU); w("d41", "g48", BLU);
    NOTE = "XOR（b用）：IC2 11番 → IC3";
    w("d38", "g9", BLU); w("g8", "g10", BLU);
    NOTE = "セグメント b・d（IC3）";
    w("g11", "g45", BLU); w("d12", "g47", BLU);
    NOTE = "c と f は GND（常に点灯）";
    w("j46", "BN46", BLK); w("j49", "BN49", BLK);
    NOTE = "集合抵抗 → 7セグ";
    var SG = "#9aa0a6"; w("a44", "a56", SG); w("a45", "a57", SG); w("a46", "a58", SG); w("b47", "j60", SG); w("b48", "i59", SG); w("b49", "h57", SG); w("b50", "g58", SG);
    NOTE = "7セグのアノード";
    w("a60", "TP61", GRN);
    d.code = CODE_SAMPLES.empty.code; d.autoRoute = true;
    return d; } },
  renshu1: { name: "練習1 セグメントgだけ（NAND 1個）", desc: "Bを反転してgを光らせるだけの一番シンプルな回路", make: function(){
    var d = newDoc(); d.name = "練習1 g だけ";
    var bb = mkPart(d, "breadboard", 140, 60, { size: "full", lab: "srh" });
    var h = function(id){ return H(bb, id); };
    mkPart(d, "psu", h("BN1")[0], h("BN1")[1], { v: 5 }, { sx: -120, sy: 40 });
    mkPart(d, "sipr", h("i21")[0], h("i21")[1], { r: 4700 }, { r: 2, sx: -60, sy: -20 });
    mkPart(d, "dipsw4", h("f17")[0], h("f17")[1], { s: [0, 0, 0, 0] }, { sx: -60, sy: 110, sr: 0 });
    mkPart(d, "hc00", h("f25")[0], h("f25")[1], {}, { label: "IC1", sx: 120, sy: 0 });
    mkPart(d, "rarr", h("f44")[0], h("f44")[1], { r: 390 }, { sx: 540, sy: 0 });
    mkPart(d, "seg7a", h("f56")[0], h("f56")[1], { color: "red" }, { sx: 680, sy: 20 });
    var RED = "#d6322e", BLK = "#222222", BLU = "#2e6fd6", YEL = "#f1c21b", GRN = "#2e9e48", ORG = "#ef7d1a", PUR = "#8a5cc7", WHT = "#f2f2f2";
    var k = 0, NOTE = "";
    function w(a, b, col){ var A = h(a), B = h(b), ua = A[1] < bb.y + 85, ub = B[1] < bb.y + 85, pts;
      if (Math.abs(A[0] - B[0]) <= 10 || /^(T|B)[PN]/.test(a) || /^(T|B)[PN]/.test(b)) pts = [A, B];
      else if (ua && ub){ var yu = bb.y + 21 - (k % 3) * 2.5; pts = [A, [A[0], yu], [B[0], yu], B]; }
      else if (!ua && !ub){ var yl = bb.y + 147 + (k % 3) * 2.5; pts = [A, [A[0], yl], [B[0], yl], B]; }
      else pts = [A, B];
      k++; mkWire(d, pts, col); d.wires[d.wires.length - 1].note = NOTE; }
    function around(a, b, col, off){ var A = h(a), B = h(b), x = bb.x - 16 - off; mkWire(d, [A, [x, A[1]], [x, B[1]], B], col); d.wires[d.wires.length - 1].note = NOTE; }
    NOTE = "電源ライン（上下の＋/－をつなぐ）";
    around("TN2", "BN2", BLK, 8); around("TP3", "BP3", RED, 16);
    NOTE = "入力：SIP抵抗（プルアップ）とディップスイッチ";
    w("j21", "BP21", RED);
    w("b17", "b18", RED); w("b18", "b19", RED); w("b19", "b20", RED); w("a20", "TN21", BLU);
    NOTE = "IC1の電源（14番→＋、7番→－）";
    w("a25", "TP25", RED); w("j31", "BN31", BLK);
    NOTE = "7セグのアノード（＋5V）";
    w("a60", "TP61", GRN);
    NOTE = "B（SW2）をNANDの入口2本に入れる → 反転してB̄";
    w("g18", "g25", WHT); w("h25", "h26", WHT);
    NOTE = "NANDの出口（IC1 3番）→ 抵抗 → 7セグの g";
    w("i27", "g50", PUR); w("b50", "g58", "#9aa0a6");
    d.code = CODE_SAMPLES.empty.code; d.autoRoute = true;
    return d; } },
  renshu2: { name: "練習2 gとa（NAND 3個）", desc: "練習1にaを足す。NAND→反転の2段", make: function(){
    var d = newDoc(); d.name = "練習2 g と a";
    var bb = mkPart(d, "breadboard", 140, 60, { size: "full", lab: "srh" });
    var h = function(id){ return H(bb, id); };
    mkPart(d, "psu", h("BN1")[0], h("BN1")[1], { v: 5 }, { sx: -120, sy: 40 });
    mkPart(d, "sipr", h("i21")[0], h("i21")[1], { r: 4700 }, { r: 2, sx: -60, sy: -20 });
    mkPart(d, "dipsw4", h("f17")[0], h("f17")[1], { s: [0, 0, 0, 0] }, { sx: -60, sy: 110, sr: 0 });
    mkPart(d, "hc00", h("f25")[0], h("f25")[1], {}, { label: "IC1", sx: 120, sy: 0 });
    mkPart(d, "rarr", h("f44")[0], h("f44")[1], { r: 390 }, { sx: 540, sy: 0 });
    mkPart(d, "seg7a", h("f56")[0], h("f56")[1], { color: "red" }, { sx: 680, sy: 20 });
    var RED = "#d6322e", BLK = "#222222", BLU = "#2e6fd6", YEL = "#f1c21b", GRN = "#2e9e48", ORG = "#ef7d1a", PUR = "#8a5cc7", WHT = "#f2f2f2";
    var k = 0, NOTE = "";
    function w(a, b, col){ var A = h(a), B = h(b), ua = A[1] < bb.y + 85, ub = B[1] < bb.y + 85, pts;
      if (Math.abs(A[0] - B[0]) <= 10 || /^(T|B)[PN]/.test(a) || /^(T|B)[PN]/.test(b)) pts = [A, B];
      else if (ua && ub){ var yu = bb.y + 21 - (k % 3) * 2.5; pts = [A, [A[0], yu], [B[0], yu], B]; }
      else if (!ua && !ub){ var yl = bb.y + 147 + (k % 3) * 2.5; pts = [A, [A[0], yl], [B[0], yl], B]; }
      else pts = [A, B];
      k++; mkWire(d, pts, col); d.wires[d.wires.length - 1].note = NOTE; }
    function around(a, b, col, off){ var A = h(a), B = h(b), x = bb.x - 16 - off; mkWire(d, [A, [x, A[1]], [x, B[1]], B], col); d.wires[d.wires.length - 1].note = NOTE; }
    NOTE = "電源ライン（上下の＋/－をつなぐ）";
    around("TN2", "BN2", BLK, 8); around("TP3", "BP3", RED, 16);
    NOTE = "入力：SIP抵抗（プルアップ）とディップスイッチ";
    w("j21", "BP21", RED);
    w("b17", "b18", RED); w("b18", "b19", RED); w("b19", "b20", RED); w("a20", "TN21", BLU);
    NOTE = "IC1の電源（14番→＋、7番→－）";
    w("a25", "TP25", RED); w("j31", "BN31", BLK);
    NOTE = "7セグのアノード（＋5V）";
    w("a60", "TP61", GRN);
    NOTE = "B（SW2）をNANDの入口2本に入れる → 反転してB̄";
    w("g18", "g25", WHT); w("h25", "h26", WHT);
    NOTE = "NANDの出口（IC1 3番）→ 抵抗 → 7セグの g";
    w("i27", "g50", PUR); w("b50", "g58", "#9aa0a6");
    NOTE = "A（SW1）をNAND(2番目)の入口へ。もう片方にB̄";
    w("g17", "g28", YEL); w("h27", "h29", PUR);
    NOTE = "NAND(A,B̄)の出口を、もう1個のNANDで反転";
    w("g30", "d30", BLU); w("c29", "c30", BLU);
    NOTE = "反転した出口（IC1 8番）→ 抵抗 → 7セグの a";
    w("d31", "g44", BLU); w("a44", "a56", "#9aa0a6");
    d.code = CODE_SAMPLES.empty.code; d.autoRoute = true;
    return d; } },
  kadai1: { name: "電子回路設計実習 課題1 パターン①（0〜3）", desc: "74HC00×2で7セグに0〜3を表示。実習ボード（SRH-74）の行番号と同じ位置に部品を置いてある", make: function(){
    var d = newDoc(); d.name = "課題1 パターン① 7セグ";
    var bb = mkPart(d, "breadboard", 140, 60, { size: "full", lab: "srh" });
    var h = function(id){ return H(bb, id); };
    mkPart(d, "psu", h("BN1")[0], h("BN1")[1], { v: 5 }, { sx: -120, sy: 40 });
    mkPart(d, "sipr", h("i21")[0], h("i21")[1], { r: 4700 }, { r: 2, sx: -60, sy: -20 });
    mkPart(d, "dipsw4", h("f17")[0], h("f17")[1], { s: [0, 0, 0, 0] }, { sx: -60, sy: 110, sr: 0 });
    mkPart(d, "hc00", h("f25")[0], h("f25")[1], {}, { label: "IC1", sx: 120, sy: 0 });
    mkPart(d, "hc00", h("f35")[0], h("f35")[1], {}, { label: "IC2", sx: 330, sy: 0 });
    mkPart(d, "rarr", h("f44")[0], h("f44")[1], { r: 390 }, { sx: 540, sy: 0 });
    mkPart(d, "seg7a", h("f56")[0], h("f56")[1], { color: "red" }, { sx: 680, sy: 20 });
    var RED = "#d6322e", BLK = "#222222", BLU = "#2e6fd6", YEL = "#f1c21b", GRN = "#2e9e48", ORG = "#ef7d1a", PUR = "#8a5cc7", WHT = "#f2f2f2";
    var k = 0, NOTE = "";
    function w(a, b, col){ var A = h(a), B = h(b), ua = A[1] < bb.y + 85, ub = B[1] < bb.y + 85, pts;
      if (Math.abs(A[0] - B[0]) <= 10 || /^(T|B)[PN]/.test(a) || /^(T|B)[PN]/.test(b)) pts = [A, B];
      else if (ua && ub){ var yu = bb.y + 21 - (k % 3) * 2.5; pts = [A, [A[0], yu], [B[0], yu], B]; }
      else if (!ua && !ub){ var yl = bb.y + 147 + (k % 3) * 2.5; pts = [A, [A[0], yl], [B[0], yl], B]; }
      else pts = [A, B];
      k++; mkWire(d, pts, col); d.wires[d.wires.length - 1].note = NOTE; }
    function around(a, b, col, off){ var A = h(a), B = h(b), x = bb.x - 16 - off; mkWire(d, [A, [x, A[1]], [x, B[1]], B], col); d.wires[d.wires.length - 1].note = NOTE; }
    NOTE = "電源ライン（上下の＋/－をつなぐ）";
    around("TN2", "BN2", BLK, 8); around("TP3", "BP3", RED, 16);
    NOTE = "入力：SIP抵抗（プルアップ）とディップスイッチ";
    w("j21", "BP21", RED);
    w("b17", "b18", RED); w("b18", "b19", RED); w("b19", "b20", RED); w("a20", "TN21", BLU);
    NOTE = "ICの電源";
    w("a25", "TP25", RED); w("j31", "BN31", BLK);
    w("a35", "TP35", RED); w("j41", "BN41", BLK);
    w("b36", "b37", BLK); w("a37", "TN37", BLK);
    NOTE = "B（SW2・18行）";
    w("g18", "g25", WHT); w("h25", "h26", WHT); w("h18", "g36", WHT);
    NOTE = "A（SW1・17行）";
    w("g17", "g28", YEL); w("h17", "d27", YEL); w("c26", "c27", YEL); w("j17", "g48", YEL);
    NOTE = "B̄（IC1 3番）";
    w("h27", "h29", PUR); w("g27", "d39", PUR); w("i27", "g50", PUR);
    NOTE = "IC1 2Y → 3A・3B、3Y（a・d）";
    w("g30", "d30", BLU); w("c29", "c30", BLU); w("d31", "g44", BLU); w("c31", "g47", BLU);
    NOTE = "Ā（IC1 11番）";
    w("d28", "g35", ORG); w("c28", "c40", ORG);
    NOTE = "IC2：c と f";
    w("g37", "g38", BLU); w("h38", "h39", BLU); w("g40", "g46", BLU); w("d41", "g49", BLU);
    NOTE = "b は GND";
    w("j45", "BN45", BLK);
    NOTE = "集合抵抗 → 7セグ";
    var SG = "#9aa0a6"; w("a44", "a56", SG); w("a45", "a57", SG); w("a46", "a58", SG); w("b47", "j60", SG); w("b48", "i59", SG); w("b49", "h57", SG); w("b50", "g58", SG);
    NOTE = "7セグのアノード";
    w("a60", "TP61", GRN);
    d.code = CODE_SAMPLES.empty.code; d.autoRoute = true;
    return d; } },
  ex4: { name: "例題4 スイッチとLED（ラズパイ）", desc: "3.3V → スイッチ → GPIO27（pull_up=False）、GPIO25 → 330Ω → LED → GND。スライドの配線と同じ", make: function(){
    var d = newDoc(); d.name = "例題4 スイッチとLED";
    var bb = mkPart(d, "breadboard", 250, 60, {}, { sx: 0, sy: 0 });
    var pi = mkPart(d, "rpi", 100, 100, {}, { sx: 40, sy: 40 });
    mkPart(d, "resistor", H(bb, "i6")[0], H(bb, "i6")[1], { r: 330 }, { sx: 300, sy: 300 });
    mkPart(d, "led", H(bb, "g10")[0], H(bb, "g10")[1], { color: "red" }, { sx: 380, sy: 300 });
    mkPart(d, "tact", H(bb, "e20")[0], H(bb, "e20")[1], {}, { sx: 300, sy: 120 });
    mkWire(d, [[100, 100], [180, 100], [180, 60], [250, 60]], "#d6322e");
    mkWire(d, [[100, 160], [230, 160], [230, 80], [440, 80], [440, 90]], "#2e6fd6");
    mkWire(d, [[110, 200], [300, 200]], "#2e6fd6");
    mkWire(d, [[100, 290], [240, 290], [240, 220], [250, 220]], "#222222");
    mkWire(d, [[350, 200], [350, 220]], "#222222");
    mkWire(d, [[460, 60], [460, 90]], "#d6322e");
    d.code = CODE_SAMPLES.ex41.code;
    return d; } },
  led: { name: "LEDの基本（電池＋抵抗）", desc: "電池3V → 220Ω → LED。抵抗を変えると明るさが変わる", make: function(){
    var d = newDoc(); d.name = "LEDの基本";
    var bb = mkPart(d, "breadboard", 120, 60);
    mkPart(d, "battery", H(bb, "TP1")[0], H(bb, "TP1")[1], { v: 3 }, { sx: 60, sy: 80 });
    mkPart(d, "resistor", H(bb, "c5")[0], H(bb, "c5")[1], { r: 220 }, { sx: 120, sy: 40 });
    mkPart(d, "led", H(bb, "e9")[0], H(bb, "e9")[1], { color: "green" }, { sx: 200, sy: 40 });
    mkPart(d, "tact", H(bb, "e14")[0], H(bb, "e14")[1], {}, { sx: 260, sy: 40 });
    var p5 = H(bb, "TP5"), a5 = H(bb, "a5");
    mkWire(d, [p5, a5], "#d6322e");
    mkWire(d, [H(bb, "a10"), H(bb, "a14")], "#2e9e48");
    mkWire(d, [H(bb, "a16"), H(bb, "TN16")], "#222222");
    d.code = CODE_SAMPLES.empty.code;
    return d; } },
  t555: { name: "555タイマーでLED点滅", desc: "R1=1kΩ, R2=10kΩ, C=47µF → 約1.5Hzで点滅", make: function(){
    var d = newDoc(); d.name = "555でLED点滅";
    var bb = mkPart(d, "breadboard", 120, 60);
    mkPart(d, "battery", H(bb, "TP1")[0], H(bb, "TP1")[1], { v: 6 }, { sx: 20, sy: 100 });
    mkPart(d, "ne555", H(bb, "f15")[0], H(bb, "f15")[1], {}, { sx: 200, sy: 80 });
    mkPart(d, "resistor", H(bb, "c11")[0], H(bb, "c11")[1], { r: 1000 }, { sx: 100, sy: 40, sr: 1 });
    mkPart(d, "resistor", H(bb, "a16")[0], H(bb, "a16")[1], { r: 10000 }, { sx: 100, sy: 110, sr: 1 });
    mkPart(d, "ecap", H(bb, "g21")[0], H(bb, "g21")[1], { c: 4.7e-5 }, { sx: 100, sy: 190, sr: 1 });
    mkPart(d, "resistor", H(bb, "i13")[0], H(bb, "i13")[1], { r: 330 }, { sx: 320, sy: 110 });
    mkPart(d, "led", H(bb, "h13")[0], H(bb, "h13")[1], { color: "red" }, { sx: 320, sy: 160, sr: 1 });
    mkWire(d, [H(bb, "TP3"), [H(bb, "TP3")[0] - 20, H(bb, "TP3")[1]], [H(bb, "BP3")[0] - 20, H(bb, "BP3")[1]], H(bb, "BP3")], "#d6322e");
    mkWire(d, [H(bb, "TN4"), [H(bb, "TN4")[0] - 30, H(bb, "TN4")[1]], [H(bb, "BN4")[0] - 30, H(bb, "BN4")[1]], H(bb, "BN4")], "#222222");
    mkWire(d, [H(bb, "j15"), H(bb, "BN15")], "#222222");
    mkWire(d, [H(bb, "a15"), H(bb, "TP15")], "#d6322e");
    mkWire(d, [H(bb, "j18"), H(bb, "BP19")], "#d6322e");
    mkWire(d, [H(bb, "b11"), H(bb, "b16")], "#ef7d1a");
    mkWire(d, [H(bb, "b20"), H(bb, "b17")], "#ef7d1a");
    mkWire(d, [H(bb, "g16"), H(bb, "d17")], "#2e6fd6");
    mkWire(d, [H(bb, "c17"), H(bb, "h21")], "#2e6fd6");
    mkWire(d, [H(bb, "j22"), H(bb, "BN22")], "#222222");
    mkWire(d, [H(bb, "j14"), H(bb, "BN14")], "#222222");
    d.code = CODE_SAMPLES.empty.code;
    return d; } }
};
function loadDoc(d, msg){
  window.LabLessons?.reset();
  window.Workbench?.beforeLoad(d);
  window.LabLens?.clear();
  window.LabCheck?.reset();
  clearTimeout(_saveT); clearTimeout(_codeT);
  HW.gpio = {}; HW.manual = {}; SIM.t = 0; SIM.V = {}; SIM.I = {}; SIM.last = null; SIM.warnings = [];
  SENS = {}; LCDS = {}; DHT.last = {}; ADC.warned = {}; ENV.hand = false;
  FIG.reset(); $("#console").textContent = ""; _conBuf = ""; clearErrLine();
  _before = null; GS = null; _pointers = {}; UI.hover = null;
  if (PyEngine.isRunning()) stopCode();
  DOC = d; UI.sel = null; UNDO = []; REDO = []; if (UI.guide) UI.guide.i = 0; try { localStorage.setItem("haisen-lab:guide", "0"); } catch (e) {} UI.pressed = {}; SIM.state = {};
  // 回路図で重なった部品をずらす
  buildNetlist(DOC); prepareCircuit();
  $("#code").value = DOC.code || ""; codeChanged();
  changed();
  if (DOC.autoRoute){ delete DOC.autoRoute; routeRats(); UNDO = []; REDO = []; updateToolbar(); }
  setTimeout(function(){ fitView("bb"); fitView("sch"); render(); }, 30);
  if (msg) toast(msg);
  if (typeof renderGuide === "function") renderGuide();
  if (typeof renderSigInfo === "function") renderSigInfo();
  window.LabScope?.reset();
  window.Workbench?.afterLoad();
}

/* ---------- インスペクタ ---------- */
function refreshInspector(){
  updateToolbar();
  var box = $("#inspector"), s = [];
  var p = partById(UI.sel), w = p ? null : wireById(UI.sel);
  if (p){
    var t = TYPES[p.type];
    s.push('<div class="insp-head"><div class="insp-kind">' + esc(t.cat) + '</div><div class="insp-title">' + esc(t.name) + '</div></div>');
    s.push('<label class="fld"><span>名前</span><input id="f_label" value="' + esc(p.label) + '" maxlength="16"></label>');
    (t.ui || []).forEach(function(u){
      var v = p.props[u.k];
      if (u.type === "select") s.push('<label class="fld"><span>' + esc(u.label) + '</span><select id="f_' + u.k + '" data-k="' + u.k + '" data-t="select">' + u.opts.map(function(o){ return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(v) ? " selected" : "") + '>' + esc(o[1]) + '</option>'; }).join("") + '</select></label>');
      else if (u.type === "value") s.push('<label class="fld"><span>' + esc(u.label) + '</span><div class="valrow"><input id="f_' + u.k + '" data-k="' + u.k + '" data-t="value" data-unit="' + u.unit + '" value="' + esc(fmtVal(v, "")) + '" inputmode="decimal"><span class="unit">' + u.unit + '</span><select id="f_' + u.k + '_p" data-k="' + u.k + '" data-t="preset" aria-label="よく使う値"><option value="">よく使う値</option>' + u.presets.map(function(x){ return '<option value="' + x + '">' + fmtVal(x, u.unit) + '</option>'; }).join("") + '</select></div></label>');
      else if (u.type === "range") s.push('<label class="fld"><span>' + esc(u.label) + ' <b id="f_' + u.k + '_v">' + Math.round(v * 100) + '%</b></span><input type="range" id="f_' + u.k + '" data-k="' + u.k + '" data-t="range" min="' + u.min + '" max="' + u.max + '" step="' + u.step + '" value="' + v + '"></label>');
      else if (u.type === "number") s.push('<label class="fld"><span>' + esc(u.label) + '</span><input type="number" id="f_' + u.k + '" data-k="' + u.k + '" data-t="number" min="' + u.min + '" max="' + u.max + '" step="' + u.step + '" value="' + v + '"></label>');
    });
    s.push('<p class="insp-desc">' + esc(t.desc || "") + '</p>');
    s.push('<div class="meas" id="meas"></div>');
    if (p.type === "rpi") s.push('<div class="gpio-man" id="gpioMan"></div>');
    s.push('<div class="btnrow"><button class="btn" data-cmd="rotate">回転 <kbd>R</kbd></button>' + (t.single ? "" : '<button class="btn" data-cmd="dup">複製</button>') + '<button class="btn danger" data-cmd="del">削除</button></div>');
  } else if (w){
    s.push('<div class="insp-head"><div class="insp-kind">' + (w.view === "bb" ? "ブレッドボード" : "回路図") + '</div><div class="insp-title">ワイヤー</div></div>');
    if (w.view === "bb"){ s.push('<div class="fld"><span>色</span><div class="swatches">' + WIRE_COLORS.map(function(c){ return '<button class="sw' + (c[0] === w.color ? " on" : "") + '" data-color="' + c[0] + '" style="--c:' + c[0] + '" aria-label="' + c[1] + '" title="' + c[1] + '"></button>'; }).join("") + '</div></div>'); }
    s.push('<p class="insp-desc">端をドラッグでつなぎ替え、線の途中をドラッグで曲げる。曲がり角はダブルクリックで消せるよ。</p>');
    s.push('<div class="meas" id="meas"></div>');
    s.push('<div class="btnrow"><button class="btn danger" data-cmd="del">削除 <kbd>Del</kbd></button></div>');
  } else {
    s.push('<div class="insp-head"><div class="insp-kind">プロジェクト</div><div class="insp-title">' + esc(DOC.name) + '</div></div>');
    s.push('<label class="fld"><span>回路の名前</span><input id="f_docname" value="' + esc(DOC.name) + '" maxlength="40"></label>');
    var nP = DOC.parts.length, nW = DOC.wires.length;
    s.push('<p class="insp-desc">部品 ' + nP + ' 個 ・ ワイヤー ' + nW + ' 本。左の一覧から部品を置いて、穴やピンからドラッグすると配線できるよ。</p>');
    s.push('<div class="opts"><label class="chk"><input type="checkbox" id="o_sim"' + (SIM.on ? " checked" : "") + '> 回路シミュレーション</label><label class="chk"><input type="checkbox" id="o_volt"' + (UI.showVolt ? " checked" : "") + '> 回路図に電圧を表示</label><label class="chk"><input type="checkbox" id="o_sound"' + (UI.sound ? " checked" : "") + '> ブザーの音を鳴らす</label><label class="chk"><input type="checkbox" id="o_chat"' + (UI.chatter ? " checked" : "") + '> チャタリングを再現</label><label class="chk"><input type="checkbox" id="o_adcn"' + (UI.adcNoise ? " checked" : "") + '> ADC・センサのノイズを再現</label></div>');
    s.push('<div class="help"><div class="help-t">操作</div><dl>' +
      '<dt>配線</dt><dd>穴・ピンからドラッグ</dd><dt>部品を動かす</dt><dd>部品をドラッグ</dd><dt>画面を動かす</dt><dd>何もない所をドラッグ</dd><dt>拡大縮小</dt><dd>ホイール／ピンチ</dd><dt>スイッチを押す</dt><dd>ボタン部分を長押し</dd><dt>回転・削除</dt><dd><kbd>R</kbd>・<kbd>Del</kbd></dd><dt>元に戻す</dt><dd><kbd>Ctrl</kbd>+<kbd>Z</kbd></dd></dl></div>');
  }
  box.innerHTML = s.join("");
  window.Workbench?.inspect(p,w);
  updateLive();
}
function onInspInput(e){
  var el = e.target;
  if (el.id === "f_label"){ var p = partById(UI.sel); if (p && e.type === "change"){ begin(); p.label = el.value.trim() || p.label; commit(); } return; }
  if (el.id === "f_docname"){ if (e.type === "change"){ begin(); DOC.name = el.value.trim() || "無題の回路"; commit(); } return; }
  if (el.id === "o_sim"){ SIM.on = el.checked; SIM.dirty = true; if (!SIM.on){ SIM.I = {}; SIM.V = {}; } render(); return; }
  if (el.id === "o_volt"){ UI.showVolt = el.checked; render(); return; }
  if (el.id === "o_sound"){ UI.sound = el.checked; return; }
  if (el.id === "o_chat"){ UI.chatter = el.checked; syncChatter(); return; }
  if (el.id === "o_adcn"){ UI.adcNoise = el.checked; return; }
  var k = el.getAttribute("data-k"), t = el.getAttribute("data-t"); if (!k) return;
  var pp = partById(UI.sel); if (!pp) return;
  if (t === "range"){ if (_before == null) begin(); pp.props[k] = +el.value; var lab = $("#f_" + k + "_v"); if (lab) lab.textContent = Math.round(el.value * 100) + "%"; SIM.dirty = true; if (e.type === "change"){ commit(); } else rafRender(); return; }
  if (e.type !== "change") return;
  begin();
  if (t === "select"){ var num = +el.value; pp.props[k] = isNaN(num) || el.value === "" ? el.value : num; }
  else if (t === "number"){ var nv = +el.value; if (el.value.trim() && Number.isFinite(nv)) pp.props[k] = clamp(nv,el.min===""?-Infinity:+el.min,el.max===""?Infinity:+el.max); }
  else if (t === "value" || t === "preset"){ if (t === "preset" && !el.value){ _before = null; return; } var v = parseVal(el.value); if (!Number.isFinite(v) || v <= 0){ toast("値の書き方は 330 / 4.7k / 10µ みたいにしてね"); _before = null; refreshInspector(); return; } pp.props[k] = v; }
  commit();
}
var _liveT = 0;
function updateLiveSoon(){ if (_liveT) return; _liveT = setTimeout(function(){ _liveT = 0; updateLive(); }, 120); }
function updateLive(){
  var m = $("#meas"); var p = partById(UI.sel), w = p ? null : wireById(UI.sel);
  if (m){
    var rows = [];
    var I = SIM.I || {}, gI = function(tag){ return I[p.id + "|" + tag] || 0; }, gv = function(pin){ var v = netVolt(p.id + ":" + pin); return v == null ? 0 : v; };
    if (!SIM.on) rows.push(["シミュレーション", "オフ"]);
    else if (p){
      switch (p.type){
        case "resistor": rows.push(["両端の電圧", fmtV(gv("1") - gv("2"))], ["電流", fmtI(gI("R"))], ["消費電力", (gI("R") * gI("R") * p.props.r * 1000).toFixed(1) + " mW"]); break;
        case "led": { var a = gI("D"); rows.push(["電流", fmtI(a)], ["電圧（A−K）", fmtV(gv("a") - gv("k"))], ["状態", a > 0.03 ? "電流が大きすぎ！" : a > 0.0003 ? "点灯中" : "消灯"]); break; }
        case "battery": rows.push(["出力電流", fmtI(gI("src"))], ["端子電圧", fmtV(gv("p") - gv("n"))]); break;
        case "tact": rows.push(["状態", UI.pressed[p.id] ? "押してる（導通）" : "離してる"], ["電流", fmtI(Math.abs(gI("S")))]); break;
        case "slide": rows.push(["つながり", p.props.pos ? "中央 ↔ 右" : "左 ↔ 中央"]); break;
        case "adt7410": case "lcd0802": { var ad = I2C_ADDR[p.type], okp = i2cPowered(p), fd = i2cFind(ad) === p;
          rows.push(["電源（3.3V−GND）", fmtV(gv("V") - gv("G"))], ["I2Cアドレス", "0x" + ad.toString(16)], ["I2Cの接続", fd ? "OK（i2cdetectで見える）" : i2cMiss(ad)]);
          if (p.type === "lcd0802"){ var ls = lcdState(p.id); rows.push(["表示", !okp ? "電源なし" : ls.disp ? "ON（初期化済み）" : "OFF（未初期化）"], ["バックライト", (SIM.I || {})[p.id + "|BL"] > 0.0005 ? "点灯" : "消灯（LED端子がHIGHでない）"]); }
          break; }
        case "lm35": rows.push(["電源（+Vs−GND）", fmtV(gv("1") - gv("3"))], ["出力 Vout", fmtV(gv("2") - gv("3"))], ["温度に換算（Vout÷10mV）", ((gv("2") - gv("3")) / 0.01).toFixed(1) + " ℃"]); break;
        case "dht11": { var pq = DOC.parts.filter(function(q){ return q.type === "rpi"; })[0], dn = "未接続"; if (pq){ var drt = netOf(p.id + ":D"); for (var bq = 0; bq <= 27; bq++) if (netOf(pq.id + ":" + BCM_TO_PHYS[bq]) === drt) dn = "GPIO" + bq + "（" + BCM_TO_PHYS[bq] + "番ピン）"; }
          rows.push(["電源（VCC−GND）", fmtV(gv("V") - gv("G"))], ["DATAの接続先", dn], ["読み方", "import dht11 → read()"]); break; }
        case "mcp3208": { var vref = gv("15") - gv("14"), piq = DOC.parts.filter(function(q){ return q.type === "rpi"; })[0], mm = piq ? mcpSpiCheck(p, piq, 0) : ["Raspberry Piがない"];
          rows.push(["電源（VDD−DGND）", fmtV(gv("16") - gv("9"))], ["基準電圧（VREF）", fmtV(vref)], ["SPIの配線", mm.length ? "あと" + mm.length + "本" : "OK（CE0）"]);
          for (var ci = 0; ci < 8; ci++){ var r0 = netOf(p.id + ":" + (ci + 1)); if ((NET.nets[r0] || []).length < 2) continue; var vc = gv(String(ci + 1)) - gv("14"); rows.push(["CH" + ci, fmtV(vc) + "（約" + (vref > 0.5 ? clamp(Math.floor(vc / vref * 4096), 0, 4095) : 0) + "）"]); }
          break; }
        case "pot": rows.push(["1–2 の抵抗", fmtVal(Math.max(0.5, p.props.r * p.props.pos), "Ω")], ["2–3 の抵抗", fmtVal(Math.max(0.5, p.props.r * (1 - p.props.pos)), "Ω")], ["ワイパーの電圧", fmtV(gv("2"))]); break;
        case "cds": rows.push(["抵抗", fmtVal(Math.pow(10, 6 - 3 * p.props.light), "Ω")], ["両端の電圧", fmtV(gv("1") - gv("2"))]); break;
        case "ccap": case "ecap": { var pa = p.type === "ecap" ? "p" : "1", pb = p.type === "ecap" ? "n" : "2"; rows.push(["電圧", fmtV(gv(pa) - gv(pb))], ["電流", fmtI(gI("C"))]); break; }
        case "npn": { var md = I[p.id + "|mode"] || "off"; rows.push(["動作", { off: "遮断（OFF）", act: "増幅", sat: "飽和（スイッチON）" }[md]], ["コレクタ電流", fmtI(gI("Q"))], ["VBE", fmtV(gv("b") - gv("e"))], ["VCE", fmtV(gv("c") - gv("e"))]); break; }
        case "ne555": { var st = SIM.state[p.id] || {}; rows.push(["出力", st.q ? "HIGH" : "LOW"], ["電源電圧", fmtV(gv("8") - gv("1"))], ["THR/TRIG", fmtV(gv("6") - gv("1"))]); break; }
        case "psu": rows.push(["出力電流", fmtI(gI("src"))], ["端子電圧", fmtV(gv("p") - gv("n"))]); break;
        case "dipsw4": rows.push(["状態", (p.props.s || []).map(function(v, i){ return "SW" + (i + 1) + " " + (v ? "ON" : "OFF"); }).join("  ")]); break;
        case "hc00": { var stg = SIM.state[p.id] || {}, gnd0 = gv("7"), hl = function(pin){ return gv(pin) - gnd0 > 2.5 ? "1" : "0"; };
          rows.push(["電源（14番−7番）", fmtV(gv("14") - gnd0)]);
          NAND_GATES.forEach(function(g, i){ rows.push(["ゲート" + (i + 1) + "（" + g[0] + "," + g[1] + "→" + g[2] + "）", hl(g[0]) + " NAND " + hl(g[1]) + " → " + hl(g[2])]); });
          break; }
        case "seg7a": case "seg7": rows.push(["点灯中", ["a","b","c","d","e","f","g","dp"].filter(function(k){ return gI(k) > 0.0003; }).join(" ") || "なし"]); break;
        case "buzzer": rows.push(["電流", fmtI(gI("Z"))], ["状態", gI("Z") > 0.004 ? "鳴ってる" : "止まってる"]); break;
        case "motor": rows.push(["電流", fmtI(gI("M"))], ["状態", Math.abs(gI("M")) > 0.01 ? (gI("M") > 0 ? "正転" : "逆転") : "停止"]); break;
        case "servo": rows.push(["電源", fmtV(gv("v") - gv("g"))], ["角度", Math.round(_hornAng[p.id] || 0) + "°"]); break;
        case "rpi": rows.push(["3.3V の電流", fmtI(gI("3v3"))], ["5V の電流", fmtI(gI("5v"))]); break;
        case "arduino": rows.push(["5V の電流", fmtI(gI("5v"))], ["3.3V の電流", fmtI(gI("3v3"))]); break;
        case "breadboard": rows.push(["使用中の穴", String(Object.keys(NET.pts.bb).filter(function(k){ var L = NET.pts.bb[k]; return L.some(function(c){ return c.part === p.id; }) && L.length > 1; }).length)]); break;
      }
    } else if (w){
      var v1 = netVolt(w.id + ":0");
      rows.push(["電圧", v1 == null ? "—" : fmtV(v1)]);
      var refs = NET.nets[netOf(w.id + ":0")] || [], names = refs.map(function(r){ var i = NET.info[r]; return i && !i.board ? i.part.label + " " + shortPin(i) : null; }).filter(Boolean);
      rows.push(["つながり", names.length ? names.slice(0, 8).join("、") : "部品につながってない"]);
    }
    m.innerHTML = rows.length ? '<div class="meas-t">測定</div>' + rows.map(function(r){ return '<div class="mrow"><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>'; }).join("") : "";
  }
  var gm = $("#gpioMan"); if (gm && p) renderGpioManual(gm, p);
  renderWarnings();
  renderGpioMonitor();
}
function piConnected(pi, b){ var r = netOf(pi.id + ":" + BCM_TO_PHYS[b]); return (NET.nets[r] || []).length > 1; }
function renderGpioManual(el, pi){
  var running = PyEngine.isRunning(), s = ['<div class="meas-t">GPIO を手動で操作' + (running ? '<span class="muted">（コード実行中は無効）</span>' : '') + '</div>'];
  var list = []; for (var b = 0; b <= 27; b++) if (UI.showAllGpio || piConnected(pi, b) || HW.gpio[b]) list.push(b);
  if (!list.length) s.push('<p class="insp-desc">GPIOピンに配線するとここに出てくるよ。</p>');
  list.forEach(function(b){
    var g = HW.gpio[b], st = g ? (g.mode === "out" ? (g.level >= 1 ? "H" : g.level <= 0 ? "L" : "PWM") : "in") : "in";
    s.push('<div class="grow"><span class="gname">GPIO' + b + ' <i>' + BCM_TO_PHYS[b] + '番</i></span><span class="seg3" data-bcm="' + b + '">' + [["in","入力"],["H","HIGH"],["L","LOW"]].map(function(o){ return '<button' + (st === o[0] ? ' class="on"' : "") + ' data-m="' + o[0] + '"' + (running ? " disabled" : "") + '>' + o[1] + '</button>'; }).join("") + '</span></div>');
  });
  s.push('<label class="chk sm"><input type="checkbox" id="o_allgpio"' + (UI.showAllGpio ? " checked" : "") + '> 全部のGPIOを表示</label>');
  var html = s.join("");
  if (el._html !== html){ el.innerHTML = html; el._html = html; }
}
function renderWarnings(){
  var box = $("#warnings"), w = SIM.on && !UI.guide ? SIM.warnings : [];
  var html = w.slice(0, 4).map(function(x){ return '<div class="warn ' + x.lv + '" data-pid="' + x.p + '"><span class="wdot"></span>' + esc(x.t) + '</div>'; }).join("");
  if (box._html !== html){ box.innerHTML = html; box._html = html; }
}

/* ---------- Python ---------- */
var hwIface = {
  setupOut: function(p){ HW.gpio[p] = { mode: "out", level: 0 }; SIM.dirty = true; },
  setupIn: function(p, pull){ HW.gpio[p] = { mode: "in", pull: pull, read: null }; SIM.dirty = true; if (NET) { try { simulate(0.001); } catch (e) {} } },
  write: function(p, v){ var g = HW.gpio[p]; if (g){ g.level = v; if (g.servo != null && v !== g.level) {} SIM.dirty = true; } },
  read: function(p){ var g = HW.gpio[p]; return g && g.read != null ? g.read : (g && g.pull === "up" ? 1 : 0); },
  release: function(p){ delete HW.gpio[p]; SIM.dirty = true; },
  boardToBcm: function(b){ return PHYS_TO_BCM[b] != null ? PHYS_TO_BCM[b] : null; },
  servo: function(p, v){ var g = HW.gpio[p]; if (!g) return; g.servo = v; g.level = v == null ? 0 : 0.075 + 0.025 * v; SIM.dirty = true; },
  onEnd: function(){ HW.gpio = {}; SIM.dirty = true; }
};
/* ---------- ADコンバータ（MCP3208） ---------- */
var ADC = { warned: {} };
function adcWarn(key, msg){ if (ADC.warned[key]) return; ADC.warned[key] = true; consoleLine(msg, "hint"); }
function mcpSpiCheck(p, pi, dev){
  var need = [["13", 23, "CLK（13番）→ GPIO11 SCLK（23番ピン）"], ["12", 21, "DOUT（12番）→ GPIO9 MISO（21番ピン）"], ["11", 19, "DIN（11番）→ GPIO10 MOSI（19番ピン）"], ["10", dev === 1 ? 26 : 24, "CS（10番）→ " + (dev === 1 ? "GPIO7 CE1（26番ピン）" : "GPIO8 CE0（24番ピン）")]];
  return need.filter(function(n){ return netOf(p.id + ":" + n[0]) !== netOf(pi.id + ":" + n[1]); }).map(function(n){ return n[2]; });
}
function gaussRand(){ var u = 1 - Math.random(), v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
function adcRead(ch, dev){
  var pi = DOC.parts.filter(function(p){ return p.type === "rpi"; })[0];
  var chips = DOC.parts.filter(function(p){ return p.type === "mcp3208"; });
  if (!chips.length){ adcWarn("none", "注意: 回路にMCP3208がないので、読み取り値は0になるよ"); return 0; }
  if (!pi){ adcWarn("nopi", "注意: Raspberry Piがないので、MCP3208を読めないよ"); return 0; }
  var chip = null, miss = null;
  chips.forEach(function(p){ var m = mcpSpiCheck(p, pi, dev); if (!m.length && !chip) chip = p; if (!miss || m.length < miss.length) miss = m; });
  if (!chip){ adcWarn("spi", "注意: MCP3208がSPIでつながってないよ。足りない配線: " + miss.join("、")); return 0; }
  if (!SIM.on) return 0;
  var v = function(pin){ var x = netVolt(chip.id + ":" + pin); return x == null ? 0 : x; };
  var vdd = v("16") - v("9"), vref = v("15") - v("14");
  if (vdd < 2.7){ adcWarn("vdd", "注意: MCP3208のVDD（16番）とDGND（9番）に電源（3.3V）が入ってないよ"); return 0; }
  if (vref < 0.5){ adcWarn("vref", "注意: MCP3208のVREF（15番）に3.3Vがつながってないよ"); return 0; }
  var root = netOf(chip.id + ":" + (ch + 1));
  var others = (NET.nets[root] || []).filter(function(r){ var i = NET.info[r]; return i && !i.board && r !== chip.id + ":" + (ch + 1); });
  if (!others.length) adcWarn("float" + ch, "注意: CH" + ch + "（" + (ch + 1) + "番ピン）に何もつながってないよ（実機だと値がふらつく）");
  var vin = v(String(ch + 1)) - v("14");
  var x = vin / vref * 4096;
  if (UI.adcNoise) x += gaussRand() * 0.6;
  return clamp(Math.floor(x), 0, 4095);
}

/* ---------- matplotlib のグラフウィンドウ ---------- */
var FIG = (function(){
  var st = { closed: false, data: null, open: false, ended: false };
  var FONT = '"IBM Plex Sans JP","Hiragino Sans","Yu Gothic UI","Meiryo",sans-serif';
  function el(){ return document.getElementById("figwin"); }
  function niceStep(span, n){ var raw = span / n, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p; return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p; }
  function ticks(a, b){ if (!(b > a)) return []; var s = niceStep(b - a, 6), out = [], t = Math.ceil(a / s - 1e-9) * s; for (; t <= b + s * 1e-9; t += s) out.push(Math.abs(t) < s * 1e-9 ? 0 : t); return { v: out, s: s }; }
  function fmt(v, s){ var d = Math.max(0, -Math.floor(Math.log10(s) + 1e-9)); if (s / Math.pow(10, -d) % 1 !== 0) d++; return v.toFixed(Math.min(d, 6)); }
  function lim(ax, key, set){
    var vals = [];
    ax.lines.forEach(function(l){ if (l.visible === false) return;
      if (key === "x"){ if (l.kind === "vline" || l.kind === "line") (l.x || []).forEach(function(q){ if (q != null && isFinite(q)) vals.push(q); }); }
      else { if (l.kind === "hline" || l.kind === "line") (l.y || []).forEach(function(q){ if (q != null && isFinite(q)) vals.push(q); }); } });
    var lo, hi;
    if (vals.length){ lo = Math.min.apply(null, vals); hi = Math.max.apply(null, vals); } else { lo = 0; hi = 1; }
    if (hi === lo){ lo -= 0.5; hi += 0.5; } else { var m = (hi - lo) * 0.05; lo -= m; hi += m; }
    if (set){ if (set[0] != null) lo = +set[0]; if (set[1] != null) hi = +set[1]; }
    return [lo, hi];
  }
  function draw(){
    var cv = document.getElementById("figcv"); if (!cv || !st.data) return;
    var W = cv.clientWidth, Hh = cv.clientHeight; if (!W) return;
    var dpr = window.devicePixelRatio || 1; cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr);
    var g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = "#fff"; g.fillRect(0, 0, W, Hh);
    var d = st.data, axes = d.axes || [], top0 = d.suptitle ? 22 : 0;
    if (d.suptitle){ g.fillStyle = "#000"; g.font = "600 14px " + FONT; g.textAlign = "center"; g.fillText(d.suptitle, W / 2, 16); }
    axes.forEach(function(ax){
      var R = ax.pos[0] || 1, C = ax.pos[1] || 1, I = (ax.pos[2] || 1) - 1, r = Math.floor(I / C), c = I % C;
      var cw = W / C, ch = (Hh - top0) / R, x0 = c * cw + 64, y0 = top0 + r * ch + (ax.title ? 30 : 16), x1 = (c + 1) * cw - 18, y1 = top0 + (r + 1) * ch - (ax.xlabel ? 46 : 30);
      if (x1 - x0 < 30 || y1 - y0 < 30) return;
      var xl = lim(ax, "x", ax.xlim), yl = lim(ax, "y", ax.ylim);
      var X = function(v){ return x0 + (v - xl[0]) / (xl[1] - xl[0]) * (x1 - x0); }, Y = function(v){ return y1 - (v - yl[0]) / (yl[1] - yl[0]) * (y1 - y0); };
      var tx = ticks(Math.min(xl[0], xl[1]), Math.max(xl[0], xl[1])), ty = ticks(Math.min(yl[0], yl[1]), Math.max(yl[0], yl[1]));
      g.font = "11px " + FONT; g.fillStyle = "#000"; g.strokeStyle = "#000"; g.lineWidth = 1;
      if (ax.grid){ g.strokeStyle = "#b0b0b0"; g.lineWidth = 0.6; g.beginPath(); (tx.v || []).forEach(function(t){ g.moveTo(Math.round(X(t)) + .5, y0); g.lineTo(Math.round(X(t)) + .5, y1); }); (ty.v || []).forEach(function(t){ g.moveTo(x0, Math.round(Y(t)) + .5); g.lineTo(x1, Math.round(Y(t)) + .5); }); g.stroke(); g.strokeStyle = "#000"; g.lineWidth = 1; }
      g.textAlign = "center"; g.textBaseline = "top"; g.beginPath();
      (tx.v || []).forEach(function(t){ var px = Math.round(X(t)) + .5; g.moveTo(px, y1); g.lineTo(px, y1 + 4); g.fillText(fmt(t, tx.s), px, y1 + 6); });
      g.textAlign = "right"; g.textBaseline = "middle";
      (ty.v || []).forEach(function(t){ var py = Math.round(Y(t)) + .5; g.moveTo(x0, py); g.lineTo(x0 - 4, py); g.fillText(fmt(t, ty.s), x0 - 6, py); });
      g.stroke();
      g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip();
      ax.lines.forEach(function(l){ if (l.visible === false) return;
        g.strokeStyle = l.color || "#1f77b4"; g.fillStyle = l.color || "#1f77b4"; g.lineWidth = Math.max(0.5, +l.lw || 1.5);
        var ls = l.ls; g.setLineDash(ls === "--" || ls === "dashed" ? [6, 3] : ls === ":" || ls === "dotted" ? [1.5, 2.5] : ls === "-." || ls === "dashdot" ? [6, 2, 1.5, 2] : []);
        if (l.kind === "hline"){ var yy = Y(l.y[0]); g.beginPath(); g.moveTo(x0, yy); g.lineTo(x1, yy); g.stroke(); }
        else if (l.kind === "vline"){ var xx = X(l.x[0]); g.beginPath(); g.moveTo(xx, y0); g.lineTo(xx, y1); g.stroke(); }
        else {
          var n = Math.min((l.x || []).length, (l.y || []).length);
          if (ls !== "None" && ls !== "none" && ls !== "" ){ g.beginPath(); var pen = false; for (var i = 0; i < n; i++){ var a = l.x[i], b = l.y[i]; if (a == null || b == null || !isFinite(a) || !isFinite(b)){ pen = false; continue; } if (!pen){ g.moveTo(X(a), Y(b)); pen = true; } else g.lineTo(X(a), Y(b)); } g.stroke(); }
          if (l.marker){ g.setLineDash([]); for (var j = 0; j < n; j++){ if (l.y[j] == null) continue; g.beginPath(); g.arc(X(l.x[j]), Y(l.y[j]), l.marker === "." ? 1.8 : 3, 0, 7); g.fill(); } }
        }
        g.setLineDash([]); });
      g.restore();
      g.strokeStyle = "#000"; g.lineWidth = 1; g.strokeRect(Math.round(x0) + .5, Math.round(y0) + .5, Math.round(x1 - x0), Math.round(y1 - y0));
      g.fillStyle = "#000"; g.font = "12px " + FONT;
      if (ax.xlabel){ g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillText(ax.xlabel, (x0 + x1) / 2, y1 + 36); }
      if (ax.ylabel){ g.save(); g.translate(c * cw + 14, (y0 + y1) / 2); g.rotate(-Math.PI / 2); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(ax.ylabel, 0, 0); g.restore(); }
      if (ax.title){ g.font = "13px " + FONT; g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillText(ax.title, (x0 + x1) / 2, y0 - 9); }
      var labeled = ax.lines.filter(function(l){ return l.label && l.label.charAt(0) !== "_" && l.visible !== false; });
      if (ax.legend && labeled.length){
        g.font = "11px " + FONT; var lw = 0; labeled.forEach(function(l){ lw = Math.max(lw, g.measureText(l.label).width); });
        var bw = lw + 44, bh = labeled.length * 18 + 8, loc = String(ax.legend), bx = /left/.test(loc) ? x0 + 8 : x1 - bw - 8, by = /lower/.test(loc) ? y1 - bh - 8 : y0 + 8;
        g.fillStyle = "rgba(255,255,255,.85)"; g.strokeStyle = "#ccc"; g.fillRect(bx, by, bw, bh); g.strokeRect(bx + .5, by + .5, bw, bh);
        labeled.forEach(function(l, i){ var yy = by + 13 + i * 18; g.strokeStyle = l.color; g.lineWidth = Math.max(1, +l.lw || 1.5); g.beginPath(); g.moveTo(bx + 8, yy); g.lineTo(bx + 30, yy); g.stroke(); g.fillStyle = "#000"; g.textAlign = "left"; g.textBaseline = "middle"; g.fillText(l.label, bx + 36, yy); });
      }
    });
  }
  function show(n){ var w = el(); if (!w) return; w.hidden = false; document.getElementById("figtitle").textContent = "Figure " + (n || 1); }
  return {
    open: function(n){ st.closed = false; st.ended = false; show(n); draw(); },
    update: function(d){ st.data = d; if (!el().hidden) draw(); },
    close: function(){ st.closed = true; el().hidden = true; },
    closed: function(){ return st.closed; },
    reset: function(){ st.closed = false; st.data = null; el().hidden = true; },
    redraw: draw
  };
})();
Object.assign(hwIface, {
  adc: function(ch, dev){ return adcRead(ch, dev); },
  plot: function(d){ FIG.update(d); },
  plotOpen: function(n){ FIG.open(n); },
  plotClose: function(){ FIG.close(); },
  plotClosed: function(){ return FIG.closed(); }
});
window.addEventListener("resize", function(){ FIG.redraw(); });
document.addEventListener("DOMContentLoaded", function(){
  var w = document.getElementById("figwin"), head = w.querySelector(".fighead"), drag = null;
  document.getElementById("figclose").addEventListener("click", function(){ FIG.close(); });
  head.addEventListener("pointerdown", function(e){ if (e.target.closest("button")) return; var r = w.getBoundingClientRect(), pr = w.parentElement.getBoundingClientRect(); drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, pr: pr }; head.setPointerCapture(e.pointerId); });
  head.addEventListener("pointermove", function(e){ if (!drag) return; var x = clamp(e.clientX - drag.dx - drag.pr.left, 0, drag.pr.width - 80), y = clamp(e.clientY - drag.dy - drag.pr.top, 0, drag.pr.height - 30); w.style.left = x + "px"; w.style.top = y + "px"; w.style.right = "auto"; });
  head.addEventListener("pointerup", function(){ drag = null; });
});

/* ---------- 温度センサの環境（室温・手をかざす） ---------- */
var ENV = { room: 22.0, hand: false, runT0: 0 };
var SENS = {};
function sensState(id){ return SENS[id] || (SENS[id] = { T: ENV.room, H: 50 }); }
function lm35Temp(id){ return sensState(id).T - 0.2 + (UI.adcNoise ? gaussRand() * 0.08 : 0); }
function envStep(dt){
  lcdPaint();
  var any = false, panel = false;
  DOC.parts.forEach(function(p){
    if (p.type === "lcd0802") panel = true;
    if (p.type !== "lm35" && p.type !== "dht11" && p.type !== "adt7410") return;
    any = true;
    var s = sensState(p.id), tau = p.type === "lm35" ? 14 : p.type === "adt7410" ? 12 : 28, target = ENV.room + (ENV.hand ? (p.type === "adt7410" ? 7 : 3.5) : 0);
    s.T += (target - s.T) * (1 - Math.exp(-dt / tau));
    s.H += (50 + (ENV.hand ? 8 : 0) - s.H) * (1 - Math.exp(-dt / 8));
  });
  if (any) SIM.dirty = true;
  var w = document.getElementById("envwin");
  panel = panel || any;
  if (w && w.hidden === panel) w.hidden = !panel;
  if (panel){
    var et = document.getElementById("envTime");
    if (et) et.textContent = PyEngine.isRunning() ? "実行開始から " + ((performance.now() - ENV.runT0) / 1000).toFixed(1) + " 秒" : "プログラム停止中";
  }
}
function envSetHand(on){
  ENV.hand = on;
  var b = document.getElementById("envHand");
  if (b){ b.setAttribute("aria-pressed", on ? "true" : "false"); b.textContent = on ? "離す" : "指・手で温める"; }
  if (PyEngine.isRunning()) consoleLine("[操作] " + (on ? "センサを指・手で温め始めた" : "センサから指・手を離した") + "（実行開始から " + ((performance.now() - ENV.runT0) / 1000).toFixed(1) + " 秒）", "hint");
}
document.addEventListener("DOMContentLoaded", function(){
  var b = document.getElementById("envHand"), r = document.getElementById("envRoom");
  if (b) b.addEventListener("click", function(){ envSetHand(!ENV.hand); });
  if (r) r.addEventListener("change", function(){ var v = parseFloat(r.value); if (isFinite(v)){ ENV.room = clamp(v, 5, 40); r.value = ENV.room.toFixed(1); } });
});

/* ---------- DHT11の読み取り ---------- */
var DHT = { last: {} };
function dhtRead(bcm){
  var pi = DOC.parts.filter(function(p){ return p.type === "rpi"; })[0];
  if (!pi){ adcWarn("dnopi", "注意: Raspberry Piがないので、DHT11を読めないよ"); return [1, 0, 0]; }
  var root = netOf(pi.id + ":" + BCM_TO_PHYS[bcm]);
  var s = DOC.parts.filter(function(p){ return p.type === "dht11" && netOf(p.id + ":D") === root; })[0];
  if (!s){ adcWarn("dht" + bcm, "注意: GPIO" + bcm + "（" + BCM_TO_PHYS[bcm] + "番ピン）にDHT11のDATAがつながってないよ（読み取りは失敗になる）"); return [1, 0, 0]; }
  if (!SIM.on) return [1, 0, 0];
  var vcc = (netVolt(s.id + ":V") || 0) - (netVolt(s.id + ":G") || 0);
  if (vcc < 3){ adcWarn("dhtv" + s.id, "注意: DHT11のVCCとGNDに3.3Vがつながってないよ"); return [1, 0, 0]; }
  var now = performance.now() / 1000, last = DHT.last[s.id]; DHT.last[s.id] = now;
  if (last != null && now - last < 1.0) return [1, 0, 0];
  if (UI.adcNoise && Math.random() < 0.07) return [Math.random() < 0.7 ? 1 : 2, 0, 0];
  var st = sensState(s.id);
  var t = Math.round((st.T + 1.2 + (UI.adcNoise ? gaussRand() * 0.08 : 0)) * 10) / 10;
  var h = Math.round(st.H + (UI.adcNoise ? gaussRand() * 0.6 : 0));
  return [0, t, h];
}
Object.assign(hwIface, { dht: function(bcm){ return dhtRead(bcm); } });

/* ---------- I2Cバス（ADT7410・ST7032） ---------- */
var I2C_ADDR = { adt7410: 0x48, lcd0802: 0x3e };
var LCDS = {};
function lcdState(id){ return LCDS[id] || (LCDS[id] = { dd: new Array(0x80).fill(0x20), ac: 0, is: 0, disp: false, contrast: 32 }); }
function i2cPowered(p){
  var v = (netVolt(p.id + ":V") || 0) - (netVolt(p.id + ":G") || 0);
  if (v < 2.7) return false;
  if (p.type === "lcd0802" && (netVolt(p.id + ":R") || 0) - (netVolt(p.id + ":G") || 0) < 1.0) return false;
  return true;
}
function i2cDevices(){
  var pi = DOC.parts.filter(function(p){ return p.type === "rpi"; })[0];
  if (!pi || !SIM.on) return [];
  var sda = netOf(pi.id + ":3"), scl = netOf(pi.id + ":5");
  return DOC.parts.filter(function(p){ return I2C_ADDR[p.type] != null && netOf(p.id + ":D") === sda && netOf(p.id + ":C") === scl && i2cPowered(p); });
}
function i2cFind(addr){
  var hit = i2cDevices().filter(function(p){ return I2C_ADDR[p.type] === addr; });
  if (hit.length > 1){ adcWarn("i2cdup" + addr, "注意: アドレス0x" + addr.toString(16) + "の機器が2台つながってて区別できないよ"); return null; }
  return hit[0] || null;
}
function i2cMiss(addr){
  var pi = DOC.parts.filter(function(p){ return p.type === "rpi"; })[0], cand = DOC.parts.filter(function(p){ return I2C_ADDR[p.type] === addr; })[0];
  if (!cand) return "アドレス0x" + addr.toString(16) + "の機器が回路にない";
  if (!pi) return "Raspberry Piがない";
  var sda = netOf(pi.id + ":3"), scl = netOf(pi.id + ":5"), d = netOf(cand.id + ":D"), c = netOf(cand.id + ":C");
  if (d === scl && c === sda) return cand.label + "のSDAとSCLが逆になってる";
  if (d !== sda) return cand.label + "のSDAがGPIO2（3番ピン）につながってない";
  if (c !== scl) return cand.label + "のSCLがGPIO3（5番ピン）につながってない";
  if (!i2cPowered(cand)) return cand.label + "の電源（3.3VとGND）" + (cand.type === "lcd0802" ? "かRST" : "") + "を確認して";
  return "応答がない";
}
function adtTemp(id){ return sensState(id).T + 0.15 + (UI.adcNoise ? gaussRand() * 0.02 : 0); }
function lcdCmd(st, c){
  if (c === 0x01){ st.dd.fill(0x20); st.ac = 0; }
  else if ((c & 0xfe) === 0x02) st.ac = 0;
  else if (c & 0x80) st.ac = c & 0x7f;
  else if ((c & 0xe0) === 0x20) st.is = c & 1;
  else if ((c & 0xf8) === 0x08) st.disp = !!(c & 4);
  else if (st.is && (c & 0xf0) === 0x70) st.contrast = (st.contrast & 0x30) | (c & 0x0f);
  else if (st.is && (c & 0xf0) === 0x50) st.contrast = (st.contrast & 0x0f) | ((c & 3) << 4);
}
function lcdData(st, b){ st.dd[st.ac & 0x7f] = b; st.ac++; if (st.ac === 0x28) st.ac = 0x40; else if (st.ac >= 0x68) st.ac = 0; }
function i2cWrite(addr, bytes){
  var p = i2cFind(addr);
  if (!p){ adcWarn("i2cw" + addr, "注意: I2Cの0x" + addr.toString(16) + "から応答がないよ（" + i2cMiss(addr) + "）"); return -1; }
  if (p.type === "lcd0802" && bytes.length){
    var st = lcdState(p.id), data = !!(bytes[0] & 0x40);
    for (var i = 1; i < bytes.length; i++){ if (data) lcdData(st, bytes[i]); else lcdCmd(st, bytes[i]); }
  }
  return 0;
}
function i2cRead(addr, reg, n){
  var p = i2cFind(addr);
  if (!p){ adcWarn("i2cr" + addr, "注意: I2Cの0x" + addr.toString(16) + "から応答がないよ（" + i2cMiss(addr) + "）"); return null; }
  var out = [];
  if (p.type === "adt7410"){
    var raw = Math.round(adtTemp(p.id) / 0.0625) & 0x1fff, v = (raw << 3) & 0xffff, regs = [v >> 8, v & 0xff, 0x00, 0x00, 0x20, 0x05, 0x00, 0x49, 0x80, 0x05, 0x00, 0x0a, 0xcb];
    var r0 = reg < 0 ? 0 : reg;
    for (var i = 0; i < n; i++) out.push(regs[(r0 + i) % regs.length] || 0);
  } else for (var j = 0; j < n; j++) out.push(0);
  return out;
}
function i2cDetectText(){
  var found = {}; i2cDevices().forEach(function(p){ found[I2C_ADDR[p.type]] = true; });
  var s = ["     0  1  2  3  4  5  6  7  8  9  a  b  c  d  e  f"];
  for (var r = 0; r < 8; r++){
    var row = (r * 16).toString(16).padStart(2, "0") + ":";
    for (var c = 0; c < 16; c++){ var a = r * 16 + c; row += (a < 3 || a > 0x77) ? "   " : found[a] ? " " + a.toString(16).padStart(2, "0") : " --"; }
    s.push(row);
  }
  return s;
}
var KANA = "｡｢｣､･ｦｧｨｩｪｫｬｭｮｯｰｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝﾞﾟ";
function lcdChar(b){
  if (b === 0x5c) return "¥"; if (b === 0x7e) return "→"; if (b === 0x7f) return "←";
  if (b > 0x20 && b < 0x7e) return String.fromCharCode(b);
  if (b >= 0xa1 && b <= 0xdf) return KANA.charAt(b - 0xa1);
  return "";
}
function lcdPaint(){
  var I = SIM.on ? (SIM.I || {}) : {};
  DOC.parts.forEach(function(p){
    if (p.type !== "lcd0802") return;
    var on = SIM.on && i2cPowered(p), st = lcdState(p.id), bl = document.getElementById("lcdbl-" + p.id);
    if (!on && LCDS[p.id] && SIM.on){ delete LCDS[p.id]; st = lcdState(p.id); }
    if (bl){ var lit = on && (I[p.id + "|BL"] || 0) > 0.0005; bl.setAttribute("fill", lit ? "#b9dc4a" : on ? "#9fb53a" : "#8d9a55"); }
    var op = st.disp && on ? clamp((st.contrast - 8) / 24, 0.12, 1) : 0;
    for (var i = 0; i < 16; i++){
      var el = document.getElementById("lcd-" + p.id + "-" + i); if (!el) continue;
      var ch = op ? lcdChar(st.dd[i < 8 ? i : 0x40 + i - 8]) : "";
      if (el.textContent !== ch) el.textContent = ch;
      el.setAttribute("opacity", op.toFixed(2));
    }
  });
}
function i2cDetectPrint(){
  consoleLine("$ i2cdetect -y 1", "hint");
  if (!SIM.on) consoleLine("（シミュレーションがOFFだと何も見つからないよ）", "hint");
  i2cDetectText().forEach(function(l){ consoleLine(l, ""); });
}
document.addEventListener("DOMContentLoaded", function(){ var b = document.getElementById("envI2c"); if (b) b.addEventListener("click", i2cDetectPrint); });
Object.assign(hwIface, { i2cWrite: function(a, b){ return i2cWrite(a, b); }, i2cRead: function(a, r, n){ return i2cRead(a, r, n); } });

function runCode(){
  if(!window.Sk?.builtinFiles){ window.Workbench.python(); toast("Pythonの準備中です"); return; }
  if (!SIM.on) { SIM.on=true;SIM.dirty=true; if($("#o_sim"))$("#o_sim").checked=true; }
  if (PyEngine.isRunning()) return;
  DOC.code = $("#code").value; scheduleSave();
  clearErrLine();
  HW.gpio = {}; SIM.dirty = true; ADC.warned = {}; FIG.reset(); ENV.runT0 = performance.now(); DHT.last = {};
  var pi = DOC.parts.some(function(p){ return p.type === "rpi"; });
  consoleLine("▶ 実行開始" + (pi ? "" : "（回路にラズパイがないので、GPIOは何にもつながってないよ）"), "sys");
  PyEngine.run(DOC.code, { hw: hwIface, onOutput: function(t){ consoleOut(t); } }).then(function(res){
    if (res.stopped) consoleLine("■ 停止しました" + (res.msg === "KeyboardInterrupt" ? "（KeyboardInterrupt）" : ""), "sys");
    else if (!res.ok){
      var hint = res.hint;
      if (res.line && /SyntaxError|IndentationError/.test(res.msg)){
        var L = DOC.code.split("\n"), cur = L[res.line - 1] || "", k = res.line - 2;
        while (k >= 0 && !L[k].trim()) k--;
        var prev = k >= 0 ? L[k] : "";
        var ind = function(x){ return x.match(/^ */)[0].length; };
        if (/:\s*(#.*)?$/.test(prev) && ind(cur) <= ind(prev)) hint = res.line + "行目はインデント（字下げ）が足りないよ。「:」で終わる行の次は、スペース4つ下げて書こう。";
        else if (/\t/.test(cur)) hint = "タブ文字が混ざってるよ。インデントはスペース4つにそろえてね。";
        else if (/[（）：＝”“’]/.test(cur)) hint = res.line + "行目に全角の記号（（）：＝ など）があるよ。半角で書いてね。";
      }
      consoleLine(res.msg, "err"); if (hint) consoleLine("ヒント: " + hint, "hint"); if (res.line) markErrLine(res.line);
    }
    else consoleLine("■ プログラムが終了しました", "sys");
    HW.gpio = {}; SIM.dirty = true; updateRunUI(); updateLive();
  });
  updateRunUI();
}
function stopCode(){ if (PyEngine.isRunning()) consoleLine("Ctrl+C（KeyboardInterrupt）を送ったよ", "sys"); PyEngine.stop(); }
function updateRunUI(){
  var r = PyEngine.isRunning();
  $("#runBtn").hidden = r; $("#stopBtn").hidden = !r;
  $("#runState").textContent = r ? "実行中" : "停止中"; $("#runState").className = "runstate" + (r ? " on" : "");
  $("#tabPy").classList.toggle("running", r);
  window.Workbench?.running(r);
}
var _conBuf = "";
function consoleOut(t){
  var box = $("#console");
  var last = box.lastElementChild;
  if (!last || !last.classList.contains("out") || last._closed){ last = document.createElement("div"); last.className = "cl out"; box.appendChild(last); }
  var parts = t.split("\n");
  parts.forEach(function(seg, i){
    if (i > 0){ last._closed = true; last = document.createElement("div"); last.className = "cl out"; box.appendChild(last); }
    last.textContent += seg;
  });
  if (t.endsWith("\n")){ last.remove(); }
  trimConsole(); box.scrollTop = box.scrollHeight;
}
function consoleLine(t, cls){ var box = $("#console"), d = document.createElement("div"); d.className = "cl " + cls; d.textContent = t; d._closed = true; box.appendChild(d); trimConsole(); box.scrollTop = box.scrollHeight; }
function trimConsole(){ var box = $("#console"); while (box.children.length > 400) box.removeChild(box.firstChild); }
function renderGpioMonitor(){
  var box = $("#gpioMon"); if (!box) return;
  var keys = Object.keys(HW.gpio).map(Number).sort(function(a, b){ return a - b; });
  var pi = DOC.parts.filter(function(p){ return p.type === "rpi"; })[0];
  var html;
  if (!keys.length) html = '<div class="gm-empty">' + (PyEngine.isRunning() ? "GPIOはまだ使われてないよ" : "実行すると、使っているGPIOの状態がここに出るよ") + '</div>';
  else html = keys.map(function(b){
    var g = HW.gpio[b], on, txt;
    if (g.mode === "out"){ on = g.level > 0; txt = g.servo != null ? "サーボ " + Math.round(g.servo * 90) + "°" : g.level > 0 && g.level < 1 ? "PWM " + Math.round(g.level * 100) + "%" : (g.level ? "HIGH" : "LOW"); }
    else { on = g.read === 1; txt = (g.read == null ? "—" : g.read) + "（" + (g.volt != null ? g.volt.toFixed(2) : "0.00") + "V）"; }
    var nc = pi && !piConnected(pi, b);
    return '<div class="gm"><span class="led' + (on ? " on" : "") + '"></span><span class="gn">GPIO' + b + '</span><span class="gmode">' + (g.mode === "out" ? "出力" : "入力・" + ({ up: "プルアップ", down: "プルダウン", none: "プルなし" })[g.pull]) + '</span><span class="gv">' + txt + '</span>' + (nc ? '<span class="gnc">未配線</span>' : "") + '</div>';
  }).join("");
  if (box._html !== html){ box.innerHTML = html; box._html = html; }
}

/* コードエディタ（ハイライト付き） */
var KW = /\b(def|class|if|elif|else|while|for|in|try|except|finally|import|from|as|return|global|nonlocal|pass|break|continue|and|or|not|is|with|lambda|yield|raise|del|assert)\b/;
function hlLine(line){
  var out = "", i = 0, m;
  var re = /(#.*$)|("(?:[^"\\]|\\.)*"?|'(?:[^'\\]|\\.)*'?)|\b(True|False|None)\b|\b(\d+\.?\d*)\b|\b([A-Za-z_]\w*)\b/g;
  var last = 0;
  while ((m = re.exec(line))){
    out += esc(line.slice(last, m.index));
    if (m[1]) out += '<span class="tk-c">' + esc(m[1]) + '</span>';
    else if (m[2]) out += '<span class="tk-s">' + esc(m[2]) + '</span>';
    else if (m[3]) out += '<span class="tk-k2">' + m[3] + '</span>';
    else if (m[4]) out += '<span class="tk-n">' + m[4] + '</span>';
    else if (m[5]){ var wd = m[5]; if (KW.test(wd) && wd.match(KW)[0] === wd) out += '<span class="tk-k">' + wd + '</span>'; else if (/^(print|range|len|str|int|float|bool|list|dict|tuple|input|abs|round|min|max|sum|enumerate|zip|isinstance)$/.test(wd)) out += '<span class="tk-b">' + wd + '</span>'; else if (/^(LED|Button|PWMLED|LEDBoard|Buzzer|Servo|AngularServo|Motor|MCP3208|FuncAnimation|DHT11|GPIO|SMBus|sleep|pause|DigitalOutputDevice|DigitalInputDevice|OutputDevice|PWMOutputDevice)$/.test(wd)) out += '<span class="tk-g">' + wd + '</span>'; else out += esc(wd); }
    last = re.lastIndex;
  }
  return out + esc(line.slice(last));
}
function codeChanged(){
  var ta = $("#code"), v = ta.value, lines = v.split("\n");
  $("#hl").innerHTML = lines.map(function(l){ return hlLine(l) || " "; }).join("\n") + "\n";
  var g = $("#gutter"), n = lines.length;
  if (g._n !== n){ var s = []; for (var i = 1; i <= n; i++) s.push('<div data-ln="' + i + '">' + i + '</div>'); g.innerHTML = s.join(""); g._n = n; }
  syncScroll();
}
function syncScroll(){ var ta = $("#code"); $("#hl").style.transform = "translate(" + (-ta.scrollLeft) + "px," + (-ta.scrollTop) + "px)"; $("#gutter").style.transform = "translateY(" + (-ta.scrollTop) + "px)"; }
function markErrLine(n){ var d = $('#gutter [data-ln="' + n + '"]'); if (d) d.classList.add("err"); }
function clearErrLine(){ document.querySelectorAll("#gutter .err").forEach(function(d){ d.classList.remove("err"); }); }
function onCodeKey(e){
  var ta = e.target, s = ta.selectionStart, en = ta.selectionEnd, v = ta.value;
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter"){ e.preventDefault(); runCode(); return; }
  if (e.key === "Tab"){
    e.preventDefault();
    var ls = v.lastIndexOf("\n", s - 1) + 1;
    if (e.shiftKey){ var seg = v.slice(ls, en), ded = seg.replace(/^ {1,4}/gm, ""); ta.value = v.slice(0, ls) + ded + v.slice(en); ta.selectionStart = Math.max(ls, s - (seg.length - ded.length > 0 ? Math.min(4, seg.match(/^ */)[0].length) : 0)); ta.selectionEnd = en - (seg.length - ded.length); }
    else if (s !== en && v.slice(s, en).indexOf("\n") >= 0){ var seg2 = v.slice(ls, en), ind = seg2.replace(/^/gm, "    "); ta.value = v.slice(0, ls) + ind + v.slice(en); ta.selectionStart = s + 4; ta.selectionEnd = en + (ind.length - seg2.length); }
    else { ta.value = v.slice(0, s) + "    " + v.slice(en); ta.selectionStart = ta.selectionEnd = s + 4; }
    codeChanged(); codeDirty(); return;
  }
  if (e.key === "Enter" && !e.isComposing){
    e.preventDefault();
    var ls2 = v.lastIndexOf("\n", s - 1) + 1, line = v.slice(ls2, s), ind2 = line.match(/^ */)[0];
    if (/:\s*(#.*)?$/.test(line)) ind2 += "    ";
    var ins = "\n" + ind2; ta.value = v.slice(0, s) + ins + v.slice(en); ta.selectionStart = ta.selectionEnd = s + ins.length;
    codeChanged(); codeDirty(); return;
  }
  if (e.key === "Backspace" && s === en && s > 0){
    var ls3 = v.lastIndexOf("\n", s - 1) + 1, before = v.slice(ls3, s);
    if (before.length && /^ +$/.test(before) && before.length % 4 === 0){ e.preventDefault(); ta.value = v.slice(0, s - 4) + v.slice(s); ta.selectionStart = ta.selectionEnd = s - 4; codeChanged(); codeDirty(); }
  }
}
var _codeT = 0;
function codeDirty(){ DOC.code = $("#code").value; scheduleSave(); }

/* ---------- 画面まわり ---------- */
function $(s, r){ return (r || document).querySelector(s); }
function toast(t){ var el = $("#toast"); el.textContent = t; el.classList.add("show"); clearTimeout(el._t); el._t = setTimeout(function(){ el.classList.remove("show"); }, 2400); }
function setView(v){
  if(GS)return;
  window.Workbench?.clearWire(v==="3d");
  $("#tip").hidden=true;
  if(v!=="bb" && UI.guide){ UI.guide=null;renderGuide(); }
  UI.view = v; UI.hover = null;
  var p=partById(UI.sel), w=wireById(UI.sel);
  if((w&&w.view!==(v==="3d"?"bb":v))||(v==="sch"&&p&&!TYPES[p.type].sch)){
    UI.sel=null;refreshInspector();
  }
  document.querySelectorAll(".viewtabs button").forEach(function(b){
    b.classList.toggle("on", b.dataset.view===v);b.setAttribute("aria-selected",b.dataset.view===v);
  });
  render();renderSigInfo();window.Workbench?.tick();
}
function setTab(t){ UI.tab = t; document.querySelectorAll(".sidetabs button").forEach(function(b){ b.classList.toggle("on", b.getAttribute("data-tab") === t); }); $("#paneProp").hidden = t !== "prop"; $("#panePy").hidden = t !== "py"; if (t === "py") setTimeout(codeChanged, 0); }
function updateToolbar(){ $("#undoBtn").disabled = !UNDO.length; $("#redoBtn").disabled = !REDO.length; var has = !!UI.sel; $("#rotBtn").disabled = !partById(UI.sel); $("#delBtn").disabled = !has; }
function syncChatter(){ var a = $("#o_chat"), b = $("#o_chat2"); if (a) a.checked = UI.chatter; if (b) b.checked = UI.chatter; }
function closeMenus(){ document.querySelectorAll(".menu.open").forEach(function(m){ m.classList.remove("open"); }); }

function buildLibrary(){
  var s = [];
  CATS.forEach(function(cat){
    var items = LIB_ORDER.filter(function(t){ return TYPES[t].cat === cat; });
    if (!items.length) return;
    s.push('<div class="libcat"><div class="libcat-t">' + cat + '</div><div class="libgrid">');
    items.forEach(function(t){
      var ty = TYPES[t], fake = { id: "lib-" + t, type: t, label: "", props: clone(ty.props || {}), x: 0, y: 0, r: 0 };
      var b = typeof ty.box === "function" ? ty.box(fake) : ty.box;
      var pad = 4, vb = (b[0] - pad) + " " + (b[1] - pad) + " " + (b[2] + pad * 2) + " " + (b[3] + pad * 2);
      var svg = ty.bb(fake, false).replace(/ id="[^"]*"/g, "");
      s.push('<button class="libitem" data-type="' + t + '" title="' + esc(ty.desc || ty.name) + '"><svg viewBox="' + vb + '" aria-hidden="true">' + svg + '</svg><span>' + esc(ty.name) + '</span></button>');
    });
    s.push('</div></div>');
  });
  $("#libList").innerHTML = s.join("");
}
var LIBDRAG = null;
function onLibDown(e){
  if(e.pointerType==="touch"||e.button!==0)return;
  var it = e.target.closest(".libitem"); if (!it) return;
  e.preventDefault();
  LIBDRAG = { type: it.getAttribute("data-type"), x: e.clientX, y: e.clientY, moved: false, ghost: null, el: it };
  it.setPointerCapture(e.pointerId);
}
function onLibMove(e){
  if (!LIBDRAG) return;
  if (!LIBDRAG.moved && Math.hypot(e.clientX - LIBDRAG.x, e.clientY - LIBDRAG.y) > 6){
    LIBDRAG.moved = true;
    var g = document.createElement("div"); g.className = "dragghost"; g.innerHTML = LIBDRAG.el.querySelector("svg").outerHTML; document.body.appendChild(g); LIBDRAG.ghost = g;
    document.body.classList.remove("m-lib");
  }
  if (LIBDRAG.ghost){ LIBDRAG.ghost.style.left = e.clientX + "px"; LIBDRAG.ghost.style.top = e.clientY + "px"; }
}
function onLibUp(e){
  if (!LIBDRAG) return;
  var d = LIBDRAG; LIBDRAG = null;
  if (d.ghost) d.ghost.remove();
  if (!d.moved){ var p = addPart(d.type); if (p) document.body.classList.remove("m-lib"); return; }
  var r = $("#cv").getBoundingClientRect();
  if (UI.view === "3d"){ if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) addPart(d.type); return; }
  if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom){ var w = toWorld(e); addPart(d.type, [w[0], w[1]]); }
}

/* モーダル */
function modal(title, html, onReady){
  var m = $("#modal"); if(m.hidden)m._focus=document.activeElement; $("#app").inert=true; $("#modalTitle").textContent = title; $("#modalBody").innerHTML = html; m.hidden = false;
  if (onReady) onReady($("#modalBody"));
  var f = m.querySelector("input,textarea,button.primary"); if (!f) f=$("#modalClose"); setTimeout(function(){ if(!m.hidden && f.isConnected) f.focus(); }, 30);
}
function closeModal(){ var el=$("#modal"); if(el.hidden)return; el.hidden=true; $("#app").inert=false; el._focus?.focus?.({preventScroll:true}); }
function openFileMenu(){ window.Workbench.files(); }
function openSamples(){ window.Workbench.samples(); }

/* ===== 配線ガイド（手順を1つずつ進める・戻す） ===== */
function guideSteps(){
  var st = [];
  DOC.parts.forEach(function(p){ if (!TYPES[p.type].isBoard) st.push({ kind: "part", id: p.id }); });
  DOC.wires.forEach(function(w){ if (w.view === "bb") st.push({ kind: "wire", id: w.id }); });
  return st;
}
function guideState(){
  if (!UI.guide) return null;
  var st = guideSteps(), n = st.length, i = clamp(UI.guide.i, 0, n), vis = {};
  UI.guide.i = i;
  for (var k = 0; k < i; k++) vis[st[k].id] = true;
  return { i: i, n: n, steps: st, vis: vis, cur: i > 0 ? st[i - 1].id : null };
}
function holeName(x, y){
  if (!NET) return null;
  var L = NET.pts.bb[key(x, y)] || [], b = L.filter(function(c){ return c.board; })[0];
  if (!b) return null;
  var inf = NET.info[b.ref], id = inf.pin, lab = inf.part.props.lab, m = id.match(/^([A-Za-z]+)(\d+)$/);
  if (!m) return id;
  var rail = { TP: ["上の＋ライン", "右の＋ライン"], TN: ["上の－ライン", "右の－ライン"], BP: ["下の＋ライン", "左の＋ライン"], BN: ["下の－ライン", "左の－ライン"] }[m[1]];
  if (rail) return (lab === "srh" ? rail[1] : rail[0]) + "（" + m[2] + (lab === "srh" ? "行" : "列") + "）";
  return lab === "srh" ? SRH_LBL[m[1]] + m[2] : m[1] + m[2];
}
function guideText(step){
  if (!step) return { t: "部品と線を置く前の状態", n: "「進む」で1つずつ表示していくよ" };
  if (step.kind === "part"){
    var p = partById(step.id), t = TYPES[p.type], pins = partWorldPins(p, "bb"), pin1 = pins.filter(function(q){ return q.id === "1"; })[0] || pins[0];
    var where = pin1 ? holeName(pin1.x, pin1.y) : null;
    return { t: p.label + "（" + t.name + "）を置く", n: where ? (pins.length > 2 ? "1番ピン（" + pin1.name.replace(/（.*?）/g, "") + "）を " + where + " に" : where + " から") : "" };
  }
  var w = wireById(step.id), a = w.pts[0], b = w.pts[w.pts.length - 1];
  return { t: (holeName(a[0], a[1]) || "?") + " → " + (holeName(b[0], b[1]) || "?"), n: w.note || "線をつなぐ" };
}
function renderGuide(){
  var box = $("#guide"), G = guideState();
  $("#guideBtn").classList.toggle("txt", true);
  $("#guideBtn").style.color = G ? "var(--accent)" : "";
  if (!G){ box.hidden = true; return; }
  box.hidden = false;
  var tx = guideText(G.i > 0 ? G.steps[G.i - 1] : null), kind = G.i > 0 ? (G.steps[G.i - 1].kind === "part" ? "部品" : "配線") : "スタート";
  box.innerHTML = '<div class="gd-row"><button class="ib" data-g="first" aria-label="最初に戻る"' + (G.i === 0 ? " disabled" : "") + '><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4v12M15 4l-6 6 6 6"/></svg></button>' +
    '<button class="ib" data-g="prev" aria-label="戻る"' + (G.i === 0 ? " disabled" : "") + '><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4l-6 6 6 6"/></svg></button>' +
    '<div class="gd-txt"><b>' + kind + '　' + G.i + ' / ' + G.n + '</b><span>' + esc(tx.t) + '</span>' + (tx.n ? '<i>' + esc(tx.n) + '</i>' : "") + '</div>' +
    '<button class="ib gd-next" data-g="next"' + (G.i >= G.n ? " disabled" : "") + '>進む<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4l6 6-6 6"/></svg></button>' +
    '<button class="ib" data-g="last" aria-label="最後まで進む"' + (G.i >= G.n ? " disabled" : "") + '><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4v12M5 4l6 6-6 6"/></svg></button>' +
    '<button class="ib" data-g="close" aria-label="手順モードを閉じる"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="m5 5 10 10M15 5 5 15"/></svg></button></div>' +
    '<div class="gd-bar"><div style="width:' + (G.n ? G.i / G.n * 100 : 0) + '%"></div></div>';
}
function guideGo(cmd){
  if (!UI.guide) return;
  var n = guideSteps().length;
  if (cmd === "next") UI.guide.i++; else if (cmd === "prev") UI.guide.i--; else if (cmd === "first") UI.guide.i = 0; else if (cmd === "last") UI.guide.i = n;
  else if (cmd === "close"){ UI.guide = null; }
  if (UI.guide){ UI.guide.i = clamp(UI.guide.i, 0, n); try { localStorage.setItem("haisen-lab:guide", String(UI.guide.i)); } catch (e) {} }
  if (UI.view === "sch" && UI.guide) setView("bb");
  render(); renderGuide(); renderWarnings();
}
function toggleGuide(){
  if (UI.guide){ guideGo("close"); return; }
  var i = 0; try { i = +(localStorage.getItem("haisen-lab:guide") || 0) || 0; } catch (e) {}
  UI.guide = { i: i }; UI.sel = null; refreshInspector();
  if (UI.view !== "bb") setView("bb");
  window.LabLens?.clear();
  render(); renderGuide(); renderWarnings();
  toast("手順モード：「進む」「戻る」で1つずつ表示するよ（キーボードの ← → でもOK）");
}

/* ---------- メインループ ---------- */
var _lastTs = 0, _liveAcc = 0;
function frame(ts){
  var dt = _lastTs ? Math.min(0.05, (ts - _lastTs) / 1000) : 0.016; _lastTs = ts;
  if (SIM.on && NET){
    var pwm = Object.keys(HW.gpio).some(function(k){ var g = HW.gpio[k]; return g.mode === "out" && g.level > 0 && g.level < 1; });
    if (SIM.dirty || SIM.dynamic || pwm || PyEngine.isRunning()) { try { simulate(dt); } catch (e) { console.error(e); } }
  }
  window.LabScope?.sample(dt);
  envStep(dt);
  updateDynamic(dt);
  if (UI.view === "3d") View3D.tick();
  // Use wall time for the meter so slow frames can't delay the displayed reading.
  if (!frame.lastMeter || ts-frame.lastMeter>=100){
    frame.lastMeter=ts; window.Workbench?.tick();
  }
  _liveAcc += dt;
  if (_liveAcc > 0.2){ _liveAcc = 0; updateLive(); window.LabLessons?.tick(); window.LabCheck?.tick(); if (UI.hover) drawHover(); }
  requestAnimationFrame(frame);
}

function onKey(e){
  if(GS && e.key==="Escape"){
    e.preventDefault();
    if (_before) { DOC=JSON.parse(_before); _before=null; }
    if (GS.type==="press"){delete UI.pressed[GS.p.id];SIM.dirty=true;}
    GS=null; _pointers={};UI.sel=UI.hover=null;changed();return;
  }
  if (GS || e.defaultPrevented || !$("#modal").hidden || e.target.closest('[role="dialog"],dialog') || e.isComposing || e.altKey) return;
  var tag = (e.target.tagName || "").toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select") return;
  var mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === "z"){ e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
  if (mod && e.key.toLowerCase() === "y"){ e.preventDefault(); redo(); return; }
  if (mod && e.key.toLowerCase() === "d"){ e.preventDefault(); duplicateSel(); return; }
  if (mod) return;
  if (e.key === "Delete" || e.key === "Backspace"){ if (UI.sel){ e.preventDefault(); deleteSel(); } return; }
  if (e.key === "r" || e.key === "R"){ rotateSel(); return; }
  if (UI.guide && (e.key === "ArrowRight" || e.key === "ArrowLeft")){ e.preventDefault(); guideGo(e.key === "ArrowRight" ? "next" : "prev"); return; }
  if (e.key === "Escape"){ UI.sel = null; closeModal(); closeMenus(); refreshInspector(); render(); return; }
  if (e.key === "1") setView("bb"); if (e.key === "2") setView("sch"); if (e.key === "3") setView("3d");
}

function init(){
  var saved = null;
  try { seenAuto=localStorage.getItem(STORE_KEY);saved=JSON.parse(seenAuto||"null"); }
  catch(e){if(seenAuto)window.Workbench.recover();}
  if (saved)try{ DOC=window.Workbench.validate(saved); }catch(e){ window.Workbench.recover(); }
  if(!DOC){
    DOC=SAMPLES.ex4.make();
    DOC.code=DOC.code.replace("sleep(1)","sleep(0.03)");
  }
  if(saved&&DOC)lastLocal=snapshot();
  buildLibrary();
  $("#code").value = DOC.code || "";
  var cv = $("#cv");
  cv.addEventListener("pointerdown", onDown);
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);
  cv.addEventListener("wheel", onWheel, { passive: false });
  cv.addEventListener("dblclick", onDbl);
  cv.addEventListener("pointerleave", function(){ if (!GS && UI.hover){ UI.hover = null; drawHover(); } });
  window.addEventListener("keydown", onKey);
  $("#libList").addEventListener("pointerdown", onLibDown);
  $("#libList").addEventListener("pointermove", onLibMove);
  $("#libList").addEventListener("pointerup", onLibUp);
  $("#libList").addEventListener("pointercancel", function(){ if(LIBDRAG?.ghost)LIBDRAG.ghost.remove(); LIBDRAG=null; });
  $("#libSearch").addEventListener("input", window.Workbench.filter);
  document.querySelectorAll(".viewtabs button").forEach(function(b){ b.addEventListener("click", function(){ setView(b.getAttribute("data-view")); }); });
  document.querySelectorAll(".sidetabs button[data-tab]").forEach(function(b){ b.addEventListener("click", function(){ setTab(b.getAttribute("data-tab")); }); });
  $("#inspector").addEventListener("input", onInspInput);
  $("#inspector").addEventListener("change", onInspInput);
  $("#inspector").addEventListener("click", function(e){
    var b = e.target.closest("button"); if (!b) return;
    var c = b.getAttribute("data-cmd");
    if (c === "rotate") rotateSel(); else if (c === "dup") duplicateSel(); else if (c === "del") deleteSel();
    if (b.hasAttribute("data-color")){ var w = wireById(UI.sel); if (w){ begin(); w.color = b.getAttribute("data-color"); commit(); } }
    var sg = b.closest(".seg3");
    if (sg && !b.disabled){ var bcm = +sg.getAttribute("data-bcm"), m = b.getAttribute("data-m"); if (m === "in") delete HW.gpio[bcm]; else HW.gpio[bcm] = { mode: "out", level: m === "H" ? 1 : 0, manual: true }; SIM.dirty = true; var gm = $("#gpioMan"); if (gm) gm._html = ""; updateLive(); }
  });
  $("#inspector").addEventListener("change", function(e){ if (e.target.id === "o_allgpio"){ UI.showAllGpio = e.target.checked; var gm = $("#gpioMan"); if (gm) gm._html = ""; updateLive(); } });
  $("#warnings").addEventListener("click", function(e){ var w = e.target.closest("[data-pid]"); if (w && partById(w.getAttribute("data-pid"))){ UI.sel = w.getAttribute("data-pid"); setTab("prop"); refreshInspector(); render(); } });
  $("#undoBtn").addEventListener("click", undo); $("#redoBtn").addEventListener("click", redo);
  $("#rotBtn").addEventListener("click", rotateSel); $("#delBtn").addEventListener("click", deleteSel);
  $("#guideBtn").addEventListener("click", toggleGuide);
  $("#sigBtn").addEventListener("click", toggleSig);
  $("#xrBtn").addEventListener("click", toggleXray);
  try { UI.xray = !!localStorage.getItem("haisen-lab:xray"); } catch (e) {}
  $("#xrBtn").style.color = UI.xray ? "var(--accent)" : "";
  try { UI.sig = !!localStorage.getItem("haisen-lab:sig"); } catch (e) {}
  $("#guide").addEventListener("click", function(e){ var b = e.target.closest("[data-g]"); if (b && !b.disabled) guideGo(b.getAttribute("data-g")); });
  $("#fileBtn").addEventListener("click", window.Workbench.files); $("#sampleBtn").addEventListener("click", window.Workbench.samples);
  $("#zin").addEventListener("click", function(){ zoomBy(1.25); }); $("#zout").addEventListener("click", function(){ zoomBy(0.8); }); $("#zfit").addEventListener("click", function(){ fitView(); });
  $("#routeBtn").addEventListener("click", routeRats);
  $("#modalClose").addEventListener("click", closeModal);
  $("#modal").addEventListener("click", function(e){ if (e.target.id === "modal") closeModal(); });
  var ta = $("#code");
  ta.addEventListener("input", function(){ codeChanged(); codeDirty(); clearErrLine(); });
  ta.addEventListener("scroll", syncScroll);
  ta.addEventListener("keydown", onCodeKey);
  $("#runBtn").addEventListener("click", runCode); $("#stopBtn").addEventListener("click", stopCode);
  $("#clearCon").addEventListener("click", function(){ $("#console").innerHTML = ""; });
  $("#codeSample").innerHTML = '<option value="">コード例を読み込む…</option>' + Object.keys(CODE_SAMPLES).map(function(k){ return '<option value="' + k + '">' + esc(CODE_SAMPLES[k].name) + '</option>'; }).join("");
  $("#codeSample").addEventListener("change", function(e){ var k = e.target.value; if (!k) return; var cur = ta.value; if (cur !== CODE_SAMPLES[k].code){ _before = JSON.stringify(Object.assign({},DOC,{_codeAction:true})); } ta.value = CODE_SAMPLES[k].code; DOC.code = ta.value; codeChanged(); commit(); e.target.value = ""; toast("「" + CODE_SAMPLES[k].name + "」を読み込んだよ（元に戻すは Ctrl+Z）"); });
  $("#o_chat2").addEventListener("change", function(e){ UI.chatter = e.target.checked; syncChatter(); });
  document.querySelectorAll(".mobnav button").forEach(function(b){ b.addEventListener("click", function(){ var m = b.getAttribute("data-m"); document.body.classList.toggle("m-lib", m === "lib" && !document.body.classList.contains("m-lib")); if (m !== "lib") document.body.classList.remove("m-lib"); if (m === "prop" || m === "py"){ var on = !(document.body.classList.contains("m-side") && UI.tab === m); document.body.classList.toggle("m-side", on); setTab(m); } else document.body.classList.remove("m-side"); }); });
  $("#sheetClose").addEventListener("click", function(){ document.body.classList.remove("m-side"); });
  $("#libClose").addEventListener("click", function(){ document.body.classList.remove("m-lib"); });
  window.addEventListener("resize", function(){ render(); if (UI.view === "3d") View3D.resize(); });
  window.LabLens.init();
  renderSigInfo();
  window.Workbench.python();
  changed(); codeChanged(); updateRunUI(); setTab("prop");
  setTimeout(function(){ fitView("bb"); fitView("sch"); render(); }, 50);
  window.Workbench.start();
  requestAnimationFrame(frame);
}
document.addEventListener("DOMContentLoaded", init);
