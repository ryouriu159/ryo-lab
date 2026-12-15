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
  const ctx=await b.newContext({viewport:{width:w,height:h},locale:'ja-JP',hasTouch:w<800})
  const p=await ctx.newPage()
  p.on('pageerror',e=>{errors.push(e.message);console.log('ERROR page',e.stack?.slice(0,340))})
  p.on('console',e=>{if(e.type()==='error')console.log('ERROR console',e.text().slice(0,230))})
  p.on('requestfailed',r=>console.log('ERROR request',r.url().slice(0,130),r.failure().errorText))
  p.setDefaultTimeout(11000)
  async function shot(n,quality=70){
   if(process.env.GITHUB_REF_NAME==='studio/haisen-workbench'){
    const jpeg=(await p.screenshot({type:'jpeg',quality,timeout:20000})).toString('base64')
    for(let i=0;i<jpeg.length;i+=4000)console.log('SHOT_'+n+' '+jpeg.slice(i,i+4000)+' END')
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
  finally{await ctx.close()}
 }
 try{
 await check('componentStudy',1440,900,async(p,shot)=>{
  const click=key=>p.locator('#piAtlas [data-atlas="'+key+'"]').filter({visible:true}).first().click()
  await p.locator('#piAtlas[open]').waitFor()
  await p.waitForFunction(()=>document.querySelector('#piWorld canvas')||document.querySelector('.piStatic'))
  await p.waitForTimeout(1000)
  await shot('atlas2',87)
  assert.ok(await p.locator('#piWorld canvas').count())
  await click('labels')
  await click('top')
  await p.waitForTimeout(1200);await shot('silk',83)
  await p.locator('#piPage [data-atlas=p0]').click()
  await click('pins')
  await p.waitForTimeout(1160);await shot('header2',80)
  assert.match(await p.locator('.piDetail').innerText(),/22[\s\S]*GPIO25/)
  assert.equal(await p.locator('.piPinGrid button').count(),40)
  await click('trace')
  await p.waitForFunction(()=>LabLens.ref()?.endsWith(':22'))
  assert.equal(await p.locator('#piAtlas').isVisible(),false)
  await p.locator('#piBtn').click()
  await click('quiz')
  for(const k of ['p1','p6','p8','p0','n22','n13']){
   if(k==='p8'){await click('back');await p.waitForTimeout(1300);await shot('flip',75)}
   if(k==='n22'){await click('n25');assert.match(await p.locator('#piPage').innerText(),/GND/)}
   await p.locator('#piPage [data-atlas='+k+']').click()
   await click('advance')
  }
  assert.match(await p.locator('#piPage').innerText(),/5 \/ 6/)
  await p.keyboard.press('Escape')
  assert.equal(await p.locator('#piAtlas').isVisible(),false)
 },'?board=rpi4')
 await check('piTouch',375,812,async(p,shot)=>{
  await p.locator('#piWorld canvas').waitFor()
  await p.waitForTimeout(1080);await shot('piMobile2',80)
  await p.locator('#piRead [data-atlas=pins]').tap()
  await p.locator('.piPinGrid [data-atlas=n13]').tap()
  assert.match(await p.locator('.piDetail').innerText(),/GPIO27/)
  await p.locator('[data-atlas=course]').tap()
  await p.locator('.hlOpt[data-hl="3"]').tap()
  await p.locator('[data-hl=read]').tap()
  await p.locator('[data-book=pi]').tap()
  await p.locator('.piDetail').waitFor()
  assert.match(await p.locator('.piDetail').innerText(),/MOSI/)
  await p.locator('[data-atlas=trace]').tap()
  await p.waitForFunction(()=>LabLens.ref()?.endsWith(':19'))
  await p.locator('[data-hl=exit]').tap()
 },'?board=rpi4')
 }finally{await b.close()}
 assert.deepEqual(errors,[])
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
