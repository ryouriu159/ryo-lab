'use strict'
// Run from the repository root using node --test tests/haisen.cjs.
// Exercise the published circuit model with no network, Python runtime or display.
const {test} = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {join} = require('node:path')
const {compileFunction} = require('node:vm')

const read = path => readFileSync(join(__dirname, '..', 'games', path), 'utf8')
const page = read('haisen-lab.html')
const inline = Array.from(page.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi), m => m[1])
const source = inline.find(js => js.includes('function buildNetlist(')) || read('haisen/engine.js')

// Each test gets a fresh closure. Only browser side effects are stubbed, leaving
// graph construction, circuit solving, hardware I/O and history in production code.
const create = compileFunction(source + "\n" + read("haisen/course.js") + `
render = refreshInspector = scheduleSave = updateToolbar = toast = consoleLine = function(){}
return {
  course:window.LabCourse,
  experiment(i){
    DOC=window.LabCourse.make(i)
    changed()
    if(DOC.autoRoute) routeRats()
    simulate(.001)
  },
  SAMPLES, TYPES, UI, SIM, HW, ENV, hwIface, netOf, netVolt, partWorldPins,
  snapshot, begin, commit, undo, redo, changed, simulate, guideSteps, rotateSel,
  routeRats, ratsnest, adcRead, i2cDevices, i2cRead, i2cWrite, lcdState,
  envStep, envSetHand, dhtRead,
  get doc(){return DOC},
  get net(){return NET},
  start(id){
    UI.adcNoise = UI.chatter = false
    DOC = SAMPLES[id].make()
    changed()
    simulate(.001)
  },
  part(type){return DOC.parts.find(p => p.type === type)},
  current(type, tag){return SIM.I[this.part(type).id + '|' + tag]}
}
`, ['window','document','PyEngine','Math','performance'])

function lab(id) {
  const edges = []
  const py = {isRunning: () => false, pushEdge: (pin, level) => edges.push([pin, level])}
  const editor = {value:''}
  const document = {
    addEventListener(){},
    getElementById(id){return id === 'code' ? editor : null},
    querySelector(selector){return selector === '#code' ? editor : null}
  }
  const window = {addEventListener(){}, document}
  // No artificial communication errors or real time dependencies in the sensor tests.
  const maths = Object.assign(Object.create(Math), {random: () => .5})
  const clock = {ms:0, now(){return this.ms}}
  const api = create(window, document, py, maths, clock)
  if (id) {api.start(id); editor.value = api.doc.code || ''}
  return Object.assign(api, {edges, clock})
}

function near(actual, expected, epsilon) {
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) <= epsilon,
    'expected ' + expected + ' ± ' + epsilon + ', got ' + actual)
}

const fixtures = [
  'led','t555','ex4','ex5','ex61','ex62','ex63','ex71','ex72','ex73',
  'k61','k71','k72','k73','renshu1','renshu2','kadai1','kadai2','kadai3'
]

test('Haisen · all original examples have valid geometry and finite readings', () => {
  for (const id of fixtures) {
    const a = lab(id)
    const {parts, wires} = a.doc
    const ids = [...parts, ...wires].map(obj => obj.id)
    assert.equal(new Set(ids).size, ids.length, id)
    assert.ok(parts.length && wires.length, id)
    for (const p of parts) {
      assert.ok(a.TYPES[p.type], id + ' ' + p.type)
      for (const {x,y} of a.partWorldPins(p,'bb')) assert.ok(Number.isFinite(x) && Number.isFinite(y), id)
    }
    for (const w of wires) {
      assert.ok(w.pts.length >= 2 && w.pts.every(pt => pt.length === 2 && pt.every(Number.isFinite)), id)
      for (const [x,y] of [w.pts[0], w.pts.at(-1)]) {
        const key = Math.round(x / 10) + ',' + Math.round(y / 10)
        assert.ok(a.net.pts[w.view][key].length >= 2, id + ' dangling wire ' + w.id)
      }
    }
    const guide = a.guideSteps().map(step => step.id)
    assert.equal(new Set(guide).size, guide.length)
    assert.equal(guide.length, parts.filter(p => !a.TYPES[p.type].isBoard).length + wires.filter(w => w.view === 'bb').length)
    assert.ok(a.SIM.n > 0)
    assert.ok(Object.values(a.SIM.V).every(Number.isFinite), id)
    assert.ok(Object.values(a.SIM.I).every(v => typeof v === 'string' || Number.isFinite(v)), id)
    assert.equal(a.SIM.warnings.length, 0, id + ' ' + JSON.stringify(a.SIM.warnings))
  }
})

