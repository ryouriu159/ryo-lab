/* Original vector artwork for the 2D workbench.
   The board, library thumbnails and 3D decals use the same SVG primitives.
   Netlist connections come exclusively from the existing part definitions. */
(function () {
  'use strict';
  const types = TYPES;
  const paint = key => 'url(#pcb-' + key + ')';
  const gradient = (key, stops, direction = 'x') =>
    '<linearGradient id="pcb-' + key + '" x1="0" y1="0" x2="' +
      (direction==='y'?0:1) + '" y2="' + (direction==='x'?0:1) + '">' +
      stops.map((c,i) => '<stop offset="' + i / (stops.length-1) + '" stop-color="' + c + '"/>').join('') +
    '</linearGradient>';
  const rect = (x,y,w,h,fill,r=0,stroke='none',t=.65) =>
    '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+t+'"/>';
  const dot = (x,y,r,fill,stroke='none',t=.6) =>
    '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+t+'"/>';
  const path = (d,fill,stroke='none',t=.8,opacity=1) =>
    '<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+t+'" opacity="'+opacity+'"/>';
  const line = (d,stroke,t=.8,opacity=1) => path(d,'none',stroke,t,opacity);
  const label = (x,y,txt,size=4.2,fill='#edf8eb',anchor='start') =>
    '<text font-family="monospace" font-weight="600" font-size="'+size+'" x="'+x+'" y="'+y+'" fill="'+fill+'" text-anchor="'+anchor+'">'+txt+'</text>';
  const body = art => '<g data-body="1">'+art+'</g>';
  const many = (n,fn) => Array.from({length:n},(_,i)=>fn(i)).join('');
  const silver = paint('silver'), black=paint('black'), nickel=paint('nickel'), gold=paint('gold');
  const palette = [
    gradient('jade',['#168365','#0e7661','#095742'],'xy'),
    gradient('ocean',['#1499a5','#147698','#115571'],'xy'),
    gradient('silver',['#76858c','#d0d9dc','#ffffff','#c1cbcf','#9ba9ae','#e4e7e7','#8f9ba2']),
    gradient('nickel',['#fafbf9','#adb8bd','#dce3e7','#78898d'],'xy'),
    gradient('black',['#495057','#252930','#1d2026','#17191c'],'xy'),
    gradient('gold',['#fde998','#c38b38','#ffe392','#ae7426'],'xy'),
    gradient('cream',['#efebdd','#ffe7b9','#caa572','#b28d63'],'y'),
    gradient('case',['#e3e3dd','#fafaf6','#f5f4ef','#dddfdb'],'y'),
    gradient('cell',['#9c3913','#e4742d','#ffb957','#d25d1c','#92330c'],'y'),
    gradient('slot',['#9b9d99','#b8bab7','#e2e2dc'],'y')
  ].join('');
  const defs=typeof document!=='undefined' && document.querySelector('#cv defs');
  if (defs?.insertAdjacentHTML && !defs.querySelector('#pcb-jade')) defs.insertAdjacentHTML('beforeend',palette);

  // Several hundred contacts share a handful of paths to keep panning light.
  function joints(positions) {
    return path(positions.map(([x,y])=>'M'+x+' '+y+'h5v3H'+x+'Z').join(''),nickel) +
      path(positions.map(([x,y])=>'M'+(x+1)+' '+y+'h3v3h-3Z').join(''),'#23312e') +
      path(positions.filter((_,i)=>i%3===1).map(([x,y])=>'M'+(x+1)+' '+y+'h3v3h-3Z').join(''),'#c69a6c');
  }
  function vias(coords) {
    const holes=coords.map(([x,y])=>'M'+x+' '+y+'h.01').join('');
    return '<g stroke-linecap="round">'+line(holes,'#97c69a',2,.8)+line(holes,'#133d3f',1.1)+'</g>';
  }
  function mount(x,y) {
    return dot(x,y,7.4,gold,'#e8d590') + dot(x,y,5,'#192c2e','#805830',1) + dot(x,y,3.8,'#283b40');
  }
  function chip(x,y,w,h,n) {
    const pins=many(n,i=>'M'+(x+2+i*(w-4)/(n-1)).toFixed(1)+' '+(y-3)+'v4m0 '+(h-2)+'v4');
    return line(pins,'#314649',1.9)+line(pins,'#ced6d4',1.2) +
      rect(x,y,w,h,black,1,'#161d1c') + dot(x+2.5,y+2.5,.85,'#121913','#566463',.35);
  }
  function sockets(x,y,w,h,accent){
    return rect(x,y,w,h,silver,1.8,'#545d61',1) +
      rect(x+1.7,y+1.8,w-3.4,h-4,nickel,1,'#e8eded',.8) +
      rect(x+4,y+h*.59,w-8,h*.26,'#414e57',1,'#f1f9f8') +
      rect(x+5,y+h*.61,w-10,h*.14,accent,.4)+
      line(many(7,i=>'M'+(x+8+i*4)+' '+(y+h*.77).toFixed(1)+'v1.6'),'#dcbe70',1.5) +
      line('M'+(x+6)+' '+(y+6)+'v5h8v-5m'+(w-20)+' 0v5h-8v-5','#5f7079',.8,.8) +
      rect(x+6,y+6,8,2,'#6c787d') + rect(x+w-14,y+6,8,2,'#6c787d');
  }
  function ffc(x,y,w) {
    return rect(x,y,w,10,'#323633',1) + rect(x+.6,y+.5,w-1.2,6,'#f2eee6',.6) +
      line(many(Math.floor((w-4)/2),i=>'M'+(x+2+2*i)+' '+(y-2)+'v5'),'#dfb15b',1);
  }
  function raspberry(){
    let s=rect(-200,-72,220,335,paint('jade'),12,'#0d4539',1.2) +
      rect(-198.4,-70.5,216.8,332,'none',11,'#a4dac2',.8) +
      rect(-196,-68,212,326,'none',10,'#15795b',1.6);
    // Fan-out from the CPU and memory into the connector banks.
    const bus=many(10,i=>'M'+(-112+i*4)+' 47v-'+(18+i*1.3).toFixed(1)+'l13 -13v-28') +
      many(10,i=>'M-131 '+(49+i*4)+'h-14l-11 -11h-36') +
      many(10,i=>'M-64 '+(47+i*5)+'h'+(14+i%5*1.8).toFixed(1)+'l'+(i<5?'16 -16':'16 16')+'H4') +
      many(10,i=>'M'+(-112+i*5)+' 101v'+(8+i*2)+'l15 15v35') +
      many(8,i=>'M'+(-139+i*5)+' 159v'+(11+i*2)+'l24 24v23') +
      many(5,i=>'M'+(-162+i*5)+' 157v'+(20+i*2)+'l-14 14v27') +
      many(7,i=>'M-79 '+(157+i*5)+'h21l18 18h40');
    s+=line(bus,'#04362d',2.1,.34)+line(bus,'#a7cd8b',.64,.65);
    s+=line('M-191 -33h125l15 15h62M-193 107h31l19 19h33M-190 201h24l8 8h51l8 8h97M-36 -54h-19l-14 14h-69','#91c593',.85,.8);
    s+=vias([[-175,-29],[-142,18],[-157,49],[-147,73],[-180,81],[-148,104],[-162,107],[-132,117],[-69,129],[-122,182],[-159,209],[-169,182],[-32,65],[-35,53],[-50,145],[-96,199],[-28,161],[-14,-29],[-150,-4],[-135,31],[-36,-54],[-90,-50]]);
    s+=joints([[-178,23],[-171,23],[-164,23],[-157,23],[-178,29],[-171,29],[-164,29],[-157,29],[-165,89],[-165,94],[-165,99],[-174,93],[-174,99],[-134,18],[-127,18],[-120,18],[-134,24],[-127,24],[-120,24],[-54,1],[-54,6],[-54,11],[-55,115],[-55,120],[-55,125],[-45,115],[-45,120],[-45,125],[-130,105],[-137,99],[-143,105],[-136,105],[-174,161],[-174,166],[-173,180],[-166,180],[-86,190],[-79,190],[-72,190],[-65,190],[-58,190],[-51,190],[-88,195],[-68,195],[-48,195],[-183,123],[-173,123],[-183,128],[-173,128],[-183,133],[-173,133],[-39,-44],[-32,-44],[-25,-44],[-17,-44],[-10,-44],[-175,-46],[-175,-41]]);
    s+=mount(-182,-55)+mount(4,-55)+mount(-182,245)+mount(4,245);
    s+=label(-158,-47,'Raspberry Pi',12)+label(-158,-37,'MODEL B   /   40-PIN GPIO',5.1);
    s+=label(-13,-10,'GPIO',5.4,'#e4efcf','end')+label(-9,2,'1',5.7,'#fff6d4','end')+label(-9,192,'39',5.7,'#fff6d4','end');
    s+=label(-172,210,'LAN',4.4)+label(-102,210,'USB',4.4)+label(-51,210,'USB',4.4);
    // Square package on a ceramic carrier.
    s+=rect(-137,32,79,78,'#144537',2,'#b1c49e')+
      rect(-132,37,69,68,black,2,'#111e19',1)+
      rect(-129,40,63,62,'#333f40',2,'#4f5754',.9)+
      rect(-123,46,51,50,nickel,3,'#181f1e')+
      rect(-120,49,45,44,'none',2,'#fff',.55)+
      label(-97.5,69,'ARM',9,'#616c72','middle')+
      label(-97.5,77,'PROCESSOR',4.7,'#667278','middle')+dot(-126,43,1.5,'#dadcc3')+
      line('M-137 37v-5h6M-137 105v5h6M-58 37v-5h-6M-58 105v5h-6','#f6f2cf',1);
    s+=chip(-153,131,41,29,12)+label(-132,147,'LAN',6,'#8d969a','middle')+
      chip(-85,143,23,18,7)+chip(-165,54,16,18,6)+chip(-132,-13,22,17,6);
    s+=ffc(-110,7,44)+ffc(-153,188,42)+label(-82,24,'CSI',4.6)+label(-151,205,'DSI',4.6);
    s+=rect(-172,-17,30,34,nickel,3,'#66797b')+
       rect(-170,-15,26,30,'none',2,'#eff2ee')+label(-157,1,'RF',6,'#6a7674','middle');
    s+=rect(-59,-35,20,11,'#1a3430',2)+rect(-56,-33,14,7,'#cac9c0',1.2);
    s+=label(-14,-34,'PWR',4.4,'#f4f5dc','end')+label(-14,-27,'ACT',4.4,'#f4f5dc','end')+
       rect(-10,-38,6,3,'#a43330',.4,'#e1c188')+rect(-10,-31,6,3,'#338349',.4,'#ccdd97');
    s+=many(3,i=>{
      const y=[-23,32,91][i],w=i===2?16:21,h=i===2?22:34;
      return rect(-199,y,w-2,h,'#374249',2)+rect(-200,y+1,w-2,h-2,silver,1.3,'#6c767d')+
        rect(-199,y+4,4,h-8,'#283331',.8)+rect(-192,y+6,4,h-12,'#7c8e96',.5)+
        line('M-197 '+(y+2)+'h13M-197 '+(y+h-2)+'h13','#fff',.7);
    });
    s+=sockets(-172,215,52,48,'#17212c')+sockets(-114,215,48,48,'#154797')+sockets(-60,215,48,48,'#1f2d35');
    s+=rect(-6,-6,22,202,black,1.6,'#17201b',1.4)+
      path('M-6 -6h12v12h-12z','#be9e39')+
      line(many(19,i=>'M-5 '+(5+i*10)+'h20')+'M5 -5V195','#090f0f',1) +
      path(many(40,i=>'M'+(i%2*10-3)+' '+(Math.floor(i/2)*10-3)+'h6v6h-6Z'),'#836934') +
      path(many(40,i=>'M'+(i%2*10-2)+' '+(Math.floor(i/2)*10-2)+'h4v4h-4Z'),'#ffda76') +
      path(many(40,i=>'M'+(i%2*10-2)+' '+(Math.floor(i/2)*10-2)+'h4l-1 1h-2v2l-1 1Z'),'#fffdc7');
    return body(s);
  }
  const model=raspberry();
  types.rpi.bb=()=>model;
  function uno(){
    let s=rect(-70,-14,270,208,paint('ocean'),8,'#044463',1.2)+
      rect(-68.2,-12.2,266.4,204.4,'none',7,'#65b2c7',.8);
    const lines=many(7,i=>'M'+(i*10)+' 4v'+(21+i*2)+'l20 20v26l'+(23-i)+' '+(23-i)+'v28')+
      many(8,i=>'M'+(90+i*10)+' 4v'+(28+i*3)+'l13 13v58')+
      many(7,i=>'M'+(20+i*10)+' 178v-11l11 -11v-4l15 -15')+
      many(6,i=>'M'+(100+i*10)+' 178v-11l-21 -21v-6')+
      many(4,i=>'M-55 '+(33+i*8)+'h36l8 8H9');
    s+=line(lines,'#00395e',2,.5)+line(lines,'#5fb1b3',.7,.7);
    s+=mount(-55,1)+mount(-55,180)+mount(184,5)+mount(184,179);
    s+=vias([[-18,25],[-18,34],[-18,43],[-18,53],[87,97],[94,93],[101,98],[130,86],[137,86],[144,86],[151,86],[169,86],[40,95],[40,87],[40,73],[69,154],[80,154],[13,148],[26,150]]);
    s+=joints([[-15,68],[-8,68],[-1,68],[6,68],[13,68],[-18,73],[-11,73],[-4,73],[3,73],[10,73],[32,109],[32,115],[32,121],[32,127],[32,133],[184,63],[184,68],[184,73],[184,78],[-53,80],[-46,80],[-39,80],[-32,80],[62,86],[70,86],[78,86],[62,91],[70,91],[78,91]]);
    s+=rect(-70,22,36,44,nickel,2,'#617786')+
      rect(-69,23,34,42,silver,1)+rect(-69,28,6,32,'#1a2e3e',1)+
      rect(-55,27,13,5,'#68808b',1)+rect(-55,56,13,5,'#68808b',1)+
      rect(-70,130,32,40,black,2,'#111b1c')+rect(-70,134,29,32,'#333738',2)+
      rect(-70,135,4,30,'#101517')+line('M-64 137h17','#a1a5aa',.75);
    s+=chip(-20,31,28,25,8)+chip(-52,93,28,18,5)+
      rect(15,31,9,25,nickel,4,'#92a6a6')+rect(16.5,33,6,21,'none',3,'#fff',.8)+
      rect(-32,-7,21,22,'#b8c3c5',2,'#475256')+dot(-21.5,4,7,'#be2d29','#6d2a25')+dot(-21.5,3,5.5,'#e64440');
    s+=label(44,54,'Arduino',12)+rect(107,42,35,15,'none',3,'#e9f2eb',1)+
      label(124,53,'UNO',10,'#fff','middle')+label(45,68,'POWER SUPPLY',6.5)+
      label(45,78,'3V3   /   5V',4.8)+
      label(84,28,'DIGITAL',4.8,'#fff','middle')+label(50,153,'POWER',4.6,'#fff','middle')+
      label(125,153,'ANALOG IN',4.6,'#fff','middle');
    s+=chip(50,110,120,28,14)+label(110,126,'ATmega',8,'#909e9e','middle')+
      line('M54 118v13M165 118v13','#484e50',1.8)+
      rect(154,37,20,30,black,1)+path(many(6,i=>'M'+(157+i%2*10)+' '+(40+Math.floor(i/2)*10)+'h4v4h-4Z'),'#f2cd76');
    s+=many(2,i=>dot(-11+i*25,109,11,'#192324','#151e22',.9)+dot(-11+i*25,108,9.8,nickel)+line('M'+(-18+i*25)+' 108h14m-7 -7v14','#74878b',.6));
    s+=rect(-5,-6,80,12,black,1)+rect(85,-6,80,12,black,1)+
      rect(15,174,70,12,black,1)+rect(95,174,60,12,black,1);
    const pins=types.arduino.pins;
    s+=path(pins.map(p=>'M'+(p.x-2.8)+' '+(p.y-2.8)+'h5.6v5.6h-5.6Z').join(''),'#090e0f','#6a7075',.5);
    s+=pins.map(p=>'<g transform="translate('+p.x+' '+(p.y?171:9)+') rotate(-90)">'+
      label(0,1.3,p.name.replace(/^D(?=\d)/,''),4.2,'#ecffff',p.y?'start':'end')+'</g>').join('');
    return body(s);
  }
  const arduino=uno();
  types.arduino.bb=()=>arduino;

  // X-ray is a live workspace layer. Library tiles and the canvases used by
  // Three.js must always get the unmodified artwork, even during inspection.
  const inspecting=p=>typeof UI!=='undefined' && UI.view==='bb' && UI.xray &&
    !!p?.id && !String(p.id).startsWith('lib-');

  // Build the strips from the solver's actual bus IDs. Rail holes have periodic
  // gaps, yet the rail behind them is continuous. Keep the two banks separate.
  function busLayer(layout){
    const groups=new Map();
    for(const hole of layout.holes){
      if(!groups.has(hole.bus))groups.set(hole.bus,[]);
      groups.get(hole.bus).push(hole);
    }
    const columns=[],positive=[],negative=[];
    for(const [bus,holes] of groups){
      const a=holes[0],b=holes[holes.length-1];
      const d='M'+a.x+' '+a.y+'L'+b.x+' '+b.y;
      (a.y!==b.y?columns:bus.endsWith('P')?positive:negative).push(d);
    }
    const bar=(parts,base,edge)=>{
      const d=parts.join('');
      return line(d,edge,7.9,.78)+line(d,base,6.65)+line(d,'#fff',3,.26);
    };
    return '<g class="xr-buses" data-buses="'+groups.size+'" pointer-events="none" stroke-linecap="round">'+
      bar(columns,'#92cbbf','#417c73')+
      bar(positive,'#efa494','#bf5946')+
      bar(negative,'#94b9e8','#466ea7')+'</g>';
  }

  // Board layers have separate cache entries so switching inspection on and
  // off (or using a second board) cannot leak into the parts palette.
  const savedBreadboard=types.breadboard.bb, cases=new Map();
  types.breadboard.bb=function(p){
    const xray=inspecting(p),buses=xray && UI.xrayBuses!==false;
    const key=p.props.size+'|'+p.props.lab+'|'+(buses?'bars':xray?'clear':'case');
    if(cases.has(key))return cases.get(key);
    const layout=bbLayout(p.props.size,p.props.lab),w=layout.w;
    const block=rect(-16,-16,w+32,203,paint('case'),5,'#9eaaa9')+
      rect(-14.7,-14.7,w+29.4,200.4,'none',4,'#fff',1.3)+
      rect(-15.8,80.8,w+31.6,8.4,paint('slot'),.6)+
      line(many(2,i=>'M-15 '+(19+132*i)+'h'+(w+30)),'#c4c6c2',.9)+
      line(many(2,i=>'M-15 '+(20+132*i)+'h'+(w+30)),'#fcfcfa',.7);
    const contacts=xray?'fill="#122d35" stroke="#f3fbf8" stroke-width=".7"':'fill="#303538" stroke="#bdc2bf" stroke-width=".65"';
    const backing=block+(buses?busLayer(layout):'');
    const svg=savedBreadboard(p)
      .replace(/^<g data-body="1">[\s\S]*?(?=<line )/,'<g data-body="1">'+backing)
      .replace(/fill="#3b3b38"/,contacts)
      .replace(/<text x="([^"]+)" y="([^"]+)" fill="#/g,'<text x="$1" y="$2" style="fill:#')
      .replace(/<text (?![^>]*style=)/g,xray?'<text style="fill:#1c3e43;font-weight:700;font-size:6.2px" ':'<text ');
    cases.set(key,svg);
    return svg;
  };
  types.resistor.bb=function(p){
    const b=resBands(p.props.r);
    const leads=inspecting(p)?'':L(0,0,40,0)+line('M0 -.45H40','#d9deda',.4);
    return leads+
      body(path('M9 0Q9-5 13-5L17-4H23L27-5Q31-5 31 0T27 5L23 4H17L13 5Q9 5 9 0Z',paint('cream'),'#ae8458',.6)+
        rect(12,-4.9,2.3,9.8,b[0])+rect(16.5,-4,2.3,8,b[1])+rect(21,-4,2.3,8,b[2])+rect(26,-4.9,2.3,9.8,gold)+
        line('M10 -2.1H30','#fff',1,.45)+line('M10 2.8H30','#3b2b22',.9,.25));
  };
  types.led.bb=function(p){
    const color=Object.prototype.hasOwnProperty.call(LED_COLORS,p.props.color)?p.props.color:'red';
    const c=LED_COLORS[color];
    const id=esc(p.id);
    return P('M0 0V-10L3-14V-16','lead')+L(10,0,10,-16)+
      '<circle id="glow-'+id+'" cx="5" cy="-22" r="'+(inspecting(p)?10:19)+'" fill="url(#gGlow-'+color+')" opacity="0" pointer-events="none"/>'+
      body(
        path('M-2-16H12V-23A7 7 0 0 0-2-23Z',c.body,'#411c16',.45,.97)+
        path('M-1-16V-24Q-1-29 5-29H6Q1-29 1-24V-17Z','#fff','none',0,.28)+
        path('M1-17V-20L4-22H8V-17M9-26Q11-21 10-17H11V-23Z','#31171d','none',0,.24)+
        line('M1 -24Q1 -27 5 -28','#fff',1.55,.86)+
        rect(-3,-17,16,2.8,c.body,1,'#332724',.4)+line('M-2 -16.4H12','#fff',.6,.48))+
      '<circle id="core-'+id+'" cx="5" cy="-22" r="4.7" fill="white" opacity="0" pointer-events="none"/>';
  };
  types.tact.bb=function(p,pressed){
    const cap=pressed?6.7:7.6;
    const frame=rect(-3,3,26,24,black,2,'#181919')+
      rect(-2,4,24,22,nickel,1.7,'#455358')+
      path('M0 5h4v3H0ZM16 5h4v3h-4ZM0 22h4v3H0ZM16 22h4v3h-4Z','#354449')+
      dot(10,15,8.6,'#172227','#596c70',.8);
    return L(0,0,0,4)+L(0,30,0,26)+L(20,0,20,4)+L(20,30,20,26)+body(frame)+
      '<g data-act="press" class="act">'+
      dot(10,15,cap,black,pressed?'#529979':'#151918')+
      dot(10,pressed?15.3:14.1,cap-1,pressed?'#253435':'#384048',pressed?'#132018':'#8d999f',.5)+
      line('M6 13h8M6 15h8M6 17h8',pressed?'#162127':'#1f2629',.7,.9)+
      dot(10,15,9,'transparent')+'</g>';
  };
  types.battery.bb=function(p){
    const v=Number(p.props.v),count=v===9?0:Math.min(4,Math.max(1,Math.round(v/1.5)));
    let s=rect(-86,-26,64,62,black,4,'#121621')+
      rect(-83,-20,58,48,'#0f161e',2,'#46525c')+
      rect(-78,-23.8,48,1.5,'#3a444b',.5);
    if(!count){
      s+=rect(-80,-17,52,42,paint('ocean'),2,'#86b5ba')+
        rect(-80,-17,15,42,gold,1.8)+label(-59,7,'9V',10);
    }else{
      const h=Math.min(18,44/count);
      s+=many(count,i=>{
        const y=4-(count*h)/2+i*h;
        return '<g transform="translate(-54 '+y+') scale('+(i%2?-1:1)+' 1)">'+
          rect(-26,2,51,h-3,paint('cell'),2.2,'#141717',.55)+
          rect(10,2,15,h-3,black,1.7)+rect(9,2,1,h-3,'#efdbb6')+
          rect(25,1+h*.28,2,h*.35,nickel,.4)+
          line('M-23 '+h/2+'h5M15 '+h/2+'h6m-3 -3v6','#f9f9ed',1)+
          line('M-22 3.2H22','#ffffff',.65,.28)+'</g>';
      });
    }
    return body(s+label(-54,34,v+' V',5,'#fff','middle'))+
      P('M-22-2C-12-2-10 0-2 0','wired')+P('M-22 12C-12 12-10 10-2 10','wireb')+
      dot(-22,-2,2.2,'#a71d25')+dot(-22,12,2.2,'#1a1b1e');
  };
  if(types.psu)types.psu.bb=function(p){
    return body(rect(-100,-34,72,70,nickel,4,'#61717e')+
      rect(-98,-32,68,66,'#e5e9e5',3,'#fffff9')+rect(-94,-28,60,23,black,2)+
      rect(-92,-26,56,19,'#112627',1,'#8f9993')+
      label(-64,-13,Number(p.props.v).toFixed(2)+' V',10,'#78f7bb','middle')+
      label(-92,1,'DC OUTPUT',4,'#2a4142')+
      dot(-80,18,8,'#303439','#121618')+dot(-57,18,8,'#cb3428','#692123')+
      dot(-80,18,4,silver)+dot(-57,18,4,silver)+
      label(-80,32,'−',6,'#111','middle')+label(-57,32,'+',6,'#a42222','middle'))+
      P('M-80 18C-50-4-24 0-2 0','wireb')+P('M-57 18C-40 12-20 10-2 10','wired');
  };
  if(types.pot)types.pot.bb=function(p){
    const angle=(-135+270*Number(p.props.pos)).toFixed(1);
    return L(0,0,0,-6)+L(10,0,10,-6)+L(20,0,20,-6)+
      body(rect(-6,-30,32,25,paint('ocean'),2,'#123453')+
        rect(-4.8,-28.8,29.6,22.6,'none',1.4,'#79b5cd')+
        dot(10,-17.5,10.6,black,'#173850'))+
      '<g data-act="knob" class="act"><g transform="rotate('+angle+' 10 -17.5)">'+
      dot(10,-17.5,9.6,nickel)+dot(10,-17.5,7.8,'#e9ebe5','#fffffa')+
      rect(8.7,-25.5,2.6,9,'#273238',.7)+dot(10,-17.5,1.7,'#273238')+'</g></g>';
  };
  // The shells fade in X-ray, but contacts and the live switch topology
  // must stay readable. These overlays never intercept clicks or touches.
  function overlay(type,draw){
    const original=types[type].bb;
    types[type].bb=function(p,pressed){
      const art=original(p,pressed);
      if(!inspecting(p))return art;
      return art+'<g class="xr-detail" pointer-events="none" stroke-linecap="round" stroke-linejoin="round">'+draw(p,pressed)+'</g>';
    };
  }
  const trace=(d,c='#164f69',w=1.25)=>line(d,'#fff',w+1.2,.94)+line(d,c,w);
  const contact=(x,y)=>dot(x,y,1.6,'#fff','#164f69',.85);
  function signal(p,pin,d){
    return line(d,'#fff',2.55,.95)+'<g class="xr"><path data-pr="'+esc(p.id)+':'+pin+'" d="'+d+'" style="stroke-width:1.35"/></g>';
  }
  overlay('tact',(p,down)=>
    signal(p,1,'M0 1V29M0 15H5')+signal(p,3,'M20 1V29M15 15H20')+
    (down?signal(p,1,'M5 15H15'):trace('M5 15L14 9'))+
    contact(5,15)+contact(15,15));
  overlay('slide',p=>{
    const side=p.props.pos?20:0;
    return signal(p,1,'M0 -1V-13')+signal(p,3,'M20 -1V-13')+
      signal(p,2,'M10 -1V-7L'+side+' -13')+
      contact(0,-13)+contact(10,-7)+contact(20,-13);
  });
  overlay('pot',p=>{
    // The solver uses R(1,2)=R*pos, so the wiper moves from pin 1 to 3.
    const x=1+18*Math.max(0,Math.min(1,+p.props.pos));
    return signal(p,1,'M0 -1V-23')+signal(p,3,'M20 -1V-23')+
      rect(0,-25.4,20,4.8,'#fff3db',.7,'#714f30',1.1)+
      signal(p,2,'M10 -1V-11L'+x+' -16V-19')+
      path('M'+x+' -20.7l-2.4 4h4.8Z','#174c62','#fff',.55);
  });
  overlay('resistor',p=>
    signal(p,1,'M0 0H10')+signal(p,2,'M30 0H40')+
    trace('M10 0h2l2 -2.6 3 5.2 3 -5.2 3 5.2 3 -5.2 2 2.6h2','#633f21',1.15));
  overlay('led',p=>
    trace('M0 -1V-10L3 -14V-16M10 -1V-16')+
    dot(0,-7.5,3.1,'#a13427','#fff',.75)+line('M-1.55 -7.5H1.55M0 -9.05V-5.95','#fff',.95)+
    dot(10,-7.5,3.1,'#275988','#fff',.75)+line('M8.45 -7.5H11.55','#fff',.95));

  // Keep the header sockets visible even with the shell nearly invisible.
  // Numbers here are physical header positions; the existing tags show BCM names.
  const pinColor=name=>/GND$/.test(name)||name==='−'?'#29394d':
    /^(3V3|3\.3V|5V|VIN|VDD|VCC|\+Vs|\+)$/.test(name)?'#a33f2e':'#075d59';
  const gpio=types.rpi.pins.map(pin=>{
    const x=pin.x,y=pin.y,col=pinColor(pin.name.split('（')[0]);
    return rect(x-4.4,y-4.4,8.8,8.8,col,1,'#d7f4ee',.46)+
      label(x,y+1.85,pin.id,5.35,'#fff','middle');
  }).join('');
  const headers=types.arduino.pins.map(pin=>{
    const x=pin.x,y=pin.y,col=pinColor(pin.name);
    return rect(x-3.5,y-3.5,7,7,col,.8,'#d7f4ee',.7)+dot(x,y,1.75,'#122637','#cbede8',.45)+
      '<g transform="translate('+x+' '+(y?173:7)+') rotate(-90)">'+
      label(0,1.7,pin.name,5.25,'#fff',y?'start':'end')+'</g>';
  }).join('');
  overlay('rpi',()=>gpio+label(5,-9,'PIN',5.5,'#e7f9fc','middle'));
  overlay('arduino',()=>headers);
  // Compact leg labels sit between the socket rows, leaving every hole exposed.
  // Derive them from the same part data as the connection tooltip.
  const shortNames={'CS/SHDN':'CS',RESET:'RST','アノード':'A+','信号':'SIG','＋':'+','－':'−'};
  for(const kind of ['mcp3208','ne555','npn','lm35','dht11','adt7410','lcd0802','seg7','seg7a','ecap','buzzer','servo']){
    const tags=types[kind].pins.map(pin=>{
      const raw=pin.name.replace(/^\d+ /,'').split(/[（ ]/)[0];
      const tag=shortNames[raw]||raw;
      const r=Math.min(4.3,13/tag.length);
      const x=pin.x,y=pin.y+(pin.y<0||kind==='lcd0802'?5.25:-5.25);
      return rect(x-4.55,y-2.4,9.1,4.8,pinColor(tag),.8,'#fff',.4)+
        label(x,y+.34*r,esc(tag),r,'#fff','middle');
    }).join('');
    overlay(kind,()=>tags);
  }
})();
