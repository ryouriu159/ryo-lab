'use strict'
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright')
const mime={'.js':'application/javascript','.mjs':'application/javascript','.html':'text/html','.woff2':'font/woff2','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.css':'text/css','.json':'application/json'}
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost'),p=decodeURIComponent(url.pathname)
 if(p==='/favicon.ico')return res.writeHead(204).end()
 if(!p.startsWith('/ryo-lab/')||p.includes('..'))return res.writeHead(404).end()
 const f=path.resolve(p.slice(9)+(p.endsWith('/')?'index.html':''))
 if(!f.startsWith(process.cwd()+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return res.writeHead(404).end()
 res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res)
})
async function main(){
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const url='http://127.0.0.1:'+server.address().port+'/ryo-lab/games/haisen-lab.html'
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 const errors=[]
 async function check(name,w,h,fn,params=''){
  const p=await b.newPage({viewport:{width:w,height:h},locale:'ja-JP',hasTouch:w<800})
  p.on('pageerror',e=>{errors.push(e.message);console.log('ERROR page',e.stack?.slice(0,340))})
  p.on('console',e=>{if(e.type()==='error')console.log('ERROR console',e.text().slice(0,230))})
  p.on('requestfailed',r=>console.log('ERROR request',r.url().slice(0,130),r.failure().errorText))
  p.setDefaultTimeout(11000)
  async function shot(n,quality=70){
   if(process.env.GITHUB_REF_NAME==='studio/haisen-workbench'&&(["xr","xrpin","sch","xr3","xr3focus","dense","newphone","newmore","tapwire"].includes(n)||n.startsWith('fail'))){
    const s=(await p.screenshot({type:'jpeg',quality,timeout:20000})).toString('base64')
    for(let i=0;i<s.length;i+=4000)console.log('SHOT_'+n+' '+s.slice(i,i+4000)+' END')
    return
   }
   if(!process.env.PREVIEW_DIR)return
   fs.mkdirSync(process.env.PREVIEW_DIR,{recursive:true})
   await p.screenshot({path:path.join(process.env.PREVIEW_DIR,n+'.jpg'),type:'jpeg',quality,timeout:20000})
  }
  try{
   await p.goto(url+params,{waitUntil:'domcontentloaded',timeout:30000})
   await p.waitForFunction(()=>window.DOC?.parts.length&&window.NET)
   await p.waitForTimeout(510)
   await fn(p,shot)
   console.log('CHECK OK',name,w)
  }catch(e){console.log('CHECK FAIL',name,e.stack.slice(0,780));errors.push(name);await shot('fail'+name).catch(()=>{})}
  finally{await p.close()}
 }
 try{
 await check('lens',1366,824,async(p,shot)=>{
   const xr=p.locator('#xrBtn')
   await xr.click()
   await p.locator('#world .xr-buses').first().waitFor()
   await p.waitForTimeout(380)
   await shot('xr',84)
   await p.locator('#lensLevel').fill('65')
   await p.locator('#lensBus').click()
   assert.equal(await p.locator('.xr-buses').count(),0)
   await p.locator('#lensBus').click()
   const pin=await p.evaluate(()=>{
     const cam=UI.cam.bb,r=document.getElementById('cv').getBoundingClientRect(),q=NET.info[DOC.parts.find(a=>a.type==='rpi').id+':22']
     return [r.x+cam.x+cam.s*q.x,r.y+cam.y+cam.s*q.y]
   })
   await p.mouse.click(...pin);await p.mouse.move(20,30)
   await p.locator('#traceInk').waitFor()
   assert.match(await p.locator('#lensName').innerText(),/GPIO/)
   await p.waitForTimeout(320);await shot('xrpin',84)
   await p.locator('[data-view=sch]').first().click()
   await p.locator('.portDot').first().waitFor()
   await shot('sch',76)
   await p.locator('[data-view="3d"]').first().click()
   await p.locator('#v3d canvas').waitFor()
   await p.waitForTimeout(1300)
   await shot('xr3',82)
   await p.locator('[data-pose=focus]').click()
   await p.waitForTimeout(1230);await shot('xr3focus',80)
   await p.locator('#lensClear').click()
   await p.locator('[data-view=bb]').first().click()
   await p.locator('#sampleBtn').click();await p.locator('[data-s=kadai1]').click()
   await p.waitForTimeout(710);await p.locator('#sigBtn').click()
   await p.waitForTimeout(630);await shot('dense',85)
   await p.locator('#fileBtn').click()
   const get=p.waitForEvent('download')
   await p.locator('#pngLab').click()
   const file=await get, png=fs.readFileSync(await file.path())
   assert.match(file.suggestedFilename(),/png$/);assert.ok(png.readUInt32BE(16)>2000&&png.length>30000)
   console.log('APP report PNG',png.readUInt32BE(16),png.readUInt32BE(20),png.length)
   await p.reload()
   assert.equal(await p.locator('#lensLevel').inputValue(),'65')
   assert.equal(await xr.getAttribute('aria-pressed'),'true')
   await p.keyboard.press('x')
   assert.equal(await xr.getAttribute('aria-pressed'),'false')
 })
 await check('touch',390,844,async(p,shot)=>{
   await p.locator('#xrBtn').tap()
   await p.waitForTimeout(320);await shot('newphone',82)
   await p.locator('[data-m=extra]').tap();await shot('newmore')
   await p.locator('#modalClose').tap()
   await p.locator('#wireLab').tap()
   await p.locator('#wireNote').waitFor()
   const point=field=>p.evaluate(field=>{
    const cam=UI.cam.bb,rect=document.getElementById('cv').getBoundingClientRect(),[x,y]=H(DOC.parts[0],field)
    return [rect.x+cam.x+cam.s*x,rect.y+cam.y+cam.s*y]
   },field)
   await p.touchscreen.tap(...await point('c4'))
   await p.locator('#wireMarker').waitFor()
   await p.locator('#zin').tap()
   await p.locator('#wireMarker').waitFor()
   await p.touchscreen.tap(...await point('c5'))
   assert.equal(await p.evaluate(()=>DOC.wires.length),7)
   await p.locator('#undoBtn').tap()
   assert.equal(await p.evaluate(()=>DOC.wires.length),6)
   await shot('tapwire')
 })
 await check('widths',1024,768,async(p,shot)=>{
   const overflow=[]
   for(const width of [320,360,375,390,540,541,731,768,860,861,980,1021,1050,1191,1280]){
    await p.setViewportSize({width,height:810})
    const bounds=await p.evaluate(()=>Array.from(document.querySelectorAll('.top .mast,.top .strip')).map(n=>[n.clientWidth,n.scrollWidth]))
    if(bounds.some(([w,s])=>s>w+2))overflow.push([width,bounds])
    if(width===320||width===861){await p.waitForTimeout(350);await shot('screen'+width)}
   }
   console.log('APP toolbar overflow',JSON.stringify(overflow))
   assert.deepEqual(overflow,[])
 })
 }finally{await b.close()}
 assert.deepEqual(errors,[])
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
