/* Two-channel node voltage monitor. No independent timer or synthetic signals. */
(function () {
  'use strict';
  const style = `
#labScope {
  --sc-a:#45e2be; --sc-b:#ffbd6a; --sc-bg:#102b2e;
  position:absolute; z-index:11; bottom:12px; left:12px;
  width:clamp(min(316px,calc(100% - 24px)),calc(100% - 78px),670px); max-height:calc(100% - 20px);
  color:var(--ink); background:var(--panel); border:1px solid var(--line);
  box-shadow:0 5px 25px #03161627,0 1px 4px #051d2230;
  border-radius:12px; overflow:auto; overscroll-behavior:contain;
  container:labScope / inline-size; font:12px/1.4 var(--font-ui); user-select:none;
}
#labScope[hidden],#labScope [hidden],#labScope.sc-mini .sc-screen,#labScope.sc-mini .sc-full{display:none!important}
#labScope.sc-mini {width:min(226px,calc(100% - 70px))}
#labScope * {box-sizing:border-box}
#labScope .sc-top,#labScope .sc-grip,#labScope .sc-monitor,#labScope .sc-right,#labScope .sc-picker,#labScope .sc-base {display:flex;align-items:center}
#labScope .sc-top {padding:5px 7px; gap:6px; justify-content:space-between;white-space:nowrap}
#labScope .sc-grip {min-width:0;gap:7px;flex:1;cursor:move;touch-action:none;min-height:32px}
#labScope .sc-grip svg {color:var(--ink-2)}
#labScope .sc-grip b {font-weight:650; font-size:13px}
#labScope .sc-right {gap:4px}
#labScope .sc-monitor {gap:5px; font-size:11px; color:var(--ink-2)}
#labScope .sc-monitor:before {content:'';width:7px;height:7px;background:#0c9a7a;border-radius:50%}
#labScope .sc-monitor[data-mode="pause"]:before {background:#d99330}
#labScope button,#labScope select {font:inherit; color:inherit; min-width:0; background:var(--panel); border:1px solid var(--line); border-radius:6px; padding:0 7px; height:32px; cursor:pointer}
#labScope button {display:inline-flex;align-items:center;justify-content:center;gap:5px;min-width:32px}
#labScope button:hover:not(:disabled),#labScope select:hover:not(:disabled){background:var(--panel-2);border-color:var(--ink-3)}
#labScope button:disabled,#labScope select:disabled {cursor:default;opacity:.5}
#labScope .sc-icon {border-color:transparent; padding:0}
#labScope svg {display:block;width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;flex:none}
#labScope [aria-pressed=true].sc-hold,#labScope [aria-pressed=true].sc-hold:hover:not(:disabled) {background:#066b59;color:white;border-color:#066b59}
#labScope .sc-screen {padding:0 7px 6px}
#labScope .sc-panel {border-radius:7px;background:var(--sc-bg);padding:8px 8px 0;color:white}
#labScope .sc-inputs {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
#labScope .sc-channel {min-width:0;--trace:var(--sc-a)}
#labScope .sc-channel+.sc-channel {--trace:var(--sc-b)}
#labScope .sc-picker {gap:6px}
#labScope .sc-pick {color:var(--trace);border-color:var(--trace);background:transparent;font:bold 12px var(--font-mono);padding:0; min-width:32px}
#labScope .sc-pick[aria-pressed=true],#labScope .sc-pick:hover:not(:disabled) {color:var(--sc-bg);background:var(--trace);border-color:var(--trace)}
#labScope .sc-picker select {flex:1;min-width:0;background:#1e3a3d;color:#fff;border-color:#3b5558;color-scheme:dark; text-overflow:ellipsis}
#labScope .sc-reading {color:var(--trace);font:600 15px var(--font-mono);font-variant-numeric:tabular-nums;white-space:nowrap}
#labScope .sc-range {font:11px/1.4 var(--font-mono);color:#b7ced1;margin:4px 0 0 38px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#labScope canvas {display:block;width:100%;height:clamp(108px,15vh,154px);touch-action:pan-y;cursor:crosshair;outline-offset:-2px}
#labScope .sc-base {color:var(--ink-2);font-size:11px;gap:8px;justify-content:space-between;padding:6px 4px 0}
#labScope .sc-help {color:var(--ink-2);white-space:nowrap}
#labScope button:focus-visible,#labScope select:focus-visible,#labScope canvas:focus-visible {outline:2px solid #17b79b;outline-offset:1px}
#cv.sc-probe,#cv.sc-probe * {cursor:crosshair!important}
@media (max-width: 600px){#labScope {width:calc(100% - 16px);left:8px;bottom:8px}}
@container labScope (max-width:540px) {
  #labScope .sc-wide {display:none}
  #labScope .sc-inputs {gap:10px}
  #labScope .sc-picker {display:grid;grid-template-columns:32px minmax(0,1fr);gap:4px}
  #labScope .sc-picker select {width:100%;padding:0 3px}
  #labScope .sc-reading {grid-column:1/-1;font-size:14px}
  #labScope .sc-channel {position:relative}
  #labScope .sc-range {display:none}
  #labScope .sc-grip {gap:4px}
  #labScope .sc-top {padding:4px 6px;gap:4px}
  #labScope .sc-right {gap:2px}
  #labScope canvas {height:109px}
  #labScope .sc-panel {padding-inline:6px}
  #labScope .sc-base {font-size:10px}
  #labScope.sc-mini .sc-wide {display:inline}
}
@container labScope (max-width:380px){
  #labScope .sc-grip svg {display:none}
  #labScope .sc-right select {width:64px;padding:0 2px}
  #labScope .sc-top {gap:3px}
  #labScope .sc-monitor {font-size:10px; gap:3px}
  #labScope .sc-grip b{font-size:12px}
}
@container labScope (max-width:303px) {#labScope .sc-monitor {display:none}}
@container labScope (max-width:240px){#labScope .sc-top {flex-wrap:wrap}#labScope .sc-inputs{gap:4px}}
@media print { #labScope{display:none!important} }
  `;
  const icon=d=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+d+'"/></svg>';
  const label=(node,txt)=>{node.title=txt;node.setAttribute('aria-label',txt)};
  const button=(action,d,name,extra='')=>'<button type="button" data-scope="'+action+'" class="'+(extra?'sc-full':'sc-icon')+'" title="'+name+'" aria-label="'+name+'">'+icon(d)+extra+'</button>';
  const markup=`
    <div class="sc-top">
      <div class="sc-grip" title="ドラッグして移動">
        ${icon('M2 12h5l3-9 4 18 3-9h5')}
        <b>波形<span class="sc-wide">モニター</span></b>
        <span class="sc-monitor" role="status"></span>
      </div>
      <div class="sc-right">
        <select class="sc-full" data-scope="span" title="表示時間" aria-label="表示時間">
          <option value="0.1">100 ms</option><option value="0.5">500 ms</option>
          <option value="2">2 秒</option><option value="5" selected>5 秒</option><option value="10">10 秒</option>
        </select>
        <button type="button" data-scope="hold" class="sc-full sc-hold"></button>
        ${button('csv','M12 3v11m-4-4 4 4 4-4M4 14v6h16v-6','表示範囲の電圧をCSVで保存','<span class="sc-wide">CSV</span>')}
        ${button('fold','M5 12h14','波形を折りたたむ')}
        ${button('close','m6 6 12 12M6 18 18 6','波形を閉じる')}
      </div>
    </div>
    <div class="sc-screen">
      <div class="sc-panel">
        <div class="sc-inputs">
          ${['A','B'].map(ch=>`<div class="sc-channel">
            <div class="sc-picker">
              <button type="button" class="sc-pick" aria-pressed="false" title="${ch}の測定点を回路から選ぶ" aria-label="${ch}の測定点を回路から選ぶ">${ch}</button>
              <select aria-label="${ch}の測定端子"></select>
              <span class="sc-reading">— V</span>
            </div>
            <div class="sc-range">—</div>
          </div>`).join('')}
        </div>
        <canvas tabindex="0" role="slider" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100" aria-label="電圧の履歴。左右キーで時刻を選択、Endで最新値"></canvas>
      </div>
      <div class="sc-base">
        <span class="sc-guide"></span>
        <span class="sc-help" title="回路ごとに定めた基準点からの計算値です。短いパルスなど、計算間隔より速い変化は表示できません。">電圧の計算値<span class="sc-wide"> ・ 時間はシミュレーション内</span></span>
      </div>
    </div>`;
  let root, stage, chart, ctx, caller, grip, sel, pick, reading, ranges, span, hold, csv, fold, status, guide;
  let openNow=false, held=false, mini=false, probing=-1, point=null, drag=null;
  let entries=[], net=null, nodes=null, signature='', customPosition=false;
  let refs=['',''], roots=['',''], indices=[-1,-1], inactive=false;
  const find=q=>root.querySelector(q);
  const all=q=>Array.from(root.querySelectorAll(q));
  const ctrl=key=>find('[data-scope="'+key+'"]');
  const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
  const text=(el,s)=>{if(el.textContent!==s)el.textContent=s};
  const voltage=x=>Number.isFinite(x)?(Math.abs(x)<0.005?'0.00':x.toFixed(2))+' V':'— V';

  // At ~1 ms solver steps, 16,384 entries retain the entire 10 s window.
  // Static circuits skip solveStep; their last computed voltage is held between frames.
  const N=16384, time=new Float64Array(N), channels=[new Float64Array(N),new Float64Array(N)];
  let next=0, count=0, clock=0, lastT=null, stepped=false, paintAt=0;
  const newest=()=> (next+N-1)%N;
  const index=i=>(next+N-count+i)%N;
  function push(t,a,b){
    if(count&&t===time[newest()]){next=newest();count--}
    time[next]=t;
    channels[0][next]=a;
    channels[1][next]=b;
    next=(next+1)%N;
    count=Math.min(count+1,N);
  }
  function clear(){
    lastT=null;next=count=clock=0;point=null;stepped=false;paintAt=0;
  }
  function within(seconds){
    let lo=0,hi=count;
    const t0=clock-seconds;
    while(lo<hi){
      const mid=(lo+hi)>>>1;
      if(time[index(mid)]<t0)lo=mid+1;else hi=mid;
    }
    return lo;
  }
  function nearest(t){
    let lo=0,hi=count-1;
    while(lo<hi){
      const mid=(lo+hi)>>>1;
      if(time[index(mid)]<t)lo=mid+1;else hi=mid;
    }
    if(lo&&t-time[index(lo-1)]<time[index(lo)]-t)lo--;
    return lo;
  }
  function score(p,id,connected){
    const key=p.type+':'+id;
    const best={'ne555:3':100,'ne555:2':99,'pot:2':97,'lm35:2':96,'mcp3208:1':95,
      'hc00:1':91,'hc00:3':90,'led:a':76,'ccap:1':75,'ecap:p':75,'battery:p':71,'psu:p':70};
    const gpio=p.type==='rpi'&&/^GPIO/.test(PI_PINS[id]);
    return (connected?200:0)+(best[key]||(gpio?94:10))+(p.id===UI.sel?220:0);
  }
  function getEntries(){
    const rows=[];
    for(const p of DOC.parts){
      if(TYPES[p.type].isBoard)continue;
      const part=p.label||p.id;
      for(const pin of pinsOf(p)){
        const id=String(pin.id),ref=p.id+':'+id,rootKey=netOf(ref);
        if(!(rootKey in SIM.nodeOf))continue;
        const bucket=NET.nets[rootKey]||[];
        const connected=bucket.some(r=>NET.info[r]&&!NET.info[r].board&&NET.info[r].part!==p);
        const name=p.type==='rpi'?PI_PINS[id]+' (#'+id+')':part+' '+String(pin.name||id).split('（')[0];
        rows.push({ref,rootKey,name,part:part+' · '+TYPES[p.type].name,rank:score(p,id,connected)});
      }
    }
    return rows;
  }
  function changed(){
    for(let c=0;c<2;c++){
      const item=entries.find(e=>e.ref===refs[c]);
      roots[c]=item?item.rootKey:'';
      indices[c]=item?SIM.nodeOf[item.rootKey]:-1;
      sel[c].value=refs[c];
      sel[c].title=item?item.name:'測定しない';
    }
    inactive=!refs[0]&&!refs[1];
    ui();
  }
  function bind(){
    if(net===NET&&nodes===SIM.nodeOf)return;
    net=NET;nodes=SIM.nodeOf;
    const hadEntries=entries.length>0;
    entries=getEntries();
    if(!hadEntries&&entries.length)inactive=false;
    const key=JSON.stringify(entries.map(e=>[e.ref,e.name,e.part]));
    if(key!==signature){
      signature=key;
      const group=document.createDocumentFragment();
      group.append(new Option('測定しない',''));
      let part='',opts;
      for(const pin of entries){
        if(part!==pin.part){
          part=pin.part;opts=document.createElement('optgroup');opts.label=part;group.append(opts);
        }
        opts.append(new Option(pin.name,pin.ref));
      }
      for(const s of sel){s.replaceChildren(group.cloneNode(true));s.disabled=!entries.length}
    }
    if(refs.some(ref=>ref&&!entries.some(e=>e.ref===ref))||(!count&&!refs[0]&&!refs[1]&&!inactive)){
      const sorted=entries.slice().sort((a,b)=>b.rank-a.rank);
      refs=[sorted[0]?.ref||'',sorted.find(e=>e.rootKey!==sorted[0].rootKey)?.ref||''];
      clear();held=false;
    }
    changed();
  }
  function read(r,id){
    if(id<0)return NaN;
    const j=r.map[id];
    return j<0?0:r.V[j];
  }
  function step(r){
    if(!openNow||!SIM.on||held||!NET)return;
    bind();
    if(inactive)return;
    const t=SIM.t;
    if(lastT!==null&&t<lastT)clear();
    if(lastT!==null)clock+=t-lastT;
    push(clock,read(r,indices[0]),read(r,indices[1]));
    lastT=t;stepped=true;
  }
  function sample(dt){
    if(!openNow||!NET)return;
    bind();
    if(!held&&SIM.on&&!inactive&&!stepped&&!SIM.dirty){
      if(lastT!==null&&SIM.t<lastT)clear();
      if(lastT!==null)clock+=SIM.t>lastT?SIM.t-lastT:Math.max(0,dt||0);
      lastT=SIM.t;
      push(clock,SIM.V[roots[0]],SIM.V[roots[1]]);
    }
    stepped=false;
    if(probing!==-1&&UI.view==='3d')arm(-1);
    if(lastMode!==mode())ui();
    const now=performance.now();
    if(!mini&&now>=paintAt){
      paint();
      paintAt=now+(held||!SIM.on?250:60);
    }
  }
  const colors=['#45e2be','#ffbd6a'],left=43,right=11;
  function tick(n){return Math.abs(n)<0.000001?'0':String(+n.toFixed(2))}
  function paint(){
    if(mini||!openNow||!ctx)return;
    const w=chart.clientWidth,h=chart.clientHeight;
    if(w<96||h<64)return;
    const dpr=Math.min(window.devicePixelRatio||1,2);
    if(chart.width!==Math.round(w*dpr)||chart.height!==Math.round(h*dpr)){
      chart.width=Math.round(w*dpr);chart.height=Math.round(h*dpr);
    }
    const c=ctx;
    c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);
    const secs=+span.value,start=clock-secs,first=within(secs);
    const width=w-left-right,top=12,bottom=h-24,divisions=w<390?4:8;
    const min=[Infinity,Infinity],max=[-Infinity,-Infinity];
    let lo=0,hi=0;
    for(let i=first;i<count;i++){
      const at=index(i);
      for(let j=0;j<2;j++){
        const n=channels[j][at];if(!Number.isFinite(n))continue;
        if(n<min[j])min[j]=n;
        if(n>max[j])max[j]=n;
      }
    }
    for(let j=0;j<2;j++){
      lo=Math.min(lo,min[j]);hi=Math.max(hi,max[j]);
      text(ranges[j],Number.isFinite(min[j])?'最小 '+voltage(min[j])+'　最大 '+voltage(max[j]):'—');
    }
    const extent=Math.max(.25,hi,-lo);
    const limit=[.25,.5,1,2,3.3,5,6,9,12,15,18,24,36,48].find(v=>v>=extent-.0001)||Math.ceil(extent);
    lo=lo<-.005?-limit:0;hi=limit;
    const y=v=>bottom-(v-lo)/(hi-lo)*(bottom-top);
    const x=t=>left+(t-start)/secs*width;
    const seg=(a,b,e,f)=>{c.beginPath();c.moveTo(a,b);c.lineTo(e,f);c.stroke()};
    c.font='10px ui-monospace, Menlo, monospace';c.lineWidth=1;c.textBaseline='middle';
    c.textAlign='right';c.fillStyle='#a5c4c5';
    for(let k=0;k<=4;k++){
      const v=lo+(hi-lo)*k/4,yy=Math.round(y(v))+.5;
      c.strokeStyle=v===0?'#527375':'#26494b';
      seg(left,yy,w-right,yy);
      if(k%2===0)c.fillText(tick(v)+(k===4?' V':''),left-5,yy,39);
    }
    for(let k=0;k<=divisions;k++){
      const xx=Math.round(left+width*k/divisions)+.5;
      c.strokeStyle=k%2?'#204145':'#305254';
      seg(xx,top,xx,bottom);
      if(k%2===0){
        const t=secs*(1-k/divisions),ms=secs<1;
        c.textAlign=k===0?'left':k===divisions?'right':'center';
        c.fillText(k===divisions?'0':'−'+tick(ms?t*1000:t)+(ms?' ms':' s'),xx,h-9);
      }
    }
    if(!count){
      c.fillStyle='#d2e8e7';c.font='12px system-ui,sans-serif';c.textAlign='center';
      c.fillText(!SIM.on?'シミュレーションをオンにしてください':!entries.length?'回路に部品を追加してください':inactive?'観測したい端子を選んでください':'計算を待っています',left+width/2,(top+bottom)/2,width-16);
    }
    const cursor=point!==null&&count>0, at=cursor?index(Math.max(first,nearest(start+point*secs))):newest();
    const vx=cursor?x(time[at]):w-right;
    if(cursor){
      c.strokeStyle='#b8d3ce';c.setLineDash([2,3]);seg(vx,top,vx,bottom);c.setLineDash([]);
    }
    for(let j=0;j<2;j++){
      const ch=channels[j],v=count?ch[at]:NaN;
      text(reading[j],voltage(v));
      if(!Number.isFinite(min[j]))continue;
      c.strokeStyle=c.fillStyle=colors[j];c.lineWidth=1.7;c.lineJoin='round';
      if(j===1)c.setLineDash([5,3]);
      c.beginPath();
      let line=false;
      // Keep narrow pulses visible by drawing each occupied pixel column's extrema.
      let col=-1,firstY,prevY,minY,maxY;
      function emit(){
        if(col<0)return;
        if(!line){c.moveTo(col,firstY);line=true}
        else c.lineTo(col,firstY);
        if(maxY-minY>.5){c.lineTo(col,minY);c.lineTo(col,maxY)}
        c.lineTo(col,prevY);
      }
      for(let i=first;i<count;i++){
        const t=index(i),u=ch[t];
        if(!Number.isFinite(u)){emit();col=-1;line=false;continue}
        const xx=Math.round(x(time[t])),yy=y(u);
        if(xx!==col){
          emit();col=xx;firstY=minY=maxY=yy;
        }else{
          minY=Math.min(yy,minY);maxY=Math.max(yy,maxY);
        }
        prevY=yy;
      }
      emit();c.stroke();c.setLineDash([]);
      if(Number.isFinite(v)){
        c.beginPath();c.arc(vx,y(v),cursor?3.7:2.9,0,Math.PI*2);c.fill();
      }
    }
    const lag=cursor?Math.round(1000*(clock-time[at])):0;
    chart.setAttribute('aria-valuenow',String(clamp(Math.round((1-lag/(secs*1000))*100),0,100)));
    chart.setAttribute('aria-valuetext',(cursor?lag+'ミリ秒前':'最新')+'、A '+reading[0].textContent+'、B '+reading[1].textContent);
    const msg=probing!==-1?('AB'[probing]+' の端子か配線を選択・Escで解除'):
      !SIM.on?'回路停止中 ・ 表示は前回の計算値':cursor?lag+' ms 前 ・ '+(held?'記録を固定中':'現在からの差'):
      UI.view==='3d'?'端子はリストから選択':held?'波形をなぞって確認':'A / B で配線から選択';
    text(guide,msg);
    csv.disabled=!count;
  }
  function exportData(){
    if(!count)return;
    const header=['relative_time_s'];
    for(let j=0;j<2;j++){
      const item=entries.find(e=>e.ref===refs[j]);
      // Keep the fixed channel prefix ahead of all user-supplied labels.
      const name=item?(item.name+' ['+item.ref+']').replace(/[\r\n\t]+/g,' ').replace(/"/g,'""'):'off';
      header.push('"'+('AB'[j])+'_V '+name+'"');
    }
    const lines=[header.join(',')];
    for(let i=within(+span.value);i<count;i++){
      const at=index(i);
      lines.push([(time[at]-clock).toFixed(6),...channels.map(ch=>Number.isFinite(ch[at])?ch[at].toFixed(6):'')].join(','));
    }
    const blob=new Blob(['\uFEFF',lines.join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download='haisen-waveform.csv';
    document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  let lastMode='';
  const mode=()=>!SIM.on?'回路停止':held?'固定中':inactive?'待機中':'記録中';
  function ui(){
    lastMode=mode();text(status,lastMode);
    status.dataset.mode=lastMode==='記録中'?'live':'pause';
    if(hold.getAttribute('aria-pressed')!==String(held)){
      hold.setAttribute('aria-pressed',String(held));
      label(hold,held?'記録を再開して新しい波形を表示':'波形の記録だけを止める');
      hold.innerHTML=icon(held?'M7 4v16l12-8Z':'M8 5v14M16 5v14')+'<span class="sc-wide">'+(held?'再開':'固定')+'</span>';
    }
    hold.disabled=inactive&&!held;
    csv.disabled=!count;
  }
  function setChannel(ch,ref){
    refs[ch]=ref;inactive=!refs[0]&&!refs[1];
    held=false;clear();changed();arm(-1);paint();
  }
  function arm(i){
    if(i!==-1&&UI.view==='3d'){
      sel[i].focus();
      if(typeof toast==='function')toast('3D表示ではリストから端子を選べます');
      return;
    }
    probing=i;
    document.getElementById('cv').classList.toggle('sc-probe',i!==-1);
    for(let j=0;j<2;j++)pick[j].setAttribute('aria-pressed',String(i===j));
    paintAt=0;
  }
  function probe(e){
    if(probing===-1||!openNow||!NET||UI.view==='3d'||e.button!==0||e.altKey)return;
    e.preventDefault();e.stopImmediatePropagation();
    bind();
    const conn=connAt(toWorld(e),UI.view);
    const wire=e.target.closest('[data-wid]');
    const ref=conn?conn.c.ref:wire?wire.dataset.wid+':0':null;
    const rootKey=ref?netOf(ref):null;
    const target=entries.find(p=>p.ref===ref)||entries.find(p=>p.rootKey===rootKey);
    if(target)setChannel(probing,target.ref);
    else if(typeof toast==='function')toast('部品につながった端子か配線を選んでください');
  }
  function keepInside(x,y){
    const dx=stage.clientWidth-root.offsetWidth,dy=stage.clientHeight-root.offsetHeight;
    root.style.left=clamp(x,4,Math.max(4,dx-4))+'px';
    root.style.top=clamp(y,4,Math.max(4,dy-4))+'px';
    root.style.bottom='auto';customPosition=true;
  }
  function size(){
    if(!openNow)return;
    if(customPosition)keepInside(root.offsetLeft,root.offsetTop);
    paint();
  }
  function minimize(value){
    mini=value;
    if(mini)arm(-1);
    root.classList.toggle('sc-mini',mini);
    label(fold,mini?'波形を広げる':'波形を折りたたむ');
    fold.setAttribute('aria-expanded',String(!mini));
    fold.innerHTML=icon(mini?'M5 12h14M12 5v14':'M5 12h14');
    size();
  }
  function watchKey(e){
    if(!openNow||e.key!=='Escape')return;
    if(probing!==-1){e.preventDefault();e.stopPropagation();arm(-1)}
  }
  function activate(){
    held=!held;if(!held)clear();else point=null;
    ui();paint();
  }
  function mount(){
    stage=document.querySelector('.stage');
    if(!stage)return;
    const styleEl=document.createElement('style');styleEl.textContent=style;
    document.head.appendChild(styleEl);
    root=document.createElement('section');root.id='labScope';root.hidden=true;
    root.setAttribute('aria-label','2チャンネル電圧モニター');
    root.innerHTML=markup;stage.appendChild(root);
    chart=find('canvas');ctx=chart.getContext('2d');
    grip=find('.sc-grip');status=find('.sc-monitor');guide=find('.sc-guide');
    sel=all('.sc-picker select');pick=all('.sc-pick');reading=all('.sc-reading');ranges=all('.sc-range');
    span=ctrl('span');hold=ctrl('hold');csv=ctrl('csv');fold=ctrl('fold');
    span.onchange=()=>{point=null;paint()};
    hold.onclick=activate;csv.onclick=exportData;
    fold.onclick=()=>minimize(!mini);ctrl('close').onclick=close;
    for(let j=0;j<2;j++){
      sel[j].onchange=()=>setChannel(j,sel[j].value);
      pick[j].onclick=()=>{arm(probing===j?-1:j);paint()};
    }
    document.getElementById('cv').addEventListener('pointerdown',probe,true);
    document.addEventListener('keydown',watchKey,true);
    root.addEventListener('keydown',e=>{
      e.stopPropagation();
      if(e.key==='Escape'&&e.target.tagName!=='SELECT'){
        e.preventDefault();
        if(point!==null){point=null;paint()}else close();
      }
    });
    grip.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;
      grip.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,dx:e.clientX-root.offsetLeft,dy:e.clientY-root.offsetTop};
    });
    grip.addEventListener('pointermove',e=>{if(drag&&e.pointerId===drag.id)keepInside(e.clientX-drag.dx,e.clientY-drag.dy)});
    grip.addEventListener('lostpointercapture',()=>{drag=null});
    const trace=e=>{
      const r=chart.getBoundingClientRect();
      point=clamp((e.clientX-r.left-left)/(r.width-left-right),0,1);paint();
    };
    chart.addEventListener('pointermove',trace);
    chart.addEventListener('pointerdown',e=>{chart.setPointerCapture(e.pointerId);trace(e)});
    chart.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){point=null;paint()}});
    chart.addEventListener('blur',()=>{point=null;paint()});
    chart.addEventListener('keydown',e=>{
      if(e.key==='ArrowLeft'||e.key==='ArrowRight')point=clamp((point??1)+(e.key==='ArrowLeft'?-.01:.01),0,1);
      else if(e.key==='Home')point=0;
      else if(e.key==='End')point=null;
      else return;
      e.preventDefault();paint();
    });
    if(typeof ResizeObserver==='function'){
      const observer=new ResizeObserver(size);observer.observe(stage);observer.observe(chart);
    }else window.addEventListener('resize',size);
  }
  function announce(on){
    const btn=document.getElementById('scopeBtn');
    if(btn){btn.setAttribute('aria-expanded',String(on));btn.setAttribute('aria-controls','labScope')}
  }
  function reset(){
    refs=['',''];roots=['',''];indices=[-1,-1];inactive=false;
    net=nodes=null;entries=[];held=false;lastMode='';clear();
    if(openNow){
      arm(-1);if(NET&&DOC)bind();ui();paint();
    }
  }
  function open(){
    if(!root)mount();
    if(!root)return;
    if(openNow){minimize(false);return}
    caller=document.activeElement;
    openNow=true;root.hidden=false;announce(true);
    root.style.removeProperty('top');root.style.removeProperty('left');root.style.removeProperty('bottom');
    customPosition=false;minimize(false);
    held=false;clear();net=nodes=null;
    if(NET&&DOC)bind();ui();paint();
    fold.focus({preventScroll:true});
  }
  function close(){
    if(!openNow)return;
    openNow=false;arm(-1);root.hidden=true;announce(false);
    if(caller?.isConnected&&typeof caller.focus==='function')caller.focus({preventScroll:true});
  }
  window.LabScope={open,close,reset,sample,step};
})();