test('Haisen · strip boundaries, power rails and leads form the expected nets', () => {
  const a = lab('led')
  const hole = pin => a.netOf(a.part('breadboard').id + ':' + pin)
  assert.equal(hole('a1'), hole('e1'))
  assert.equal(hole('f1'), hole('j1'))
  assert.notEqual(hole('a1'), hole('a2'))
  assert.notEqual(hole('e1'), hole('f1'))
  assert.equal(hole('TP1'), hole('TP7'))
  assert.notEqual(hole('TP1'), hole('TN1'))
  assert.equal(hole('c5'), hole('TP1'))
  assert.equal(hole('e9'), a.netOf(a.part('led').id + ':a'))
  assert.notEqual(hole('e9'), hole('a10'))
  near(a.netVolt(a.part('battery').id + ':p'), 3, .001)
})

test('Haisen · holding the switch closes the LED path, resistance changes current', () => {
  const a = lab('led')
  const button = a.part('tact').id
  near(a.current('led','D'), 0, 1e-7)
  a.UI.pressed[button] = true
  a.simulate(.01)
  const current = a.current('led','D')
  assert.ok(current > .003 && current < .005)
  near(a.current('resistor','R'), current, 1e-7)
  near(a.current('battery','src'), current, 1e-7)
  a.part('resistor').props.r = 1000
  a.simulate(.01)
  assert.ok(a.current('led','D') > 0 && a.current('led','D') < current / 3)
  a.UI.pressed[button] = false
  a.simulate(.01)
  near(a.current('led','D'), 0, 1e-7)
})

test('Haisen · reversed LED and excessive current are distinct, recoverable warnings', () => {
  const a = lab('led')
  const led = a.part('led')
  const r = a.part('resistor')
  a.UI.pressed[a.part('tact').id] = true
  r.props.r = 1
  a.simulate(.01)
  assert.ok(a.SIM.warnings.some(w => w.p === led.id && w.lv === 'bad'))
  r.props.r = 220
  led.r = 2
  led.x += 10
  a.changed()
  a.simulate(.01)
  near(a.current('led','D'), 0, 1e-7)
  assert.ok(a.SIM.warnings.some(w => w.p === led.id && w.lv === 'warn'))
  led.r = 0
  led.x -= 10
  a.changed()
  a.simulate(.01)
  assert.equal(a.SIM.warnings.length, 0)
})

test('Haisen · undo restores wire connectivity and branching invalidates redo', () => {
  const a = lab('led')
  a.UI.pressed[a.part('tact').id] = true
  a.simulate(.001)
  const original = a.snapshot(), current = a.current('led','D')
  a.begin()
  a.doc.wires.pop()
  a.commit()
  a.simulate(.001)
  near(a.current('led','D'), 0, 1e-7)
  const open = a.snapshot()
  a.undo()
  a.simulate(.001)
  assert.equal(a.snapshot(), original)
  near(a.current('led','D'), current, 1e-7)
  a.redo()
  assert.equal(a.snapshot(), open)
  a.undo()
  a.begin()
  a.part('resistor').props.r = 470
  a.commit()
  a.redo()
  assert.equal(a.part('resistor').props.r, 470)
  assert.equal(a.doc.wires.length, 3)
})

test('Haisen · Raspberry Pi switch, edges, LED and PWM share simulated I/O', () => {
  const a = lab('ex4')
  const hw = a.hwIface
  assert.equal(hw.boardToBcm(13), 27)
  assert.equal(hw.boardToBcm(22), 25)
  hw.setupIn(27, 'down')
  hw.setupOut(25)
  let lit
  for (const down of [false, true, false]) {
    a.UI.pressed[a.part('tact').id] = down
    a.simulate(.001)
    assert.equal(hw.read(27), Number(down))
    hw.write(25, hw.read(27))
    a.simulate(.001)
    if (down) {
      lit = a.current('led','D')
      assert.ok(lit > .003 && lit < .005)
    } else near(a.current('led','D'), 0, 1e-7)
  }
  assert.deepEqual(a.edges, [[27,1],[27,0]])
  hw.write(25,.5)
  a.simulate(.02)
  near(a.current('led','D'), lit / 2, lit * .06)
  hw.release(25)
  a.simulate(.001)
  near(a.current('led','D'), 0, 1e-7)
})

