// pworker CPU. Use the ten verified, training-only paths100 shards.
// The only learned component run here is the frozen boundary92 projector.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join,resolve} from 'node:path'
import {gzipSync} from 'node:zlib'
import project,{sources as boundary} from '../boundary92/project.mjs'
import {unpack} from '../../../models/common/archive.mjs'
import {describe,decode} from './features.mjs'
import {alignment} from './alignment.mjs'

const root=fileURLToPath(new URL('../../../',import.meta.url))
const area='tools/simulation/remaining120/'
const output=resolve(process.argv[2]??'')
assert(process.argv.length===3&&!existsSync(output),'Use a fresh output directory')
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const signature=object=>sha(JSON.stringify(object))
const files={}
function read(name,expected){
  const data=readFileSync(join(root,name)),digest=sha(data)
  if(expected!==undefined)assert.equal(digest,expected,name)
  files[name]=digest
  return data
}
const json=(name,expected)=>JSON.parse(read(name,expected))
const lines=(name,expected)=>read(name,expected).toString().trimEnd().split('\n')
const bump=(a,k,n=1)=>a[k]=(a[k]??0)+n
const base='tests/lineage/simulation/paths100/'
const spec=json(base+'schedule.json','e259f1af85b746c7ffa40ec65c58d63a3eb83cd7e6b303625661a4cb72fbc536')
const packs=json(base+'packs.json',spec.contrast.selection)
const collection=json(base+'collection.json',packs.collection)
assert.equal(packs.stage,'paths100')
assert.deepEqual(packs.shards,collection.shards)
assert.equal(packs.rows,collection.rows)
assert.equal(Object.keys(packs.sources).length,10)
const excluded=new Set([...packs.excludedParents,...packs.developmentParents])
for(const [name,digest] of Object.entries(boundary))read(name,digest)
for(const f of [...['capture','features','alignment'].map(n=>area+n+'.mjs'),
  'tools/simulation/boundary92/project.mjs','models/common/circuits.mjs','models/common/archive.mjs',
  ...['wires','parser','source-order','source-segments'].map(n=>'wireVMTools/common/'+n+'.mjs')])read(f)
const pkg=await unpack(Uint8Array.from(read('models/common/assets/runtime.zip')).buffer)
const {host}=JSON.parse(new TextDecoder().decode(pkg.get('menu')))
Object.assign(host,{sourceOrder:true,nominalSpans:true,segmentValues:false})
const roll={},turns=[],paired=[],families={},ops={},seen=new Set()
const labels=['STOP','tool.dialog-reply','tool.draw-arrow','tool.draw-find','tool.draw-node','tool.draw-set']
assert.deepEqual([...Object.keys(packs.operations)].sort(),labels)

function load(group,fold,lane){
  const slug='paths100-'+lane+'-'+fold,key='mass38/'+slug,path='runs/'+key+'/'
  const src=packs.sources[key],stats=packs.shards[slug]
  assert.deepEqual(src,spec.sources[key])
  assert.equal(stats.accepted,src.accepted)
  const proof=json(path+'proof.json',packs.proofs[key])
  assert.deepEqual(proof.entry,src)
  assert.equal(proof.collection,packs.collection)
  const meta=json(path+'input4.json',src.metadata)
  assert(meta.input==='input4'&&meta.rows===stats.rows&&meta.accepted===src.accepted)
  assert.equal(meta.trace,src.trace)
  // The existing proofs verify pointer domains, operation order and replay.
  // Check the actual matrix and every accepted row against the same hashes.
  read(path+'input4.npz',src.packed)
  const trace=lines(path+'input4.jsonl',src.trace)
  const rows=lines('runs/'+slug+'/scene.jsonl',src.accepted)
  assert(rows.length===trace.length&&rows.length===meta.rows)
  const counts={}
  for(const [offset,line] of rows.entries()){
    const row=JSON.parse(line),t=JSON.parse(trace[offset])
    const {parent,id,situation,history,scene,focus,syntax,sourceOrder,calls,targets,turn,goals}=row
    const key=parseInt(sha(parent).slice(0,8),16)
    assert(key%5!==0&&Math.floor(key/5)%5===fold&&parent in packs.families&&!excluded.has(parent))
    assert(!seen.has(id)&&row.kind===lane&&row.split==='train'&&row.context.condition==='input4')
    seen.add(id)
    assert(t.id===id&&t.parent===parent&&t.writer===row.writer&&t.turns===history.length&&history.length===turn)
    assert(t.input===signature(syntax)&&t.before===signature(scene)&&t.labels===signature(calls)&&
      t.after===row.afterDigest&&t.prefix===calls.length-1,id)
    assert.equal(targets.length,calls.length+1)
    assert.equal(targets.at(-1)[1],0)
    assert(history.every((h,i)=>h.id===situation+'-pieces-'+i&&h.replySyntax&&h.sourceOrder))
    assert.deepEqual(row.context.turns,history.flatMap(()=>['user','assistant']))
    const reading=decode(syntax,sourceOrder),state={objects:scene.objects,focus,history}
    const input=describe(host,[reading],state)
    const pointers=[]
    for(const [i,call] of calls.entries()){
      assert.equal(meta.menu.ops[targets[i][1]],call.type)
      for(const [slot,pointer] of Object.entries(call.args))if(pointer.startsWith('literal.')){
        assert(input.values.has(pointer),id+' missing original value '+pointer)
        pointers.push({pointer,slot:call.type+'.'+slot})
      }
    }
    const actions=calls.map(c=>c.type)
    for(const op of [...actions,'STOP']){
      bump(counts,op)
      bump(ops,op)
    }
    const details={id,situation,parent,fold,lane,turn,goals,offset,
      edits:actions.filter(a=>a!=='tool.draw-find'&&a!=='tool.dialog-reply').length,
      features:input.features,actions}
    const item={reading,state,meta:details,values:input.values,labels:pointers,after:t.after}
    if(!group.has(situation))group.set(situation,{pieces:[],parent,goals,program:row.program})
    const g=group.get(situation)
    assert(g.parent===parent&&g.goals===goals&&g.program===row.program)
    if(lane==='whole'){
      assert(!g.whole&&row.isFinal&&turn===0)
      g.whole=item
    }else{
      assert(goals>1&&turn===g.pieces.length&&row.isFinal===(turn===goals-1))
      if(turn>0)assert.equal(t.before,g.pieces.at(-1).after)
      g.pieces.push(item)
    }
    turns.push(details)
    bump(families[parent]??={},lane)
  }
  assert.deepEqual(counts,stats.operations)
}

