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
 await check('fields',1440,900,async(p,shot)=>{
  await p.locator('#mainRun:not(:disabled)').waitFor()
  await p.locator('#quickBtn').click()
  await p.waitForFunction(()=>document.querySelector('#pinList button.highPin'))
  await p.locator('#pinList button').first().click()
  await p.locator('#zfit').click()
  await p.locator('#lensLevel').fill('58');await p.mouse.move(250,8)
  await p.waitForTimeout(520);await shot('probe',76)
  await p.locator('#mainRun').click()
  await p.waitForFunction(()=>!PyEngine.isRunning())
  for(const i of [2,3,4,5,6]){
   await p.evaluate(i=>LabLessons.open(i),i);await p.waitForTimeout(480)
   if(i===2){await p.locator('[data-hl=ohm330]').click();await p.mouse.move(250,8);await p.waitForTimeout(600)}
   await shot('lesson'+i,i===2?88:66)
   console.log('APP EXP',i,await p.locator('#hlValue').innerText())
  }
  const bad=[]
  for(const width of [320,360,375,390,430,540,541,609,650,730,731,760,768,810,860,861,920,980,1021,1100,1160,1171,1191,1280,1366]){
   await p.setViewportSize({width,height:818})
   const nodes=await p.evaluate(()=>[...document.querySelectorAll('.top .mast,.top .strip,#labBook[open],#hlLesson,.hlHead,.hlControls,.eduSpine')].filter(n=>n.scrollWidth>n.clientWidth+2).map(n=>[n.className,n.id,n.clientWidth,n.scrollWidth]))
   if(nodes.length)bad.push([width,nodes])
  }
  console.log('APP sizes',JSON.stringify(bad))
  await p.setViewportSize({width:375,height:812});await p.evaluate(()=>LabLessons.open(0));await p.waitForTimeout(420);await shot('first')
  await p.setViewportSize({width:320,height:788});await p.locator('[data-hl=exit]').click();await p.waitForTimeout(530);await shot('inspect320')
 })
 await check('workbook',1360,900,async(p,shot)=>{
   await p.locator('#hlMenu[open]').waitFor()
   assert.equal(await p.locator('.hlOpt').count(),7)
   await p.locator('.hlOpt[data-hl="0"]').click()
   await p.locator('#labBook .eduArt').waitFor()
   await p.locator('button[data-page="1"]').first().click()
   await p.locator('[data-answer="0"]').click()
   assert.match(await p.locator('.eduResult').innerText(),/見直/)
   await p.locator('[data-answer="1"]').click()
   assert.match(await p.locator('.eduResult').innerText(),/正解/)
   const push=()=>p.locator('[data-hl=press]').click()
   await push()
   await p.waitForFunction(()=>document.querySelector('#hlGoal').textContent.includes('離した'))
   await push()
   await p.locator('#hlSuccess').waitFor()
   await p.locator('[data-hl=notes]').click()
   assert.match(await p.locator('#eduRows').innerText(),/3\.82/)
   assert.match(await p.locator('#eduRows').innerText(),/0\.00/)
   const csv=p.waitForEvent('download')
   await p.locator('[data-book=csv]').click()
   assert.match(fs.readFileSync(await (await csv).path(),'utf8'),/3\.82/)
   await p.locator('#eduNote').fill('押すと電流が流れ、離すと消灯。<b>記録</b>')
   await p.reload()
   await p.locator('[data-hl=notes]').click()
   assert.match(await p.locator('#eduNote').inputValue(),/消灯/)
   assert.match(await p.locator('#eduRows').innerText(),/3\.82/)
   await p.evaluate(()=>{window.print=()=>{}})
   await p.locator('[data-book=print]').click()
   assert.equal(await p.locator('.eduWriting b').count(),0)
   assert.match(await p.locator('.eduWriting').textContent(),/消灯/)
   for(let i=0;i<7;i++){
     await p.evaluate(i=>LabBook.printSheet(i,true),i)
     await p.emulateMedia({media:'print'})
     assert.equal(await p.locator('.eduWriting').textContent(),'')
     const pdf=await p.pdf({format:'A4',preferCSSPageSize:true})
     const pages=pdf.toString('binary').match(/\/Type\s*\/Page\b/g)?.length
     console.log('APP A4',i+1,pages,pdf.length)
     assert.equal(pages,1)
     if(i===2)await shot('paper')
     await p.emulateMedia({media:'screen'})
   }
   await p.locator('[data-hl=exit]').click()
   assert.equal(await p.locator('#labBook').isVisible(),false)
   assert.equal(await p.evaluate(()=>DOC.parts.length),5)
 },'?course=1')
 await check('resistorPair',1200,820,async(p,shot)=>{
   const next=()=>p.locator('[data-hl=next]').click()
   await p.locator('[data-hl=r2-3]').click()
   await p.waitForFunction(()=>document.querySelector('#hlValue').textContent.includes('2.25'))
   await p.locator('[data-hl=r2-2]').click()
   await p.locator('#hlSuccess').waitFor()
   assert.match(await p.locator('#hlValue').innerText(),/2\.00/)
   await next()
   await p.locator('[data-hl=r2-2]').click()
   await p.locator('#hlSuccess').waitFor()
   assert.match(await p.locator('#hlValue').innerText(),/4\.50/)
   await p.locator('[data-hl=notes]').click()
   assert.match(await p.locator('#eduRows').innerText(),/3\.00 \/ 1\.50/)
   await p.locator('[data-hl=exit]').click()
   await p.waitForFunction(()=>!location.search.includes('lesson'))
 },'?lesson=6')
 await check('readerMobile',320,790,async(p,shot)=>{
   await p.locator('[data-hl=read]').tap()
   await p.locator('#labBook:modal').waitFor()
   await p.locator('[data-page="1"]').first().tap()
   await p.locator('[data-book=try]').tap()
   await p.locator('[data-hl=ohm470]').tap()
   await p.locator('#hlSuccess').waitFor()
   await p.locator('[data-hl=notes]').tap()
   await p.locator('#eduNote').fill('電流を確認')
   await p.locator('[data-book=close]').tap()
   await p.locator('[data-hl=exit]').tap()
   assert.equal(await p.locator('#labBook').isVisible(),false)
 },'?lesson=3')
 }finally{await b.close()}
 assert.deepEqual(errors,[])
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
