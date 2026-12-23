// Internal measurement only. The frozen editor is never run here. The
// separate boundary model supplies the actual split for the deployment count.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import {sentences} from '../../../models/common/training/translate.mjs'
import {unpack} from '../../../models/common/archive.mjs'
import {perception} from '../../../wireVMTools/common/wires.mjs'
import boundary92 from '../boundary92/project.mjs'
import {chooseScope,islands,provenance,restrict} from './islands.mjs'
import {readGate,pinned,root,sha} from './load.mjs'

const [folder,...rest]=process.argv.slice(2)
if(!folder||rest.length)throw Error('Pass one training run directory')
const {dir,fitDir,fit,meta,sources,score}=readGate(folder)
for(const k of ['verify','project','mask']){
  const path='tools/simulation/isolate107/'+k+'.mjs'
  sources[path]=sha(readFileSync(join(root,path)))
}
const lines=bytes=>bytes.toString().trimEnd().split('\n')
const records=lines(gunzipSync(pinned(join(dir,'records.jsonl.gz'),meta.records)))
const held=lines(gunzipSync(pinned(join(fitDir,'held.jsonl.gz'),fit.scores)))
const catalog=JSON.parse(pinned(join(root,'runs/order106/coverage/manifest.json'),meta.registry))
const asset=await unpack(Uint8Array.from(pinned(join(root,'models/common/assets/runtime.zip'),meta.menu)).buffer)
const {host}=JSON.parse(new TextDecoder().decode(asset.get('menu')))
Object.assign(host,{nominalSpans:true,sourceOrder:true})
const replay=[],modes=['marked','all'],summary={}
const fingerprint=r=>sha(JSON.stringify(r.entries.map(e=>JSON.stringify(Object.entries(e.x).sort())).sort()))
const known=new Set()
for(const line of records){
  const r=JSON.parse(line)
  if(r.fold)known.add(fingerprint(r))
}
let last,scene,index
function original(r){
  if(last!==r.serial){
    const source=catalog.sources[catalog.stages.blend86.sources[r.serial]]
    scene=lines(pinned(join(root,source.scene),source.accepted))
    index=lines(gunzipSync(pinned(join(root,'runs/order106/coverage',source.file),source.hash)))
    last=r.serial
  }
  const check=JSON.parse(index[r.row])
  assert.equal(check.grade,r.grade)
  assert.equal(check.traceLine,r.trace)
  const point=JSON.parse(scene[check.sceneLine])
  assert.equal(point.split,'train')
  assert.equal(point.id,r.id)
  assert.equal(sha(JSON.stringify(point.syntax)),check.input)
  assert.equal(sha(JSON.stringify(point.calls)),r.labels)
  return point
}

function count(key,r,state,total){
  const z=summary[key]??={messages:0,oneOwner:0,correctSingle:0,candidates:0,blocked:0,
    masked:0,hiddenBindings:0,turnsLosingBinding:0,unnecessaryMasks:0,multipleMasked:0,
    bindings:0,reason:{}}
  z.messages++
  z.candidates+=total
  z.bindings+=r.bindings.length
  z.blocked+=state.blocked
  z.hiddenBindings+=state.hidden
  z.turnsLosingBinding+=Number(state.hidden>0)
  z.reason[state.reason]=(z.reason[state.reason]??0)+1
  if(r.status==='oneOwner')z.oneOwner++
  if(state.blocked){
    z.masked++
    if(r.status==='oneOwner'&&!state.hidden)z.correctSingle++
    if(r.status==='noOwner')z.unnecessaryMasks++
    if(r.status==='severalOwners')z.multipleMasked++
  }
}

let components=0,messages=0,differentDecisions=0,maxLogitError=0,split=0,repeated=0,correct=0
for(const line of records){
  const r=JSON.parse(line)
  if(r.fold)continue
  const record=JSON.parse(held[messages])
  messages++
  assert(record.serial===r.serial&&record.row===r.row&&record.status===r.status&&record.type===r.type)
  const point=original(r)
  const input=sentences(point.syntax,point.sourceOrder)
  const graph=islands(input)
  assert.equal(graph.reason,'candidate')
  assert.deepEqual(graph.separated,r.separated)
  const ownership=provenance(graph,perception(host,input,0))
  const scores=graph.groups.map((g,i)=>{
    const target=r.entries[i]
    assert.equal(JSON.stringify(g.features),JSON.stringify(target.x))
    assert.equal(Array.from(ownership.values()).filter(index=>index===i).length,target.n)
    const computed=score(g.features)
    const reference=record.logits[fit.choice][i]
    const active=Number(computed[1]>computed[0])
    correct+=Number(active===target.y)
    differentDecisions+=Number(active!==Number(reference[1]>reference[0]))
    maxLogitError=Math.max(maxLogitError,...computed.map((v,k)=>Math.abs(v-reference[k])))
    components++
    return computed
  })
  for(const [i,role,component] of r.bindings)
    assert.equal(ownership.get(point.calls[i].args[role]),component)
  const projected=boundary92(input).parts.length>1
  const seen=known.has(fingerprint(r))
  split+=Number(projected)
  repeated+=Number(seen)
  const trial={serial:r.serial,row:r.row,projected,seen,scores}
  for(const mode of modes){
    const decision=chooseScope(scores,graph,mode)
    const removed=new Set(restrict(ownership,decision))
    const hidden=r.bindings.filter(([i,k])=>removed.has(point.calls[i].args[k])).length
    const full={reason:decision.reason,blocked:removed.size,hidden}
    const actual=projected?{reason:'projectedSupport',blocked:0,hidden:0}:full
    const total=ownership.size
    count(mode+'/beforeBoundary',r,full,total)
    for(const group of ['all',r.type,r.status,seen?'repeatedStructure':'newStructure'])
      count(mode+'/'+group,r,actual,total)
    if(!projected)count(mode+'/intact',r,actual,total)
    trial[mode]={...actual,owner:decision.owner,structural:decision.remove}
  }
  replay.push(JSON.stringify(trial)+'\n')
}
assert.equal(messages,fit.heldMessages)
assert.equal(messages,held.length)
assert.equal(components,fit.held)
assert.equal(differentDecisions,0)
assert.equal(correct,fit.reports[fit.choice].curve.at(-1).correct)
const raw=gzipSync(replay.join(''))
const report={version:meta.version,weights:fit.weights,held:fit.scores,components,messages,correct,split,
  repeated,maxLogitError,differentDecisions,summary,sources,raw:sha(raw)}
writeFileSync(join(fitDir,'scope.jsonl.gz'),raw,{flag:'wx'})
writeFileSync(join(fitDir,'verified.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
console.log(JSON.stringify({components,messages,correct,split,repeated,maxLogitError,differentDecisions,
  marked:summary['marked/all'],all:summary['all/all']}))