function count(key,a){
  const o=roll[key]??={}
  bump(o,'situations')
  bump(o.status??={},a.status)
  if(a.predicted!==undefined){
    bump(o,'whole')
    bump(o,'actualParts',a.predicted)
    bump(o,'intact',Number(a.intact))
  }
  if(a.aligned){
    bump(o,'measurable')
    bump(o,'extraBoundaries',a.extra)
    bump(o,'missingBoundaries',a.missed)
    bump(o,'originalBoundaries',a.goals-1)
    bump(o,'omittedCoordinates',a.omitted??0)
  }
  if(a.compared){
    for(const k of ['allSOP','allValues','allLiterals'])bump(o,k,Number(a[k]))
    for(const part of a.compared){
      bump(o,'comparedParts')
      for(const k of ['sameTokens','sameSOP','sameValues','sameFeatures'])bump(o,k,Number(part[k]))
      for(const slot of part.missing)bump(o.missingLiterals??={},slot)
    }
  }
}
for(let fold=0;fold<5;fold++){
  const groups=new Map()
  load(groups,fold,'whole')
  load(groups,fold,'pieces')
  for(const [situation,g] of groups){
    const {whole,pieces,goals,parent}=g
    if(pieces.length){
      assert.equal(pieces.length,goals)
      if(whole){
        assert.deepEqual(whole.state.objects,pieces[0].state.objects)
        assert.equal(whole.state.focus,pieces[0].state.focus)
        assert.equal(whole.after,pieces.at(-1).after)
      }
    }
    const a={situation,fold,parent,goals,...alignment(host,project,g)}
    for(const x of [whole,...pieces].filter(Boolean))x.meta.status=a.status
    paired.push(a)
    const length=goals===1?'single':'multi'
    for(const k of ['all',length,'fold/'+fold,(fold?'fit':'internal')+'/'+length,'goals/'+goals])count(k,a)
  }
  console.log('Training shard',fold,roll['fold/'+fold])
}
assert.equal(turns.length,packs.rows)
assert.equal(paired.length,packs.summary.retained)
assert.deepEqual(families,packs.families)
assert.deepEqual(ops,packs.operations)
mkdirSync(output)
const outputs={}
for(const [name,data] of [['turns',turns],['alignment',paired]]){
  const raw=data.map(x=>JSON.stringify(x)+'\n').join('')
  const bytes=gzipSync(raw)
  writeFileSync(join(output,name+'.jsonl.gz'),bytes,{flag:'wx'})
  outputs[name]={count:data.length,compressed:sha(bytes),raw:sha(raw)}
}
const summary={study:'remaining120',scope:'paths100 training rows only',files,outputs,
  trainingShards:[1,2,3,4],internalShard:0,labels,operations:ops,roll}
writeFileSync(join(output,'capture.json'),JSON.stringify(summary,null,2)+'\n',{flag:'wx'})
console.log('All',roll.all,'multi',roll.multi)
