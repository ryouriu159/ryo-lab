'use strict'
// Run with: node tests/workshop-walk.cjs
// Exercise room.js directly. Only the browser and GPU are stubbed: Three.js
// creates the real scene, including the furniture bounds and exhibit positions.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const three = require('../workshop/three.min.js')
const noop = () => {}
const ink = {
  beginPath: noop, moveTo: noop, lineTo: noop, stroke: noop, fillText: noop,
  translate: noop, scale: noop, rotate: noop, restore: noop, save: noop,
  setTransform: noop, fillRect: noop, createRadialGradient: () => ({addColorStop: noop})
}
const node = () => ({
  style: {}, dataset: {}, classList: {add: noop, remove: noop, toggle: noop, contains: () => false},
  setAttribute: noop, getAttribute: noop, append: noop, replaceChildren: noop,
  focus: noop, addEventListener: noop, firstElementChild: {style: {}},
  getContext: () => ink, querySelector: node, parentElement: {querySelector: () => null}
})
const nodes = new Map()
const document = {
  createElement: node, body: node(), documentElement: node(), querySelectorAll: () => [],
  addEventListener: noop, getElementById(id) {
    if (!nodes.has(id)) nodes.set(id, node())
    return nodes.get(id)
  }
}
const THREE = {
  ...three,
  TextureLoader: class { async loadAsync() { return new three.Texture() } },
  CubeCamera: class extends three.CubeCamera { update() {} },
  WebGLRenderer: class {
    capabilities = {getMaxAnisotropy: () => 1, maxTextures: 16}
    info = {programs: []}
    setPixelRatio() {} setSize() {} setClearColor() {}
    setRenderTarget() {} getRenderTarget() {return null} clear() {} render() {}
  }
}
const env = {
  window: {THREE}, document, innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
  location: {search: ''}, localStorage: {getItem: () => null},
  matchMedia: () => ({matches: false}), setTimeout: noop, clearTimeout: noop,
  requestAnimationFrame: noop, addEventListener: noop
}

async function loadRoom() {
  const source = fs.readFileSync(path.join(__dirname, '../workshop/room.js'), 'utf8')
  const AsyncFunction = (async () => {}).constructor
  // Add read access to the live lexical bindings without modifying production code.
  const expose = `
    return {here, obstacles, viewpoints, displays, exhibits, go, focusExhibit,
      stopTour, clear, can, clearPath, tick, host, preview, moveKeys, prefs, qualityStep,
      get level(){return qualityTier}, get silent(){return !soundOn && !ctx},
      get points(){return path}, get busy(){return !!(path.length || aim)}}
  `
  return new AsyncFunction(...Object.keys(env), source + '\n' + expose)(...Object.values(env))
}

async function check() {
  const room = await loadRoom()
  const {here, displays, obstacles, viewpoints, exhibits, moveKeys} = room
  assert.equal(viewpoints.length, 5)
  assert.equal(displays.length, 7)
  assert.equal(new Set(displays.map(d=>d.id)).size, displays.length)
  assert.equal(exhibits.length, displays.length + 1)
  assert.ok(obstacles.length > 0)
  assert.ok(room.silent, 'Audio must be opt-in')
  const targets = viewpoints.map(([x,z], i) => ({name:'view-' + i, x,z, start: () => room.go(i)}))
  for (const {id, eye:[x,z]} of displays) {
    const item = exhibits.find(v => v.id === id)
    assert.ok(item, 'Missing exhibit: ' + id)
    targets.push({name:id, x,z, start: () => room.focusExhibit(item)})
  }
  // Independently check the collision radius in world metres.
  function free(p, context) {
    assert.ok(room.can(p.x,p.z), context + ' not walkable at ' + p.x + ',' + p.z)
    for (const [l,t,r,b] of obstacles) {
      const overlap = p.x > l-.185 && p.x < r+.185 && p.z > t-.185 && p.z < b+.185
      if (overlap) assert.fail(context + ' hit obstacle ' + [l,t,r,b])
    }
  }
  for (const target of targets) free(target, target.name)
  for (let i=0; i<=100; i++) {
    room.host.progress = i/100
    room.preview(.016)
    room.tick(.016)
    free(here, 'preview ' + i)
  }

  let cases = 0, frames = 0, maxError = 0
  for (const hz of [15,30,60]) {
    for (const from of targets) for (const to of targets) {
      const label = from.name + ' -> ' + to.name + ' @' + hz
      room.stopTour()
      here.set(from.x, 1.48, from.z)
      to.start()
      let prev = here
      for (const p of room.points) {
        assert.ok(room.clearPath(prev,p), label + ' blocked path segment')
        prev = p
      }
      for (let i=0; room.busy && i<hz*12; i++) {
        const old = here.clone()
        room.tick(1/hz)
        free(here, label)
        assert.ok(Math.hypot(old.x-here.x,old.z-here.z) <= 1.8/hz + 1e-6, label + ' teleported')
        frames++
      }
      const error = Math.hypot(here.x-to.x,here.z-to.z)
      assert.ok(!room.busy, label + ' did not settle after 12 s')
      assert.ok(error <= 1e-6, label + ' missed target by ' + error + ' m')
      maxError = Math.max(error,maxError)
      cases++
    }
  }
  room.stopTour()
  room.host.progress = 0
  room.preview(0)
  moveKeys.add('KeyW')
  for (let i=0; i<60; i++) room.tick(1/60)
  moveKeys.clear()
  const coast = here.clone()
  for (let i=0; i<60; i++) room.tick(1/60)
  const glide = Math.hypot(here.x-coast.x, here.z-coast.z)
  assert.ok(glide > .01 && glide < .2, 'Unexpected braking distance: ' + glide)
  // A fixed seed makes a regression in wall sliding reproducible on each run.
  let seed = 403
  function random() { seed = seed*16807 % 2147483647; return seed/2147483647 }
  for (let i=0; i<16000; i++) {
    if (i%50 === 0) {
      moveKeys.clear()
      moveKeys.add(['KeyW','KeyS','KeyD','KeyA'][Math.floor(random()*4)])
      if (random() < .65) moveKeys.add(random() < .5 ? 'ArrowLeft' : 'ArrowRight')
      if (random() < .3) moveKeys.add('ShiftLeft')
    }
    room.tick(1/30)
    free(here,'manual frame ' + i)
  }
  room.clear()
  for (const [ms,expected] of [[29,2],[56,0]]) {
    for (let i=0; i<192; i++) room.qualityStep(ms)
    assert.equal(room.level,expected)
  }
  for (const [mode,expected] of [['ultra',2],['high',2],['medium',1],['low',0]]) {
    room.prefs.quality = mode
    room.qualityStep(20)
    assert.equal(room.level,expected)
  }
  assert.ok(room.silent)
  console.log('Workshop walk OK', {targets:targets.length, obstacles:obstacles.length,
    cases, frames, maxErrorMetres:maxError, manualFrames:16000, brakingMetres:glide})
}

check().catch(error => { console.error(error); process.exitCode = 1 })
