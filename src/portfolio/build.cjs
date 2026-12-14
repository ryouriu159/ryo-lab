const fs=require('fs'),path=require('path'),crypto=require('crypto')
const {babelTransform}=require(path.join(path.dirname(require.resolve('playwright')),'lib/transform/babelBundle.js'))
const read=f=>fs.readFileSync(f,'utf8').trimEnd().replace(/\r\n/g,'\n')
const hash=s=>crypto.createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')
process.chdir(__dirname)
const site=path.resolve('../..')
const file='sections/Hero.tsx'
const hero=babelTransform(read(file),file,true,[],[]).code.split('//# sourceMappingURL')[0].replace(/^import .+\n/gm,'').replace('export default function Hero','function Hero').replace('import.meta.env.BASE_URL',JSON.stringify('/ryo-lab/'))
const block='var Tc=(()=>{\nconst {useState,useEffect,useRef}=l,{jsx:_jsx,jsxs:_jsxs,Fragment:_Fragment}=X,useLang=Zn,useReducedMotion=dc,useIsMobile=fc,Embers2D=pc,gsap=uc,ScrollTrigger=Y;\n'+hero+'\nreturn Hero;\n})();'
// The archived shell contains React and the untouched page sections.
const base=read(path.join(site,'assets/index-923a0271c6.js'))
const a=base.indexOf("var Tc=(()=>{\nconst {useState,useEffect,useRef}=l"),b=base.lastIndexOf('uc.registerPlugin(Y);function Ec(){')
const x=base.indexOf('var Oc=[{'),y=base.indexOf('var kc=[{'),z=base.indexOf('var Lc=(()=>{'),u=base.indexOf('uc.registerPlugin(Y);var Rc=')
const f=base.indexOf('let r=performance.now(),a=0,s=t=>{',base.indexOf('function ir({onDone')),g=base.indexOf('},[e]),a)return null;',f)
if(!(f>0&&g>f&&a>g&&b>a&&x>b&&y>x&&z>y&&u>z)||!hero.includes('ryo-workshop'))throw Error('unresolved')
function ts(name){return babelTransform(read(name),name,true,[],[]).code.split('//# sourceMappingURL')[0].replace(/^import .+\n/gm,'').replace('import.meta.env.BASE_URL',JSON.stringify('/ryo-lab/'))}
const data=ts('content/projects.ts').split('export const games')[0].split('export const projects = ')[1].trim()
const works=ts('sections/Works.tsx').replace('export default function Works','function Works')
const lc='var Lc=(()=>{\nconst {useEffect,useLayoutEffect,useState,useRef}=l,{jsx:_jsx,jsxs:_jsxs}=X,projects=Oc,ScrollTrigger=Y,useLang=Zn;\n'+works+'\nreturn Works;\n})();'
const loader=read('loader.js.txt')
const js=base.slice(0,f)+loader+base.slice(g,a).replace('opacity 600ms var(--ease) 150ms','opacity 390ms var(--ease)').replace('IGNITING THE FORGE','RYO LAB  /  PORTFOLIO')+block+base.slice(b,x)+'var Oc='+data+'\n'+base.slice(y,z)+lc+base.slice(u)+'\n'
const name='index-'+hash(js).slice(0,10)+'.js'
const css=read('styles/workshop.css')+'\n',cssname='workshop-'+hash(css).slice(0,10)+'.css'
const html=read('index.template.html').replace('__HOME_JS__',name).replace('__STUDIO_CSS__',cssname)+'\n'
for (const [filename,content] of [['assets/'+name,js],['assets/'+cssname,css],['atelier.html',html]]) {
  const where=path.join(site,filename)
  if(process.argv.includes('--check')){
    if (read(where)!==content.trimEnd()) throw Error('Out of date: '+filename)
  }else fs.writeFileSync(where,content)
  console.log(filename)
}
