/* Create a print-friendly PNG of the current 2D diagram.
   Capture the rendered circuit, including LED, LCD and voltage values, at one instant.
   The live view, selection, wiring and zoom are never changed. */
window.LabExport=(()=>{
  'use strict'
  let busy=false
  const transient=[
    '#bgrect','#hoverlay','#templayer','#wireMarker','#lcMarker',
    '.selbox','.h-end','.h-bend','.w-hit','.symhit','.gd-hl','.gd-pt',
    '[data-export-exclude]'
  ].join(',')
  const paint=[
    'display','opacity','fill','fill-opacity','fill-rule','stroke','stroke-opacity',
    'stroke-width','stroke-linecap','stroke-linejoin','stroke-dasharray',
    'stroke-dashoffset','filter','paint-order'
  ]
  const lettering=[
    'font-family','font-weight','font-size','font-style','text-anchor',
    'letter-spacing','dominant-baseline'
  ]

  // SVG images loaded into an <img> do not inherit the application's styles.
  // Read all styles first, then detach the clone before writing any of them.
  function snapshot(view){
    const svg=document.getElementById('cv').cloneNode(true)
    svg.classList.remove('hasProbe','probing')
    const world=svg.querySelector('#world')
    svg.querySelectorAll(transient).forEach(el=>el.remove())
    svg.querySelectorAll('.sel').forEach(el=>el.classList.remove('sel'))
    world.removeAttribute('transform')
    const physical=view==='bb'
    if(!world.querySelector('.part,.sym,.wire'))return null

    // The copy is mounted only for synchronous measurement. A light palette
    // keeps schematics legible on white paper even in the dark editor.
    const host=document.createElement('div')
    host.style.cssText='position:fixed;inset:0;opacity:0;pointer-events:none;overflow:hidden'
    host.setAttribute('aria-hidden','true')
    host.append(svg)
    if(!physical){
      const ink={'--sch-ink':'#183247','--sch-ink-2':'#42576a','--sch-fill':'white',
        '--sch-grid2':'#bdcbd5','--panel':'white','--line':'#bdcbd5',
        '--ink-2':'#556674','--ink-3':'#405164','--accent':'#006e5e'}
      for(const [name,value] of Object.entries(ink))svg.style.setProperty(name,value)
    }
    const styles=[]
    let box
    document.body.append(host)
    try{
      const {x,y,width,height}=world.getBBox()
      box={x,y,width,height}
      for(const el of world.querySelectorAll('*')){
        const cs=getComputedStyle(el)
        const keys=el.localName==='text'||el.localName==='tspan'?paint.concat(lettering):paint
        let css=''
        for(const name of keys){
          // Resolve references to the gradients in this SVG, not the page URL.
          const val=cs.getPropertyValue(name).replace(/url\(["']?[^#)]*#([\w.-]+)["']?\)/g,'url(#$1)')
          if(val)css+=name+':'+val+';'
        }
        if(!el.hasAttribute('transform')&&cs.transform&&cs.transform!=='none')css+='transform:'+cs.transform+';'
        styles.push([el,css])
      }
    }finally{host.remove()}
    for(const [el,css] of styles)el.setAttribute('style',css)
    svg.removeAttribute('style')
    const pad=Math.max(11,Math.max(box.width,box.height)*.045)
    const w=box.width+2*pad,h=box.height+2*pad
    svg.setAttribute('viewBox',[box.x-pad,box.y-pad,w,h].join(' '))
    svg.setAttribute('preserveAspectRatio','xMidYMid meet')
    const width=w>=h?2880:2048
    const height=Math.round(Math.min(2880,Math.max(1160,width*h/w)))
    svg.setAttribute('width',width)
    svg.setAttribute('height',height)
    const data=new XMLSerializer().serializeToString(svg)
    const modes=[physical?'実体図':'回路図']
    if(physical&&UI.xray)modes.push('透視')
    if(UI.sig)modes.push('信号')
    if(physical&&UI.guide)modes.push('手順表示')
    return {width,height,physical,data,modes:modes.join('  /  '),
      name:DOC.name||'無題の回路', parts:world.querySelectorAll('[data-pid]').length,
      wires:world.querySelectorAll('[data-wid]').length }
  }

  async function rasterize(data){
    const url=URL.createObjectURL(new Blob([data],{type:'image/svg+xml;charset=utf-8'}))
    const image=new Image()
    try{
      await new Promise((resolve,reject)=>{
        image.onload=resolve
        image.onerror=reject
        image.src=url
      })
      return image
    }finally{URL.revokeObjectURL(url)}
  }

  function compose(frame,image){
    const canvas=document.createElement('canvas')
    const {width,height,physical}=frame
    canvas.width=width+144
    canvas.height=height+278
    const c=canvas.getContext('2d')
    c.fillStyle='#fff'
    c.fillRect(0,0,canvas.width,canvas.height)
    c.fillStyle='#087662'
    c.fillRect(72,56,12,64)
    c.font='bold 52px system-ui, sans-serif'
    c.fillStyle='#152c3a'
    let title=frame.name.replace(/\s+/g,' ')
    if(c.measureText(title).width>width-560){
      const chars=Array.from(title)
      while(chars.length&&c.measureText(chars.join('')+'…').width>width-560)chars.pop()
      title=chars.join('')+'…'
    }
    c.fillText(title,111,108)
    c.fillStyle='#006e5d'
    c.font='bold 33px system-ui, sans-serif'
    c.textAlign='right'
    c.fillText(frame.modes,width+72,102,490)
    c.fillStyle=physical?'#e0e9ed':'#fbfcfd'
    c.fillRect(72,164,width,height)
    c.drawImage(image,72,164,width,height)
    c.strokeStyle='#c9d6dc'
    c.lineWidth=2
    c.strokeRect(72,164,width,height)
    c.font='500 30px system-ui, sans-serif'
    c.fillStyle='#405867'
    c.fillText('部品 '+frame.parts+'　 配線 '+frame.wires+' 本',width+72,height+231)
    c.textAlign='left'
    c.fillText('配線ラボ　/　RYO LAB',72,height+231)
    return new Promise((resolve,reject)=>canvas.toBlob(blob=>{
      canvas.width=canvas.height=1
      if(blob)resolve(blob)
      else reject(Error('PNG encoding failed'))
    },'image/png'))
  }

  async function png(view=UI.view){
    if(busy)return false
    if(view!==UI.view||!['bb','sch'].includes(view)){
      toast('実体図か回路図を表示してから保存してください')
      return false
    }
    busy=true
    try{
      const frame=snapshot(view)
      if(!frame){toast('図に表示する部品か配線を追加してください');return false}
      const image=await rasterize(frame.data)
      const blob=await compose(frame,image)
      const a=document.createElement('a')
      const url=URL.createObjectURL(blob)
      try{
        a.href=url
        a.download=Array.from(frame.name).slice(0,54).join('').replace(/[\\/:*?"<>|\x00-\x1f]/g,'_')+'_'+(frame.physical?'実体図':'回路図')+'.png'
        document.body.append(a)
        a.click()
      }finally{
        a.remove()
        setTimeout(()=>URL.revokeObjectURL(url),30000)
      }
      toast('PNGのダウンロードを開始しました')
      return true
    }catch(error){
      console.warn('Diagram export',error)
      toast('画像を保存できませんでした。回路はJSONで保存できます')
      return false
    }finally{busy=false}
  }
  return {png}
})()
