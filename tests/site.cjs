'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'), path=require('node:path')
const root=path.resolve(__dirname,'..')
const read=name=>fs.readFileSync(path.join(root,name),'utf8').replace(/\r\n/g,'\n')
const home=read('atelier.html'), room=read('workshop/index.html'), world=read('workshop/room.js')
const js=home.match(/src="\/ryo-lab\/(assets\/index-[\w-]+\.js)"/)[1], script=read(js)
test('Atelier uses the intended local assets and the same workshop revision',()=>{
  const files=Array.from(home.matchAll(/(?:src|href)="\/ryo-lab\/(assets\/[^"]+)"/g),m=>m[1])
  assert.ok(files.length>=4)
  for(const f of files)assert.ok(fs.statSync(path.join(root,f)).size>0,f)
  const version=room.match(/room\.js\?v=([\w-]+)/)[1]
  assert.ok(script.includes('hero=1&v='+version))
  for(const image of ['poster.jpg','back.webp','poster_sm.jpg'])assert.ok(fs.existsSync(path.join(root,'forge',image)))
  assert.ok(fs.existsSync(path.join(root,'workshop/surfaces.jpg')))
})
test('Room buttons and panel bindings refer to unique HTML elements',()=>{
  const ids=Array.from(room.matchAll(/\sid="([^"]+)"/g),m=>m[1])
  assert.equal(new Set(ids).size,ids.length)
  // The return transition also creates an ephemeral canvas dynamically.
  for(const [,id] of world.matchAll(/\.id\s*=\s*'([\w-]+)'/g))ids.push(id)
  for(const [,id] of world.matchAll(/\$\('([\w-]+)'\)/g)) assert.ok(ids.includes(id),id)
  for(const id of ['light','weather','quality','sensitivity','bob','volume','exposure'])assert.ok(ids.includes(id))
  assert.match(room,/id="gallery"/)
  assert.match(room,/id="settings"/)
})
test('Responsive pages declare a viewport and local images exist',()=>{
  for (const f of ['index.html','workshop/index.html','profile/index.html','workshop/journal/index.html','games/neon-typer/pocket/index.html','games/chess-ai/index.html']){
    const html=read(f)
    assert.match(html,/<meta\s+name=["']viewport["'][^>]*width=device-width/i,f)
    for(const [,img] of html.matchAll(/<img[^>]+\ssrc="(\.{1,2}\/[^"?]+)"/gi)){
      assert.ok(fs.existsSync(path.resolve(root,path.dirname(f),img)),img)
    }
  }
  assert.match(read('profile/index.html'),/@media\s*print/)
})
test('Journal, profile and portfolio share exhibition routes',()=>{
  assert.ok(room.includes('./journal/'))
  assert.ok(read('profile/index.html').includes('../workshop/journal/'))
  assert.ok(read('workshop/journal/index.html').includes('tests/workshop-walk.cjs'))
  for(const id of ['chess-ai','neon-typer','haisen-lab','shonai-drift','workshop','katana']){
    assert.ok(world.includes("id:'"+id+"'"),id)
    assert.ok(script.includes(id),id)
  }
})

test('The landing page exposes featured work and the profile before WebGL starts',async()=>{
  const html=read('index.html')
  for (const link of ['profile/','games/chess-ai/','games/chess-ai/?mode=puzzle&amp;problem=back-rank','games/neon-typer/','games/haisen-lab.html','#works','#about','atelier.html'])assert.ok(html.includes('href="'+link+'"'),link)
  const {projects,games}=await import('../hall/works.mjs')
  const ids=projects.map(x=>x.id)
  assert.equal(new Set(ids).size,ids.length)
  for(const item of [...projects,...games]){
    const route=item.play||item.href
    if(route)assert.ok(fs.existsSync(path.join(root,route+(route.endsWith('/')?'index.html':''))),route)
  }
  assert.ok(games.length>=9)
  for(const name of ['media/observatory-mobile.jpg','media/observatory.jpg','media/chess-room.jpg','hall/observatory.mjs','hall/site.mjs','hall/site.css','workshop/three.min.js'])assert.ok(fs.statSync(path.join(root,name)).size>1500,name)
})