test('Haisen · 555 oscillates at a stable period after startup', () => {
  const a = lab('t555')
  const rising = []
  let previous = false
  for (let i = 0; i < 260; i++) {
    a.simulate(.01)
    const on = a.current('led','D') > .001
    if (on && !previous) rising.push(a.SIM.t)
    previous = on
  }
  assert.ok(rising.length >= 4)
  // Skip the first cycle, which starts with a discharged capacitor.
  for (let i = 2; i < rising.length; i++) near(rising[i] - rising[i-1], .69, .05)
})

test('Haisen · ADC tracks potentiometer, light and sensor temperature', () => {
  const a = lab('ex5')
  for (const pos of [0, .25, .5, .75, 1]) {
    a.part('pot').props.pos = pos
    a.simulate(.01)
    near(a.adcRead(0,0), 4095 * (1 - pos), 2)
  }
  const b = lab('ex61')
  const readings = [0, .5, 1].map(light => {
    b.part('cds').props.light = light
    b.simulate(.01)
    return b.adcRead(0,0)
  })
  assert.ok(readings[0] < readings[1] && readings[1] < readings[2])
  const c = lab('ex62')
  // The supply must be established before the LM35 drives its output.
  c.simulate(.01)
  const first = c.adcRead(0,0)
  near(first, 270, 2)
  c.envSetHand(true)
  c.envStep(28)
  c.simulate(.01)
  assert.ok(c.adcRead(0,0) > first)
})

test('Haisen · DHT rejects wrong pins and rate-limits samples on a simulated clock', () => {
  const a = lab('ex63')
  assert.notEqual(a.dhtRead(15)[0], 0)
  const [status, t, humidity] = a.dhtRead(14)
  assert.equal(status, 0)
  near(t, a.ENV.room + 1.2, .1)
  assert.equal(humidity, 50)
  a.clock.ms += 100
  assert.notEqual(a.dhtRead(14)[0], 0)
  a.clock.ms += 1500
  assert.equal(a.dhtRead(14)[0], 0)
})

test('Haisen · I²C thermometer and LCD work independently on the same bus', () => {
  const a = lab('ex73')
  assert.deepEqual(a.i2cDevices().map(p => p.type).sort(), ['adt7410','lcd0802'])
  const [msb,lsb] = a.i2cRead(0x48, 0, 2)
  near((msb*256+lsb)/128, a.ENV.room+.15, .04)
  assert.equal(a.i2cWrite(0x3e,[0x00,0x0c,0xc0]), 0)
  assert.equal(a.i2cWrite(0x3e,[0x40,0x4f,0x4b]), 0)
  const lcd = a.lcdState(a.part('lcd0802').id)
  assert.ok(lcd.disp)
  assert.equal(String.fromCharCode(...lcd.dd.slice(0x40,0x42)), 'OK')
  assert.deepEqual(a.i2cRead(0x48,0,2), [msb,lsb])
  assert.equal(a.i2cRead(0x45,0,2), null)
  a.SIM.on = false
  assert.equal(a.i2cDevices().length, 0)
})

// Compare pin partitions rather than unstable union-find root identifiers.
function circuitSignature(a) {
  return Object.values(a.net.nets).map(net =>
    net.filter(ref => a.net.info[ref] && !a.net.info[ref].board).sort().join('|')
  ).filter(Boolean).sort()
}

test('Haisen · automatic schematic routing keeps all original electrical connections', () => {
  for (const id of ['renshu1','renshu2','kadai1','kadai2','kadai3']) {
    const a = lab(id)
    const before = circuitSignature(a)
    a.UI.view = 'sch'
    assert.ok(a.ratsnest('sch').length > 0)
    a.routeRats()
    assert.equal(a.ratsnest('sch').length, 0)
    assert.deepEqual(circuitSignature(a), before, id)
    a.undo()
    assert.deepEqual(circuitSignature(a), before, id)
    assert.ok(a.ratsnest('sch').length > 0)
  }
})

