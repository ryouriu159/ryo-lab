// Circuit inspector. Circuit topology is shared with the solver (including
// both drawings and the breadboard's internal contacts). Never edits DOC.
(function(){
  'use strict';
  const required = {
    battery:['p','n'], psu:['p','n'], led:['a','k'], resistor:['1','2'],
    ecap:['p','n'], ccap:['1','2'], cds:['1','2'], motor:['1','2'],
    buzzer:['p','n'], servo:['v','g','s'], tact:['1','3'], npn:['b','c','e'],
    seg7:['c3'], seg7a:['1'], hc00:['14','7'], ne555:['8','1','4']
  };
  const opposing = {
    battery:[['p','n']], psu:[['p','n']],
    rpi:[['1','6'],['2','6'],['1','2']], arduino:[['b2','t1'],['b3','t1'],['b2','b3']],
    hc00:[['14','7']], ne555:[['8','1']], mcp3208:[['16','9'],['16','14']],
    led:[['a','k']], ecap:[['p','n']], ccap:[['1','2']], resistor:[['1','2']],
    cds:[['1','2']], tact:[['1','3']], motor:[['1','2']], buzzer:[['p','n']]
  };
  const supplies = new Set(['battery','psu','rpi','arduino','hc00','ne555','mcp3208']);
  const levels={bad:0,warn:1,open:2};
  const label={bad:'注意',warn:'要確認',open:'未接続'};
  let cache=null;
  function brief(ref){
    const inf=NET.info[ref];
    if(!inf)return '';
    const text=String(inf.name||inf.pin).split('（')[0];
    if(inf.part.type==='tact')return (+inf.pin<3?'左側':'右側');
    return text;
  }
  function structural(){
    const nodes=[],lookup=new Map(),issues=[],parts=new Map(),supplyFaults=new Set();
    const wiresByNet=new Map();
    const wireIssues=[];
    const contacts=new Map();
    for(const part of DOC.parts)if(!TYPES[part.type].isBoard)parts.set(part.id,part);
    for(const entries of Object.values(NET.pts.bb)){
      const hole=entries.find(q=>q.board);
      if(!hole)continue;
      const info=NET.info[hole.ref];
      const k=hole.part+':'+info.bus;
      contacts.set(k,(contacts.get(k)||0)+entries.filter(q=>q.kind==='wire'||q.kind==='lead').length);
    }
    for(const [wireIndex,w] of DOC.wires.entries()){
      const root=netOf(w.id+':0');
      if(!wiresByNet.has(root))wiresByNet.set(root,[]);
      wiresByNet.get(root).push(w);
      const loose=[];
      for(const [i,pt] of [[0,w.pts[0]],[1,w.pts[w.pts.length-1]]]){
        const items=NET.pts[w.view][key(pt[0],pt[1])]||[];
        if(!items.some(x=>x.wire!==w.id)){
          loose.push({i,pt,reason:'free'});
          continue;
        }
        if(w.view!=='bb')continue;
        const hole=items.find(x=>x.board);
        if(!hole)continue;
        const info=NET.info[hole.ref];
        // The four supply rails may be pre-wired for later use.
        if(/^[a-j]\d+$/i.test(hole.pin)&&contacts.get(hole.part+':'+info.bus)===1){
          loose.push({i,pt,reason:'bus',name:info.name||info.pin});
        }
      }
      if(loose.length){
        const free=loose.some(x=>x.reason==='free');
        const idx=wireIndex+1;
        const place=loose.length===2?'両端':(loose[0].i?'終点':'始点');
        const holes=loose.filter(x=>x.reason==='bus').map(x=>x.name).join('・');
        const msg=(free?'穴や端子から外れた端があります。途中の交差だけでは接続されません。':'')+
          (holes?holes+' とつながる列に、ほかの端子や配線がありません。部品の脚と同じ接点につながる列か確認しましょう。':'');
        wireIssues.push({code:'wire-end',level:'open',id:w.id,view:w.view,pts:loose.map(x=>x.pt),title:'配線 '+idx+' の'+place+'を確認',text:msg});
      }
    }
    for(const [root,refs] of Object.entries(NET.nets)){
      const pins=refs.filter(ref=>NET.info[ref]&&!NET.info[ref].board);
      if(!pins.length)continue;
      const wireList=wiresByNet.get(root)||[];
      const partsOnNet=new Set(pins.map(ref=>NET.info[ref].part.id));
      const node={root,pins,wires:wireList,partsOnNet};
      lookup.set(root,node);
      // Hide duplicate pins bonded inside a component, e.g. Pi ground headers.
      if(partsOnNet.size<2&&!wireList.length)continue;
      const visible=pins.filter(ref=>{
        const inf=NET.info[ref];
        const via=(view,x,y)=>x!=null&&(NET.pts[view][key(x,y)]||[]).some(q=>q.wire||q.part!==inf.part.id);
        return via('bb',inf.x,inf.y)||via('sch',inf.sx,inf.sy);
      });
      node.visible=visible.length?visible:pins;
      node.names=Array.from(new Set(node.visible.map(ref=>{
        const inf=NET.info[ref];return inf.part.label+' '+brief(ref);
      })));
      node.onlySch=new Set(pins.map(ref=>NET.uf.bb.find(ref))).size>1;
      nodes.push(node);
    }
    for(const p of parts.values()){
      const ref=i=>p.id+':'+i;
      const names=ids=>ids.map(i=>brief(ref(i))).join('・');
      const target=(code,level,title,text,pins)=>issues.push({code,level,id:p.id,title:p.label+'　'+title,text,refs:pins.map(ref)});
      let bridged=false;
      for(const ids of opposing[p.type]||[]){
        if(netOf(ref(ids[0]))!==netOf(ref(ids[1])))continue;
        const power=supplies.has(p.type);
        if(power)supplyFaults.add(p.id);
        target(power?'power-bridge':'bypass',power?'bad':'warn',power?'電源端子の直結':'両端が同じ接点',
          names(ids)+'が導線や基板の内部でつながっています。'+
          (power?'電源と戻り線の経路をたどり、つなぐ列を確認しましょう。':p.type==='tact'?'スイッチを押さなくても左右がつながります。':'部品の両端に電位差が生じません。配線の経路と部品の位置を確認しましょう。'),ids);
        bridged=true;break;
      }
      if(bridged)continue;
      const missing=(required[p.type]||[]).filter(i=>{
        const n=lookup.get(netOf(ref(i)));
        return n&&n.partsOnNet.size===1;
      });
      if(missing.length){
        target('missing-pin','open','接続先のない端子',names(missing)+'からほかの部品に到達できません。穴を共有する列や電源レール、回路図の端点を確認しましょう。',missing);
      }
    }
    issues.unshift(...wireIssues);
    return {net:NET,nodes,parts,issues,supplyFaults};
  }
  function active(){return !!(SIM.on&&!SIM.dirty&&NET);}
  function runtime(c){
    const result=[];
    if(!active())return result;
    for(const warning of SIM.warnings||[]){
      const p=c.parts.get(warning.p);
      if(!p)continue;
      const level=warning.lv==='bad'?'bad':'warn';
      let title=TYPES[p.type].name,text=warning.t,code='simulation',refs;
      const pin=i=>p.id+':'+i;
      const voltage=i=>SIM.V[netOf(pin(i))];
      const current=tag=>Math.abs((SIM.I||{})[p.id+'|'+tag]||0);
      if(p.type==='led'||p.type==='ecap'){
        const led=p.type==='led',a=led?'a':'p',b=led?'k':'n';
        const drop=voltage(a)-voltage(b);
        refs=[pin(a),pin(b)];
        if(drop<(led?-1.2:-.5)){
          title='極性を確認';code='reversed';
          text=brief(pin(a))+'側の電位が'+brief(pin(b))+'側より '+fmtV(-drop)+' 低くなっています。部品の向きと、両端の配線を確認しましょう。';
        }else if(led){
          title='LEDの電流';code='led-current';
          text='計算値は '+fmtI(current('D'))+'。直列の抵抗が入っているか、抵抗値が小さすぎないか確認しましょう。';
        }
      }else if(p.type==='resistor'){
        title='抵抗の消費電力';code='resistor-power';
        text='計算値は '+(current('R')**2*p.props.r*1000).toFixed(0)+' mW。シミュレーターの判定基準（250 mW）を超えています。電圧と抵抗値を確認しましょう。';
      }else if(['psu','battery','rpi','arduino'].includes(p.type)){
        const gpio=String(warning.t).match(/^GPIO(\d+)\s/);
        if(gpio){
          title='GPIO'+gpio[1]+' の出力電流';code='gpio-current';
          refs=[pin(BCM_TO_PHYS[+gpio[1]])];
          text='計算値は '+fmtI(current('g'+gpio[1]))+'。ほかの出力ピンや電源レールと直結していないか確認しましょう。';
        }else{
          if(c.supplyFaults.has(p.id))continue;
          title='電源電流が大きい';code='supply-current';
          const rail=String(warning.t).startsWith('3.3V')?'3v3':'5v';
          text=(p.type==='rpi'||p.type==='arduino'?(rail==='3v3'?'3.3V':'5V')+' の':'')+'計算値は '+fmtI(current(p.type==='rpi'||p.type==='arduino'?rail:'src'))+'。抵抗を通らずに電源から戻り線へつながる箇所を探しましょう。';
        }
      }
      result.push({level,code,id:p.id,title:p.label+'　'+title,text,refs});
    }
    return result;
  }
  function inspect(){
    if(!DOC||!NET)return {issues:[],nets:[],count:0};
    if(!cache||cache.net!==NET)cache=structural();
    const issues=cache.issues.concat(runtime(cache)).sort((a,b)=>levels[a.level]-levels[b.level]);
    return {issues,nets:cache.nodes,count:cache.parts.size};
  }
  let dlg=null,tab='issues',snapshot=null,issueSignature='',oldNET=null,timer=0;
  const q=s=>dlg.querySelector(s);
  const arrow='<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h10m-4-4 4 4-4 4"/></svg>';
  function create(){
    const style=document.createElement('style');
    style.textContent=`#labCheck{
 --lc-ac:#006c63;--lc-pill:#dff3ee;--lc-amber:#844700;--lc-paper:#fff4dd;
 --lc-red:#a53526;--lc-rose:#ffebe8;
 width:min(626px,calc(100vw - 28px));max-width:none;max-height:calc(100dvh - 36px);
 border:1px solid var(--line);border-radius:16px;padding:0;margin:auto;background:var(--panel);
 color:var(--ink);font:13px/1.6 var(--font-ui);box-shadow:0 20px 80px #061a2752;overflow:hidden
}
#labCheck[open]{display:flex;flex-direction:column}
#labCheck::backdrop{background:rgba(6,24,30,.48)}
#labCheck .lc-top,#labCheck .lc-controls,#labCheck .lc-foot{flex:none}
#labCheck .lc-top{display:flex;align-items:center;gap:15px;padding:20px 22px;color:#fff;background:#123b38}
#labCheck .lc-top>div{min-width:0;flex:1}
#labCheck .lc-top h2{margin:0;font-size:19px;line-height:1.5;color:inherit;letter-spacing:.045em}
#labCheck .lc-top small{display:block;font-size:12px;color:#c6e7df;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
#labCheck .lc-icon{flex:none;color:#91e9d2}
#labCheck button{border:0;background:none;color:inherit;padding:0;min-height:40px;border-radius:7px;font-size:13px;font-weight:600}
#labCheck button:focus-visible,#labCheck input:focus-visible{outline:2px solid var(--lc-ac);outline-offset:-2px}
#labCheck .lc-close{border:1px solid #ffffff55;min-width:40px;font-size:23px;line-height:1}
#labCheck .lc-close:focus-visible{outline-color:white}
#labCheck .lc-controls{padding:14px 22px 0;display:flex;gap:10px;border-bottom:1px solid var(--line)}
#labCheck .lc-controls button{border-radius:0;padding:0 10px 8px;color:var(--ink-2);border-bottom:3px solid transparent}
#labCheck .lc-controls button[aria-pressed=true]{color:var(--lc-ac);border-bottom-color:currentColor}
#labCheck .lc-controls span{display:inline-block;margin-left:7px;color:var(--ink-2);font:12px/20px var(--font-mono);min-width:21px;padding:0 5px;background:var(--panel-2);border-radius:16px}
#labCheck .lc-controls button[aria-pressed=true] span{background:var(--lc-pill);color:var(--lc-ac)}
#labCheck .lc-tools{display:flex;align-items:center;gap:10px;flex:none;margin:14px 22px 0}
#labCheck .lc-tools input{border:1px solid var(--line);border-radius:7px;padding:9px 11px;min-width:0;flex:1;background:var(--panel-2);font-size:14px}
#labCheck .lc-tools span{font:12px var(--font-mono);color:var(--ink-2)}
#labCheck .lc-body{overflow:auto;overscroll-behavior:contain;min-height:0;padding:14px 22px 16px;scrollbar-gutter:stable}
#labCheck p{margin:0}
#labCheck .lc-state{display:flex;align-items:center;gap:9px;color:var(--ink-2);font-size:12px;margin-bottom:12px}
#labCheck .lc-state:before{content:"";width:7px;height:7px;background:currentColor;border-radius:50%;flex-shrink:0}
#labCheck .lc-state[data-live=on]:before{background:var(--lc-ac)}
#labCheck .lc-ready{background:var(--lc-pill);color:var(--lc-ac);padding:16px 18px;border-radius:10px}
#labCheck .lc-ready b{display:block;font-size:15px;margin-bottom:4px}
#labCheck .lc-ready button{margin-top:8px;text-decoration:underline;text-underline-offset:4px}
#labCheck .lc-issue{padding:13px 0;border-top:1px solid var(--line-2)}
#labCheck .lc-issue:last-child{padding-bottom:0}
#labCheck .lc-issue h3{margin:0 0 5px;font-size:14px;line-height:1.7;overflow-wrap:anywhere}
#labCheck .lc-level{display:inline-block;vertical-align:1px;border-radius:4px;margin-right:8px;font-size:11px;line-height:1.9;padding:0 7px;color:var(--lc-amber);background:var(--lc-paper)}
#labCheck .lc-issue[data-lv=bad] .lc-level{color:var(--lc-red);background:var(--lc-rose)}
#labCheck .lc-issue p,#labCheck .lc-network .lc-pins{color:var(--ink-2);font-size:13px;overflow-wrap:anywhere}
#labCheck .lc-jump{display:flex;align-items:center;justify-content:space-between;text-align:left;gap:14px;width:100%;color:var(--lc-ac)}
#labCheck .lc-jump:not(.lc-network){width:auto;gap:7px}
#labCheck .lc-jump svg{flex:none}
#labCheck .lc-network{border-top:1px solid var(--line-2);border-radius:0;padding:12px 3px;font-weight:400;gap:10px}
#labCheck .lc-network .lc-left{flex:1;min-width:0}
#labCheck .lc-network .lc-pins{display:block;color:var(--ink);font-weight:500}
#labCheck .lc-network small{font-size:11.5px;color:var(--ink-2)}
#labCheck .lc-network .lc-v{font:500 13px var(--font-mono);white-space:nowrap}
#labCheck .lc-foot{background:var(--panel-2);border-top:1px solid var(--line);padding:12px 22px;color:var(--ink-2);font-size:11.5px}
#labCheck .lc-zero{padding:20px 4px;color:var(--ink-2);font-size:13px}
@media(hover:hover){#labCheck .lc-network:hover{background:var(--panel-2)}#labCheck .lc-close:hover{background:#ffffff26}#labCheck .lc-jump:not(.lc-network):hover{text-decoration:underline;text-underline-offset:4px}}
@media(max-width:550px){
 #labCheck{max-height:calc(100dvh - 40px - env(safe-area-inset-bottom,0px));width:calc(100vw - 22px);border-radius:13px}
 #labCheck .lc-top{gap:10px;padding:16px}#labCheck .lc-top h2{font-size:17px}
 #labCheck .lc-controls,#labCheck .lc-body,#labCheck .lc-foot{padding-left:16px;padding-right:16px}
 #labCheck .lc-controls{padding-top:10px;gap:4px}#labCheck .lc-controls button{font-size:13px;padding-inline:6px}
 #labCheck .lc-tools{margin:10px 16px 0}#labCheck .lc-tools input{font-size:16px}
 #labCheck .lc-top .lc-icon{width:26px}
 #labCheck .lc-network{padding-inline:0}
}
@media(max-height:480px){#labCheck .lc-top{padding-block:6px}#labCheck .lc-top small,#labCheck .lc-icon{display:none}#labCheck .lc-controls{padding-top:5px}#labCheck .lc-foot{padding-block:4px}}
:root[data-theme="dark"] #labCheck{--lc-ac:#85e1cf;--lc-pill:#183b36;--lc-amber:#ffd28d;--lc-paper:#462f15;--lc-red:#ffb7ac;--lc-rose:#49231e}
@media(prefers-color-scheme:dark){:root:not([data-theme="light"]) #labCheck{--lc-ac:#85e1cf;--lc-pill:#183b36;--lc-amber:#ffd28d;--lc-paper:#462f15;--lc-red:#ffb7ac;--lc-rose:#49231e}}`;
    document.head.append(style);
    dlg=document.createElement('dialog');
    dlg.id='labCheck';
    dlg.setAttribute('aria-labelledby','lcTitle');
    dlg.innerHTML=`
      <div class="lc-top">
        <svg class="lc-icon" aria-hidden="true" width="35" height="35" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="24" height="24" rx="5"/><circle cx="9" cy="10" r="2.5"/><path d="M11.5 10H16l3 3M9 12.5v5M9 21h3"/><circle cx="22" cy="21" r="7" fill="#123b38"/><path d="m19 21 2 2 4-4m2.2 7 4 4"/></svg>
        <div><h2 id="lcTitle">回路チェック</h2><small class="lc-name"></small></div>
        <button class="lc-close" type="button" aria-label="回路チェックを閉じる" autofocus>×</button>
      </div>
      <div class="lc-controls" role="group" aria-label="診断内容">
        <button type="button" data-lc-tab="issues">診断結果<span></span></button>
        <button type="button" data-lc-tab="nets">接続一覧<span></span></button>
      </div>
      <div class="lc-tools" hidden><input type="search" aria-label="部品名・端子名で接続を検索" placeholder="LED1、GPIO25 など" autocomplete="off" spellcheck="false"><span></span></div>
      <div class="lc-body">
        <div class="lc-state"></div>
        <div class="lc-issues"></div>
        <div class="lc-nets" hidden></div>
      </div>
      <div class="lc-foot">診断はシミュレーター内の接続と計算値に基づきます。実機の動作や安全性は保証しません。</div>`;
    document.body.append(dlg);
    dlg.addEventListener('keydown',e=>e.stopPropagation());
    dlg.addEventListener('click',e=>{
      if(e.target===dlg){
        const r=dlg.getBoundingClientRect();
        if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom)close();
        return;
      }
      const b=e.target.closest('button');
      if(!b)return;
      if(b.classList.contains('lc-close'))return close();
      if(b.hasAttribute('data-lc-tab')){
        tab=b.dataset.lcTab;
        refresh(true);
        if(!b.closest('.lc-controls'))q('.lc-controls [data-lc-tab="nets"]').focus();
      }else if(b.hasAttribute('data-lc-jump')){
        if(!snapshot||NET!==oldNET)return refresh(true);
        const i=Number(b.dataset.lcJump);
        const item=snapshot[tab][i];
        if(item)jump(item);
      }
    });
    q('.lc-tools input').addEventListener('input',()=>{listNets();q('.lc-body').scrollTop=0});
  }
  function listNets(){
    const query=q('.lc-tools input').value.normalize('NFKC').trim().toLowerCase();
    const entries=[];
    snapshot.nets.forEach((n,i)=>{
      if(query&&!n.names.join(' ').normalize('NFKC').toLowerCase().includes(query))return;
      entries.push('<button class="lc-jump lc-network" type="button" data-lc-jump="'+i+'"><span class="lc-left"><span class="lc-pins">'+esc(n.names.join('　·　'))+'</span><small>'+n.wires.length+' 本の配線'+(n.onlySch?'　回路図で接続':'')+'</small></span><span class="lc-v"></span>'+arrow+'</button>');
    });
    q('.lc-nets').innerHTML=entries.join('')||'<p class="lc-zero">'+(query?'一致する接続がありません。':'部品と配線をつなぐと、同じ電位の端子がまとまって表示されます。')+'</p>';
    q('.lc-tools span').textContent=entries.length+' / '+snapshot.nets.length;
    voltages();
  }
  function voltages(){
    for(const b of dlg.querySelectorAll('.lc-network')){
      const n=snapshot.nets[Number(b.dataset.lcJump)];
      const v=SIM.V[n.root];
      const reading=active()&&Number.isFinite(v)?fmtV(v):'—';
      const holder=b.querySelector('.lc-v');
      if(holder.textContent!==reading)holder.textContent=reading;
    }
  }
  function listIssues(force){
    const rows=q('.lc-issues'),{issues,nets,count}=snapshot;
    const sign=JSON.stringify(issues.map(x=>[x.id,x.code,x.level,x.title]));
    if(!force&&sign===issueSignature){
      // Keep keyboard focus and scroll stable when only the readings change.
      rows.querySelectorAll('.lc-issue p').forEach((el,i)=>{
        if(el.textContent!==issues[i].text)el.textContent=issues[i].text;
      });
      return;
    }
    issueSignature=sign;
    if(!issues.length){
      const hasParts=count>0,hasNets=nets.length>0;
      const title=!hasParts?'部品を追加しましょう':!hasNets?'回路を組み立てましょう':'現在、検出した指摘はありません';
      const msg=!hasParts?'部品棚やサンプルから回路を作ると、端子と配線を確認できます。':!hasNets?'端子どうしをつないでから、もう一度チェックしてください。':'同じ接点につながる端子を一覧で表示し、回路上で場所を確認できます。';
      rows.innerHTML='<div class="lc-ready"><b>'+title+'</b>'+msg+(hasNets?'<br><button type="button" data-lc-tab="nets">接続を見る →</button>':'')+'</div>';
      return;
    }
    rows.innerHTML=issues.map((x,i)=>'<section class="lc-issue" data-lv="'+x.level+'" data-code="'+x.code+'"><h3><span class="lc-level">'+label[x.level]+'</span>'+esc(x.title)+'</h3><p>'+esc(x.text)+'</p><button type="button" class="lc-jump" aria-label="'+esc(x.title)+' の位置を表示" data-lc-jump="'+i+'">位置を表示'+arrow+'</button></section>').join('');
  }
  function refresh(force){
    if(!dlg||!dlg.open)return;
    snapshot=inspect();
    const {count,issues,nets}=snapshot;
    if(NET!==oldNET)force=true;
    oldNET=NET;
    if(force){
      q('.lc-name').textContent=(DOC.name||'無題の回路')+'　·　部品 '+count+' 点　配線 '+DOC.wires.length+' 本';
      for(const b of dlg.querySelectorAll('.lc-controls button'))b.setAttribute('aria-pressed',String(b.dataset.lcTab===tab));
      q('.lc-issues').hidden=tab!=='issues';
      q('.lc-tools').hidden=q('.lc-nets').hidden=tab!=='nets';
      q('.lc-body').scrollTop=0;
      q('.lc-controls [data-lc-tab=nets] span').textContent=nets.length;
    }
    const issueCount=q('.lc-controls [data-lc-tab=issues] span');
    if(issueCount.textContent!==String(issues.length))issueCount.textContent=issues.length;
    const state=q('.lc-state');
    let message=!SIM.on?'シミュレーション停止中。接続だけを診断しています。':SIM.dirty?'計算中…':tab==='nets'?'行を選ぶと端子を強調表示します。電位は各回路の基準点からの値です。':'接続と電圧・電流を確認中';
    if(UI.guide)message+='　手順に関わらず回路全体が対象です。';
    if(state.textContent!==message)state.textContent=message;
    state.dataset.live=active()?'on':'off';
    if(tab==='issues')listIssues(force);
    else if(force)listNets();
    else voltages();
  }
  function clearMarker(){
    clearTimeout(timer);
    document.getElementById('lcMarker')?.remove();
  }
  function jump(item){
    const isNet=!!item.pins;
    const p=!isNet&&partById(item.id);
    let view=item.view||((UI.view==='sch'&&(!p||TYPES[p.type].sch))?'sch':'bb');
    let refs=item.visible||item.refs||[];
    if(view==='sch'&&refs.some(r=>NET.info[r]?.sx==null))view='bb';
    const points=(item.pts||[]).slice();
    for(const ref of refs){
      const inf=NET.info[ref];
      if(inf)points.push(view==='bb'?[inf.x,inf.y]:[inf.sx,inf.sy]);
    }
    const paths=(item.wires||[]).filter(w=>w.view===view);
    const bounds=points.slice();
    for(const w of paths)for(const t of w.pts)bounds.push(t);
    if(p&&(!points.length||p.type!=='rpi'&&p.type!=='arduino')){
      const [x,y,w,h]=worldBox(p,view);
      bounds.push([x,y],[x+w,y+h]);
    }
    if(!bounds.length)return;
    close();
    if(UI.guide)guideGo('close');
    document.body.classList.remove('m-side','m-lib');
    UI.sel=item.id||null;
    if(p||item.id)setTab('prop');
    const {width,height}=document.getElementById('cv').getBoundingClientRect();
    const cam=UI.cam[view];
    let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
    for(const [x,y] of bounds){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}
    cam.s=clamp(Math.min((width-54)/(x1-x0+50),(height-90)/(y1-y0+50)),.3,3.6);
    cam.x=width/2-(x0+x1)*cam.s/2;cam.y=height/2-(y0+y1)*cam.s/2;
    setView(view);
    refreshInspector();
    updateToolbar();
    clearMarker();
    const ns='http://www.w3.org/2000/svg';
    const marker=document.createElementNS(ns,'g');
    marker.id='lcMarker';
    marker.setAttribute('pointer-events','none');
    marker.setAttribute('aria-hidden','true');
    const color=isNet?'#008d80':'#d0500f';
    const draw=(type,attrs)=>{
      const el=document.createElementNS(ns,type);
      for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
      marker.appendChild(el);
    };
    for(const path of paths){
      const coords=path.pts.map(v=>v.join(',')).join(' ');
      draw('polyline',{points:coords,fill:'none',stroke:color,'stroke-linecap':'round','stroke-linejoin':'round','stroke-width':7/cam.s,opacity:.4});
    }
    for(const [cx,cy] of points){
      const ring={cx,cy,r:Math.max(4,8/cam.s),fill:'none'};
      draw('circle',{...ring,stroke:'white','stroke-width':5/cam.s});
      draw('circle',{...ring,stroke:color,'stroke-width':2.7/cam.s});
    }
    document.getElementById('world').appendChild(marker);
    timer=setTimeout(clearMarker,7000);
  }
  function close(){if(dlg?.open)dlg.close();}
  function open(which){
    if(!DOC||!NET)return;
    if(!dlg)create();
    clearMarker();
    tab=which==='nets'?'nets':'issues';
    q('.lc-tools input').value='';
    if(!dlg.open)dlg.showModal();
    refresh(true);
  }
  function reset(){
    close();cache=null;oldNET=null;snapshot=null;issueSignature='';
    if(dlg)clearMarker();
  }
  function tick(){if(dlg?.open)refresh(false);}
  window.LabCheck={open,close,reset,tick,inspect};
})();
