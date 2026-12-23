// Released chat behaviour on requests with a known final drawing. The model
// receives the board and the text only. Prints totals; details go to a file.
import {readFileSync,writeFileSync} from 'node:fs'
import {loadCandidate} from '../load.mjs'
import {configure} from '../shared93/variants.mjs'
import {projector} from './cutter.mjs'
import {installCircuits} from '../../../models/common/circuit-policy.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {aligned,close} from '../contrasts74/reader.mjs'
import {initial,start,add,nodes} from '../../../wireVMTools/diagram/scene.mjs'
const [stem,file,out,mode='split',lane='0',lanes='1']=process.argv.slice(2)
const {model,runtime}=await loadCandidate('wireVSS',stem,undefined,undefined,{reusePrefix:false,circuits:false})
await configure('place111',model,runtime)
// The archive names its version of execution; the loader has set the tools, the encoder and nothing is set here.
// How a message is divided before the policy sees it. split: the learned splitter of the version of execution.
// released: the learned splitter of the page of 23 December. components and linked: the two symbolic divisions of
// the syntax graph. whole: no division, the policy gets the message at once.
if(mode==='split')installCircuits(model,projector(runtime.execution))
else if(mode==='released')installCircuits(model,projector(1))
else if(mode==='components')installCircuits(model)
else if(mode==='linked')installCircuits(model,undefined,{link:true})
else if(mode!=='whole')throw Error('Unknown division '+mode)
const norm=s=>(s??'?').toLowerCase().trim().replace(/^(the|a|an) /,'')
const totals={},rows=[]
for(const [i,q] of readFileSync(file,'utf8').trim().split('\n').map(JSON.parse).entries()){
  if(i%+lanes!==+lane)continue
  let scene=initial(q.board.nodes.map(n=>[n,'grey']))
  const id=label=>nodes(scene).find(o=>o.label===label).id
  for(const [a,b] of q.board.edges)[scene]=add(scene,'edge','',{start:id(a),end:id(b)})
  let state=start(scene),r,error
  const calls=[]
  // A case is one message, or several in order: the drawing and what was last worked on carry over.
  for(const text of q.turns??[q.text]){
    try{
      const x=await aligned(text)
      r=await model.run(runtime,state,sentences(x.syntax,x.sourceOrder))
      if(!r.error&&!r.cancelled)state=r.session
      calls.push(...(r.calls??[]))
    }catch(e){error=e.message}
  }
  const names=new Map(state.scene.objects.map(o=>[o.id,norm(o.label)]))
  const got=new Set(nodes(state.scene).map(o=>norm(o.label)))
  const links=new Set(state.scene.objects.filter(o=>o.kind==='edge').map(o=>names.get(o.start)+'>'+names.get(o.end)))
  const N=new Set(q.nodes.map(norm)),E=new Set(q.edges.map(e=>e.map(norm).join('>')))
  const old=new Set(q.board.nodes.map(norm))
  const m={requests:1,exact:0,missingNode:0,extraNode:0,edges:E.size,right:0,reversed:0,extraEdge:0,lostNode:0}
  m.missingNode=+[...N].some(n=>!got.has(n));m.extraNode=+[...got].some(n=>!N.has(n)&&!old.has(n))
  m.lostNode=+[...old].some(n=>N.has(n)&&!got.has(n))
  m.right=[...E].filter(e=>links.has(e)).length
  m.reversed=[...E].filter(e=>!links.has(e)&&links.has(e.split('>').reverse().join('>'))).length
  m.extraEdge=+[...links].some(e=>!E.has(e))
  // A case may also state the colour and the shape that some nodes must end with; every other node keeps its own.
  const look=Object.fromEntries(nodes(state.scene).map(o=>[norm(o.label),[o.colour,o.shape]]))
  const shape=v=>runtime.host.book.shape[v]??v
  const wanted=new Map([...N].map(n=>[n,['grey','rounded']]))
  for(const [n,v] of Object.entries(q.colours??{}))wanted.get(norm(n))[0]=v
  for(const [n,v] of Object.entries(q.shapes??{}))wanted.get(norm(n))[1]=shape(v)
  const looks=!q.colours&&!q.shapes||[...wanted].every(([n,w])=>!look[n]||look[n][0]===w[0]&&look[n][1]===w[1])
  m.exact=+(N.size===got.size&&!m.missingNode&&links.size===E.size&&m.right===E.size&&looks)
  for(const g of [q.group,'ALL'])for(const k in m)(totals[g]??={})[k]=(totals[g][k]??0)+m[k]
  rows.push({id:q.id,...m,error:error??r?.error,got:[...got],links:[...links],...q.colours||q.shapes?{look,wanted:Object.fromEntries(wanted)}:{},calls})
}
writeFileSync(out,JSON.stringify({stem,mode,totals,rows}),{flag:'wx'})
await model.close?.();await runtime.lib.close();await close()
