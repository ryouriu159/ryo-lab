/* ===== 3D表示（three.js） ===== */
var View3D = (function(){
  var S = { ready: false, loading: false, failed: false, R: null, scene: null, cam: null, root: null, sun: null, key: "", dyn: [], tex: {}, o: { th: 0, ph: 0.8, r: 900, tx: 0, tz: 0 }, ptr: {}, g: null, fitted: false };
  var FONT = "'IBM Plex Mono', ui-monospace, monospace";
  function T(){ return window.THREE; }
  function host(){ return $("#v3d"); }
  function msg(t){ var m = $("#v3dmsg"); m.textContent = t || ""; m.hidden = !t; }
  function show(){
    if (S.failed){ if(!S.R)msg("3D表示用ライブラリを読み込めませんでした。ページを再読み込みしてください。"); return; }
    if (!window.THREE){
      msg("3Dを準備中…");
      if (!S.loading){ S.loading = true; var sc = document.createElement("script"); sc.src = "../workshop/three.min.js";
        sc.onload = function(){ S.loading = false; if (UI.view === "3d") show(); }; sc.onerror = function(){ S.loading = false; S.failed = true; if (UI.view === "3d") show(); }; document.head.appendChild(sc); }
      return;
    }
    if (!S.ready){ try { init(); } catch (e){ S.failed = true; msg("この環境では3D表示を使用できません。実体図と回路図で操作できます。"); return; } }
    msg(""); updateGrid(); resize(); sync();needsDraw=true;
    if (!S.fitted){ fit(); S.fitted = true; }
  }
  // Nothing advances on the GPU when the circuit and camera are stationary.
  var reduced = matchMedia("(prefers-reduced-motion: reduce)");
  var light = matchMedia("(pointer:coarse)").matches || (navigator.hardwareConcurrency || 6) < 5;
  var needsDraw = true, moving = null, blocked = false, lastFrame = 0;
  var hover = null, target = null, lastHover = 0, controls, readout, help;
  var currentDoc, lastGuide, lastSelection;
  var maxRadius = 8000, frameKey = "", preset = "oblique";
  var floor, gridDark = null, selectFrame;
  function init(){
    var R = S.R = new THREE.WebGLRenderer({ antialias: true, alpha:true, powerPreference:"low-power" });
    R.outputEncoding = THREE.sRGBEncoding;
    R.shadowMap.enabled = true;
    R.shadowMap.type = THREE.PCFSoftShadowMap;
    R.shadowMap.autoUpdate = false;
    var c=R.domElement;
    c.style.cssText = "position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block;cursor:grab";
    c.tabIndex=0;
    c.setAttribute("aria-label","3D回路。矢印キーで回転、プラスとマイナスで拡大縮小、Homeで全体表示。");
    host().insertBefore(c,host().firstChild);
    S.scene=new THREE.Scene();
    S.cam=new THREE.PerspectiveCamera(35,1,1,25000);
    S.scene.add(new THREE.HemisphereLight(0xf9fcff,0x81969b,.46));
    var sun=S.sun=new THREE.DirectionalLight(0xfff4df,.57);
    sun.castShadow=true;
    sun.shadow.mapSize.setScalar(light?1024:2048);
    sun.shadow.normalBias=.18;
    sun.shadow.bias=-.00024;
    S.scene.add(sun,sun.target);
    var edge=new THREE.DirectionalLight(0xb5ddff,.22);
    edge.position.set(7,6,-4);S.scene.add(edge);
    S.root=new THREE.Group();S.scene.add(S.root);
    var mat=new THREE.MeshStandardMaterial({roughness:1});
    floor=new THREE.Mesh(new THREE.PlaneGeometry(30000,30000),mat);
    floor.rotation.x=-Math.PI/2;
    floor.position.y=-9.2;
    floor.receiveShadow=true;
    S.scene.add(floor);
    updateGrid();
    installControls();
    c.addEventListener("pointerdown",down);
    c.addEventListener("pointermove",move);
    c.addEventListener("pointerup",up);
    c.addEventListener("pointercancel",up);
    c.addEventListener("lostpointercapture",up);
    c.addEventListener("pointerleave",clearHover);
    window.addEventListener("blur",release);
    if(typeof MutationObserver!=="undefined"){
      new MutationObserver(function(){if(host().hidden)release();}).observe(host(),{attributes:true,attributeFilter:["hidden"]});
      new MutationObserver(function(){if(S.ready)updateGrid();}).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme","class"]});
    }
    document.addEventListener("visibilitychange",function(){if(document.hidden)release();});
    c.addEventListener("contextmenu",function(e){e.preventDefault();});
    c.addEventListener("wheel",function(e){e.preventDefault();zoom(Math.exp(-e.deltaY*(e.ctrlKey? .01:.0012)));},{passive:false});
    c.addEventListener("keydown",function(e){
      if(e.altKey||e.metaKey||e.ctrlKey)return;
      if(e.key==="Home")fit();
      else if(e.key==="+"||e.key==="=")zoom(1.22);
      else if(e.key==="-")zoom(.82);
      else if(e.key==="ArrowRight"||e.key==="ArrowLeft")manual().th+=e.key==="ArrowLeft"? .10:-.10;
      else if(e.key==="ArrowUp"||e.key==="ArrowDown")manual().ph=clamp(S.o.ph+(e.key==="ArrowUp"?-.1:.1),.0001,1.34);
      else return;
      e.preventDefault();e.stopPropagation();
    });
    c.addEventListener("webglcontextlost",function(e){
      e.preventDefault();blocked=true;msg("3D表示の復帰を待っています。ほかの表示でも編集できます。");release();
    });
    c.addEventListener("webglcontextrestored",function(){
      blocked=false;msg("");R.shadowMap.needsUpdate=true;needsDraw=true;
    });
    S.ready=true;
    if(typeof ResizeObserver!=="undefined")new ResizeObserver(function(){if(UI.view==="3d"&&!host().hidden)resize();}).observe(host());
  }
  function updateGrid(){
    var ink = getComputedStyle(host()).getPropertyValue("--ink").trim() || "#1c2226";
    var dark = new THREE.Color(ink).r>.35;
    if(gridDark===dark)return;
    gridDark=dark;
    var map=ctex("mat"+dark,512,512,function(c){
      c.fillStyle=dark?"#0d1c28":"#172d3b";c.fillRect(0,0,512,512);
      for(var i=0;i<10;i++){
        var t=Math.round(51.2*i)+.5;
        c.strokeStyle=dark?(i%5?"#1c3140":"#354d5c"):(i%5?"#274452":"#41616d");
        c.beginPath();c.moveTo(0,t);c.lineTo(512,t);c.moveTo(t,0);c.lineTo(t,512);c.stroke();
      }
      for(var x=0;x<10;x+=5)for(var z=0;z<10;z+=5){
        c.fillStyle=dark?"#568090":"#638c99";
        c.fillRect(51.2*x-6,51.2*z-1,13,3);c.fillRect(51.2*x-1,51.2*z-6,3,13);
      }
    });
    map.wrapS=map.wrapT=THREE.RepeatWrapping;
    map.repeat.set(150,150);
    floor.material.map=map;floor.material.needsUpdate=true;
    S.scene.background=new THREE.Color(dark?0x0d1c28:0x172d3b);
    S.scene.fog=new THREE.Fog(S.scene.background,4500,14000);
    needsDraw=true;
  }
  function resize(){
    if(!S.ready||host().hidden)return;
    var w=Math.max(1,host().clientWidth),h=Math.max(1,host().clientHeight);
    var dpr=Math.min(window.devicePixelRatio||1,light?1.55:2,Math.sqrt((light?1200000:2500000)/(w*h)));
    var k=w+"|"+h+"|"+dpr;
    if(frameKey===k)return;
    frameKey=k; S.R.setPixelRatio(dpr); S.R.setSize(w,h,false);
    S.cam.aspect=w/h;S.cam.updateProjectionMatrix();
    if(S.fitted&&preset)compose(preset,true);
    needsDraw=true;
  }
  function installControls(){
    var css=document.createElement("style");
    css.textContent=[
      "#v3d:not([hidden])~.chips{display:none}",
      "#v3d .viewbar,#v3d .pinread,#v3d .viewhelp{position:absolute;z-index:2;color:var(--ink);background:var(--panel);border:1px solid var(--line);box-shadow:0 3px 12px #132d2d18;border-radius:9px;font:500 12px/1.5 system-ui,sans-serif}",
      "#v3d .viewbar{top:10px;left:10px;display:flex;padding:3px;gap:1px;max-width:calc(100% - 20px);overflow-x:auto}",
      "#v3d .viewbar button{flex-shrink:0;border:none;border-radius:6px;color:var(--ink-2);background:transparent;font:inherit;min-height:31px;padding:0 10px;min-width:31px;cursor:pointer}",
      "#v3d .viewbar button:hover{background:var(--panel-2)}#v3d .viewbar button[aria-pressed=true]{background:#125e59;color:white}",
      "#v3d .viewbar button:focus-visible,#v3d canvas:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}",
      "#v3d .viewhelp{top:56px;left:10px;padding:12px 15px;max-width:min(300px,calc(100% - 20px));line-height:1.8;pointer-events:none}",
      "#v3d .pinread{padding:7px 12px;pointer-events:none;max-width:calc(100% - 24px);white-space:pre-line;color:white;background:#0a3434ed;border:0;font-variant-numeric:tabular-nums}",
      "#v3d [hidden]{display:none!important}",
      "@media(pointer:coarse){#v3d .viewbar button{min-height:36px}}"
    ].join("\n");
    document.head.appendChild(css);
    controls=document.createElement("div");controls.className="viewbar";
    controls.setAttribute("role","group");controls.setAttribute("aria-label","3D視点");
    [["oblique","斜め","斜めから見る"],["top","真上","真上から見る"],["side","低め","横から配線の高さを見る"],["focus","寄る","選択した部品かブレッドボードを拡大"],["help","?","3Dの操作方法"]].forEach(function(item){
      var b=document.createElement("button");b.type="button";b.textContent=item[1];b.title=item[2];b.setAttribute("aria-label",item[2]);
      b.dataset.pose=item[0];
      b.onclick=function(){
        if(item[0]==="help"){help.hidden=!help.hidden;b.setAttribute("aria-expanded",String(!help.hidden));return;}
        compose(item[0]);clearHover();
      };
      controls.appendChild(b);
    });
    host().appendChild(controls);
    help=document.createElement("div");help.className="viewhelp";help.hidden=true;
    help.textContent="ドラッグで回転、2本指か Shift ＋ ドラッグで移動。ピンチかホイールで拡大。部品を選んで「寄る」で拡大できます。スイッチは押して操作、可変抵抗はつまみを上下にドラッグ。透視中は端子やジャンパーを選ぶと同じ接点が黄色に光ります。";
    host().appendChild(help);
    readout=document.createElement("div");readout.className="pinread";readout.hidden=true;host().appendChild(readout);
  }
  function bounds(){
    var x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    DOC.parts.forEach(function(p){ var b = worldBox(p, "bb"); x0 = Math.min(x0, b[0]); z0 = Math.min(z0, b[1]); x1 = Math.max(x1, b[0] + b[2]); z1 = Math.max(z1, b[1] + b[3]); });
    DOC.wires.forEach(function(w){ if (w.view === "bb") w.pts.forEach(function(q){ x0 = Math.min(x0, q[0]); z0 = Math.min(z0, q[1]); x1 = Math.max(x1, q[0]); z1 = Math.max(z1, q[1]); }); });
    if (x0 > x1){ x0 = -100; z0 = -100; x1 = 100; z1 = 100; }
    return [x0, z0, x1, z1];
  }
  function choosePose(name){
    preset=name;
    controls.querySelectorAll("button").forEach(function(b){
      if(b.dataset.pose!=="help")b.setAttribute("aria-pressed",String(b.dataset.pose===preset));
    });
  }
  function manual(){
    moving=null;needsDraw=true;
    if(preset)choosePose("");
    return S.o;
  }
  function frameLight(){
    var b=bounds(),s=Math.max(130, Math.max(b[2]-b[0],b[3]-b[1])*.8+30);
    var x=(b[0]+b[2])/2,z=(b[1]+b[3])/2;
    S.sun.position.set(x-s*.8,s*2,z+s*.9);
    S.sun.target.position.set(x,0,z);
    var c=S.sun.shadow.camera;
    c.left=-s;c.right=s;c.top=s;c.bottom=-s;c.near=1;c.far=s*5;c.updateProjectionMatrix();
    S.R.shadowMap.needsUpdate=true;
  }
  function compose(name,instant){
    if(!S.ready)return;
    var b=bounds(), part;
    if(name==="focus"){
      part=partById(UI.sel)||DOC.parts.find(function(p){return p.type==="breadboard";})||DOC.parts[0];
      if(part){
        var q=worldBox(part,"bb");
        var pad=part.type==="breadboard"?8:24;
        b=[q[0]-pad,q[1]-pad,q[0]+q[2]+pad,q[1]+q[3]+pad];
      }
    }
    var w=b[2]-b[0],d=b[3]-b[1],portrait=S.cam.aspect<.88;
    var th=(portrait&&w>d||!portrait&&w<d*.85)?Math.PI/2:0;
    var ph=name==="top"? .0001:name==="side"?1.21:.75;
    if(name!=="top")th+=name==="side"? .14:.18;
    var o={tx:(b[0]+b[2])/2,tz:(b[1]+b[3])/2,ph:ph,th:th,r:78};
    // Bound the actual projected corners, including the height of jumper loops.
    var ty=Math.tan(Math.PI*S.cam.fov/360),tx=ty*S.cam.aspect;
    var safeY=clamp(1-110/host().clientHeight,.58,.9);
    for(var i=0;i<8;i++){
      var dx=(i&1?1:-1)*w/2,dz=(i&2?1:-1)*d/2,h=i&4?29:-10;
      var X=dx*Math.cos(th)-dz*Math.sin(th),Z=dx*Math.sin(th)+dz*Math.cos(th);
      var Y=h*Math.sin(ph)-Z*Math.cos(ph),toward=h*Math.cos(ph)+Z*Math.sin(ph);
      o.r=Math.max(o.r,toward+Math.max(Math.abs(X)/(tx*.91),Math.abs(Y)/(ty*safeY)));
    }
    maxRadius=Math.max(8000,o.r*1.5);
    choosePose(name);
    if(instant||!S.fitted||reduced.matches){S.o=o;moving=null;place();}
    else{
      var a=S.o.th;
      o.th=a+Math.atan2(Math.sin(th-a),Math.cos(th-a));
      moving={start:performance.now(),from:Object.assign({},S.o),to:o};
    }
    needsDraw=true;S.fitted=true;
  }
  function fit(){compose("oblique",true);}
  function zoom(f){manual().r=clamp(S.o.r/f,60,maxRadius);clearHover();}
  function place(){
    var o=S.o,sp=Math.sin(o.ph);
    S.cam.position.set(o.tx+o.r*sp*Math.sin(o.th),o.r*Math.cos(o.ph),o.tz+o.r*sp*Math.cos(o.th));
    S.cam.lookAt(o.tx,0,o.tz);
    S.cam.updateMatrixWorld();
    var far=Math.max(20000,o.r*3);
    if(far!==S.cam.far){S.cam.far=far;S.cam.updateProjectionMatrix();}
    if(S.scene.fog){
      S.scene.fog.near=Math.max(2000,o.r*1.8);
      S.scene.fog.far=Math.max(9500,o.r*3);
    }
  }
  function pd(){ var a = Object.keys(S.ptr).map(function(k){ return S.ptr[k]; }); return Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); }
  function pm(){ var a = Object.keys(S.ptr).map(function(k){ return S.ptr[k]; }); return { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 }; }
  function pick(e){
    var r = S.R.domElement.getBoundingClientRect(), v = new (T().Vector2)(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    var rc = new (T().Raycaster)(); rc.setFromCamera(v, S.cam);
    var hs = rc.intersectObjects(S.root.children, true);
    for (var i = 0; i < hs.length; i++){ var o = hs[i].object, act = null; while (o){ if (!act && o.userData.act) act = o.userData.act; if (o.userData.pid) return { group:o, point:hs[i].point, contact:hs[i].object.userData.contact, pid: o.userData.pid, act: act, board: !!o.userData.board, wire: !!o.userData.wire }; o = o.parent; } }
    return null;
  }
  function panBy(dx, dy, tx0, tz0){
    var s = S.o.r * 2 * Math.tan(17.5 * Math.PI / 180) / Math.max(10, host().clientHeight), th = S.o.th;
    S.o.tx = tx0 - dx * s * Math.cos(th) - dy * s * Math.sin(th);
    S.o.tz = tz0 + dx * s * Math.sin(th) - dy * s * Math.cos(th);
  }
  function release(){
    var g=S.g;
    S.ptr={};S.g=null;
    if(g&&g.type==="press"){delete UI.pressed[g.pid];SIM.dirty=true;}
    if(g&&g.type==="knob"&&partById(g.pid)===g.part){commit();}
    clearHover();
  }
  function clearHover(){
    hover=target=null;if(readout)readout.hidden=true;
    if(X)X.hover=null;
    if(S.R)S.R.domElement.style.cursor="grab";
  }
  function down(e){
    clearHover();
    if(help&&!help.hidden){help.hidden=true;controls.lastChild.setAttribute("aria-expanded","false");}
    if(moving)manual();
    S.ptr[e.pointerId]={x:e.clientX,y:e.clientY};
    try{S.R.domElement.setPointerCapture(e.pointerId);}catch(_){}
    var n=Object.keys(S.ptr).length;
    if(n>2)return;
    if(n===2){
      var prev=S.g;
      if(prev&&prev.type==="press"){delete UI.pressed[prev.pid];SIM.dirty=true;}
      if(prev&&prev.type==="knob")commit();
      S.g={type:"pinch",d0:Math.max(1,pd()),r0:S.o.r,m0:pm(),tx:S.o.tx,tz:S.o.tz};return;
    }
    var h=pick(e),pan=e.button===2||e.shiftKey||e.button===1;
    if(!pan&&h&&h.act==="press"){
      UI.pressed[h.pid]=true;SIM.dirty=true;S.g={type:"press",pid:h.pid};return;
    }
    if(!pan&&h&&h.act==="knob"){
      var p=partById(h.pid);begin();
      S.g={type:"knob",pid:h.pid,part:p,y:e.clientY,v:+p.props.pos};
      UI.sel=h.pid;refreshInspector();updateToolbar();return;
    }
    S.R.domElement.style.cursor="grabbing";
    S.g={type:pan?"pan":"rot",x:e.clientX,y:e.clientY,th:S.o.th,ph:S.o.ph,tx:S.o.tx,tz:S.o.tz,moved:false,hit:h};
  }
  function move(e){
    if(!S.ptr[e.pointerId]){
      if(e.pointerType==="mouse"&&!S.g){hover={clientX:e.clientX,clientY:e.clientY};target=null;}
      return;
    }
    S.ptr[e.pointerId]={x:e.clientX,y:e.clientY};
    var g=S.g;if(!g||g.type==="press")return;
    if(g.type==="knob"){
      if(partById(g.pid)!==g.part)return;
      g.part.props.pos=clamp(Math.round((g.v+(g.y-e.clientY)/120)*100)/100,0,1);
      SIM.dirty=true;
      var range=document.getElementById("f_pos");if(range)range.value=g.part.props.pos;
      return;
    }
    if(g.type==="pinch"){
      if(Object.keys(S.ptr).length<2)return;
      manual().r=clamp(g.r0*g.d0/Math.max(1,pd()),60,maxRadius);
      var m=pm();panBy(m.x-g.m0.x,m.y-g.m0.y,g.tx,g.tz);return;
    }
    var dx=e.clientX-g.x,dy=e.clientY-g.y;
    if(Math.abs(dx)+Math.abs(dy)>4)g.moved=true;
    if(!g.moved)return;
    manual();
    if(g.type==="rot"){S.o.th=g.th-dx*.006;S.o.ph=clamp(g.ph-dy*.006,.0001,1.34);}
    else panBy(dx,dy,g.tx,g.tz);
  }
  function up(e){
    if(!S.ptr[e.pointerId])return;
    delete S.ptr[e.pointerId];
    var g=S.g;if(!g)return;
    release();
    if(g.type!=="rot"||g.moved||e.type!=="pointerup")return;
    var h=g.hit;
    if(h&&h.act){act(h.pid,h.act);return;}
    var chosen=UI.xray&&hitRef(h);
    if(chosen&&window.LabLens?.pin){
      window.LabLens.pin(chosen);needsDraw=true;
      if(e.pointerType!=="mouse"&&window.LabLens.ref?.())showPin(h,e);
      return;
    }
    UI.sel=h&&!h.board?h.pid:null;
    refreshInspector();updateToolbar();
    if(h&&e.pointerType!=="mouse")showPin(h,e);
  }
  function showPin(h,e){
    var p=partById(h.pid),ref=null,a="",b="";
    if(p){
      a=p.label+" · "+TYPES[p.type].name;
      if(UI.xray||p.type==="breadboard"||p.type==="rpi"||p.type==="arduino"){
        ref=hitRef(h);
        if(ref&&NET.info[ref])a=NET.info[ref].name||a;
      }
      if(h.act==="press")b="押している間だけ導通";
      else if(h.act==="knob")b="上下にドラッグ";
      else if(h.act)b="クリックで切り替え";
      else if(p.type==="led"&&SIM.on)b=fmtI((SIM.I||{})[p.id+"|D"]||0);
    }else if(h.wire){a=h.contact&&h.contact.name||"ジャンパー線";ref=h.pid+":0";}
    if(X)X.hover=e.pointerType&&e.pointerType!=="mouse"?null:ref;
    if(ref&&SIM.on){var v=netVolt(ref);if(Number.isFinite(v))b=fmtV(v);}
    readout.textContent=a+(b?"  "+b:"");
    readout.hidden=!a;
    var r=host().getBoundingClientRect();
    readout.style.left=clamp(e.clientX-r.left+13,6,r.width-readout.offsetWidth-6)+"px";
    readout.style.top=clamp(e.clientY-r.top-48,5,r.height-readout.offsetHeight-6)+"px";
    S.R.domElement.style.cursor=h.act==="knob"?"ns-resize":h.act?"pointer":"grab";
  }
  function act(pid, a){
    var p = partById(pid); if (!p) return;
    if (a.indexOf("dsw") === 0){ begin(); var si = +a.slice(3), arr = (p.props.s || [0,0,0,0]).slice(); arr[si] = arr[si] ? 0 : 1; p.props.s = arr; UI.sel = p.id; commit(); }
    else if (a === "toggle"){ begin(); p.props.pos = p.props.pos ? 0 : 1; UI.sel = p.id; commit(); }
  }

  /* ---- 形をつくる道具 ---- */
  function M(c, o){ var m = new (T().MeshStandardMaterial)({ color: c, roughness: 0.62, metalness: 0 }); if (o) Object.keys(o).forEach(function(k){ m[k] = o[k]; }); return m; }
  function add(g, geo, mat, x, y, z){ var m = new (T().Mesh)(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; }
  function boxAt(g, x0, z0, x1, z1, y0, y1, mat){ return add(g, new (T().BoxGeometry)(Math.max(0.1, x1 - x0), Math.max(0.1, y1 - y0), Math.max(0.1, z1 - z0)), mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); }
  function topBox(g, x0, z0, x1, z1, y0, y1, side, tex){ var sm = M(side), tm = tex ? new (T().MeshStandardMaterial)({ map: tex, roughness: 0.7 }) : sm; return boxAt(g, x0, z0, x1, z1, y0, y1, [sm, sm, tm, sm, sm, sm]); }
  function ctex(key, w, h, draw){
    if (S.tex[key]) return S.tex[key];
    var c = document.createElement("canvas"); c.width = Math.max(2, Math.round(w)); c.height = Math.max(2, Math.round(h));
    draw(c.getContext("2d"), c.width, c.height);
    var t = new (T().CanvasTexture)(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = Math.min(light?2:6,S.R.capabilities.getMaxAnisotropy()); S.tex[key] = t; return t;
  }
  var METAL = null;
  function metal(){ return METAL || (METAL = M("#c8c8c2", { metalness: 0.65, roughness: 0.32 })); }
  function legs(g, pins, z0, z1){
    pins.forEach(function(q){ var x = q.x, z = q.y;
      if (z >= z1){ boxAt(g, x - 1.1, z1 - 0.8, x + 1.1, z + 0.5, 2.4, 3.2, metal()); boxAt(g, x - 0.9, z - 0.5, x + 0.9, z + 0.5, 0, 3.2, metal()); }
      else if (z <= z0){ boxAt(g, x - 1.1, z - 0.5, x + 1.1, z0 + 0.8, 2.4, 3.2, metal()); boxAt(g, x - 0.9, z - 0.5, x + 0.9, z + 0.5, 0, 3.2, metal()); }
      else boxAt(g, x - 0.6, z - 0.6, x + 0.6, z + 0.6, 0, 2.2, metal()); });
  }
  function dip(g, p, x0, z0, x1, z1, col, ink, label){
    var k = 8, w = (x1 - x0) * k, h = (z1 - z0) * k;
    var tex = ctex("dip|" + label + "|" + col + "|" + w, w, h, function(c, W, H){
      c.fillStyle = col; c.fillRect(0, 0, W, H);
      c.fillStyle = "rgba(0,0,0,.35)"; c.beginPath(); c.arc(0, H / 2, H * 0.17, -Math.PI / 2, Math.PI / 2); c.fill();
      c.beginPath(); c.arc(H * 0.24, H * 0.78, H * 0.07, 0, 7); c.fill();
      c.fillStyle = ink; c.font = "600 " + Math.round(H * 0.27) + "px " + FONT; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(label, W / 2 + H * 0.08, H / 2);
    });
    topBox(g, x0, z0, x1, z1, 1.6, 6.6, col, tex);

    legs(g, pinsOf(p), z0, z1);
  }
  function tube(g, pts, col, rad, mode){
    var c = new (T().CatmullRomCurve3)(pts, false, mode || "catmullrom", 0.06), len = 0;
    for (var i = 1; i < pts.length; i++) len += pts[i].distanceTo(pts[i - 1]);
    return add(g, new (T().TubeGeometry)(c, clamp(Math.round(len/1.7),24,512), rad || 1.05, 8, false), M(col, { roughness: 0.42 }), 0, 0, 0);
  }
  function V(x, y, h){ return new (T().Vector3)(x, h, y); }

  /* ---- 部品ごとの3Dモデル（座標は2Dと同じ。上方向が高さ） ---- */
  var B3 = {};
  B3.breadboard = function(g, p){
    var L = bbLayout(p.props.size, p.props.lab), b = L.box, k = Math.min(5,Math.floor(S.R.capabilities.maxTextureSize/b[2])), lab = p.props.lab;
    var tex = ctex("bb|" + p.props.size + "|" + lab, b[2] * k, b[3] * k, function(c){
      c.scale(k, k); c.translate(-b[0], -b[1]);
      c.fillStyle = "#ecebe6"; c.fillRect(b[0], b[1], b[2], b[3]);
      c.fillStyle = "#e3e2db"; c.fillRect(b[0], -16, b[2], 36); c.fillRect(b[0], 151, b[2], 36);
      c.fillStyle = "#cfcdc4"; c.fillRect(b[0], 81, b[2], 8);
      c.lineWidth = 1.2; [[-7, "#d4382f"], [17, "#2c62c9"], [154, "#2c62c9"], [178, "#d4382f"]].forEach(function(q){ c.strokeStyle = q[1]; c.beginPath(); c.moveTo(-8, q[0]); c.lineTo(L.w + 8, q[0]); c.stroke(); });
      L.holes.forEach(function(h){
        c.fillStyle="#fefdf8";c.fillRect(h.x-3.05,h.y-2.6,6.1,6.2);
        c.fillStyle="#a8aea9";c.fillRect(h.x-3.05,h.y-3.1,6.1,5.75);
        c.fillStyle="#293136";c.fillRect(h.x-2.15,h.y-2.15,4.3,4.3);
        c.fillStyle="#8b8062";c.fillRect(h.x-1.35,h.y+.95,2.7,.7);
      });
      c.fillStyle = "#555a55"; c.font = "500 5.5px " + FONT; c.textAlign = "center";
      BB_ROWS.forEach(function(r){ if (r[0].length === 2) return; var t = lab === "srh" ? SRH_LBL[r[0]] : r[0]; c.fillText(t, -11, r[1] + 2); c.fillText(t, L.w + 9, r[1] + 2); });
      for (var col = 0; col < L.cols; col++) if (col === 0 || (col + 1) % 5 === 0){ c.fillText(String(col + 1), col * G, 25.5); c.fillText(String(col + 1), col * G, 149.5); }
      c.fillStyle = "#d4382f"; c.fillText("+", -11, 2); c.fillText("+", -11, 172); c.fillStyle = "#2c62c9"; c.fillText("−", -11, 12); c.fillText("−", -11, 162);
    });
    var m = topBox(g, b[0], b[1], b[0] + b[2], b[1] + b[3], -9, 0, "#d5d8d6", tex);
    g.userData.board = true;
  };
  B3.hc00 = function(g, p){ dip(g, p, -5, -27, 65, -3, "#26282b", "#d6d6d2", "74HC00"); };
  B3.mcp3208 = function(g, p){ dip(g, p, -5, -27, 75, -3, "#26282b", "#d6d6d2", "MCP3208"); };
  B3.ne555 = function(g, p){ dip(g, p, -5, -27, 35, -3, "#26282b", "#d6d6d2", "NE555"); };
  B3.rarr = function(g, p){ dip(g, p, -5, -27, 65, -3, "#f1efe8", "#2d2d2a", "899-3-R" + Math.round(p.props.r)); };
  B3.dipsw4 = function(g, p){
    var st = p.props.s || [0,0,0,0], k = 10;
    var tex = ctex("dsw", 42 * k, 26 * k, function(c, W, H){ c.fillStyle = "#202124"; c.fillRect(0, 0, W, H); c.fillStyle = "#e8e8e4"; c.font = "600 " + (3.4 * k) + "px " + FONT; c.textAlign = "center"; for (var i = 0; i < 4; i++) c.fillText(String(i + 1), (i * 10 + 6) * k, 2.9 * k); c.font = "600 " + (2.6 * k) + "px " + FONT; c.textAlign = "left"; c.fillText("ON ↑", 0.8 * k, 25.2 * k); });
    topBox(g, -6, -28, 36, -2, 1.6, 6, "#202124", tex);
    for (var i = 0; i < 4; i++){ var x = i * 10, on = st[i];
      var r = boxAt(g, x - 3, -25, x + 3, -9, 5.9, 6.3, M("#0b0b0c")); r.userData.act = "dsw" + i;
      var kb = boxAt(g, x - 2.6, on ? -24.5 : -16.5, x + 2.6, on ? -17.5 : -9.5, 6, 8.2, M("#f4f4f2", { roughness: 0.4 })); kb.userData.act = "dsw" + i; }
    legs(g, pinsOf(p), -28, -2);
  };
  B3.sipr = function(g, p){
    boxAt(g, -5, -2.2, 45, 2.2, 1.6, 15, M("#1d1e20", { roughness: 0.5 }));
    boxAt(g, -4.6, -2.45, -1.6, 2.45, 2.2, 14.4, M("#f2f2f0"));
    legs(g, pinsOf(p), -2.2, 2.2);
  };
  function seg(g, p, x0, z0, x1, z1, map, dp){
    var col = LED_COLORS[p.props.color] || LED_COLORS.red;
    boxAt(g, x0, z0, x1, z1, 1.6, 9, [M("#2a2b2e"), M("#2a2b2e"), M("#141517", { roughness: 0.35 }), M("#2a2b2e"), M("#2a2b2e"), M("#2a2b2e")]);
    var P = map;
    Object.keys(SEG).forEach(function(k){ var a = P(SEG[k][0]), b = P(SEG[k][1]), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      var mat = M("#333436", { roughness: 0.4 }), m = add(g, new (T().BoxGeometry)(L + 2.6, 0.5, 2.6), mat, (a[0] + b[0]) / 2, 9.1, (a[1] + b[1]) / 2);
      mat.userData.solid=true;m.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]); S.dyn.push({ m: mat, pid: p.id, k: k, glow: col.glow }); });
    var dm = M("#333436", { roughness: 0.4 }); add(g, new (T().CylinderGeometry)(1.8, 1.8, 0.5, 16), dm, dp[0], 9.1, dp[1]); dm.userData.solid=true; S.dyn.push({ m: dm, pid: p.id, k: "dp", glow: col.glow });
    legs(g, pinsOf(p), z0, z1);
  }
  var SK = Math.tan(-8 * Math.PI / 180);
  /* Inspection mode shares the editor's electrical nodes. Only material state
     changes when the opacity slider moves; component geometry stays put. */
  var X;
  function resetInspection(){
    X={built:false, surfaces:new Map(), shells:[], overlays:[], links:[], devices:[], masks:[],
      wires:[], hover:null, trace:null, marker:null, enabled:false, opacity:null, buses:true};
  }
  function rememberShell(g,p){
    X.devices.push({g:g,p:p});
    var board=p.type==="breadboard"||p.type==="rpi"||p.type==="arduino";
    g.traverse(function(obj){
      if(!obj.isMesh||obj.geometry.type==="TubeGeometry"||obj.userData.solid)return;
      var mats=Array.isArray(obj.material)?obj.material:[obj.material];
      var skin=false;
      mats.forEach(function(m){
        // Leads, animated displays and emitters must remain legible.
        if(m===METAL||m.isMeshBasicMaterial||m.userData.solid)return;
        skin=true;
        if(!X.surfaces.has(m))X.surfaces.set(m,{
          transparent:m.transparent,opacity:m.opacity,depthWrite:m.depthWrite,alphaTest:m.alphaTest
        });
      });
      if(skin)X.shells.push({obj:obj,cast:obj.castShadow,order:obj.renderOrder,board:board});
    });
  }
  function overlay(mesh,order){
    mesh.castShadow=false;mesh.receiveShadow=false;
    mesh.renderOrder=order;
    mesh.raycast=function(){};
    X.overlays.push(mesh);
    return mesh;
  }
  function sheet(g,b,height,tex,order){
    var m=new THREE.MeshBasicMaterial({transparent:true,map:tex,depthWrite:false});
    var plane=new THREE.Mesh(new THREE.PlaneGeometry(b[2],b[3]),m);
    plane.position.set(b[0]+b[2]/2,height,b[1]+b[3]/2);
    plane.rotation.x=-Math.PI/2;
    g.add(plane);
    return overlay(plane,order);
  }
  function occupied(p,h){
    var q=NET.info[p.id+":"+h.id];
    var hits=q&&NET.pts.bb[key(q.x,q.y)];
    return hits&&hits.some(function(other){
      return (other.wire||other.part!==p.id&&!other.board)&&
        (!UI.guide||X.visible.has(other.part||other.wire));
    });
  }
  function breadboardLayer(g,p){
    var L=bbLayout(p.props.size,p.props.lab),b=L.box;
    var k=Math.max(1,Math.min(light?3:5,Math.floor(S.R.capabilities.maxTextureSize/b[2])));
    var buses=new Map(),seats=new Set();
    L.holes.forEach(function(h){
      if(!buses.has(h.bus))buses.set(h.bus,{start:h,end:h});
      var row=buses.get(h.bus);row.end=h;
      if(occupied(p,h)){row.used=true;seats.add(h.id);}
    });
    function tint(bus,used){
      if(bus==="TP"||bus==="BP")return "#ec9888";
      if(bus==="TN"||bus==="BN")return "#8db2df";
      return used?"#8cfade":"#88bdb3";
    }
    // One draw for the physical strips, one for all apertures and legends.
    // The rows come directly from bbLayout, including gaps in the power rails.
    var tracks=ctex("strips:"+p.id,b[2]*k,b[3]*k,function(c){
      c.scale(k,k);c.translate(-b[0],-b[1]);c.lineCap="round";
      buses.forEach(function(row,bus){
        c.globalAlpha=row.used?1:.55;
        c.beginPath();c.moveTo(row.start.x,row.start.y);c.lineTo(row.end.x,row.end.y);
        c.lineWidth=5.2;c.strokeStyle="#142d36";c.stroke();
        c.lineWidth=3.9;c.strokeStyle=tint(bus,row.used);c.stroke();
        c.lineWidth=.8;c.strokeStyle="#ffffff66";c.stroke();
      });
    });
    X.links.push(sheet(g,b,.03,tracks,-6));
    var face=ctex("sockets:"+p.id,b[2]*k,b[3]*k,function(c){
      c.scale(k,k);c.translate(-b[0],-b[1]);
      c.strokeStyle="#adddc9";c.lineWidth=1;c.strokeRect(b[0]+.7,b[1]+.7,b[2]-1.4,b[3]-1.4);
      c.fillStyle="#0d2939c0";c.fillRect(-15,81,L.w+30,8);
      L.holes.forEach(function(h){
        var used=seats.has(h.id);
        c.fillStyle=used?"#ffe199":"#122430";
        c.fillRect(h.x-2.35,h.y-2.35,4.7,4.7);
        c.strokeStyle=used?"#fff9dd":tint(h.bus,buses.get(h.bus).used);
        c.lineWidth=used?1:.55;c.strokeRect(h.x-2.6,h.y-2.6,5.2,5.2);
        c.fillStyle=used?"#6a411d":"#49636b";c.fillRect(h.x-1.7,h.y+.9,3.4,.7);
      });
      c.font="bold 5.6px "+FONT;c.textAlign="center";
      c.strokeStyle="#0d2530";c.lineWidth=1.25;c.lineJoin="round";
      function label(str,x,y,color){
        c.fillStyle=color||"#e3fff6";c.strokeText(str,x,y);c.fillText(str,x,y);
      }
      BB_ROWS.forEach(function(r){
        var rail=r[0].length===2;
        var name=rail?(r[0][1]==="P"?"+":"−"):p.props.lab==="srh"?SRH_LBL[r[0]]:r[0];
        var color=rail?tint(r[0]):null;
        label(name,-11,r[1]+2,color);label(name,L.w+9,r[1]+2,color);
      });
      for(var i=0;i<L.cols;i++)if(!i||(i+1)%5===0){
        label(i+1,i*G,25.5);label(i+1,i*G,149.5);
      }
    });
    sheet(g,b,.06,face,-5);
  }
  function headerLayer(g,p){
    var pi=p.type==="rpi",b=pi?[-111,-7,130,205]:[-10,-8,180,200],k=light?3:5;
    var tex=ctex("headers:"+p.id,b[2]*k,b[3]*k,function(c){
      c.scale(k,k);c.translate(-b[0],-b[1]);
      c.font="bold 6.25px "+FONT;
      pinsOf(p).forEach(function(h){
        var active=occupied(p,h);
        var name=pi?PI_PINS[h.id]:h.name.replace(/^D/,"");
        var color=/GND/.test(name)?"#acd0ff":/^([35]V|3\.3V)/.test(name)?"#ffba9d":"#85ffe0";
        c.lineWidth=active?1.4:.6;c.strokeStyle=active?color:"#6f9397";
        c.strokeRect(h.x-3.85,h.y-3.85,7.7,7.7);
        if(!active)return;
        if(pi){
          var x=h.x?-106:-56;
          c.fillStyle="#0c2333";c.fillRect(x,h.y-4.6,46,9.2);
          c.strokeStyle=color;c.lineWidth=.6;c.strokeRect(x,h.y-4.6,46,9.2);
          c.textAlign="center";c.fillStyle=color;c.fillText(name+" · "+h.id,x+23,h.y+2.2,43);
        }else{
          c.save();c.translate(h.x,h.y?171:9);c.rotate(h.y?-Math.PI/2:Math.PI/2);
          c.fillStyle="#0d2530";c.fillRect(0,-4.5,35,9);
          c.fillStyle=color;c.fillText(name,2,2.5,31);c.restore();
        }
      });
    });
    sheet(g,b,pi ? .35 : 1.4,tex,-3);
  }
  function switchLayer(g,p){
    // Fixed pairs and moving contact are separate. The pushbutton state
    // changes without touching the netlist or rebuilding any geometry.
    var tone=new THREE.MeshBasicMaterial({color:0x80f3db,transparent:true,depthWrite:false});
    function strip(x,z,w,h,mat){
      return overlay(boxAt(g,x,z,x+w,z+h,4.1,4.45,mat),4);
    }
    if(p.type==="tact"){
      strip(-.8,0,1.6,30,tone);strip(19.2,0,1.6,30,tone);
      var bridge=strip(0,14.2,20,1.6,tone.clone());
      X.masks.push({pid:p.id,bridge:bridge});
    }else{
      [0,10,20].forEach(function(x){strip(x-.8,-11,1.6,11,tone);});
      strip(p.props.pos?10:0,-11.8,10,1.6,tone);
    }
  }
  function prepareInspection(){
    X.built=true;
    X.visible=new Set(S.root.children.map(function(g){return g.userData.pid;}));
    X.devices.forEach(function(t){
      var g=t.g,p=t.p;
      if(p.type==="breadboard")breadboardLayer(g,p);
      else if(p.type==="rpi"||p.type==="arduino")headerLayer(g,p);
      else if(p.type==="tact"||p.type==="slide")switchLayer(g,p);
      else if(["hc00","rarr","dipsw4","sipr"].includes(p.type))xrayDecal(g,p);
    });
  }
  function markNode(ref){
    var root=ref&&NET&&Object.hasOwn(NET.all.p,ref)?netOf(ref):null;
    var dim=!!(UI.xray&&UI.xrayDim);
    if(root===X.trace && X.dim===dim)return;
    X.dim=dim;
    X.trace=root;needsDraw=true;
    X.wires.forEach(function(d){
      var selected=!!root&&netOf(d.wire)===root;
      if(!!d.focus!==selected){d.focus=selected;d.last=undefined;}
      var faint=dim&&!selected;
      if(d.m.transparent!==faint){
        d.m.transparent=faint;d.m.depthWrite=!faint;
        d.m.opacity=faint ? .18 : 1;d.m.needsUpdate=true;
      }
    });
    if(X.marker)X.marker.visible=false;
    if(!root)return;
    var points=new Map();
    (NET.nets[root]||[]).forEach(function(r){
      var q=NET.info[r];if(!q||!X.visible.has(q.part.id))return;
      var k=key(q.x,q.y);
      var h=q.part.type==="rpi"?7.1:q.part.type==="arduino"?1.6:.65;
      if(!points.has(k)||points.get(k).h<h)points.set(k,{x:q.x,z:q.y,h:h});
    });
    if(!points.size)return;
    if(!X.marker||X.marker.instanceMatrix.count<points.size){
      if(X.marker){S.scene.remove(X.marker);dispose(X.marker);}
      var ring=new THREE.RingGeometry(3.3,4.55,20);ring.rotateX(-Math.PI/2);
      var mat=new THREE.MeshBasicMaterial({color:0xffed67,transparent:true,depthWrite:false});
      X.marker=new THREE.InstancedMesh(ring,mat,Math.max(64,points.size));
      X.marker.frustumCulled=false;X.marker.renderOrder=6;
      S.scene.add(X.marker);
    }
    var matrix=new THREE.Matrix4(),i=0;
    points.forEach(function(q){X.marker.setMatrixAt(i++,matrix.makeTranslation(q.x,q.h,q.z));});
    X.marker.count=i;X.marker.instanceMatrix.needsUpdate=true;X.marker.visible=true;
  }
  function inspection(){
    if(!X)return;
    var on=!!UI.xray;
    if(!on&&!X.enabled)return;
    if(!X.built)prepareInspection();
    var opacity=Number.isFinite(UI.xrayOpacity)?clamp(UI.xrayOpacity,.05,.8):.22;
    var buses=UI.xrayBuses!==false;
    if(X.enabled!==on||X.opacity!==opacity){
      var switched=X.enabled!==on;
      X.surfaces.forEach(function(s,m){
        m.opacity=on?opacity:s.opacity;
        if(switched){
          m.transparent=on||s.transparent;
          m.depthWrite=on?false:s.depthWrite;
          m.alphaTest=on?Math.min(s.alphaTest,opacity*.2):s.alphaTest;
          m.needsUpdate=true;
        }
      });
      if(switched){
        X.shells.forEach(function(s){
          s.obj.castShadow=on?false:s.cast;
          s.obj.renderOrder=on&&s.board?-8:s.order;
        });
        X.overlays.forEach(function(m){m.visible=on;});
        X.links.forEach(function(m){m.visible=on&&buses;});
        S.R.shadowMap.needsUpdate=true;
        if(!on){markNode(null);X.hover=null;}
      }
      X.enabled=on;X.opacity=opacity;needsDraw=true;
    }
    if(!on)return;
    if(X.buses!==buses){
      X.links.forEach(function(m){m.visible=buses;});
      X.buses=buses;needsDraw=true;
    }
    X.masks.forEach(function(mask){
      var down=!!UI.pressed[mask.pid];
      if(mask.down===down)return;
      mask.down=down;needsDraw=true;
      var link=mask.bridge;
      link.rotation.y=down?0:.34;
      link.scale.x=down?1:.79;
      link.position.set(down?10:7.5,4.28,down?15:12.4);
      link.material.color.set(down?"#80f3db":"#ffcd78");
    });
    markNode(window.LabLens?.ref?.()||X.hover);
  }
  function hitRef(h){
    if(!h)return null;
    if(h.contact)return h.contact.ref;
    if(h.wire)return h.pid+":0";
    var p=partById(h.pid);
    if(!p)return null;
    var local=h.group.worldToLocal(h.point.clone()),dist=36,pin=null;
    var pins=p.type==="breadboard"?bbLayout(p.props.size,p.props.lab).holes:pinsOf(p);
    pins.forEach(function(q){
      var d=(q.x-local.x)**2+(q.y-local.z)**2;
      if(d<dist){pin=q;dist=d;}
    });
    return pin?p.id+":"+pin.id:null;
  }

  B3.seg7a = function(g, p){ seg(g, p, -7, -38, 47, 6, function(q){ return [20 + (q[1] - 10), -16 - (q[0] + SK * q[1] - 6.5)]; }, [30.5, -24.5]); };
  B3.seg7 = function(g, p){ seg(g, p, -5, -56, 45, -4, function(q){ return [12 + q[0] + SK * q[1], -42 + q[1]]; }, [34, -21]); };
  B3.psu = function(g, p){
    var k = 6, tex = ctex("psu|" + p.props.v, 72 * k, 70 * k, function(c){ c.scale(k, k); c.fillStyle = "#d9dcd6"; c.fillRect(0, 0, 72, 70); c.fillStyle = "#16241a"; c.fillRect(8, 8, 56, 22); c.fillStyle = "#7dff8a"; c.font = "600 10px " + FONT; c.textAlign = "center"; c.fillText((+p.props.v).toFixed(2) + "V", 36, 23); c.fillStyle = "#555"; c.font = "500 5px " + FONT; c.fillText("−        +", 40, 66); });
    topBox(g, -100, -34, -28, 36, 0, 26, "#cfd2cc", tex);
    add(g, new (T().CylinderGeometry)(5, 5, 8, 20), M("#222"), -82, 30, 18); add(g, new (T().CylinderGeometry)(5, 5, 8, 20), M("#d22"), -56, 30, 18);
    tube(g, [V(-82, 18, 34), V(-60, 6, 30), V(-20, 0, 14), V(0, 0, 4), V(0, 0, 0.3)], "#232323", 1.2, "centripetal");
    tube(g, [V(-56, 18, 34), V(-40, 14, 28), V(-14, 10, 12), V(0, 10, 4), V(0, 10, 0.3)], "#c9302c", 1.2, "centripetal");
  };
  B3.battery = function(g, p){ topBox(g, -86, -26, -22, 36, 0, 16, "#26282a", null); tube(g, [V(-22, -2, 8), V(-10, -2, 6), V(0, 0, 3), V(0, 0, 0.3)], "#c9302c", 1.1, "centripetal"); tube(g, [V(-22, 12, 8), V(-10, 12, 6), V(0, 10, 3), V(0, 10, 0.3)], "#232323", 1.1, "centripetal"); };
  B3.resistor = function(g, p){
    var b = resBands(p.props.r), body = add(g, new (T().CylinderGeometry)(3.6, 3.6, 22, 18), M("#e4cf9b"), 20, 4, 0); body.rotation.z = Math.PI / 2;
    [[13.6, b[0]], [17.6, b[1]], [21.6, b[2]], [27.1, "#c9a227"]].forEach(function(q){ var r = add(g, new (T().CylinderGeometry)(3.75, 3.75, 2.2, 18), M(q[1]), q[0], 4, 0); r.rotation.z = Math.PI / 2; });
    boxAt(g, 0, -0.4, 9, 0.4, 3.6, 4.4, metal()); boxAt(g, 31, -0.4, 40, 0.4, 3.6, 4.4, metal()); boxAt(g, -0.4, -0.4, 0.4, 0.4, 0, 4.4, metal()); boxAt(g, 39.6, -0.4, 40.4, 0.4, 0, 4.4, metal());
  };
  B3.led = function(g, p){
    var c = LED_COLORS[p.props.color] || LED_COLORS.red, mat = M(c.body, { transparent: true, opacity: 0.88, roughness: 0.25 });
    boxAt(g, -0.4, -0.4, 0.4, 0.4, 0, 6, metal()); boxAt(g, 9.6, -0.4, 10.4, 0.4, 0, 6, metal());
    add(g, new (T().CylinderGeometry)(5.8, 5.8, 1.2, 24), mat, 5, 6.6, 0); add(g, new (T().CylinderGeometry)(5, 5, 7, 24), mat, 5, 10.7, 0);
    add(g, new (T().SphereGeometry)(5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat, 5, 14.2, 0);
    var radial=ctex("halo",128,128,function(ctx){
      var g=ctx.createRadialGradient(64,64,0,64,64,64);
      g.addColorStop(0,"rgba(255,255,255,.95)");g.addColorStop(.22,"rgba(255,255,255,.64)");g.addColorStop(.53,"rgba(255,255,255,.20)");g.addColorStop(1,"rgba(255,255,255,0)");
      ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
    });
    var halo=new THREE.Sprite(new THREE.SpriteMaterial({map:radial,color:c.glow,opacity:0,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
    halo.position.set(5,16,0);halo.scale.set(42,42,1);halo.raycast=function(){};g.add(halo);
    var core=new THREE.MeshBasicMaterial({color:c.body,transparent:true,opacity:0,depthWrite:false});
    var lit=add(g,new THREE.SphereGeometry(2.7,12,8),core,5,16.8,0);
    lit.castShadow=false;
    S.dyn.push({m:mat,pid:p.id,led:true,glow:c.glow,base:c.body,halo:halo,core:core});
  };
  // Model board features in the same local 10-unit pitch used by the simulator.
  function repeatBoxes(g,boxes,mat){
    var set=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),mat,boxes.length),matrix=new THREE.Matrix4();
    boxes.forEach(function(v,i){matrix.makeScale(v[3],v[4],v[5]);matrix.setPosition(v[0],v[1],v[2]);set.setMatrixAt(i,matrix);});
    set.receiveShadow=true;set.castShadow=true;set.frustumCulled=false;g.add(set);return set;
  }
  function cylinder(g,x,z,y,r,h,material){
    return add(g,new THREE.CylinderGeometry(r,r,h,24),material,x,y,z);
  }
  function pcb(g,p){
    var pi=p.type==="rpi",b=boxOf(p),k=light?3:5;
    var face=ctex("board-"+p.type,b[2]*k,b[3]*k,function(c){
      c.scale(k,k);c.translate(-b[0],-b[1]);
      c.fillStyle=pi?"#087752":"#176d94";c.fillRect(...b);
      c.beginPath();
      for(var i=0;i<20;i++){
        var x=pi?-4:i*7+15,y=pi?i*10:172;
        c.moveTo(x,y);
        if(pi){c.lineTo(-22-i*.64,y);c.lineTo(-44-i*.64,y+(i>9?-22:22));c.lineTo(-75,y+(i>9?-22:22));}
        else{c.lineTo(x,161);c.lineTo(x+12,149);c.lineTo(x+12,132);}
      }
      c.lineWidth=.8;c.strokeStyle="#ffffff33";c.stroke();
      c.strokeStyle="#001a1530";c.lineWidth=.7;
      for(var j=0;j<12;j++){
        c.beginPath();c.moveTo(pi?-180:-22,20+j*4);c.lineTo(pi?-140:12,20+j*4);c.lineTo(pi?-103:29,57+j*4);c.stroke();
      }
      c.fillStyle="#e2f5e8";c.font="bold 10px "+FONT;
      c.fillText(pi?"Raspberry Pi":"Arduino Uno",pi?-150:25,pi?-30:51);
      c.font="500 6px "+FONT;c.fillText(pi?"40-pin GPIO":"POWER",pi?-150:26,pi?-19:62);
      c.font="bold 5.6px "+FONT;
      if(pi){
        c.textAlign="right";c.fillText("1",-9,2);c.fillText("39",-9,192);
        c.fillText("2",15,-10);c.fillText("40",15,205);
      }else{
        c.textAlign="center";pinsOf(p).forEach(function(q){c.fillText(q.name.replace(/^D/,""),q.x,q.y?168:16);});
      }
    });
    topBox(g,b[0],b[1],b[0]+b[2],b[1]+b[3],-8.7,-5,pi?"#125941":"#165574",face);
    var gold=M("#d8aa4f",{metalness:.24,roughness:.33}),black=M("#1e282c"),silver=M("#b4c7ca",{metalness:.27,roughness:.35});
    var holes=pi?[[-182,-54],[10,-54],[-182,226],[10,226]]:[[-55,1],[186,0],[186,179],[-49,181]];
    holes.forEach(function(pt){
      cylinder(g,pt[0],pt[1],-4.7,7,.8,gold);
      cylinder(g,pt[0],pt[1],-4.2,4,.4,black);
    });
    var caps=[],pads=[],chips=[];
    for(var i=0;i<36;i++){
      var col=i%6,row=Math.floor(i/6);
      var x=pi?(col<3?-175+col*10:-105+(col-3)*12):-20+col*15;
      var z=pi?(col<3?47+row*8:135+row*10):80+row*4;
      pads.push([x,-4.25,z,6,1.5,2.4]);
      (i%3?caps:chips).push([x,-3.9,z,3.6,1.9,2.55]);
    }
    repeatBoxes(g,pads,silver);repeatBoxes(g,caps,M("#d1c397"));repeatBoxes(g,chips,black);
    if(pi){
      boxAt(g,-6,-6,16,196,-5,0,black);
      repeatBoxes(g,pinsOf(p).map(function(q){return [q.x,3.25,q.y,2,7,2];}),M("#eebf52",{metalness:.24,roughness:.33})).userData.solid=true;
      boxAt(g,-122,40,-58,104,-5,-.5,black);
      boxAt(g,-116,46,-64,98,-.5,1.5,silver);
      boxAt(g,-142,130,-102,160,-5,-1.5,black);
      boxAt(g,-167,135,-151,163,-5,-2,black);
      var smd=[];
      for(var n=0;n<12;n++){
        smd.push([-106+3*n,-4,36,1.3,1.4,6],[-106+3*n,-4,108,1.3,1.4,6]);
      }
      repeatBoxes(g,smd,silver);
      [[-190,58],[-118,50],[-56,50]].forEach(function(q,i){
        var x=q[0],w=q[1];
        boxAt(g,x,235,x+w,277,-4.9,19,silver);
        boxAt(g,x+4,277,x+w-4,277.5,-1,15,black);
        boxAt(g,x+8,277.5,x+w-8,278,6,10,M(i===1?"#165db6":"#394754"));
        boxAt(g,x+8,243,x+w-8,251,19,19.5,M("#849599"));
      });
      [-20,30,90].forEach(function(z,i){
        var d=i===2?22:34;
        boxAt(g,-205,z,-185,z+d,-5,5,silver);
        boxAt(g,-206,z+3,-205,z+d-3,-3,3,black);
      });
    }else{
      [[-5,-6,75,6],[85,-6,165,6],[15,174,85,186],[95,174,155,186]].forEach(function(q){boxAt(g,...q,-5,1,black);});
      repeatBoxes(g,pinsOf(p).map(function(q){return [q.x,1.1,q.y,4,.3,4];}),M("#05090d")).userData.solid=true;
      boxAt(g,-82,22,-34,66,-5,18,silver);
      boxAt(g,-83,26,-82,62,-1,15,black);
      boxAt(g,-80,130,-42,170,-5,18,black);
      boxAt(g,50,110,170,138,-5,4,black);
      var legs=[];
      for(var m=0;m<14;m++)legs.push([55+m*8.4,-3,108,3,2,6],[55+m*8.4,-3,140,3,2,6]);
      repeatBoxes(g,legs,silver);
    }
  }
  B3.rpi=B3.arduino=pcb;
  B3.tact=function(g,p){
    legs(g,pinsOf(p),3,27);
    boxAt(g,-3,3,23,27,1.5,9,M("#242f39"));
    boxAt(g,-2.2,4,22.2,26,9,10,M("#aebbc1",{metalness:.27,roughness:.4}));
    [[2,8],[2,22],[18,8],[18,22]].forEach(function(q){cylinder(g,q[0],q[1],10.2,1.6,.8,M("#28333e"));});
    cylinder(g,10,15,10.1,8.8,1.2,M("#171e22"));
    var cap=cylinder(g,10,15,14,7.2,8,M("#263039",{roughness:.38}));
    var top=cylinder(g,10,15,18,6.1,.5,M("#454f56",{roughness:.41}));
    g.userData.act="press";
    S.dyn.push({pid:p.id,pressed:[cap,top]});
  };
  B3.slide=function(g,p){
    legs(g,pinsOf(p),-16,-6);
    boxAt(g,-6,-16,26,-6,1.5,7,M("#202a33"));
    boxAt(g,-4,-14,24,-8,7,7.4,M("#080f13"));
    var x=p.props.pos?15.5:4.5;
    boxAt(g,x-5,-17,x+5,-5,7.3,14,M("#e4ebdf"));
    for(var i=-1;i<=1;i++)boxAt(g,x-4,-11+i*3,x+4,-10+i*3,14,14.8,M("#94aaac"));
    g.userData.act="toggle";
  };
  B3.pot=function(g,p){
    legs(g,pinsOf(p),-30,-5);
    boxAt(g,-6,-30,26,-5,1.4,12,M("#2266bc"));
    var top=new THREE.Group();g.add(top);top.position.set(10,12,-17.5);
    cylinder(top,0,0,3.5,10,7,M("#e7e3d9"));
    boxAt(top,-1,-9,1,1,7,7.35,M("#162736"));
    top.userData.act="knob";
    S.dyn.push({pid:p.id,knob:top});
  };
  B3.motor=function(g,p){
    [[0,4,"#cb3636"],[20,16,"#202324"]].forEach(function(q){
      tube(g,[V(q[0],0,.15),V(q[0],-4,4),V(q[1],-16,7)],q[2],1.15);
    });
    boxAt(g,-12,-50,32,-16,0,13,M("#a8b8bb",{roughness:.3,metalness:.24}));
    cylinder(g,10,-33,14,10,3,M("#dae3da"));
    var rot=boxAt(g,8.7,-41,11.3,-25,15.5,16.3,M("#ab2920"));
    S.dyn.push({pid:p.id,motor:rot});
  };
  B3.servo=function(g,p){
    ["#844c2a","#c9302c","#eb9019"].forEach(function(col,i){
      tube(g,[V(i*10,0,.1),V(i*10,-8,3),V(6+4*i,-34,8)],col,1.05);
    });
    boxAt(g,-28,-80,48,-34,0,22,M("#2662bb"));
    boxAt(g,-34,-62,54,-54,9,13,M("#2156a1"));
    cylinder(g,0,-66,24,10,6,M("#eeeee8"));
    var horn=new THREE.Group();horn.position.set(0,27,-66);g.add(horn);
    boxAt(horn,-3,-24,3,0,0,2,M("#f1f0e7"));
    cylinder(horn,0,0,1,5,2.4,M("#dce3d9"));
    S.dyn.push({pid:p.id,servo:horn});
  };
  B3.lcd0802=function(g,p){
    legs(g,pinsOf(p),4,46);
    boxAt(g,-8,4,58,46,2,5,M("#146042"));
    boxAt(g,-5,7,55,37,5,10,M("#2b3335"));
    var tex=ctex("lcd:"+p.id,540,240,function(){});
    var mesh=add(g,new THREE.PlaneGeometry(54,24),new THREE.MeshBasicMaterial({map:tex}),25,10.1,22);
    mesh.rotation.x=-Math.PI/2;mesh.castShadow=false;
    S.dyn.push({pid:p.id,screen:tex});
  };
  function updateLCD(d,I){
    var p=partById(d.pid),st=lcdState(d.pid),on=SIM.on&&i2cPowered(p);
    var lit=on&&(I[d.pid+"|BL"]||0)>.0005;
    var opacity=on&&st.disp?clamp((st.contrast-8)/24,.12,1):0;
    var string="";
    for(var i=0;i<16;i++)string+=(opacity&&lcdChar(st.dd[i<8?i:0x40+i-8]))||" ";
    var key=string+"|"+opacity+"|"+lit+"|"+on;
    if(d.last===key)return;d.last=key;
    var c=d.screen.image.getContext("2d");
    c.fillStyle=lit?"#bfeb5b":on?"#a7bf4a":"#8c9957";c.fillRect(0,0,540,240);
    c.fillStyle="#1c2410";c.font="bold 82px monospace";c.textAlign="center";c.textBaseline="middle";
    for(var i=0;i<16;i++){
      var x=38+(i%8)*66,y=i<8?62:176;
      c.globalAlpha=.07;c.fillRect(x-28,y-45,56,90);
      c.globalAlpha=opacity;c.fillText(string[i],x,y);
    }
    c.globalAlpha=1;d.screen.needsUpdate=true;needsDraw=true;
  }
  var CSS3 = ".lead{stroke:#a3a8ad;stroke-width:1.5;fill:none;stroke-linecap:round}.wired{stroke:#c9302c;stroke-width:2.2;fill:none;stroke-linecap:round}.wireb{stroke:#232323;stroke-width:2.2;fill:none;stroke-linecap:round}.wirebrn{stroke:#7a4a24;stroke-width:2.2;fill:none}.wireorg{stroke:#ef8a1a;stroke-width:2.2;fill:none}.pcbtxt{font:600 9px monospace;fill:#eaf3ec}.pcbtxt.sm{font-size:6.5px}.pcbtxt.xs{font-size:5.5px}";
  function decal(g, p){
    var t = TYPES[p.type], b = boxOf(p), k = 6, key = "dec|" + p.type + "|" + JSON.stringify(p.props) + "|" + !!UI.pressed[p.id];
    var mat = new (T().MeshStandardMaterial)({ transparent: true, roughness: 0.6, alphaTest: 0.05 });
    var tex = S.tex[key];
    if (!tex){
      var c = document.createElement("canvas"); c.width = Math.round(b[2] * k); c.height = Math.round(b[3] * k);
      tex = S.tex[key] = new (T().CanvasTexture)(c);
      var defs = ($("#cv defs") || {}).innerHTML || "";
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + b.join(" ") + '" width="' + c.width + '" height="' + c.height + '"><defs>' + defs + '</defs><style>' + CSS3 + '</style>' + t.bb(p, !!UI.pressed[p.id]) + '</svg>';
      var img = new Image(); img.onload = function(){ c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); tex.encoding = THREE.sRGBEncoding; tex.needsUpdate = true; needsDraw=true;S.R.shadowMap.needsUpdate=true; };
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    }
    mat.map = tex;
    var pl = add(g, new (T().PlaneGeometry)(b[2], b[3]), mat, b[0] + b[2] / 2, 3, b[1] + b[3] / 2); pl.rotation.x = -Math.PI / 2;
    if (p.type === "tact") pl.userData.act = "press"; if (p.type === "slide") pl.userData.act = "toggle";
  }
  function xrayDecal(g, p){
    if (!XRAY[p.type]) return;
    var b=boxOf(p),k=light?8:12,markup=XRAY[p.type](p);
    var cacheKey="xr:"+p.type+":"+markup;
    var tex=S.tex[cacheKey];
    if(!tex){
      var c=document.createElement("canvas");c.width=b[2]*k;c.height=b[3]*k;
      tex=S.tex[cacheKey]=new THREE.CanvasTexture(c);tex.encoding=THREE.sRGBEncoding;
      var style="path,line{fill:none;stroke:#8fffdf;stroke-width:1.2;stroke-linecap:round}.xg{fill:#0c2b38;stroke:#8fffdf;stroke-width:1}.xres{fill:#ffdfa4;stroke:#4d341e;stroke-width:.7}text{font:600 3.6px monospace;fill:white;stroke:#193946;paint-order:stroke;stroke-width:.8}";
      var svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+b.join(" ")+'" width="'+c.width+'" height="'+c.height+'"><style>'+style+'</style>'+markup+'</svg>';
      var img=new Image();
      img.onload=function(){
        if(S.tex[cacheKey]!==tex)return;
        var ctx=c.getContext("2d");ctx.shadowColor="#021f2a";ctx.shadowBlur=k;
        ctx.drawImage(img,0,0,c.width,c.height);tex.needsUpdate=true;needsDraw=true;
      };
      img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg);
    }
    sheet(g,b,p.type==="sipr"?6:4.5,tex,4);

  }
  function wireEnd(g,q){
    var entries=NET&&NET.pts.bb[key(q[0],q[1])];
    var connector=entries&&entries.find(function(c){
      var p=c.part&&partById(c.part);return p&&(p.type==="rpi"||p.type==="arduino");
    });
    if(!connector)return 0;
    var pin=partById(connector.part),t=pin.type==="rpi"?10:5;
    var pad=boxAt(g,q[0]-2.8,q[1]-2.8,q[0]+2.8,q[1]+2.8,0,t,M("#20292d"));
    pad.userData.contact={ref:connector.ref,name:NET.info[connector.ref].name};
    return t;
  }
  function wire(w){
    var P = w.pts, a = P[0], z = P[P.length - 1], len = 0;
    for (var i = 1; i < P.length; i++) len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    var g = new (T().Group)(); g.userData = { pid: w.id, wire: true };
    var t=Math.max(wireEnd(g,a),wireEnd(g,z));
    var n = parseInt(String(w.id).replace(/\D/g, ""), 10) || 0, m;
    if (P.length === 2){
      var hh = Math.max(t? t*1.9 : 0,clamp(2.5 + len * .1, 3.2, 20)), mx = (a[0] + z[0]) / 2, my = (a[1] + z[1]) / 2;
      m = tube(g, [V(a[0], a[1], 0.2), V(a[0], a[1], hh * 0.6), V(mx, my, hh), V(z[0], z[1], hh * 0.6), V(z[0], z[1], 0.2)], w.color, 1.37, "centripetal");
    } else {
      var h2 = (t ? t+5 : 6) + (n % 4) * 1.8, pts = [V(a[0], a[1], 0.2)];
      P.forEach(function(q){ pts.push(V(q[0], q[1], h2)); }); pts.push(V(z[0], z[1], 0.2));
      m = tube(g, pts, w.color, 1.37);
    }
    if (m && m.material) S.dyn.push({ wire: w.id + ":0", m: m.material, base: w.color });
    S.root.add(g);
  }
  function dispose(o){
    o.traverse(function(x){
      if(x.isInstancedMesh)x.dispose();
      if(x.geometry)x.geometry.dispose();
      if(x.material)(Array.isArray(x.material)?x.material:[x.material]).forEach(function(mm){
        if(mm!==METAL)mm.dispose();
      });
    });
  }
  function sync(){
    if(!S.ready)return;
    var GD=guideState();
    var key=JSON.stringify([DOC.parts,DOC.wires.filter(function(w){return w.view==="bb";}),GD?[GD.i,GD.n]:0]);
    var first=currentDoc!==DOC;
    currentDoc=DOC;lastGuide=UI.guide?UI.guide.i:-1;
    if(key===S.key){if(first)fit();inspection();return;}
    S.key=key;needsDraw=true;clearHover();
    while(S.root.children.length){var c=S.root.children[0];S.root.remove(c);dispose(c);}
    if(X&&X.marker){S.scene.remove(X.marker);dispose(X.marker);}
    resetInspection();
    S.dyn=[];
    var kept=new Set([floor.material.map]);
    function attach(g,id){
      g.traverse(function(x){
        if(!x.material)return;
        (Array.isArray(x.material)?x.material:[x.material]).forEach(function(mm){
          if(mm.map)kept.add(mm.map);
          if(GD&&GD.cur===id&&mm!==METAL&&mm.emissive){
            mm.emissive.set("#ffab00");mm.emissiveIntensity=.45;
          }
        });
      });
    }
    DOC.parts.forEach(function(p){
      if(GD&&!TYPES[p.type].isBoard&&!GD.vis[p.id])return;
      var g=new THREE.Group();g.userData.pid=p.id;
      try{(B3[p.type]||decal)(g,p);}catch(err){console.error(err);}
      rememberShell(g,p);
      g.position.set(p.x,0,p.y);g.rotation.y=-(p.r||0)*Math.PI/2;
      S.root.add(g);attach(g,p.id);
    });
    DOC.wires.forEach(function(w){
      if(w.view==="bb"&&w.pts.length>=2&&(!GD||GD.vis[w.id])){
        wire(w);attach(S.root.children[S.root.children.length-1],w.id);
      }
    });
    Object.keys(S.tex).forEach(function(k){
      if(!kept.has(S.tex[k])&&k.indexOf("mat")!==0){S.tex[k].dispose();delete S.tex[k];}
    });
    X.wires=S.dyn.filter(function(d){return !!d.wire;});
    inspection();
    lastSelection=null;
    if(selectFrame){S.scene.remove(selectFrame);dispose(selectFrame);selectFrame=null;}
    frameLight();
    if(first)fit();
  }
  function selection(){
    if(UI.sel===lastSelection)return;
    lastSelection=UI.sel;needsDraw=true;
    if(selectFrame){S.scene.remove(selectFrame);dispose(selectFrame);selectFrame=null;}
    if(!UI.sel)return;
    var g=S.root.children.find(function(c){return c.userData.pid===UI.sel;});
    if(!g)return;
    var b=new THREE.Box3().setFromObject(g);
    if(b.isEmpty())return;
    var min=b.min,max=b.max,pts=[],y=max.y+2;
    var w=Math.min(9,(max.x-min.x)*.2+1),h=Math.min(9,(max.z-min.z)*.2+1);
    for(var i=0;i<4;i++){
      var x=(i&1)?max.x+3:min.x-3,z=(i&2)?max.z+3:min.z-3;
      pts.push(V(x,z,y),V(x+(i&1?-w:w),z,y),V(x,z,y),V(x,z+(i&2?-h:h),y));
    }
    selectFrame=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0x008485,depthTest:false}));
    selectFrame.renderOrder=10;S.scene.add(selectFrame);
  }
  function tick(){
    if(!S.ready||UI.view!=="3d"||document.hidden||blocked)return;
    var now=performance.now();
    if(now-lastFrame<(light?30:16))return;
    lastFrame=now;
    if(currentDoc!==DOC||lastGuide!==(UI.guide?UI.guide.i:-1))sync();
    if(hover&&!moving&&now-lastHover>100){
      lastHover=now;
      if(!target)target=pick(hover);
      if(target)showPin(target,hover);else clearHover();
    }
    inspection();
    selection();
    if(moving){
      var u=clamp((now-moving.start)/390,0,1),s=u*u*(3-2*u);
      Object.keys(S.o).forEach(function(k){S.o[k]=moving.from[k]+(moving.to[k]-moving.from[k])*s;});
      if(u>=1)moving=null;needsDraw=true;
    }
    var I=SIM.on?(SIM.I||{}):{};
    S.dyn.forEach(function(d){
      if(d.screen){updateLCD(d,I);return;}
      var v;
      if(d.wire){
        var voltage=UI.sig&&SIM.on?netVolt(d.wire):null;
        v=!UI.sig?-1:voltage!==null&&voltage>2.5?1:0;
      }else if(d.pressed)v=UI.pressed[d.pid]?1:0;
      else if(d.knob)v=partById(d.pid).props.pos;
      else if(d.motor)v=reduced.matches?0:Math.round(_motorAng[d.pid]||0);
      else if(d.servo)v=Math.round(_hornAng[d.pid+"_c"]||0);
      else{
        var a=I[d.pid+"|"+(d.led?"D":d.k)]||0;
        v=Math.round(100*Math.sqrt(clamp(a/(d.led? .012:.01),0,1)))/100;
      }
      if(v===d.last)return;
      d.last=v;needsDraw=true;
      if(d.wire){
        d.m.color.set(v<0?d.base:v?"#ff8a1f":"#78848a");
        d.m.emissive.set(v>0?"#ff710a":"#000000");d.m.emissiveIntensity=v>0? .31:0;
        if(d.focus){d.m.color.set("#ffec6d");d.m.emissive.set("#ffca32");d.m.emissiveIntensity=.72;}
      }else if(d.pressed){
        d.pressed[0].position.y=14-v*3;
        d.pressed[1].position.y=18-v*3;
        d.pressed[1].material.color.set(v?"#35b8a8":"#454f56");
        S.R.shadowMap.needsUpdate=true;
      }else if(d.knob)d.knob.rotation.y=(135-270*v)*Math.PI/180;
      else if(d.motor||d.servo)(d.motor||d.servo).rotation.y=-v*Math.PI/180;
      else if(d.led){
        d.m.emissive.set(d.glow);d.m.emissiveIntensity=v*1.65;
        d.halo.visible=v>.01;d.halo.material.opacity=.74*v;
        d.core.color.set(v>.06?"#fff9da":d.base);d.core.opacity=v;
      }else{
        var on=v>.05;d.m.color.set(on?d.glow:"#333436");
        d.m.emissive.set(on?d.glow:"#000000");d.m.emissiveIntensity=on? .5+.8*v:0;
      }
    });
    if(!needsDraw)return;
    place();S.R.render(S.scene,S.cam);needsDraw=false;
  }
  return {show:show,tick:tick,fit:fit,zoom:zoom,resize:resize,sync:sync};
})();
