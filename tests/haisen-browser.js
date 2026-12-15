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
 await check('cover',1440,900,async(p,shot)=>{
  await p.goto(new URL('../',p.url()).href)
  await p.locator('#tour').waitFor()
  await p.waitForTimeout(1200)
  await p.locator('#pause').click()
  await shot('hall',86)
  await p.locator('.intro .primary').click()
  await p.waitForTimeout(800);await shot('works',82)
  await p.locator('#language').click();await p.waitForTimeout(400)
  await shot('eng',78)
  const failures=[]
  for(const lang of ['en','ja']){
    if(lang==='ja')await p.locator('#language').click()
    for(const width of [320,360,375,390,430,540,609,610,680,760,761,820,900,901,1024,1160,1366]){
     await p.setViewportSize({width,height:820})
     const invalid=await p.evaluate(()=>{
       const doc=document.documentElement
       const el=s=>document.querySelector(s).getBoundingClientRect()
       return [doc.scrollWidth-doc.clientWidth,el('.intro').bottom-el('.roomTools').top,el('.nav').bottom-el('.intro').top]
     })
     if(invalid.some(n=>n>1))failures.push([lang,width,invalid])
    }
  }
  console.log('APP index',JSON.stringify(failures))
  await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(500)
  await p.setViewportSize({width:390,height:844});await p.waitForTimeout(950);await shot('hallSmall',80)
  await p.locator('.intro .primary').click();await p.waitForTimeout(550);await shot('worksSmall',78)
  await p.setViewportSize({width:820,height:940});await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(800);await shot('tablet',78)
 })
 }finally{await b.close()}
 assert.deepEqual(errors,[])
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
