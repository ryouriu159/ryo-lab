/* Seven guided experiments. Values in the worksheet come from the shared circuit solver. */
window.LabCourse=(()=>{
'use strict'
const chapters=[
{
  "key": "press",
  "title": "スイッチと電流",
  "sample": "led",
  "note": "閉回路と開回路",
  "time": "5分",
  "intro": "スイッチを押したときだけ、LEDが光るのはなぜだろう。",
  "theory": "電池の＋極から、抵抗、LED、スイッチを通って−極まで道がつながると、電流が流れる。この状態を閉回路という。スイッチを離すと接点が開き、電流の通り道が途切れる。",
  "figure": "電池・抵抗・LED・スイッチの直列回路",
  "equation": "1 mA ＝ 0.001 A",
  "example": "電流の単位はアンペア（A）。この実習では小さな電流を扱うため、ミリアンペア（mA）で読む。例えば 0.004 A は 4 mA。",
  "steps": [
    "実体図で電池の＋極から赤い線をたどり、抵抗 R1 と緑色の LED1 を探す。",
    "「スイッチを押す」を選び、点灯中の電流を読む。",
    "「離す」を選び、消灯後の電流と比べる。"
  ],
  "predict": [
    "押したままにしたときの電流は？",
    [
      "ほぼ 0 mA",
      "0 mA より大きい"
    ],
    1,
    "接点が閉じると、電池の両極をつなぐ道ができる。"
  ],
  "check": [
    "スイッチを離しても電池に電圧がある。電流はどうなる？",
    [
      "流れ続ける",
      "ほぼゼロになる",
      "逆向きになる"
    ],
    1,
    "電池の電圧が残っていても、開回路では直流電流が流れる道がない。"
  ],
  "prompt": "押す前と押した後で、回路のどこが変化したか。電流の値を挙げて説明しよう。",
  "headers": [
    "スイッチ",
    "LED",
    "電流（mA）"
  ],
  "rows": [
    "押す",
    "離す"
  ],
  "goals": [
    "スイッチを押し、点灯時の電流を読む。",
    "離したときの電流と比べる。"
  ],
  "hints": [
    "右側の黒いスイッチが SW1。図の上で押し続けても接点が閉じます。",
    "画面の「スイッチを押す」を一度選び、電流が変わったら「離す」を選びます。"
  ],
  "why": "接点を開くと電流がほぼゼロになり、LEDが消えました。"
},
{
  "key": "wire",
  "title": "ブレッドボードの導通",
  "sample": "led",
  "note": "内部配線とジャンパー線",
  "time": "7分",
  "intro": "見た目が同じ穴でも、中でつながっている穴と、絶縁されている穴がある。",
  "theory": "この基板の中央では、同じ番号の a〜e の5穴が金属片でつながる。f〜j も同じ構造だが、中央の溝を越えて電流は流れない。上下の電源ラインは別の配列になっている。",
  "figure": "同じ番号の5穴と中央の溝（拡大図）",
  "equation": "a10 〜 e10 は同じ電位",
  "example": "LEDのカソード（K）は e10 にある。e10 に端子が挿さっていても、空いた a10 を使えば同じ電気的な接点から配線を延ばせる。",
  "steps": [
    "「透視」で内部配線を見る。スイッチは押した状態にしてある。",
    "LEDの K とスイッチ左側の端子が、それぞれ何列につながるか調べる。",
    "a10 から接続先を選ぶ。自分で線を引くときは透視の「編集」を使う。"
  ],
  "predict": [
    "配線を足さずに e10 と導通する穴は？",
    [
      "f10",
      "e11",
      "b10"
    ],
    2,
    "同じ番号で溝の同じ側にある b10 と e10 は、内部の金属片でつながる。"
  ],
  "check": [
    "a14 から線を抜いて d14 に挿し直すと？",
    [
      "点灯を保つ",
      "必ず消える"
    ],
    0,
    "a14 と d14 は同じ金属片につながるので、回路の接続関係は変わらない。"
  ],
  "prompt": "どの穴をつないだか。別の穴を使って同じ接続を作る例も一つ書こう。",
  "headers": [
    "a10 の接続先",
    "LED",
    "電流（mA）"
  ],
  "rows": [
    "a12",
    "a14",
    "a18",
    "手配線"
  ],
  "goals": [
    "LEDの K とスイッチ左側を1本の線で結ぶ。"
  ],
  "hints": [
    "スイッチ左上の端子は e14。e14 と同じ金属片につながる穴を探します。",
    "a10 から a14 に引くか、「a14」を選択します。"
  ],
  "why": "基板の内部配線と追加の1本で、電流の通り道ができました。"
},
{
  "key": "current",
  "title": "抵抗とLEDの電流",
  "sample": "led",
  "note": "オームの法則と順方向電圧",
  "time": "10分",
  "intro": "LEDに流す電流を半分ほどにするには、抵抗をどう選べばよいだろう。",
  "theory": "抵抗にかかる電圧を V、抵抗値を R とすると、電流は I＝V/R。直列につないだLEDにも電圧がかかるため、抵抗の電圧は電源電圧からLEDの順方向電圧を引いて求める。",
  "figure": "電源電圧と各部の電圧降下（概算）",
  "equation": "I ≈ (3.0 − 2.1) / R",
  "example": "緑色LEDの順方向電圧を 2.1 V と仮定する。330 Ω なら 0.9÷330 ≈ 0.00273 A、つまり約 2.73 mA。このモデルではLEDと電源などの内部抵抗も計算するので、表示値は少し小さい。",
  "steps": [
    "最初の 220 Ω の電流を記録表で確認する。",
    "330 Ω に変え、概算の 2.73 mA と比べる。",
    "抵抗を替え、電流が 1.50〜2.00 mA に入る値を探す。"
  ],
  "predict": [
    "抵抗を 220 Ω から 330 Ω にすると？",
    [
      "電流は減る",
      "電流は増える",
      "変化しない"
    ],
    0,
    "同じ電源とLEDなら、直列抵抗を大きくするほど流れる電流は小さくなる。"
  ],
  "check": [
    "3.0 V の電源で順方向電圧が 2.1 V のとき、抵抗の電圧は約何 V？",
    [
      "3.0 V",
      "0.9 V",
      "2.1 V"
    ],
    1,
    "3.0 − 2.1 ＝ 0.9 V。この電圧を抵抗値で割る。"
  ],
  "prompt": "抵抗値を二つ選び、概算と表示電流の違いを説明しよう。",
  "headers": [
    "抵抗（Ω）",
    "概算（mA）",
    "電流（mA）"
  ],
  "rows": [
    "220",
    "330",
    "470",
    "1000"
  ],
  "goals": [
    "抵抗を選び、電流を 1.50〜2.00 mA にする。"
  ],
  "hints": [
    "電流が大きすぎたら、今より大きい抵抗を試します。",
    "概算は 0.9 ÷ 470 × 1000 ≈ 1.91 mA。470 Ω で確かめます。"
  ],
  "why": "抵抗を大きくすることで、目標の電流に調整できました。"
},
{
  "key": "divider",
  "title": "分圧とA/D変換",
  "sample": "ex5",
  "note": "可変抵抗と12ビットADC",
  "time": "10分",
  "intro": "つまみの位置を、コンピュータが読める数値に変えてみよう。",
  "theory": "可変抵抗の両端に 3.3 V と 0 V を加える。中央端子の電圧は、全抵抗に対する 0 V 側の抵抗の割合で決まる。ここでは位置を上げるほど 0 V 側の抵抗が小さくなる。",
  "figure": "可変抵抗の中央端子と MCP3208 の CH0",
  "equation": "Vout ≈ 3.3 × (1 − 位置 / 100)",
  "example": "位置 50% なら 1.65 V。12ビットADCは電圧を 0〜4095 の整数に変える。理想値の目安は入力電圧÷基準電圧×4096 の小数部を切り捨て、上限を4095とする。境界ではわずかな電圧差で1ずれる。",
  "steps": [
    "位置 50% の電圧と変換値を読む。",
    "つまみを動かし、CH0 の電圧が増える向きを調べる。",
    "位置を決めて指を離し、0.75〜0.90 V に合わせる。"
  ],
  "predict": [
    "位置を 50% から 25% に下げると出力電圧は？",
    [
      "下がる",
      "変わらない",
      "上がる"
    ],
    2,
    "この配線では 0 V 側の割合が 50% から 75% に増える。"
  ],
  "check": [
    "12ビットで表せる値は全部で何通り？",
    [
      "4095",
      "4096",
      "12"
    ],
    1,
    "2 の12乗は4096。0も1通りに数えるので、最大値は4095になる。"
  ],
  "prompt": "つまみの位置とCH0の電圧を二組書き、変換値との関係を説明しよう。",
  "headers": [
    "位置",
    "CH0（V）",
    "変換値の目安"
  ],
  "rows": [
    "25%",
    "50%",
    "75%",
    "その他"
  ],
  "goals": [
    "CH0 の電圧を 0.75〜0.90 V に合わせる。"
  ],
  "hints": [
    "出力を下げるには、位置を大きくします。",
    "3.3 V の約4分の1にするには、位置を 75% に合わせます。"
  ],
  "why": "可変抵抗の分圧をCH0に入力し、電圧とデジタル値の関係を確かめました。"
},
{
  "key": "segments",
  "title": "7セグメントと真理値表",
  "sample": "kadai1",
  "note": "スイッチ入力と論理回路",
  "time": "10分",
  "intro": "2個のスイッチの状態と、表示される数字の関係を表にまとめる。",
  "theory": "7セグメント表示器は a から g までの7本を点灯させて数字を作る。この回路は入力をプルアップしているため、スイッチが OFF なら 1、ON なら 0。SW1 が下位ビット、SW2 が上位ビットになる。",
  "figure": "各セグメントの名前と2ビット入力",
  "equation": "表示する数 ＝ 2 × 上位 ＋ 下位",
  "example": "SW1 が OFF、SW2 が ON なら、上位が 0、下位が 1 で表示は「1」。点灯するのは右の b と c。NANDゲートの組み合わせで、点灯させる線を決めている。",
  "steps": [
    "両方 OFF の表示を読み、SW2 だけを ON にして比較する。",
    "SW2 を OFF に戻し、表示が「2」になる組み合わせを探す。",
    "次に「0」を表示し、記録表で4通りの出力を見比べる。"
  ],
  "predict": [
    "スイッチが2個のとき、入力の組み合わせは？",
    [
      "2通り",
      "4通り",
      "7通り"
    ],
    1,
    "SW1 の2通りそれぞれに SW2 の2通りがある。"
  ],
  "check": [
    "数字「0」で消える中央の線は？",
    [
      "a",
      "d",
      "g"
    ],
    2,
    "外周の a〜f の6本を点灯し、中央の g を消す。"
  ],
  "prompt": "真理値表を見て、SW1 と SW2 のどちらが上位ビットか、根拠とともに書こう。",
  "headers": [
    "SW1 / SW2",
    "点灯した線",
    "表示"
  ],
  "rows": [
    "OFF / OFF",
    "OFF / ON",
    "ON / OFF",
    "ON / ON"
  ],
  "goals": [
    "SW1 と SW2 で「2」を表示する。",
    "次に「0」を表示する。"
  ],
  "hints": [
    "ON にすると対応するビットが 0 になります。",
    "「2」は SW1 だけ ON、「0」は両方 ON です。"
  ],
  "why": "スイッチの組み合わせで、表示器の点灯パターンが変わりました。"
},
{
  "key": "series",
  "title": "抵抗の直列接続",
  "note": "合成抵抗と電圧降下",
  "time": "8分",
  "intro": "2本の抵抗を1列につないだとき、電圧はどう分かれるだろう。",
  "theory": "分かれ道がない回路では2本の抵抗に同じ電流 I が流れる。それぞれの電圧降下 V₁ と V₂ は I×R₁、I×R₂ だから、両端の電圧はその和になる。",
  "figure": "直列接続と電圧を測る位置",
  "equation": "R ＝ R₁ ＋ R₂　　V ＝ V₁ ＋ V₂",
  "example": "電源は 3.0 V、R₁ は 1 kΩ。R₂ も 1 kΩ なら、合計 2 kΩ で 1.50 mA が流れ、電圧は各 1.50 V。1 kΩ は 1000 Ω なので、V を kΩ で割ると mA で読める。",
  "steps": [
    "初期状態で R₁ と R₂ の電圧を読む。",
    "R₂ を切り替えて、V₁ と V₂ の和を調べる。",
    "V₂ が 2.00 V になる抵抗を選ぶ。"
  ],
  "predict": [
    "抵抗値が違うとき、直列の2本を流れる電流は？",
    [
      "同じ",
      "大きい抵抗の方が多い"
    ],
    0,
    "直列では途中に分岐がないため、同じ電流が流れる。"
  ],
  "check": [
    "1 kΩ と 2 kΩ の直列に 3 V を加えたときの電流は？",
    [
      "3 mA",
      "1 mA",
      "1.5 mA"
    ],
    1,
    "合成抵抗は 3 kΩ。3 V ÷ 3 kΩ ＝ 1 mA。"
  ],
  "prompt": "電圧降下の比 V₁：V₂ と抵抗値の比はどのような関係だったか。",
  "headers": [
    "R₂（kΩ）",
    "V₁ / V₂（V）",
    "電流（mA）"
  ],
  "rows": [
    "1",
    "2",
    "3"
  ],
  "goals": [
    "R₂ の両端が約 2.00 V になる抵抗を選ぶ。"
  ],
  "hints": [
    "V₂ を上げたいときは R₂ を大きくします。",
    "3 V を 1 V と 2 V に分けるには、抵抗の比を 1 対 2 にします。"
  ],
  "why": "R₁ と R₂ に同じ電流が流れ、電圧が抵抗値に比例して分かれました。"
},
{
  "key": "parallel",
  "title": "抵抗の並列接続",
  "note": "分流とキルヒホッフの電流則",
  "time": "8分",
  "intro": "分かれ道を通った電流は、合流したときにどうなるだろう。",
  "theory": "並列の2本の抵抗は両端を共通につないでいるので電圧が同じになる。一方、電流は各枝の抵抗値に反比例する。分岐に流れ込む電流と、出ていく電流の合計は等しい。",
  "figure": "並列の枝に流れる電流と全電流",
  "equation": "I ＝ I₁ ＋ I₂　　1/R ＝ 1/R₁ ＋ 1/R₂",
  "example": "R₁ と R₂ がともに 1 kΩ、電圧が 3 V なら、各枝に約 3 mA ずつ流れる。全電流は約 6 mA で、合成抵抗は約 500 Ω になる。",
  "steps": [
    "R₁ と R₂ の電流を読み、和を全電流と比べる。",
    "R₂ だけを大きくし、どちらの電流が変わるか調べる。",
    "全電流が約 4.50 mA になる R₂ を選ぶ。"
  ],
  "predict": [
    "電源電圧を一定にして枝をもう1本増やすと、全電流は？",
    [
      "減る",
      "変わらない",
      "増える"
    ],
    2,
    "既存の枝の電流に新しい枝の電流が加わる。"
  ],
  "check": [
    "3 V を 2 kΩ の枝に加えたとき、その枝に流れる電流は？",
    [
      "1.50 mA",
      "3.00 mA",
      "6.00 mA"
    ],
    0,
    "I₂ ＝ 3 V ÷ 2 kΩ ＝ 1.50 mA。"
  ],
  "prompt": "枝の電流の和と電源から流れ出る電流を比較し、直列の場合との違いを書こう。",
  "headers": [
    "R₂（kΩ）",
    "I₁ / I₂（mA）",
    "合計（mA）"
  ],
  "rows": [
    "1",
    "2",
    "3"
  ],
  "goals": [
    "R₂ を替えて、全電流を約 4.50 mA にする。"
  ],
  "hints": [
    "R₁ には約 3 mA。もう一方の枝には何 mA 必要ですか。",
    "残り 1.50 mA を流すには 3 V ÷ 1.50 mA ＝ 2 kΩ。"
  ],
  "why": "分かれた2本の枝の電流を足すと、電源から流れ出る電流と一致しました。"
}
]
function make(i){
 const l=chapters[i]
 if(l.sample){
  const d=SAMPLES[l.sample].make()
  if(i===1)d.wires.splice(1,1)
  return d
 }
 const d=newDoc(),parallel=i===6
 d.name=l.title;d.code=CODE_SAMPLES.empty.code
 const b=mkPart(d,'breadboard',120,60)
 const at=(t,h,props,sx,sy)=>mkPart(d,t,...H(b,h),props,{sx,sy})
 at('battery','TP1',{v:3},60,100)
 at('resistor','b5',{r:1000},140,40)
 at('resistor',parallel?'e5':'d9',{r:1000},parallel?140:240,parallel?140:40)
 mkWire(d,[H(b,'TP5'),H(b,'a5')],'#cc362b')
 const end=parallel?'9':'13'
 mkWire(d,[H(b,'a'+end),H(b,'TN'+end)],'#253846')
 d.autoRoute=true
 return d
}
const same=(a,k,b,j)=>netOf(a.id+':'+k)===netOf(b.id+':'+j)
const hasLEDPath=(bt,r,led,sw,link=true)=>{
 const route=(a,b)=>same(bt,'p',r,a)&&same(r,b,led,'a')
 return +bt.props.v===3&&led.props.color==='green'&&(route('1','2')||route('2','1'))&&(!link||same(led,'k',sw,'1'))&&same(sw,'3',bt,'n')
}
function adcWired(chip,pi,pot){
 const v=pin=>netVolt(chip.id+':'+pin)
 return !mcpSpiCheck(chip,pi,0).length&&same(chip,'14',chip,'9')&&same(chip,'1',pot,'2')&&
   [1,9,14,15,16].every(n=>Number.isFinite(v(n)))&&v(16)-v(9)>=2.7&&Math.abs(v(15)-v(14)-3.3)<.06&&
   same(chip,'14',pi,'6')&&same(chip,'16',pi,'1')&&same(chip,'15',pi,'1')&&
   ((same(pot,'1',pi,'1')&&same(pot,'3',pi,'6'))||(same(pot,'3',pi,'1')&&same(pot,'1',pi,'6')))
}
function readPair(i){
 const [r,t]=DOC.parts.filter(p=>p.type==='resistor'),bt=DOC.parts.find(p=>p.type==='battery')
 if(!r||!t||!bt||+bt.props.v!==3||+r.props.r!==1000)return null
 const v=(p)=>Math.abs(netVolt(p.id+':1')-netVolt(p.id+':2'))
 const a=Math.abs(SIM.I[r.id+'|R']*1000), b=Math.abs(SIM.I[t.id+'|R']*1000), sum=Math.abs(SIM.I[bt.id+'|src']*1000)
 const connected=(p,u,k,w,j)=>same(p,'1',u,k)&&same(p,'2',w,j)||same(p,'2',u,k)&&same(p,'1',w,j)
 const path=i===5?[1,2].some(n=>same(r,n,bt,'p')&&connected(t,r,3-n,bt,'n')):connected(r,bt,'p',bt,'n')&&connected(t,bt,'p',bt,'n')
 if(!path||![a,b,sum,v(r),v(t)].every(Number.isFinite)||a<.01||b<.01||Math.abs(sum-(i===5?a:a+b))>.01||i===5&&Math.abs(a-b)>.01)return null
 return {a,b,sum,v1:v(r),v2:v(t),r2:Number(t.props.r)}
}
// Schematic illustrations for the reading pane and the printed handout.
function figure(i){
 const blue='#163e61',red='#ac3523'
 const label=(x,y,t,color=blue,sz=12)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" fill="'+color+'" font-size="'+sz+'">'+t+'</text>'
 const line=(d,c=blue,w=1.8)=>'<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" fill="none"/>'
 const node=(x,y,c=blue,r=3)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>'
 const cell=line('M48 29V68M32 68H64M40 76H56M48 76V120')+label(23,65,'＋',red)+label(23,88,'−')+label(48,141,'3.0 V')
 const box=(x,y,w,h)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="#fff" stroke="'+blue+'" stroke-width="1.8"/>'
 const arrow=(x,y)=>line('M'+x+' '+y+'h28m-6 -4 6 4-6 4',red,1.5)
 let g=''
 if(i===0||i===2){
  g=cell+line('M48 29H97M145 29H312V120H200M154 120H48')+box(97,22,48,14)+
    label(121,15,i===0?'R1   220 Ω':'R1')+label(233,15,'LED1')+label(210,50,'A')+label(255,50,'K')+
    '<path d="M219 17 242 29 219 41Z" fill="#fff" stroke="'+blue+'" stroke-width="2"/>'+line('M242 16V42')+
    line('M251 23l10-12m-6 2 6-2-1 6M261 28l10-12m-6 2 6-2-1 6',red,1.4)+
    node(154,120)+node(200,120)+line(i===0?'M154 120l43-20':'M154 120H200')+label(177,140,i===0?'SW1   開':'SW1   閉')+
    (i===2?label(121,55,'約 0.9 V',red)+label(233,70,'約 2.1 V',red)+arrow(67,86)+label(81,78,'I',red):label(179,84,'押すと閉じる',red)+line('M176 89V103m-4-5 4 5 4-5',red,1.4))
 }else if(i===1){
  for(let k=0;k<7;k++){
   const x=58+40*k,hot=k===1||k===5
   g+=label(x,15,k+9,hot?red:blue)+line('M'+x+' 28v64M'+x+' 119v14',hot?'#f1b297':'#bccee0',11)
   for(const y of [28,44,60,76,92,119,133])g+=node(x,y,hot?red:blue,3.5)
  }
  ;[28,44,60,76,92,119,133].forEach((y,n)=>g+=label(26,y+4,'abcdefg'[n]))
  g+=line('M39 105H320','#7a8c93',1)+'<rect x="128" y="49" width="94" height="22" fill="#fffdf6"/>'+label(175,64,'内部の金属片',blue,11)+line('M128 60H106',red,1.5)
  g+=label(335,109,'溝',blue,11)
 }else if(i===3){
  g=line('M91 24v104')+box(82,42,18,67)+line('M219 78H101l8-5m-8 5 8 5',red)+node(91,24)+node(91,128)+
    label(91,14,'3.3 V')+label(91,144,'0 V')+label(41,72,'VR1')+label(41,88,'10 kΩ')+label(158,68,'Vout',red)+box(219,45,111,64)+
    label(274,34,'MCP3208')+label(244,82,'CH0',red)+label(290,82,'12 bit')+label(127,132,'GND')
 }else if(i===4){
  g=label(58,34,'SW2  上位')+label(58,108,'SW1  下位')+line('M19 48h83m-83 40h83')+node(19,48)+node(19,88)+box(102,28,94,80)+label(149,63,'NAND')+label(149,82,'論理回路')+line('M196 68h39m-12-4-7 8')+label(219,56,'7')
  const seg=['M263 26h44','M312 31v38','M312 79v38','M263 122h44','M258 79v38','M258 31v38','M263 74h44']
  ;[[286,15],[327,54],[327,101],[286,142],[243,101],[243,54],[286,65]].forEach(([x,y],k)=>g+=line(seg[k],k===6?red:blue,6)+label(x,y,'abcdefg'[k]))
 }else if(i===5){
  g=cell+line('M48 29H313V120H48')+box(102,22,48,14)+box(219,22,48,14)+label(126,15,'R1   1 kΩ')+label(243,15,'R2')+node(184,29)+label(126,58,'V₁',red)+label(243,58,'V₂',red)+arrow(74,86)+label(88,79,'I',red)
 }else{
  g=cell+line('M48 29H296V120H48M169 29V120')+box(162,56,14,40)+box(289,56,14,40)+node(169,29)+node(169,120)+
    label(119,75,'R1  1 kΩ')+label(326,75,'R2')+arrow(78,16)+label(117,19,'I',red)+line('M192 47v39l-4-6m4 6 4-6M272 47v39l-4-6m4 6 4-6',red,1.5)+label(207,69,'I₁',red)+label(256,69,'I₂',red)
 }
 return '<svg class="eduArt" role="img" aria-label="'+chapters[i].figure+'" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 354 150">'+g+'</svg>'
}
return {chapters,make,hasLEDPath,adcWired,readPair,figure}
})()
