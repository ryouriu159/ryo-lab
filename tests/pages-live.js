'use strict'
// Check the public Pages origin without credentials. Allow for the publish queue.
const root='https://ryouriu159.github.io/ryo-lab/'
const checks=[
  ['index.html','hall/site.mjs'],
  ['hall/site.mjs','focusRoom'],
  ['hall/observatory.mjs','createHall'],
  ['profile/','chess-room.jpg'],
  ['games/chess-ai/','chamber.mjs'],
  ['games/chess-ai/opponent.mjs','createOpponent'],
  ['games/neon-typer/','game-status'],
  ['games/haisen-lab.html','haisen/workbench.js'],
  ['games/haisen/engine.js','buildNetlist'],
  ['games/haisen/workbench.js','pocketMeter'],
  ['games/haisen/workbench.css','monitorSwitch'],
  ['games/haisen/base.css','.mobnav'],
  ['games/haisen/python.js','PyEngine'],
  ['games/haisen/illustrations.js','TYPES'],
  ['games/haisen/view3d.js','View3D'],
  ['games/haisen/lessons.js','LabLessons'],
  ['games/haisen/scope.js','LabScope'],
  ['games/haisen/diagnostics.js','LabCheck']
]
async function check(){
  for(let i=0;i<12;i++){
    try{
      for(const [path,marker]of checks){
        const url=new URL(path,root)
        url.searchParams.set('v',(process.env.GITHUB_SHA||'check').slice(0,10)+'-'+i)
        const response=await fetch(url,{signal:AbortSignal.timeout(10000)})
        if(!response.ok)throw Error(path+' HTTP '+response.status)
        if(/\.m?js$/.test(path)&&!/javascript/.test(response.headers.get('content-type')||''))throw Error(path+' MIME type')
        if(!(await response.text()).includes(marker))throw Error(path+' still serving a different version')
      }
      console.log('CHECK live GitHub Pages',root,checks.length,'paths')
      return
    }catch(e){
      console.log('CHECK waiting for Pages',e.message)
      if(i===11)throw e
      await new Promise(r=>setTimeout(r,11000))
    }
  }
}
check().catch(err=>{console.error(err);process.exitCode=1})
