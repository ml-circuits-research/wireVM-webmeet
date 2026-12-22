// Offline paired labels. Search by name or colour must return a single reference.
// A position has no corresponding search operation on this menu.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {openModel} from '../../../models/common/release.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {verifyImage,render} from '../../../wireVMTools/diagram/svg.mjs'
import {begin} from '../../../wireVMTools/common/vm.mjs'
import {get,all} from '../../../wireVMTools/common/wires.mjs'
import {digest,rng,shuffled,call} from '../backward31/core.mjs'
import {labelPool,tool,withValue} from '../drawPlans38/world.mjs'
import {publish,text} from '../drawPlans38/pool.mjs'
const archive=new URL('../../../tests/lineage/simulation/find39/',import.meta.url)
const runs=new URL('../../../runs/find39/',import.meta.url)
const rows=[]
for(const size of [4,5,6,8,10])for(const family of ['colour','shape','size','rename','arrow'])
  for(const rank of ['leftmost','interior-left','interior-right','rightmost'])
    for(const how of ['name','property','position']){
      const shape={size,family,rank,how}
      rows.push({id:'find39-'+digest(shape).slice(0,16),...shape})
    }
assert.equal(rows.length,300)
publish('fresh-plans.jsonl',text(rows),archive)
const voices=['in a hurry','asking for advice politely but wanting this exact edit','as a colleague in a call',
  'simple everyday language','a short fragment','a hesitant request with a little context',
  'a plain question','a designer explaining why','a direct request','an informal chat reply']
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
const c=runtime.host
const labels=shuffled(labelPool,rng('find39/names'))
const otherNames=labels.splice(0,5000)
const colours=Object.keys(c.ink).filter(v=>!['white','gray'].includes(v))
const shapes=Object.keys(c.book.primitives)
const scenes=[],prompts=[],seen=new Set()
const one=(items,r)=>items[r(items.length)]
const other=(items,old,r)=>one(items.filter(k=>k!==old),r)
const tick=(row,index)=>{
  const id=row.id+'-'+index,r=rng('find39/'+id),{size,family,how,rank}=row
  const xs=shuffled(Array.from({length:size},(_,i)=>i),r)
  const middle=Math.floor(size/2)
  const targetRank=rank==='leftmost'?0:rank==='rightmost'?size-1:
    rank==='interior-left'?1+r(middle-1):middle+r(size-middle-1)
  const t=xs[targetRank],peer=other(xs,t,r)
  const palette=shuffled(colours,r).slice(0,size)
  const names=shuffled(otherNames,r).slice(0,size)
  names[t]=labels.pop()
  // Repeated appearance words can appear as labels. Keep them distinct from the search key.
  const alternatives=shuffled([...shapes,...colours].filter(k=>!palette.includes(k)),r)
  if(index===6)names[t]=alternatives[0]
  if(index===7)names[peer]=alternatives[1]
  if(new Set(names).size!==size)throw Error('Duplicate generated name')
  const scene=initial(names.map((name,i)=>[name,palette[i]]))
  const gap=850+r(400),offset=-r(1200),sizes=['small','medium','large','larger']
  const ordered=xs.map(i=>scene.objects[i])
  scene.layout.order=ordered.map(o=>o.id)
  scene.layout.manual=true
  for(const [i,o] of ordered.entries()){
    o.x=offset+gap*i
    o.shape=one(shapes,r)
    o.size=one(sizes,r)
  }
  verifyImage(c,scene,render(c,scene))
  const before=digest(scene)
  assert(!seen.has(before))
  seen.add(before)
  const obj=scene.objects[t]
  let edit,slot='target',goal,provided=[]
  if(family==='arrow'){
    const link=scene.objects[peer],source=index%2===0
    edit=source?call(obj,'arrow',link):call(link,'arrow',obj)
    slot=source?'from':'to'
    goal={newArrow:source?[obj.label,link.label]:[link.label,obj.label]}
  }else if(family==='size'){
    const grow=index%2===0
    edit=call(obj,'size',grow?'large':'small')
    goal={size:grow?'one step larger':'one step smaller'}
  }else{
    const value=family==='rename'?labels.pop():family==='colour'?other(colours,obj.colour,r):other(shapes,obj.shape,r)
    assert(value)
    edit=call(obj,family,value)
    provided.push(withValue(value))
    goal={[family==='rename'?'newName':family]:value}
  }
  assert.equal(edit.args[slot],obj.id)
  const tx=begin(c,runtime.parse,start(scene),[],provided)
  tx.step(edit)
  const direct=tx.finish()
  const plan={id,parent:row.id,split:'train',how,size,family,target:obj.id,slot,rank:targetRank,
    scene,calls:[edit],after:direct.session.scene,reply:direct.response}
  if(how!=='position'){
    const query=withValue(how==='name'?obj.label:obj.colour)
    const search=tool('find',{query:query.id})
    const evidence=new Map([...provided,query].map(w=>[w.id,w]))
    const pair=begin(c,runtime.parse,start(scene),[],[...evidence.values()])
    const found=pair.step(search).find(w=>w.type==='draw.outcome')
    assert.equal(get(found,'status'),'found')
    assert.deepEqual(all(found,'object'),[obj.id])
    pair.step(edit)
    const both=pair.finish()
    assert.deepEqual(both.session.scene,direct.session.scene)
    assert.equal(both.response,direct.response)
    plan.search=[search,edit]
  }
  scenes.push(plan)
  const board=ordered.map(o=>[o.label,o.colour,o.shape,o.size])
  prompts.push({id,parent:row.id,board,focus:obj.label,goal,reference:how==='property'?'colour':how,
    voice:one(voices,r)})
}
try{
  for(const [n,row] of rows.entries()){
    for(let j=0;j<8;j++)tick(row,j)
    if(n%50===49)console.log('plans',n+1,'worlds',scenes.length)
  }
  const raw=text(scenes)
  mkdirSync(archive,{recursive:true})
  const path=new URL('fresh-witnesses.jsonl.gz',archive)
  if(!existsSync(path))writeFileSync(path,gzipSync(raw,{level:9}),{flag:'wx'})
  assert.equal(digest(gunzipSync(readFileSync(path)).toString()),digest(raw))
  const promptsText=text(shuffled(prompts,rng('find39/packets')))
  const system=readFileSync(new URL('system.txt',import.meta.url),'utf8').trimEnd()
  const summary={plans:rows.length,worlds:scenes.length,paired:scenes.filter(r=>r.search).length,
    menu:digest(c.ops),assignments:digest(text(rows)),witnesses:digest(raw),briefs:digest(promptsText),system:digest(system)}
  publish('fresh.json',JSON.stringify(summary,null,2)+'\n',archive)
  publish('system.txt',system,runs)
  publish('briefs.jsonl',promptsText,runs)
  console.log(summary)
}finally{await runtime.lib.close()}
