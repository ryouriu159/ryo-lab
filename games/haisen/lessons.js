/* Interactive practice. The panel runs against the same netlist as the workbench. */
(function () {
  'use strict';
  const css = `
  #hlMenu,#hlLesson{
    --hl-main:#09635b;--hl-fg:#fff;--hl-ok:#09645c;--hl-soft:#e4f3ef;
    --hl-border:var(--line,#cfdad9);color:var(--ink,#163536);background:var(--panel,#fff);
    font-family:var(--font-ui,system-ui);font-size:13px;line-height:1.55;
    overscroll-behavior:contain;box-sizing:border-box;text-align:left
  }
  :root[data-theme=dark] :is(#hlMenu,#hlLesson){--hl-main:#88ebd3;--hl-fg:#103d35;--hl-ok:#98ebd5;--hl-soft:#184940}
  @media(prefers-color-scheme:dark){
    :root:not([data-theme=light]) :is(#hlMenu,#hlLesson){--hl-main:#88ebd3;--hl-fg:#103d35;--hl-ok:#98ebd5;--hl-soft:#184940}
  }
  :is(#hlMenu,#hlLesson) :is(button,input){font:inherit;touch-action:manipulation;color:inherit}
  :is(#hlMenu,#hlLesson) button{border-radius:7px;padding:6px 10px;line-height:1.35;font-weight:600;border:1px solid var(--hl-border);background:var(--panel);cursor:pointer;min-height:34px}
  :is(#hlMenu,#hlLesson) button:hover{background:var(--hl-soft);color:var(--hl-ok);border-color:var(--hl-ok)}
  :is(#hlMenu,#hlLesson) :focus-visible{outline:3px solid var(--hl-ok);outline-offset:2px}
  :is(#hlMenu,#hlLesson) .hlPlain{background:none;border:1px solid transparent;font-size:12px;color:var(--ink-2);padding-inline:6px}
  :is(#hlMenu,#hlLesson) :is(.hlMain,[aria-pressed=true]){background:var(--hl-main);color:var(--hl-fg);border:1px solid var(--hl-main)}
  :is(#hlMenu,#hlLesson) .hlMain:hover{filter:brightness(1.1)}
  :is(#hlMenu,#hlLesson) [hidden]{display:none!important}
  :is(#hlMenu,#hlLesson) .hlRow{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
  :is(#hlMenu,#hlLesson) .hlTag{color:var(--hl-ok);font:600 11px/1.4 var(--font-mono,monospace);letter-spacing:.06em}
  :is(#hlMenu,#hlLesson) .hlPush{margin-left:auto}
  #hlMenu{width:min(526px,94vw);margin:auto;max-height:90dvh;overflow:auto;padding:22px 24px 18px;border:1px solid var(--hl-border);border-radius:14px;box-shadow:0 24px 90px #0b202a33}
  #hlMenu::backdrop{background:#081b23a1;backdrop-filter:blur(3px)}
  #hlMenu h2{font-size:21px;margin:0 8px 0 0;letter-spacing:.02em}
  #hlMenu p{font-size:12px;line-height:1.7;color:var(--ink-2);margin:6px 0}
  #hlMenu progress{appearance:none;height:5px;background:var(--panel-2);width:100%;border:0;border-radius:5px;display:block;margin:14px 0 18px;accent-color:var(--hl-main)}
  #hlMenu progress::-webkit-progress-bar{background:var(--panel-2);border-radius:5px}
  #hlMenu progress::-webkit-progress-value{background:var(--hl-main);border-radius:5px}
  #hlMenu .hlOpt{margin-bottom:9px;text-align:left;display:grid;gap:1px 12px;align-items:center;grid-template-columns:32px minmax(0,1fr) auto;width:100%;padding:12px;border-radius:9px}
  #hlMenu .hlOpt .hlTag{display:grid;place-items:center;min-height:32px;border-radius:50%;background:var(--hl-soft);grid-row:span 2}
  #hlMenu .hlOpt b{font-size:15px}
  #hlMenu .hlOpt small{font-size:12px;font-weight:400;color:var(--ink-2);grid-column:2}
  #hlMenu .hlOpt em{grid-row:1/3;grid-column:3;font-size:12px;font-style:normal;color:var(--hl-ok)}
  #hlMenu .hlOpt:first-of-type{border-color:var(--hl-ok)}
  #hlLesson{position:absolute;inset:auto 0 0;z-index:9;max-height:49%;overflow:auto;border-top:1px solid var(--hl-border);box-shadow:0 -5px 15px #0a333307;padding:8px clamp(10px,1.4vw,18px) 11px;container-type:inline-size}
  #hlLesson[hidden]{display:none!important}
  #hlLesson .hlRule{display:flex;height:3px;gap:4px;margin:2px 0 9px}
  #hlLesson .hlRule i{background:var(--hl-border);flex:1}
  #hlLesson .hlRule [data-complete=true]{background:var(--hl-main)}
  #hlLesson .hlRule [data-current=true]{background:var(--hl-main);opacity:.55}
  #hlLesson .hlHead{flex-wrap:nowrap;gap:4px}
  #hlLesson .hlHead strong{font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #hlLesson .hlHead button{flex-shrink:0}
  #hlLesson .hlHead .hlTag{white-space:nowrap;margin-right:4px}
  #hlLesson #hlGoal{font-weight:600;margin:0}
  #hlLesson #hlValue{font:600 14px/1.5 var(--font-mono,monospace);font-variant-numeric:tabular-nums;color:var(--hl-ok);padding:3px 8px;background:var(--hl-soft);border-radius:5px;white-space:nowrap}
  #hlLesson .hlControls{margin-top:9px}
  #hlLesson .hlRange{display:flex;align-items:center;gap:10px;flex:1 1 155px;max-width:400px}
  #hlLesson .hlRange input{flex:1;min-width:72px;width:100%;height:30px;accent-color:var(--hl-main)}
  #hlLesson .hlRange span{min-width:38px;font-variant-numeric:tabular-nums;text-align:right}
  #hlLesson #hlHintText{padding:7px 10px;margin-top:7px;border-radius:5px;background:var(--hl-soft);font-size:12px}
  #hlLesson #hlSuccess{color:var(--hl-ok);font-weight:700;margin:4px 0}
  #hlLesson .hlSmall{color:var(--ink-2);font-size:12px;margin-top:4px}
  #hlLesson .hlSmall:empty{display:none}
  #hlLesson .hlFooter{display:flex;gap:2px;margin-left:auto}
  #hlLesson .hlTitle{font-size:12px}
  #hlLesson .hlDigit{width:23px;height:32px;color:var(--hl-border)}
  #hlLesson .hlDigit .lit{color:#e84a3c}
  .hlActive #cv{height:calc(100% - var(--hl-offset,0px))!important}
  .hlActive #v3d{bottom:var(--hl-offset,0px)}
  .hlActive :is(.zoom,#guide,#warnings,#envwin){bottom:calc(12px + var(--hl-offset,0px))!important}
  .hlActive #hlMarker{pointer-events:none}
  .hlActive #hlMarker :is(rect,circle){stroke:#00a78c;vector-effect:non-scaling-stroke;stroke-width:2.4;fill:none;filter:drop-shadow(0 0 1px white)}
  @media(max-width:480px){
    #hlMenu{padding:15px}
    #hlMenu .hlOpt{padding:10px;gap:3px 8px}
    #hlMenu .hlOpt b{font-size:14px}
    #hlLesson button{min-height:38px}
  }
  @container(max-width:405px){
    #hlLesson .hlHead strong{font-size:13px}
    #hlLesson .hlHead button{padding-inline:3px}
    #hlLesson .hlHead .hlTag{font-size:10px}
    #hlLesson .hlControls .hlFooter{margin-left:0}
  }
  `;

  const lessons = [
    {
      key:'press', sample:'led', title:'LEDを点ける', note:'スイッチと電流の関係', time:'30秒',
      goals:['スイッチを押してLEDを点灯させよう。','スイッチを離して電流を確かめよう。'],
      hints:['基板の丸いボタンを少し長押ししてみよう。下のボタンからも操作できます。','「スイッチを押す」で電流が増えたら「離す」。どちらも実際にスイッチの接点が切り替わります。'],
      why:'押している間だけ回路がつながり、離すと電流が止まりました。'
    },
    {
      key:'wire', sample:'led', title:'配線を直す', note:'抜けたジャンパー線を1本追加', time:'1分',
      goals:['LEDの短い足とスイッチの左側を結ぼう。'],
      hints:['ブレッドボード上側は同じ番号の a〜e がつながっています。LEDの短い足は e10、スイッチの左側は e14 です。','a10 から a14 へドラッグ。下の候補を押しても、基板に新しい線を引けます。'],
      why:'10列目と14列目がつながり、LEDからスイッチまで電流が流れました。'
    },
    {
      key:'current', sample:'led', title:'電流を調整する', note:'抵抗を換えて明るさを調整', time:'1分',
      goals:['抵抗を選び、LEDの電流を 1.5〜2.0 mA にしよう。'],
      hints:['同じ電池とLEDなら、抵抗が大きいほど電流は小さくなります。','330 Ω で多く、1 kΩ で少ない場合は、その間の 470 Ω を試そう。'],
      why:'最初の 220 Ω より大きな抵抗を入れると、流れる電流が小さくなります。'
    },
    {
      key:'divider', sample:'ex5', title:'電圧を合わせる', note:'可変抵抗でADCの入力を調整', time:'1分',
      goals:['つまみを動かして CH0 を 0.75〜0.90 V にしよう。'],
      hints:['この回路では、つまみの位置を上げると中央の端子の電圧が下がります。','75% 付近を試そう。電源電圧の約4分の1になります。'],
      why:'中央の端子を通じて、分圧された電圧がADCの CH0 に届きました。'
    },
    {
      key:'segments', sample:'kadai1', title:'数字を切り替える', note:'2つのスイッチと7セグ表示', time:'2分',
      goals:['SW1 と SW2 で「2」を表示しよう。','次は「0」を表示しよう。'],
      hints:['2つのスイッチの組み合わせは4通り。点灯する線がどう変わるか見比べよう。','「2」は SW1 だけをON、「0」は両方をONにします。'],
      why:'2つの入力から、NANDゲートが点灯する線の組み合わせを決めています。'
    }
  ];
  const progressKey='haisen-lab:lessons:1';
  const $l=id=>document.getElementById(id);
  const get=type=>DOC.parts.find(p=>p.type===type);
  const num=i=>String(i+1).padStart(2,'0');
  const two=x=>Number.isFinite(x)?x.toFixed(2):'—';
  const put=(id,val)=>{const el=$l(id);if(el&&el.textContent!==val)el.textContent=val;};
  const store=(key,value)=>{try{localStorage.setItem(key,value);return true;}catch{return false;}};
  const read=key=>{try{return localStorage.getItem(key);}catch{return null;}};
  const btn=(key,label,klass='')=>'<button type="button" data-hl="'+key+'" class="'+klass+'">'+label+'</button>';
  const stage=()=>document.querySelector('.stage');
  let done=new Set(),persistent=true;
  function syncDone(){
    try{for(const key of JSON.parse(read(progressKey)||'[]'))if(lessons.some(l=>l.key===key))done.add(key);}catch{}
  }
  syncDone();
  let menu,dock,backup=null,mission=null,changing=false,returnTo,restoreTimer,focusTimer,observer;
  const active=()=>mission&&lessons[mission.i];
  function mount(){
    if(menu)return;
    const style=document.createElement('style');
    style.textContent=css;document.head.appendChild(style);
    menu=document.createElement('dialog');
    menu.id='hlMenu';menu.setAttribute('aria-labelledby','hlTitle');
    document.body.appendChild(menu);
    dock=document.createElement('section');
    dock.id='hlLesson';dock.hidden=true;dock.setAttribute('aria-label','実習');
    stage().appendChild(dock);
    menu.addEventListener('keydown',event=>event.stopPropagation());
    menu.addEventListener('click',event=>{
      const button=event.target.closest('[data-hl]');
      if(button) {
        menu.close();
        if(button.dataset.hl!=='cancel')start(Number(button.dataset.hl));
      }else if(event.target===menu){
        const b=menu.getBoundingClientRect();
        if(event.clientX<b.left||event.clientX>b.right||event.clientY<b.top||event.clientY>b.bottom)menu.close();
      }
    });
    dock.addEventListener('click',onAction);
    dock.addEventListener('input',onDial);
    // Polling alone can miss a short press on the physical switch.
    $l('cv').addEventListener('pointerdown',e=>{
      if(mission&&mission.i===0&&e.target.closest('[data-act=press]'))requestAnimationFrame(tick);
    });
    dock.addEventListener('change',endDial);
    dock.addEventListener('keydown',e=>{
      if(e.key==='Escape'){e.preventDefault();fold();}
      e.stopPropagation();
    });
    if('ResizeObserver' in window){
      observer=new ResizeObserver(reserve);
      observer.observe(dock);
    }else window.addEventListener('resize',reserve);
  }
  function reserve(){
    if(!mission||dock.hidden)return;
    stage().style.setProperty('--hl-offset',dock.offsetHeight+'px');
    if(UI.view==='3d'&&typeof View3D!=='undefined')View3D.resize();
  }
  function open(i){
    if(!DOC)return;
    mount();
    if(!backup&&!menu.open)returnTo=document.activeElement;
    if(Number.isInteger(i)&&lessons[i]){
      if(menu.open)menu.close();
      start(i);
      return;
    }
    syncDone();
    menu.innerHTML='<div class="hlRow"><h2 id="hlTitle">実習を選ぶ</h2><span class="hlTag">'+done.size+' / '+lessons.length+' 達成</span>'+btn('cancel','閉じる','hlPlain hlPush')+'</div>'+
      '<p>回路を操作すると、電流や電圧から結果を判定します。すべてPythonの実行なしで試せます。</p>'+
      '<progress value="'+done.size+'" max="'+lessons.length+'" aria-label="実習の進み具合"></progress>'+
      lessons.map((l,k)=>btn(k,'<span class="hlTag">'+num(k)+'</span><b>'+l.title+'</b><small>'+l.note+'</small><em>'+(done.has(l.key)?'✓ 達成':l.time+' →')+'</em>','hlOpt')).join('')+
      '<p>実習は一時的な作業台で開きます。「実習を終了」で元の回路とコードに戻れます。'+(persistent?'達成記録はこのブラウザに保存します。':'今回は達成記録を端末に保存できません。')+'</p>';
    if(!menu.open)menu.showModal();
    const next=lessons.findIndex(l=>!done.has(l.key));
    menu.querySelector('[data-hl="'+Math.max(0,next)+'"]').focus({preventScroll:true});
  }

  // Hold the classroom document outside the temporary practice autosave slot.
  // loadDoc also invokes reset on external file opens. The guard is for our own swaps.
  function clearPending(){
    clearTimeout(_codeT);clearTimeout(_saveT);clearTimeout(focusTimer);
  }
  function swap(doc){
    changing=true;
    try{loadDoc(doc);}finally{changing=false;}
  }
  function start(i){
    const l=lessons[i];if(!l)return;
    if(PyEngine.isRunning()){toast('Pythonを停止してから実習を始めてください');return;}
    if(GS){toast('今の操作を終えてから実習を始めてください');return;}
    const d=SAMPLES[l.sample].make();
    if(l.key==='wire')d.wires.splice(1,1);
    clearPending();clearTimeout(restoreTimer);
    if(!backup){
      DOC.code=$l('code').value;
      backup={doc:DOC,undo:UNDO,redo:REDO,key:STORE_KEY,view:UI.view,tab:UI.tab,
        selection:UI.sel,cam:clone(UI.cam),guide:UI.guide,guidePos:read('haisen-lab:guide'),
        sim:SIM.on,manual:HW.gpio,simState:SIM.state};
      store(STORE_KEY,snapshot());
      STORE_KEY=backup.key+':practice';
    }
    document.body.classList.remove('m-lib','m-side');
    mission={i,step:0,hint:0,win:false,folded:false};
    UI.guide=null;HW.gpio={};SIM.on=true;_before=null;
    UI.view='bb';swap(d);setView('bb');setTab('prop');
    if(i===1||i===2)UI.pressed[get('tact').id]=true;
    SIM.dirty=true;
    stage().classList.add('hlActive');
    dock.hidden=false;
    dock.scrollTop=0;
    dock.innerHTML='<div class="hlHead hlRow"><span class="hlTag">'+num(i)+' / 05</span><strong>'+l.title+'</strong>'+
      btn('menu','一覧','hlPlain hlPush')+btn('fold','縮小','hlPlain')+btn('exit','実習を終了','hlPlain')+'</div>'+
      '<div id="hlBody"><div class="hlRule" aria-hidden="true">'+lessons.map((item,j)=>'<i data-current="'+(i===j)+'" data-complete="'+done.has(item.key)+'"></i>').join('')+'</div>'+
      '<div class="hlRow"><div id="hlGoal" aria-live="polite">'+l.goals[0]+'</div><span class="hlPush" id="hlValue">計算中</span></div>'+
      '<div id="hlInfo" class="hlSmall"></div><div id="hlControls" class="hlRow hlControls">'+controls(i)+
      '<div class="hlFooter">'+btn('hint','ヒント','hlPlain')+btn('restart','やり直す','hlPlain')+'</div></div>'+
      '<div id="hlHintText" hidden></div><div id="hlSuccess" role="status" hidden></div><div id="hlAfter" hidden></div></div>';
    reserve();fitView('bb');
    render();
    focusTimer=setTimeout(()=>{
      if(mission&&UI.view==='bb')locate();
    },75);
    const first=dock.querySelector('#hlControls button,#hlControls input');
    if(first)first.focus({preventScroll:true});
  }
  function fold(){
    mission.folded=!mission.folded;
    $l('hlBody').hidden=mission.folded;
    const b=dock.querySelector('[data-hl=fold]');
    b.textContent=mission.folded?'展開':'縮小';
    b.setAttribute('aria-expanded',String(!mission.folded));
    reserve();
    if(UI.view!=='3d')fitView();
  }
  function reset(){
    if(changing)return;
    if(menu&&menu.open)menu.close();
    if(!backup)return;
    clearPending();clearTimeout(restoreTimer);
    const original=backup;
    backup=null;mission=null;dock.hidden=true;
    dock.replaceChildren();
    const marker=$l('hlMarker');if(marker)marker.remove();
    stage().classList.remove('hlActive');stage().style.removeProperty('--hl-offset');
    try{localStorage.removeItem(STORE_KEY);}catch{}
    STORE_KEY=original.key;
    DOC=original.doc;UNDO=original.undo;REDO=original.redo;_before=null;
    SIM.on=original.sim;SIM.state=original.simState;SIM.dirty=true;HW.gpio=original.manual;
    UI.guide=null;UI.pressed={};
    $l('code').value=DOC.code||'';
    const url=new URL(location.href);
    if(url.searchParams.has('lesson')){
      url.searchParams.delete('lesson');
      try{history.replaceState(history.state,'',url);}catch{}
    }
  }
  function close(){
    if(menu&&menu.open)menu.close();
    if(!backup)return;
    const old=backup;
    reset();
    swap(old.doc);
    UNDO=old.undo;REDO=old.redo;UI.sel=old.selection;UI.guide=old.guide;
    store('haisen-lab:guide',old.guidePos||'0');
    UI.cam=clone(old.cam);SIM.state=old.simState;SIM.dirty=true;
    setTab(old.tab);setView(old.view);refreshInspector();updateToolbar();renderGuide();
    // loadDoc fits the camera after layout. Restore the saved zoom once it is done.
    restoreTimer=setTimeout(()=>{
      if(!backup&&DOC===old.doc){UI.cam=old.cam;render();}
    },65);
    if(returnTo&&returnTo.isConnected)returnTo.focus({preventScroll:true});
    toast('元の回路に戻りました');
  }
  function controls(i){
    switch(i){
      case 0:return btn('press','スイッチを押す','hlMain');
      case 1:return '<span class="hlTitle">a10 →</span>'+['a12','a14','a18'].map(v=>btn('link'+v,v)).join('');
      case 2:return [220,330,470,1000].map(v=>btn('ohm'+v,v===1000?'1 kΩ':v+' Ω')).join('');
      case 3:return '<label class="hlRange">位置<input id="hlDial" aria-label="可変抵抗のつまみ位置" type="range" min="0" max="100" step="1" value="50"><span id="hlPct">50%</span></label>';
      case 4:return btn('dip0','SW1 OFF')+btn('dip1','SW2 OFF')+
        '<svg aria-hidden="true" class="hlDigit" viewBox="0 0 23 36">'+['M5 3h13','M20 5v11','M20 20v11','M5 33h13','M3 20v11','M3 5v11','M5 18h13'].map((d,n)=>'<path data-seg="'+'abcdefg'[n]+'" d="'+d+'" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/>').join('')+'</svg>';
    }
  }
  function bindState(k,bool,label){
    const b=dock.querySelector('[data-hl="'+k+'"]');if(!b)return;
    if(label&&b.textContent!==label)b.textContent=label;
    if(b.getAttribute('aria-pressed')!==String(bool))b.setAttribute('aria-pressed',String(bool));
  }
  function onDial(e){
    if(e.target.id!=='hlDial'||!mission)return;
    const pot=get('pot');if(!pot)return;
    if(!mission.dial){begin();mission.dial=true;}
    pot.props.pos=Number(e.target.value)/100;
    put('hlPct',e.target.value+'%');SIM.dirty=true;rafRender();
  }
  function endDial(e){
    if(e.target.id!=='hlDial'||!mission||!mission.dial)return;
    mission.dial=false;commit();
  }
  function onAction(e){
    const b=e.target.closest('[data-hl]');if(!b||!mission)return;
    const k=b.dataset.hl,l=active();
    if(k==='menu')return open();
    if(k==='exit')return close();
    if(k==='fold')return fold();
    if(k==='restart')return start(mission.i);
    if(k==='next')return start(mission.i+1);
    if(k==='hint'){
      mission.hint=(mission.hint+1)%(l.hints.length+1);
      b.textContent=['ヒント','次のヒント','ヒントを閉じる'][mission.hint];
      $l('hlHintText').hidden=!mission.hint;
      put('hlHintText',l.hints[mission.hint-1]||'');
      if(mission.hint)locate();
      return;
    }
    if(mission.win)return;
    const sw=get('tact');
    if(k==='press'&&sw){
      if(UI.pressed[sw.id])delete UI.pressed[sw.id];else UI.pressed[sw.id]=true;
      SIM.dirty=true;render();
      requestAnimationFrame(tick);
      return;
    }
    if(k.startsWith('link')){
      const board=get('breadboard');if(!board||!sw)return;
      begin();
      const previous=DOC.wires.find(w=>w.id===mission.link&&w.view==='bb'&&w.pts.length===2&&
        w.pts[0].every((v,j)=>v===H(board,'a10')[j]));
      if(previous)DOC.wires.splice(DOC.wires.indexOf(previous),1);
      mkWire(DOC,[H(board,'a10'),H(board,k.slice(4))],'#02987a');
      mission.link=DOC.wires[DOC.wires.length-1].id;
      UI.pressed[sw.id]=true;UI.sel=mission.link;
      commit();
    }else if(k.startsWith('ohm')&&get('resistor')&&sw){
      begin();
      get('resistor').props.r=Number(k.slice(3));
      UI.pressed[sw.id]=true;UI.sel=get('resistor').id;
      commit();
    }else if(k.startsWith('dip')){
      const dip=get('dipsw4');if(!dip)return;
      begin();
      const n=Number(k.slice(3));
      dip.props.s[n]=dip.props.s[n]?0:1;UI.sel=dip.id;
      commit();
    }
  }

  function targets(){
    const part=get(['tact','breadboard','resistor','pot','dipsw4'][mission.i]);
    if(!part)return [];
    if(mission.i===1)return ['a10','a14'].map(id=>H(part,id).concat([0,0]));
    return [worldBox(part,'bb')];
  }
  function locate(){
    if(!mission||UI.view!=='bb')return;
    const boxes=targets();if(!boxes.length)return;
    const rect=$l('cv').getBoundingClientRect();
    const center=boxes[0],cam=UI.cam.bb;
    // Show the active area of the board and its output together on phone screens.
    if(mission.i===4){fitView('bb');return;}
    const width=[225,200,240,410][mission.i],height=162;
    const focusX=center[0]+center[2]/2+[-36,0,28,-60][mission.i];
    const focusY=center[1]+center[3]/2+[0,24,28,28][mission.i];
    cam.s=clamp(Math.min((rect.width-30)/width,(rect.height-24)/height),.4,3.5);
    cam.x=rect.width/2-cam.s*focusX;
    cam.y=rect.height/2-cam.s*focusY;
    render();mark();
  }
  function mark(){
    const layer=$l('world');
    let root=$l('hlMarker');
    if(UI.view!=='bb'||mission.win||UI.guide){if(root)root.remove();return;}
    const boxes=targets(),sig=JSON.stringify(boxes);
    if(root&&root.dataset.boxes===sig)return;
    if(!root){
      root=document.createElementNS('http://www.w3.org/2000/svg','g');
      root.id='hlMarker';root.setAttribute('aria-hidden','true');layer.appendChild(root);
    }
    root.dataset.boxes=sig;
    root.innerHTML=boxes.map(([x,y,w,h])=>w?
      '<rect x="'+(x-4)+'" y="'+(y-4)+'" width="'+(w+8)+'" height="'+(h+8)+'" rx="5"/>':
      '<circle cx="'+x+'" cy="'+y+'" r="4.5"/>').join('');
  }
  function win(){
    const l=active();
    done.add(l.key);syncDone();
    persistent=store(progressKey,JSON.stringify([...done]));
    mission.win=true;
    put('hlValue','記録 '+$l('hlValue').textContent);
    $l('hlControls').hidden=$l('hlHintText').hidden=true;
    put('hlGoal','達成 · '+l.title);
    put('hlInfo','');
    put('hlSuccess',l.why);
    $l('hlSuccess').hidden=false;
    $l('hlAfter').hidden=false;
    $l('hlAfter').innerHTML='<div class="hlRow"><span class="hlSmall">'+done.size+' / 5 達成'+(persistent?'':'（今回のみ）')+'</span>'+
      btn('restart','もう一度','hlPlain hlPush')+(mission.i+1<lessons.length?
        btn('next','次の実習 →','hlMain'):btn('menu','達成記録へ','hlMain'))+'</div>';
    dock.querySelector('[data-current=true]').dataset.complete='true';
    mark();reserve();
    if(!mission.folded&&dock.contains(document.activeElement))dock.querySelector('#hlAfter .hlMain').focus({preventScroll:true});
  }
  function tick(){
    if(!mission||changing)return;
    const cur=mission,l=active();
    mark();
    if(cur.win)return;
    if(!SIM.on){
      put('hlValue','停止');
      put('hlInfo','シミュレーションをオンにするか、「やり直す」を押してください。');
      return;
    }
    if(SIM.dirty||!SIM.I)return;
    put('hlGoal',l.goals[cur.step]);
    const missing=[['tact','battery','led','resistor'],['breadboard','tact','battery','led','resistor'],['tact','battery','led','resistor'],['rpi','pot','mcp3208'],['dipsw4','seg7a']][cur.i].some(type=>!get(type));
    if(missing){
      put('hlValue','—');put('hlInfo','部品が足りません。「やり直す」で実習用の回路に戻せます。');
      return;
    }
    if(UI.guide){put('hlValue','手順表示中');put('hlInfo','手順を閉じて実習に戻ってください。');return;}
    let value='',info='',ok=false;
    if(cur.i<3){
      const sw=get('tact'),led=get('led'),pressed=!!UI.pressed[sw.id];
      const ma=(SIM.I[led.id+'|D']||0)*1000,lit=ma>.3&&ma<=21;
      value=two(ma)+' mA';
      if(cur.i===0){
        bindState('press',pressed,pressed?'離す':'スイッチを押す');
        info=pressed?(lit?'点灯中。押したときの電流を確認してみよう。':'点灯していません。配線と抵抗を確かめてください。'):'基板の丸いスイッチを長押ししても操作できます。';
        ok=cur.step===0?pressed&&lit:!pressed&&ma<=.3;
      }
      if(cur.i===1){
        const connected=netOf(led.id+':k')===netOf(sw.id+':1');
        const added=DOC.wires.find(w=>w.id===cur.link);
        for(const id of ['a12','a14','a18']){
          const [x,y]=H(get('breadboard'),id);
          bindState('link'+id,!!added&&added.pts.some(pt=>pt[0]===x&&pt[1]===y));
        }
        info=!pressed?'スイッチを押して点灯を確認しよう。':connected?'つながりました。LEDの電流を確認してください。':added?'電流が流れません。ほかの列を試そう。':'基板でドラッグするか、下で接続先を選ぼう。スイッチは押した状態です。';
        ok=pressed&&connected&&lit;
      }
      if(cur.i===2){
        const r=get('resistor');
        for(const n of [220,330,470,1000])bindState('ohm'+n,Number(r.props.r)===n);
        info=!pressed?'抵抗を選ぶとスイッチを押した状態に戻ります。':ma>2?'目標より大きいです。抵抗を変えてみよう。':'目標より小さいです。別の値を選ぼう。';
        ok=pressed&&ma>=1.5&&ma<=2&&Math.abs(Math.abs(SIM.I[r.id+'|R']*1000)-ma)<.02;
      }
    }else if(cur.i===3){
      const pot=get('pot'),adc=get('mcp3208'),pct=Math.round(pot.props.pos*100);
      const input=netVolt(adc.id+':1'),gnd=netVolt(adc.id+':14'),ref=netVolt(adc.id+':15');
      const connected=input!=null&&gnd!=null&&ref!=null&&ref-gnd>0.5&&netOf(adc.id+':1')===netOf(pot.id+':2');
      const volts=connected?input-gnd:NaN;
      value=two(volts)+' V';
      info=connected?'12ビットの変換値　約 '+clamp(Math.floor(volts/(ref-gnd)*4096),0,4095)+' / 4095':'CH0 と可変抵抗のつなぎ方を確認しよう。';
      if(!cur.dial&&Number($l('hlDial').value)!==pct)$l('hlDial').value=pct;
      put('hlPct',pct+'%');
      ok=volts>=.75&&volts<=.90&&!cur.dial&&!GS;
    }else{
      const seg=get('seg7a'),dip=get('dipsw4');
      const mask=[...'abcdefg'].filter(c=>SIM.I[seg.id+'|'+c]>.0003).join('');
      const digit=['abcdef','bc','abdeg','abcdg'].indexOf(mask);
      for(let n=0;n<2;n++){
        const on=!!dip.props.s[n];
        bindState('dip'+n,on,'SW'+(n+1)+(on?' ON':' OFF'));
      }
      for(const el of dock.querySelectorAll('[data-seg]'))el.classList.toggle('lit',mask.includes(el.dataset.seg));
      value='表示 '+(digit<0?'—':digit);
      info='点灯中の線　'+(mask||'なし');
      ok=digit===(cur.step===0?2:0);
    }
    put('hlValue',value);
    if(SIM.warnings&&SIM.warnings.some(w=>w.lv==='bad')){
      put('hlInfo','回路に警告があります。接続を確かめてください。');return;
    }
    put('hlInfo',info);
    if(ok){
      if(cur.step+1===l.goals.length)win();
      else put('hlGoal',l.goals[++cur.step]);
    }
  }
  window.LabLessons={open,close,reset,tick};
})();
