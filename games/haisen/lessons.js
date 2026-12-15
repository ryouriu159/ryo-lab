/* Interactive practice. The panel runs against the same netlist as the workbench. */
(function () {
  'use strict';
  const lessons=LabCourse.chapters;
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
        if(button.dataset.hl==='pi'){PiAtlas.open();return;}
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
    menu.innerHTML='<div class="hlRow hlMenuTop"><span>配線ラボ　／　実習書</span>'+btn('cancel','閉じる　×','hlPlain hlPush')+'</div>'+
      '<div class="hlCover"><div><h2 id="hlTitle">電子回路実習</h2><p>回路を読み、予想を立て、実験で確かめる。</p></div>'+LabCourse.figure(0)+'</div>'+
      '<div class="hlRuleTitle"><b>目次</b><span>'+done.size+' / '+lessons.length+' 章　実験完了</span></div>'+
      lessons.map((l,k)=>btn(k,'<span class="hlNo">'+num(k)+'</span><b>'+l.title+'</b><small>'+l.note+'</small><em>'+(done.has(l.key)?'完了':l.time)+'</em>','hlOpt')).join('')+
      '<button class="hlPi" data-hl="pi"><b>基板図鑑</b>　Raspberry Pi 4 の部品と端子を調べる　→</button>'+
      '<p class="hlInstructions">どの章からでも始められます。実習中は別の回路を使い、「終了」で元の作業に戻れます。記録はこのブラウザに残ります。授業時間は目安です。</p>'
    if(!menu.open)menu.showModal();
    menu.scrollTop=0;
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
    const d=LabCourse.make(i);
    LabScope.close();
    document.body.classList.remove('focusLab');
    $l('expandLab').setAttribute('aria-pressed','false');
    $l('expandLab').title='作業面を広げる';
    clearPending();clearTimeout(restoreTimer);
    if(!backup){
      DOC.code=$l('code').value;
      backup={doc:DOC,undo:UNDO,redo:REDO,key:STORE_KEY,view:UI.view,tab:UI.tab,
        selection:UI.sel,cam:clone(UI.cam),guide:UI.guide,guidePos:read('haisen-lab:guide'),
        sim:SIM.on,gpio:HW.gpio,manual:HW.manual,simState:SIM.state,pressed:UI.pressed,noise:UI.adcNoise,chatter:UI.chatter,xray:UI.xray,dim:UI.xrayDim,sig:UI.sig};
      saveNow();
      STORE_KEY=backup.key+':practice';
    }
    document.body.classList.remove('m-lib','m-side');
    mission={i,step:0,hint:0,win:false,folded:false};
    UI.guide=null;HW.gpio={};SIM.on=true;_before=null;UI.adcNoise=UI.chatter=UI.sig=UI.xray=UI.xrayDim=false;LabLens.view();
    UI.view='bb';swap(d);setView('bb');setTab('prop');
    if(i===1||i===2)UI.pressed[get('tact').id]=true;
    SIM.dirty=true;
    stage().classList.add('hlActive');
    dock.hidden=false;
    const url=new URL(location.href);url.searchParams.delete('course');url.searchParams.set('lesson',i+1);
    try{history.replaceState(history.state,'',url)}catch{}
    dock.scrollTop=0;
    dock.innerHTML='<div class="hlHead hlRow">'+btn('menu','目次','hlPlain')+'<strong>'+num(i)+'　'+l.title+'</strong>'+
      btn('read','教科書','hlPush')+btn('fold','縮小','hlPlain')+btn('exit','終了','hlPlain')+'</div>'+
      '<div id="hlBody"><div class="hlRow hlTask"><div id="hlGoal" aria-live="polite">'+l.goals[0]+'</div><output id="hlValue">計算中</output></div>'+
      '<div id="hlControls" class="hlRow hlControls">'+controls(i)+
      '<div class="hlFooter">'+btn('hint','ヒント','hlPlain')+btn('restart','やり直す','hlPlain')+'</div></div>'+
      '<div id="hlInfo" class="hlSmall"></div><div id="hlHintText" hidden></div><div id="hlSuccess" role="status" hidden></div>'+
      '<div id="hlAfter" class="hlRow">'+btn('notes','測定記録・考察','hlPlain')+'<div id="hlNext" class="hlPush" hidden></div></div></div>';
    LabBook.start(i);
    reserve();fitView('bb');
    render();
    focusTimer=setTimeout(()=>{
      if(mission&&UI.view==='bb')locate();
    },75);
    if(!SIM.dynamic){simulate(.001);tick();}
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
    backup=null;mission=null;dock.hidden=true;LabBook.finish();
    dock.replaceChildren();
    const marker=$l('hlMarker');if(marker)marker.remove();
    stage().classList.remove('hlActive');stage().style.removeProperty('--hl-offset');
    try{localStorage.removeItem(STORE_KEY);}catch{}
    STORE_KEY=original.key;
    DOC=original.doc;UNDO=original.undo;REDO=original.redo;_before=null;
    SIM.on=original.sim;SIM.state=original.simState;SIM.dirty=true;HW.gpio=original.gpio;HW.manual=original.manual;UI.adcNoise=original.noise;UI.chatter=original.chatter;UI.sig=original.sig;UI.xray=original.xray;UI.xrayDim=original.dim;LabLens.view();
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
    swap(old.doc);HW.gpio=old.gpio;HW.manual=old.manual;UI.pressed=old.pressed;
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
      case 5:case 6:return '<span>R₂</span>'+[1,2,3].map(v=>btn('r2-'+v,v+' kΩ')).join('');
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
    if(k==='read')return LabBook.show(0);
    if(k==='notes')return LabBook.show(2);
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
    if(GS)return;
    if(k.startsWith('r2-')){
      const r=DOC.parts.filter(p=>p.type==='resistor')[1];if(!r)return;
      begin();r.props.r=Number(k.slice(3))*1000;commit();return;
    }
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
    const part=mission.i>=5?DOC.parts.filter(p=>p.type==='resistor')[1]:get(['tact','breadboard','resistor','pot','dipsw4'][mission.i]);
    if(!part)return [];
    if(mission.i===1)return (mission.hint?['a10','a14']:['a10']).map(id=>H(part,id).concat([0,0]));
    return [worldBox(part,'bb')];
  }
  function locate(){
    if(!mission||GS)return;if(UI.view!=='bb')setView('bb');
    const boxes=targets();if(!boxes.length)return;
    const rect=$l('cv').getBoundingClientRect();
    const center=boxes[0],cam=UI.cam.bb;
    // Show the active area of the board and its output together on phone screens.
    if(mission.i>=4||rect.width>650&&mission.i!==1){
      fitView('bb');
      if(rect.width>580){cam.s*=.955;cam.x=rect.width*.468+(cam.x-rect.width/2)*.955;cam.y=rect.height/2+(cam.y-rect.height/2)*.955;render();}
      mark();return;
    }
    if(mission.i===0||mission.i===2){
      const battery=get('battery'),sw=get('tact');
      if(!battery||!sw)return;
      const left=battery.x-86,right=sw.x+47;
      const w=Math.max(160,right-left);
      cam.s=clamp(Math.min((rect.width-28)/w,(rect.height-25)/168),.35,3);
      cam.x=rect.width/2-cam.s*(left+right)/2;
      cam.y=rect.height/2-cam.s*(sw.y-8);
      render();mark();return;
    }
    const width=mission.i===1?215:410,height=162;
    const focusX=center[0]+center[2]/2+[-36,18,28,-60][mission.i];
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
    put('hlSuccess','実験完了　'+l.why+(persistent?'':'（保存できません）'));
    $l('hlSuccess').hidden=false;
    $l('hlNext').hidden=false;
    $l('hlNext').innerHTML=mission.i+1<lessons.length?btn('next','次の章へ →','hlMain'):btn('menu','目次に戻る','hlMain');
    $l('hlHintText').hidden=true;
    $l('hlInfo').hidden=mission.i<5;
    put('hlGoal','続けて別の条件も試せます。');
    mark();reserve();
    if(!mission.folded&&dock.contains(document.activeElement))dock.querySelector('#hlAfter .hlMain').focus({preventScroll:true});
  }
  function tick(){
    if(!mission||changing)return;
    const cur=mission,l=active();
    mark();

    if(!SIM.on){
      put('hlValue','停止');
      put('hlInfo','シミュレーションをオンにするか、「やり直す」を押してください。');
      return;
    }
    if(SIM.dirty||!SIM.I)return;
    if(!cur.win)put('hlGoal',l.goals[cur.step]);
    const missing=[['tact','battery','led','resistor'],['breadboard','tact','battery','led','resistor'],['tact','battery','led','resistor'],['rpi','pot','mcp3208'],['dipsw4','seg7a'],['battery','resistor'],['battery','resistor']][cur.i].some(type=>!get(type));
    if(missing){
      put('hlValue','—');put('hlInfo','部品が足りません。「やり直す」で実習用の回路に戻せます。');
      return;
    }
    if(UI.guide){put('hlValue','手順表示中');put('hlInfo','手順を閉じて実習に戻ってください。');return;}
    let value='',info='',ok=false,record=null;
    const warn=t=>{put('hlValue','—');put('hlInfo',t);};
    if(SIM.warnings?.some(w=>w.lv==='bad'))return warn('回路の警告を確認してから、もう一度試してください。');
    if(cur.i<3){
      const sw=get('tact'),led=get('led'),pressed=!!UI.pressed[sw.id];
      const ma=(SIM.I[led.id+'|D']||0)*1000,lit=ma>.3&&ma<=21;
      const bt=get('battery'),res=get('resistor');
      if(!LabCourse.hasLEDPath(bt,res,led,sw,cur.i!==1)||cur.i!==2&&Number(res.props.r)!==220)
        return warn('電池・抵抗・LED・スイッチの接続と部品の値を確認してください。');
      value=two(ma)+' mA';
      if(cur.i===0){
        bindState('press',pressed,pressed?'離す':'スイッチを押す');
        info=pressed?(lit?'点灯中。押したときの電流を確認してみよう。':'点灯していません。配線と抵抗を確かめてください。'):'基板の丸いスイッチを長押ししても操作できます。';
        ok=cur.step===0?pressed&&lit:!pressed&&Math.abs(ma)<.01;
        if(pressed&&lit||!pressed&&cur.step===1&&Math.abs(ma)<.01){
          const k=pressed?'押す':'離す';record=[k,[k,lit?'点灯':'消灯',two(Math.max(0,ma))]];
        }
      }
      if(cur.i===1){
        const connected=netOf(led.id+':k')===netOf(sw.id+':1');
        const added=DOC.wires.find(w=>w.id===cur.link);
        let dest='手配線';
        for(const id of ['a12','a14','a18']){
          const [x,y]=H(get('breadboard'),id);
          const isEnd=!!added&&added.pts.some(pt=>pt[0]===x&&pt[1]===y);if(isEnd)dest=id;bindState('link'+id,isEnd);
        }
        info=!pressed?'スイッチを押して点灯を確認しよう。':connected?'つながりました。LEDの電流を確認してください。':added?'電流が流れません。ほかの列を試そう。':'基板でドラッグするか、下で接続先を選ぼう。スイッチは押した状態です。';
        ok=pressed&&connected&&lit;
        if(pressed&&(added||connected))record=[dest,[dest,lit?'点灯':'消灯',two(Math.max(0,ma))]];
      }
      if(cur.i===2){
        const r=get('resistor');
        for(const n of [220,330,470,1000])bindState('ohm'+n,Number(r.props.r)===n);
        info=!pressed?'抵抗を選ぶとスイッチを押した状態に戻ります。':ma>2?'目標より大きいです。抵抗を変えてみよう。':'目標より小さいです。別の値を選ぼう。';
        if(pressed&&lit)record=[String(r.props.r),[r.props.r,two(900/r.props.r),two(ma)]];
        ok=pressed&&ma>=1.5&&ma<=2&&Math.abs(Math.abs(SIM.I[r.id+'|R']*1000)-ma)<.02;
      }
    }else if(cur.i===3){
      const pot=get('pot'),adc=get('mcp3208'),pct=Math.round(pot.props.pos*100);
      const input=netVolt(adc.id+':1'),gnd=netVolt(adc.id+':14'),ref=netVolt(adc.id+':15');
      const connected=LabCourse.adcWired(adc,get("rpi"),pot)&&input!=null&&gnd!=null&&ref!=null&&ref-gnd>0.5&&netOf(adc.id+':1')===netOf(pot.id+':2');
      const volts=connected?input-gnd:NaN;
      value=connected?volts.toFixed(3)+' V':'—';
      info=connected?'12ビットの変換値　約 '+clamp(Math.floor(volts/(ref-gnd)*4096),0,4095)+' / 4095':'CH0 と可変抵抗のつなぎ方を確認しよう。';
      if(!cur.dial&&Number($l('hlDial').value)!==pct)$l('hlDial').value=pct;
      put('hlPct',pct+'%');
      if(!connected)info='CH0、電源、GND、基準電圧と SPI の配線を確認してください。';
      ok=connected&&volts>=.75&&volts<=.90&&!cur.dial&&!GS;
      if(connected&&!cur.dial&&!GS)record=[[25,50,75].includes(pct)?pct+'%':'その他',[pct+'%',volts.toFixed(3),clamp(Math.floor(volts/(ref-gnd)*4096),0,4095)]];
    }else if(cur.i===4){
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
      const state=[dip.props.s[0],dip.props.s[1]].map(b=>b?'ON':'OFF').join(' / ');
      const expected=(dip.props.s[0]?0:1)+(dip.props.s[1]?0:2);
      if(digit===expected)record=[state,[state,mask,digit]];
      else info='入力と表示が一致しません。論理回路の配線を確認してください。';
      ok=digit===expected&&digit===(cur.step===0?2:0);
    }else{
      const x=LabCourse.readPair(cur.i);
      if(!x)return warn('電池と2本の抵抗の接続を確認してください。');
      const k=String(x.r2/1000);
      for(const n of [1,2,3])bindState('r2-'+n,k===String(n));
      const series=cur.i===5;
      value=series?'V₂  '+two(x.v2)+' V':'合計  '+two(x.sum)+' mA';
      info=series?'V₁  '+two(x.v1)+' V　　電流  '+two(x.a)+' mA':'I₁  '+two(x.a)+' mA　　I₂  '+two(x.b)+' mA';
      record=[k,[k,two(series?x.v1:x.a)+' / '+two(series?x.v2:x.b),two(x.sum)]];
      ok=series?Math.abs(x.v2-2)<.009:Math.abs(x.sum-4.50)<.009;
    }
    put('hlValue',value);
    if(record)LabBook.observe(...record);
    if(cur.win&&cur.i===2)info='現在の抵抗  '+get('resistor').props.r+' Ω';
    put('hlInfo',info);
    if(ok&&!cur.win){
      if(cur.step+1===l.goals.length)win();
      else put('hlGoal',l.goals[++cur.step]);
    }
  }
  window.LabLessons={open,close,reset,tick,locate};
})();
