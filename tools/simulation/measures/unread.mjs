// The count requests of conv files from which no piece of the message gives the declared number and look.
import {readFileSync} from 'node:fs'
const W='/home/salboaie/work/sopworlds/wireVM-webmeet/'
const {aligned,close}=await import(W+'tools/simulation/contrasts74/reader.mjs')
const {sentences}=await import(W+'models/common/training/translate.mjs')
const {requestScope}=await import(W+'wireVMTools/diagram/parameters/index.mjs')
const {quantityOf}=await import(W+'wireVMTools/diagram/parameters/quantity.mjs')
const {classify}=await import(W+'wireVMTools/diagram/parameters/property.mjs')
const {openModel}=await import(W+'models/common/release.mjs')
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'}),h=runtime.host;h.parameterRules={property:true,...h.parameterRules}
const names={A:'Kiln',B:'Forge',C:'Depot',D:'Harbour',E:'Loom',F:'Press',G:'Vault',H:'Mast'}
const [part,parts]=[+process.argv[2],+process.argv[3]];let n=0,bad=0,k=0
for(const f of process.argv.slice(4))for(const l of readFileSync(f,'utf8').trim().split('\n'))for(const t of JSON.parse(l).turns){
  const ops=t.flatMap(s=>s.do).filter(o=>o[0]==='count');if(!ops.length||k++%parts!==part)continue
  const text=t.map(s=>s.text).join('').replace(/\{([A-H])\}/g,(m,x)=>names[x])
  let x;try{x=await aligned(text)}catch{continue}
  const ctx=requestScope(sentences(x.syntax,x.sourceOrder)),w=ctx.parts.map(p=>p.value)
  for(const [,a,b] of ops){n++
    const {name,...look}=b??{};let ok=false;const got=new Set()
    for(let i=0;i<w.length&&!ok;i++)for(let j=i;j<w.length&&j<i+6&&!ok;j++){
      const q=quantityOf(h,ctx,w.slice(i,j+1).join(' '));if(!q)continue
      got.add(q.count+' '+JSON.stringify(q.look)+' '+q.stem)
      ok=q.count===a&&q.stem.trim().toLowerCase()===(name??'L').toLowerCase()&&['colour','shape','size'].every(k=>q.look[k]===(look[k]&&classify(h,{kind:'node'},look[k])?.value))}
    if(!ok){bad++;console.log(text.replace(/\n/g,' / ').slice(0,130),'| want',a,JSON.stringify(b??{}),'| got',[...got].join(' & ')||'nothing')}
  }}
console.error(n,'asked',bad,'unread');await runtime.lib.close();await close();process.exit(0)
