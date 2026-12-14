'use strict'
// Run from repo root. Serve only the checkout, matching the /ryo-lab/ Pages base path.
const fs=require('node:fs'),http=require('node:http'),path=require('node:path')
const {chromium}=require('playwright'),assert=require('node:assert/strict')
const mime={'.js':'application/javascript','.mjs':'application/javascript','.html':'text/html','.woff2':'font/woff2','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.css':'text/css','.txt':'text/plain','.wasm':'application/wasm','.json':'application/json'}
const server=http.createServer((req,res)=>{
 let p=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
 if(p==='/favicon.ico')return res.writeHead(204).end()
 if(!p.startsWith('/ryo-lab/')||p.includes('..'))return res.writeHead(404).end()
 const f=path.resolve(p.slice(9)+(p.endsWith('/')?'index.html':''))
 if(!f.startsWith(process.cwd()+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return res.writeHead(404).end()
 res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'})
 fs.createReadStream(f).pipe(res)
})
async function run(){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 const root='http://127.0.0.1:'+server.address().port+'/ryo-lab/'
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 const issues=[]
 async function inspect(tag,fn,w=1280,h=800){
  const p=await browser.newPage({viewport:{width:w,height:h},locale:'ja-JP'})
  p.on('response',r=>{if(r.status()>=400)console.log('CONSOLE HTTP',r.status(),r.url().slice(0,118))})
  p.setDefaultTimeout(16000)
  p.on('pageerror',e=>{issues.push(tag+' '+e.message);console.log('PAGEERROR',e.stack?.slice(0,500))})
  p.on('console',m=>{if(m.type()==='error')console.log('CONSOLE',m.text().slice(0,600))})
  async function shot(name,loc=p){
   if(process.env.PREVIEW!=='yes')return
   const data=(await loc.screenshot({type:'jpeg',quality:['preview','cleanHall'].includes(name)?89:66,timeout:24000})).toString('base64')
   for(let i=0;i<data.length;i+=4000)console.log('SCREEN_'+name+' '+data.slice(i,i+4000)+' END')
  }
  try{
   await fn(p,shot)
   const {width,total}=await p.evaluate(()=>({width:window.innerWidth,total:document.documentElement.scrollWidth}))
   assert.ok(total<=width+2,'overflow '+total+' / '+width)
   console.log('CHECK OK',tag,width)
  }catch(e){
   console.log('CHECK FAIL',tag,String(e.stack).slice(0,750));issues.push(tag+' '+e.message.slice(0,160))
   await shot('failed'+tag).catch(()=>{})
  }finally{await p.close()}
 }
 try{
  await inspect('chess',async(p,shot)=>{
   await p.addInitScript(()=>{
    const Original=window.Worker
    window.Worker=class extends Original{
     constructor(url,opt){super(url,opt)
      this.addEventListener('error',e=>console.error('Worker problem',String(url),e.message,e.lineno))
      this.addEventListener('message',e=>{if(typeof e.data==='string'&&!/^(info|option)/.test(e.data))console.error('Worker info',e.data.slice(0,120))})
     }
    }
   })
   await p.goto(root+'games/chess-ai/')
   await p.locator('#three canvas').waitFor()
   await p.waitForTimeout(1450);await shot('chess')
   console.log('Computer reply prior',await p.locator('#engine').innerText())
   await p.locator('#view2d').click()
   await p.locator('[data-square=e2]').click()
   assert.ok(await p.locator('[data-square=e4]').evaluate(e=>e.classList.contains('target')))
   await p.locator('[data-square=e4]').click()
   await p.locator('[data-ply="2"]').waitFor()
   console.log('Computer reply',await p.locator('#engine').innerText())
   await p.locator('#review').click()
   await p.locator('#chess-study .cs-board').waitFor()
   await p.keyboard.press('Escape')
   await p.locator('#undo').click()
   assert.equal(await p.locator('[data-ply]').count(),0)
   await p.locator('[data-mode=puzzle]').click()
   await p.locator('[data-square=d1]').click()
   await p.locator('[data-square=d8]').click()
   await p.locator('[data-kind=win]').waitFor()
   await p.locator('#nextPuzzle').click()
   await p.locator('[data-mode=pair]').click()
   await p.locator('#new').click()
   await p.locator('#setup button').click()
   await p.locator('[data-square=g1]').click()
   await p.locator('[data-square=f3]').click()
   await p.locator('[data-mode=ai]').click()
   await p.locator('[data-mode=pair]').click()
   assert.equal(await p.locator('[data-ply]').count(),1)
   await p.locator('#view3d').click()
   await p.locator('#three canvas').waitFor()
  })
  await inspect('puzzle',async(p,shot)=>{
   await p.goto(root+'games/chess-ai/?mode=puzzle')
   await p.locator('#three canvas').waitFor()
   await p.waitForTimeout(520);await shot('mobile')
   await p.locator('#clue').click()
   const rect=await p.locator('#three canvas').boundingBox()
   console.log('CHECK canvas bounds',JSON.stringify(rect))
   for(const [x,y]of [[176,434],[181,278]])await p.mouse.click(x,y)
   console.log('CHECK touch result',await p.locator('[data-kind=win]').count())
   await p.locator('#pickPuzzle').click()
   assert.equal(await p.locator('[data-n]').count(),18)
  },390,844)
  await inspect('desk',async(p,shot)=>{
   await p.goto(root+'games/chess-ai/')
   await p.locator('#three canvas').waitFor()
   await p.waitForTimeout(900)
   await shot('preview',p.locator('#three canvas'))
  },1120,700)
  await inspect('hall',async(p,shot)=>{
   if(!fs.existsSync('hall/index.html'))return
   await p.goto(root+'hall/')
   await p.locator('canvas').first().waitFor()
   await p.waitForTimeout(850);await shot('cleanHall',p.locator('canvas').first())
  })
  await inspect('profile',async(p,shot)=>{
   await p.goto(root+'profile/');await p.locator('a[href*="mode=puzzle"]').first().waitFor()
   await shot('profile')
  },390,844)
  await inspect('neon',async(p,shot)=>{
   await p.goto(root+'games/neon-typer/')
   await p.waitForTimeout(1250);await shot('typer')
   await p.keyboard.press('Enter')
   await p.waitForTimeout(850)
   console.log('NEON', (await p.locator('body').innerText()).slice(0,220))
  })
 }finally{await browser.close()}
 assert.deepEqual(issues,[])
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