test('Haisen · DIP inputs switch the seven-segment display through 0–9, A and b', () => {
  const patterns = {
    kadai1: ['abcdef','bc','abdeg','abcdg'],
    kadai2: ['bcfg','acdfg','acdefg','abcf'],
    kadai3: ['abcdefg','abcdfg','abcefg','cdefg']
  }
  for (const [id, expected] of Object.entries(patterns)) {
    const a = lab(id)
    for (let n = 0; n < 4; n++) {
      a.part('dipsw4').props.s = [1-(n&1), 1-(n>>1), 0, 0]
      a.simulate(.001)
      const on = [...'abcdefg'].filter(seg => a.current('seg7a', seg) > .001).join('')
      assert.equal(on, expected[n], id + ' state ' + n)
    }
  }
})

test('Haisen · rotating an assembled board keeps its components and wire bends attached', () => {
  for(const id of ['led','ex4','kadai1']){
    const a=lab(id)
    const tactile=a.part('tact')
    if(tactile)a.UI.pressed[tactile.id]=true
    a.simulate(.01)
    const before=a.snapshot(), current=id==='led'?a.current('led','D'):0
    const groups=()=>Object.values(a.net.nets).map(m=>[...m].sort().join('/')).sort()
    const nets=groups()
    a.UI.sel=a.part('breadboard').id
    a.rotateSel()
    a.simulate(.01)
    assert.deepEqual(groups(),nets,id+' changed connections after a turn')
    if(id==='led'){assert.ok(current>.003);near(a.current('led','D'),current,1e-7)}
    a.undo()
    assert.equal(a.snapshot(),before)
    a.redo()
    assert.deepEqual(groups(),nets)
    a.UI.sel=a.part('breadboard').id
    for(let i=0;i<3;i++)a.rotateSel()
    assert.equal(a.snapshot(),before)
  }
})

test('Workbook · all seven chapters have complete diagrams, exercises and answer keys', () => {
 const {course}=lab()
 assert.equal(course.chapters.length,7)
 for(const [i,c] of course.chapters.entries()){
   assert.ok(course.figure(i).includes(c.figure))
   assert.equal(c.steps.length,3)
   for(const section of [c.predict,c.check])assert.ok(section[1][section[2]]&&section[3])
   assert.equal(new Set(c.rows).size,c.rows.length)
 }
})
test('Workbook · a missing jumper is not the same as an open switch',()=>{
 for(let omit=0;omit<3;omit++){
   const a=lab('led')
   const intact=()=>a.course.hasLEDPath(...['battery','resistor','led','tact'].map(k=>a.part(k)))
   assert.ok(intact())
   a.doc.wires.splice(omit,1);a.changed();a.simulate(.001)
   assert.ok(!intact())
 }
})
test('Workbook · ADC conversion requires the power, ground and all four SPI jumpers',()=>{
 const a=lab('ex5')
 const valid=()=>a.course.adcWired(a.part('mcp3208'),a.part('rpi'),a.part('pot'))
 assert.ok(valid())
 for(const tag of ['w7','w10','w11','w12','w13','w14']){
   a.start('ex5')
   const index=a.doc.wires.findIndex(w=>w.id===tag)
   assert.ok(index>=0)
   a.doc.wires.splice(index,1);a.changed();a.simulate(.001)
   assert.equal(valid(),false,tag)
 }
})
test('Workbook · series drops and parallel currents agree with the actual power source',()=>{
 for(const i of [5,6]){
   const a=lab()
   a.experiment(i)
   const r=a.doc.parts.filter(p=>p.type==='resistor')[1]
   for(const k of [1,2,3]){
     r.props.r=k*1000;a.changed();a.simulate(.001)
     const x=a.course.readPair(i)
     assert.ok(x)
     if(i===5){near(x.v1+x.v2,3,.003);near(x.v2/x.v1,k,.001);near(x.a,x.b,.00001)}
     else{near(x.sum,x.a+x.b,.0001);near(x.a/x.b,k,.001);near(x.v1,x.v2,.0001)}
     near(x.sum,i===5?3/(1+k):3+3/k,.005)
   }
 }
})
