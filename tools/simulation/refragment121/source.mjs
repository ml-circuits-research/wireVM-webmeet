import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {join} from 'node:path'

export const local=fileURLToPath(new URL('../../../',import.meta.url))
export const sha=b=>createHash('sha256').update(b).digest('hex')
export const digest=x=>sha(JSON.stringify(x))
export const specHash='e259f1af85b746c7ffa40ec65c58d63a3eb83cd7e6b303625661a4cb72fbc536'
export const key=(lane,fold)=>'mass38/paths100-'+lane+'-'+fold
export const mod=(root,name)=>import(pathToFileURL(join(root,name)))
export function load(root,fold){
  const records={},sources={},scripts={}
  function read(base,registry,path,expected){
    const bytes=readFileSync(join(base,path)),hash=sha(bytes)
    if(expected!==undefined)assert.equal(hash,expected,path)
    registry[path]=hash
    return bytes
  }
  const here=(p,h)=>read(local,records,p,h)
  const file=(p,h)=>JSON.parse(here(p,h))
  const logs='tests/lineage/simulation/paths100/'
  const schedule=file(logs+'schedule.json',specHash)
  const packs=file(logs+'packs.json',schedule.contrast.selection)
  const collection=file(logs+'collection.json',packs.collection)
  const skip=new Set([...packs.excludedParents,...packs.developmentParents])
  for(const name of ['source','align','transaction','replay'])read(local,scripts,'tools/simulation/refragment121/'+name+'.mjs')
  for(const path of [...Object.keys(collection.tools),'models/common/archive.mjs',
    'models/common/assets/runtime.zip','models/common/committed-replies.mjs','models/common/binding.mjs',
    'models/common/circuit-policy.mjs','models/common/circuits.mjs','models/common/space.mjs',
    'models/common/encoder.mjs','wireVMTools/common/parser.mjs','wireVMTools/common/source-order.mjs',
    'wireVMTools/common/receipts.mjs','wireVMTools/profiling/sequence.mjs','tools/context/encode.mjs',
    ...['features','scorer','project'].map(k=>'tools/simulation/boundary92/'+k+'.mjs'),
    ...['fit','weights','inputs'].map(k=>'tests/lineage/simulation/boundary92/'+k+'.json')])
    read(root,sources,path)
  const sourceDifferences=Object.keys(collection.tools).filter(p=>sources[p]!==collection.tools[p])
  const rows=new Map(),whole=[],parts=[]
  let menu
  for(const lane of ['whole','pieces']){
    const k=key(lane,fold),ref=packs.sources[k]
    assert.deepEqual(ref,schedule.sources[k])
    const path='runs/'+k+'/'
    const proof=file(path+'proof.json',packs.proofs[k])
    assert.equal(proof.collection,packs.collection)
    assert.deepEqual(proof.entry,ref)
    const meta=file(path+'input4.json',ref.metadata)
    if(menu)assert.deepEqual(menu,meta.menu)
    else menu=meta.menu
    here(path+'input4.npz',ref.packed)
    const trace=here(path+'input4.jsonl',ref.trace).toString().trimEnd().split('\n')
    const data=here('runs/paths100-'+lane+'-'+fold+'/scene.jsonl',ref.accepted).toString().trimEnd().split('\n')
    assert.equal(trace.length,ref.rows)
    assert.equal(trace.length,data.length)
    for(const [i,line] of data.entries()){
      const p=JSON.parse(line),t=JSON.parse(trace[i])
      const parent=parseInt(sha(p.parent).slice(0,8),16)
      assert(!skip.has(p.parent)&&p.parent in packs.families&&parent%5&&Math.floor(parent/5)%5===fold)
      assert.equal(p.split,'train')
      assert.equal(p.kind,lane)
      assert(p.id===t.id&&p.parent===t.parent&&p.writer===t.writer&&p.turn===t.turns)
      assert.equal(p.history.length,p.turn)
      assert.equal(p.afterDigest,t.after)
      assert.equal(p.context.condition,'input4')
      assert.equal(digest(p.syntax),t.input)
      assert.equal(digest(p.scene),t.before)
      assert.equal(digest(p.calls),t.labels)
      const id=p.situation
      if(!rows.has(id))rows.set(id,{id,parent:p.parent,writer:p.writer,program:p.program,goals:p.goals,pieces:[]})
      const g=rows.get(id)
      assert(g.parent===p.parent&&g.program===p.program&&g.goals===p.goals&&g.writer===p.writer)
      p.trace=t
      p.offset=i
      if(lane==='whole'){
        assert(!g.whole&&p.isFinal&&p.turn===0)
        g.whole=p
        whole.push(p)
      }else{
        assert(p.goals>1&&p.turn===g.pieces.length&&p.isFinal===(p.turn===p.goals-1))
        g.pieces.push(p)
        parts.push(p)
      }
    }
  }
  const groups=[...rows.values()].filter(g=>g.pieces.length).sort((a,b)=>a.id.localeCompare(b.id))
  assert.deepEqual(groups.flatMap(g=>g.pieces.map(p=>p.id)),parts.map(p=>p.id))
  for(const g of groups){
    assert.equal(g.pieces.length,g.goals)
    if(g.whole){
      assert.deepEqual(g.whole.scene,g.pieces[0].scene)
      assert.equal(g.whole.focus,g.pieces[0].focus)
      assert.equal(g.whole.afterDigest,g.pieces.at(-1).afterDigest)
    }
  }
  return {groups,menu,reader:packs.reader,provenance:{scripts,records,sources,sourceDifferences},
    counts:{originalWhole:whole.length,originalParts:parts.length,trajectories:groups.length}}
}
