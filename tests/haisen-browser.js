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
 await check('course',1440,900,async(p,shot)=>{
 await p.waitForTimeout(550)
 await shot('bench',80)
 await p.locator('#lessonBtn').click()
 await shot('contents')
 await p.locator('[data-hl="0"]').click()
 await p.waitForTimeout(690);await shot('book',85)
 await p.locator('#labBook nav [data-page="1"]').click()
 await p.locator('[data-answer="1"]').click()
 await p.locator('[data-hl=press]').click()
 await p.waitForTimeout(520);await shot('steps')
 await p.locator('[data-hl=press]').click()
 await p.locator('#hlSuccess').waitFor();await p.locator('[data-hl=notes]').click()
 await p.waitForTimeout(390);await shot('result',75)
 await p.locator('[data-hl=next]').click();await p.waitForTimeout(700);await shot('wire')
 await p.locator('[data-hl=linka14]').click()
 await p.locator('#hlSuccess').waitFor();await p.locator('[data-hl=next]').click();await p.waitForTimeout(700)
 await p.locator('[data-hl=ohm330]').click()
 await p.waitForTimeout(700);await p.mouse.move(25,10);await shot('resistor',88)
 await p.setViewportSize({width:1024,height:700});await p.waitForTimeout(550);await shot('tablet')
 await p.locator('[data-hl=exit]').click()
 await p.locator('#themeLab').click()
 await p.waitForTimeout(380);await shot('dark')
 })
 await check('bookmobile',375,812,async(p,shot)=>{
 await p.waitForTimeout(500);await shot('phone',84)
 await p.locator('[data-hl=read]').tap();await shot('reading')
 await p.locator('[data-book=close]').tap()
 await p.locator('[data-hl=press]').tap();await p.waitForTimeout(520);await p.locator('[data-hl=press]').tap()
 await p.locator('#hlSuccess').waitFor();await shot('pass')
 await p.locator('[data-hl=exit]').tap();await p.waitForTimeout(540);await shot('phoneDesk')
 },'?lesson=1')
 }finally{await b.close()}
 assert.deepEqual(errors,[])
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
