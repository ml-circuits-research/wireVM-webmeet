// Offline training fixtures. These routines only interpret structured annotations.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,appendFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {dataset} from '../../../models/common/release.mjs'
import {add,start} from '../../../wireVMTools/diagram/scene.mjs'
import {begin} from '../../../wireVMTools/common/vm.mjs'
import {wire,str,ref,handle} from '../../../wireVMTools/common/wires.mjs'
export const root=join(dataset,'datasets/common/simulation/batches/backward31')
export const supplement=process.env.WEBMEET_SUPPLEMENT
if(supplement)assert(/^[a-z]+[0-9]*$/.test(supplement))
export const folder=supplement?join(root,'subscription',supplement):root
export const file=p=>join(folder,p)
export const load=p=>readFileSync(file(p),'utf8').trimEnd().split('\n').map(JSON.parse)
export const put=(p,rows)=>writeFileSync(file(p),rows.map(r=>JSON.stringify(r)).join('\n')+'\n',{flag:'wx'})
export const log=(p,t)=>appendFileSync(file(p),JSON.stringify(t)+'\n')
export const digest=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex')
export const mk=p=>mkdirSync(file(p),{recursive:true})
export function rng(s){
  let n=parseInt(digest(s).slice(0,8),16)
  return m=>{n^=n<<13;n^=n>>>17;n^=n<<5;return (n>>>0)%m}
}
export function shuffled(a,r){
  const b=[...a]
  for(let k=b.length-1;k>0;k--){const j=r(k+1);[b[j],b[k]]=[b[k],b[j]]}
  return b
}
export const nodes=s=>s.objects.filter(o=>o.kind==='node')
export const edges=s=>s.objects.filter(o=>o.kind==='edge')
export const name=(s,id)=>s.objects.find(o=>o.id===id).label
export function render(s){
  return {row:nodes(s).map(o=>[o.label,o.colour,o.shape,o.size].join('/')),
    arrows:edges(s).map(o=>[name(s,o.start),name(s,o.end)])}
}
export const literal=v=>'literal.'+handle(v)
export const inspect=o=>({type:'tool.draw-inspect',args:{target:o.id}})
export function call(o,field,v){
  switch(field){
    case 'x':return {type:'tool.draw-at',args:{target:o.id,x:literal(String(v)),y:literal('0')}}
    case 'add':return {type:'tool.draw-node',args:{name:literal(v)}}
    case 'colour':case 'shape':return {type:'tool.draw-set',args:{target:o.id,property:'p.'+field,value:literal(v)}}
    case 'rename':return {type:'tool.draw-rename',args:{target:o.id,name:literal(v)}}
    case 'size':assert(['large','small'].includes(v));return {type:'tool.draw-scale',args:{target:o.id,direction:v==='large'?'p.grow':'p.shrink'}}
    case 'arrow':return {type:'tool.draw-arrow',args:{from:o.id,to:v.id}}
    default:throw Error('No typed operation for '+field)
  }
}
export const empty=()=>({objects:[],serial:0,revision:0,bars:[]})
// Encode explicit diagram controls as vm.value for a mechanical replay only.
// The separate training replay permits only literals read by soplang-nlu.
export function execute(r,scene,calls,values){
  const supplied=[...new Set(values)].map(v=>wire(literal(v),'vm.value',str('text',v),ref('source','user')))
  const tx=begin(r.host,r.parse,start(scene),[],supplied)
  for(const op of calls)tx.step(op)
  return tx.finish()
}
export function target(scene,edits){
  let s=structuredClone(scene)
  for(const [i,field,v] of edits){
    if(field==='add')[s]=add(s,'node',v)
    else if(field==='arrow')[s]=add(s,'edge','',{start:nodes(s)[i].id,end:nodes(s)[v].id})
    else{
      const node=nodes(s)[i]
      const k=field==='rename'?'label':field
      assert.notEqual(node[k],v)
      node[k]=v
      s.revision++
    }
  }
  return s
}
export function program(scene,edits){
  const objects=nodes(scene)
  const calls=edits.map(([i,k,v])=>call(objects[i],k,k==='arrow'?objects[v]:v))
  return {calls,values:edits.flatMap(([,k,v])=>k==='x'?[String(v),'0']:['arrow','size'].includes(k)?[]:[v])}
}
// Recover the primitive changes only from the two scenes and stable IDs.
export function decompose(before,after){
  const edits=[],a=nodes(before),b=nodes(after)
  for(let i=0;i<b.length;i++){
    if(!a[i]){edits.push([-1,'add',b[i].label]);continue}
    assert.equal(a[i].id,b[i].id)
    for(const k of ['label','shape','colour','size','x'])if(a[i][k]!==b[i][k])
      edits.push([i,k==='label'?'rename':k,b[i][k]])
  }
  const at=id=>b.findIndex(n=>n.id===id)
  for(const e of edges(after).slice(edges(before).length))edits.push([at(e.start),'arrow',at(e.end)])
  assert.deepEqual(target(before,edits),after)
  return edits
}
export function replay(r,s,edits){
  const {calls,values}=program(s,edits)
  return execute(r,s,calls,values)
}
