// names.mjs ROWS.jsonl... : the name tool alone, no model. The first new node of every training message is
// requested with its right name, then with each contiguous piece of it, then with one neighbouring word too many.
import {readFileSync} from 'node:fs'
import {openModel} from '../../../models/common/release.mjs'
import {requestScope} from '../../../wireVMTools/diagram/parameters/index.mjs'
import {folded} from '../../../wireVMTools/diagram/parameters/scope.mjs'
import {completeLabel} from '../../../wireVMTools/diagram/parameters/label.mjs'
import {wholeName} from '../../../wireVMTools/diagram/parameters/whole-name.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
const {runtime}=await openModel('wireVSS',{weights:false}),c=runtime.host
const rules={hint:()=>undefined,now:completeLabel,new:wholeName},T={},bad={}
const show=process.env.SHOW
for(const file of process.argv.slice(2))for(const [i,line] of readFileSync(file,'utf8').trim().split('\n').entries()){
  if(i%4||!line.includes('draw-node'))continue
  const r=JSON.parse(line),call=r.calls.find(x=>x.type==='tool.draw-node')
  if(!call)continue
  const made=new Set(r.scene.objects.map(o=>o.id)),label=r.after.objects.find(o=>!made.has(o.id)&&o.kind==='node')?.label
  if(!label)continue
  const reading=sentences(r.syntax,r.sourceOrder),w=label.split(' '),tests=[['right',label]]
  for(let a=0;a<w.length;a++)for(let b=a+1;b<=w.length;b++)if(b-a<w.length)tests.push(['piece',w.slice(a,b).join(' ')])
  const flat=requestScope(reading).parts,at=flat.findIndex((_,k)=>w.every((x,j)=>folded(flat[k+j]?.value)===folded(x)))
  if(at>0&&!flat[at-1].symbol)tests.push(['one word before',flat[at-1].value+' '+label])
  if(at>=0&&flat[at+w.length]&&!flat[at+w.length].symbol)tests.push(['one word after',label+' '+flat[at+w.length].value])
  for(const [kind,hint] of tests)for(const rule in rules){
    let got=hint
    try{got=rules[rule](c,r.scene,{name:hint},requestScope(reading))?.resolved.name??hint}catch{}
    const ok=folded(got)===folded(label),t=(T[kind]??={cases:0,hint:0,now:0,new:0})
    if(rule==='hint')t.cases++
    t[rule]+=ok
    if(!ok&&show===rule+':'+kind)(bad[kind]??=[]).push([hint,got,label,r.say.slice(0,150)])
  }
}
console.table(T);for(const k in bad)for(const e of bad[k].filter((_,i)=>i%Math.ceil(bad[k].length/30)===0))console.log(e.join(' | '))
await runtime.lib.close()
