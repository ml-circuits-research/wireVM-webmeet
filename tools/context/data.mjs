// Training-only paired-context data. Neither reader nor policy weights are loaded.
// Both members execute the archived SOP command through the same 66-operation VM.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,open,readFile,realpath,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {dataset,openModel} from '../../models/common/release.mjs'
import {decode,sentences} from '../../models/common/training/translate.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../wireVMTools/common/policy-contract.mjs'
import {dump,restore} from '../../wireVMTools/common/state.mjs'
import {parseProgram} from '../../wireVMTools/common/vm.mjs'
import {get,perception} from '../../wireVMTools/common/wires.mjs'
import {add} from '../../wireVMTools/diagram/scene.mjs'

const out=resolve(import.meta.dirname,'../../runs/context-train-1')
const edition='editor-circuits-v1', source='generated', split='train'
const corpus='datasets/diagram/assistant/'+edition+'/'+source+'/'+split
const root=await realpath(join(dataset,corpus))
assert.equal(root,join(await realpath(dataset),corpus))
const seed='context-train-1'
const sha=s=>createHash('sha256').update(s).digest('hex')
const operations=['tool.draw-set','tool.draw-arrow','tool.draw-rename','tool.draw-scale']
const levels=[230,480,1000,2000]
const tally={edition,source,split,corpus,root,seed,levels,operations,turn:0,example:'base',
  runtime:'wireVSS',positions:4096,workingWires:8192,filters:'single edit on named nodes, colour only for set, explicit node labels, distinct syntax',
  filler:'Distinct pairs of labels from other initial boards in the same training shards, excluding the original board and current syntax',
  shards:[],eligible:{},selected:{},skipped:{},pairs:[]}
const increment=(map,k)=>map[k]=(map[k]??0)+1

// The pinned recipe has one physical line per row. Doubled quotes inside
// quoted fields represent a literal quote, including in the original SOP.
function csv(line){
  const fields=[]
  let start=0,quoted=false
  for(let i=0;i<=line.length;i++){
    if(line[i]==='"')quoted=!quoted
    if(!quoted&&(line[i]===','||i===line.length)){
      const raw=line.slice(start,i)
      fields.push(raw.startsWith('"')?raw.slice(1,-1).replaceAll('""','"'):raw)
      start=i+1
    }
  }
  assert(!quoted&&fields.length===11)
  return fields
}

const candidates=new Map(operations.map(op=>[op,[]]))
const labels=new Map()
async function load(){
  const pin=JSON.parse(await readFile(new URL('../../models/common/training/sources.json',import.meta.url)))
  const manifest=await readFile(join(dataset,'datasets/common/assistant',edition,'manifest.csv'))
  tally.manifest=sha(manifest)
  assert.equal(tally.manifest,pin.edition.manifest)
  for(const line of manifest.toString().split('\n')){
    const [bucket,part,file,n,digest]=line.split(',')
    if(bucket!==source||part!==split)continue
    assert.equal(file,String(tally.shards.length).padStart(5,'0')+'.csv.gz')
    const raw=gunzipSync(await readFile(join(root,file)))
    assert.equal(sha(raw),digest)
    const [header,...rows]=raw.toString().trimEnd().split('\n')
    assert.equal(header,'order,split,source,session,turn,example,paired_board,initial_world,text,syntax,calls')
    assert.equal(rows.length,Number(n))
    tally.shards.push({file,digest})
    for(const line of rows){
      if(!line.includes(',0,base,'))continue
      const [order,s,src,session,turn,example,paired,world,,syntax,program]=csv(line)
      assert.equal(s,split)
      assert.equal(src,source)
      if(turn!=='0'||example!=='base'||paired!=='0'||!world||!program)continue
      const calls=parseProgram(program)
      const [{type,args}]=calls
      if(calls.length!==1||!candidates.has(type))continue
      if(type==='tool.draw-set'&&args.property!=='p.colour')continue
      const id=source+'/'+session
      // Extract the vocabulary from the training boards, never from user text.
      for(const w of decode(world)){
        if(w.type!=='draw.node')continue
        const name=JSON.parse(w.slots.find(([key])=>key==='label')[1])
        if(!labels.has(name))labels.set(name,id)
      }
      candidates.get(type).push({order,id,world,syntax,calls,rank:sha(seed+'/'+id)})
    }
  }
  assert(tally.shards.length>0)
  for(const [op,rows] of candidates){
    rows.sort((a,b)=>a.rank<b.rank?-1:a.rank>b.rank?1:0)
    tally.eligible[op]=rows.length
  }
  tally.labelSources=Object.fromEntries(labels)
  console.log(JSON.stringify({root,eligible:tally.eligible,names:labels.size}))
}

function expanded(state,blocked,row,level,prefix){
  const base=state.scene
  const words=[...labels].filter(([name,origin])=>origin!==row.id&&!blocked.has(name.toLowerCase()))
    .map(([name])=>({name,rank:sha(row.rank+'/'+name)})).sort((a,b)=>a.rank<b.rank?-1:1).map(x=>x.name)
  assert(words.length*(words.length-1)>=level)
  const blank=add({objects:[],serial:0,revision:0},'node','blank')[0].objects[0]
  const extra=Array.from({length:level},(_,i)=>{
    const a=i%words.length,b=(a+1+Math.floor(i/words.length))%words.length
    return {...blank,id:'obj'+(base.serial+i+1),label:words[a]+' '+words[b],
      x:30000+i%50*640,y:30000+Math.floor(i/50)*320}
  })
  const objects=[...extra.slice(0,prefix),...base.objects,...extra.slice(prefix)]
  assert.equal(new Set(objects.map(o=>o.label.toLowerCase())).size,objects.length)
  const scene={...base,objects,serial:base.serial+level}
  // Invalidate the cached graph and expand the reset checkpoint too.
  return {...state,current:undefined,scene,initial:scene}
}

function checkEffect(host,base,session,call,values){
  const {type,args}=call
  const before=base.scene,after=session.scene
  assert.equal(after.revision,before.revision+1)
  assert.deepEqual(after.bars,before.bars)
  assert.deepEqual(session.world,base.world)
  assert.deepEqual(session.initial,base.initial)
  assert.deepEqual(session.back,[[before,base.focus]])
  assert.deepEqual(session.forward,[])
  if(type==='tool.draw-arrow'){
    assert.equal(after.serial,before.serial+1)
    assert.deepEqual(after.objects.slice(0,-1),before.objects)
    const edge=after.objects.at(-1)
    assert.equal(edge.id,'obj'+after.serial)
    assert.equal(edge.kind,'edge')
    assert.equal(edge.start,args.from)
    assert.equal(edge.end,args.to)
    assert.equal(session.focus,edge.id)
    return {...edge,id:'new'}
  }
  const old=before.objects.find(o=>o.id===args.target)
  const expected={...old}
  if(type==='tool.draw-set')expected.colour=values.get(args.value).toLowerCase()
  else if(type==='tool.draw-rename')expected.label=values.get(args.name)
  else{
    assert.equal(type,'tool.draw-scale')
    const sizes=Object.keys(host.book.scale)
    expected.size=sizes[sizes.indexOf(old.size)+Number(host.book.delta[values.get(args.direction)])]
    assert(expected.size)
  }
  assert.notDeepEqual(old,expected)
  assert.equal(session.focus,old.id)
  assert.deepEqual(after,{...before,revision:before.revision+1,
    objects:before.objects.map(o=>o.id===old.id?expected:o)})
  return expected
}

async function execute(runtime,state,row,level,values){
  const {host,lib}=runtime
  const {id,syntax,calls}=row
  const before=dump(host,state)
  const base=restore(host,before)
  assert.deepEqual(base.scene,state.scene)
  const tx=request(runtime,base,sentences(syntax))
  const target=wireTarget(lib.config,tx.enc,calls[0])
  await tx.step(calls[0])
  wireTarget(lib.config,tx.enc,null)
  const positions=tx.enc.features.length
  assert(positions<=lib.config.positions)
  const result=tx.finish()
  assert(result.changed)
  const effect=checkEffect(host,base,result.session,calls[0],values)
  const after=dump(host,result.session)
  return {record:{id,level,before,syntax,calls,positions,after},target,effect}
}

async function prepare(runtime,stream){
  const {host,lib}=runtime
  assert.equal(lib.config.ops.length,67)
  for(const c of [host,lib.config]){
    c.positions=tally.positions
    c.workingWires=tally.workingWires
  }
  const used=new Set(),seen=new Set()
  const hash=createHash('sha256')
  for(let round=0;round<32;round++)for(const [k,op] of operations.entries()){
    const level=levels[(round+k)%levels.length]
    const prefix=Math.round(level*((Math.floor(round/4)+k)%4)/3)
    for(;;){
      const row=candidates.get(op).shift()
      assert(row,'Exhausted training pool for '+op)
      const skip=reason=>increment(tally.skipped,reason)
      if(used.has(row.id)||seen.has(row.syntax)){skip('duplicate');continue}
      const base=restore(host,row.world)
      if(base.scene.layout||base.scene.objects.some(o=>o.kind!=='node'||o.width||o.height)||
         base.focus||base.pending||base.back.length||base.forward.length){skip('complex initial board');continue}
      const values=new Map([...host.public,...perception(host,sentences(row.syntax),0)]
        .filter(w=>w.type==='vm.value').map(w=>[w.id,get(w,'text')]))
      const evidence=new Set([...values].filter(([id])=>id.startsWith('literal.')).map(([,name])=>name.toLowerCase()))
      const [{args}]=row.calls
      const refs=args.target?[args.target]:[args.from,args.to]
      if(!refs.every(id=>evidence.has(base.scene.objects.find(o=>o.id===id)?.label.toLowerCase()))){
        skip('implicit target');continue
      }
      assert.deepEqual(base.initial,base.scene)
      const blocked=new Set([...evidence,...base.scene.objects.map(o=>o.label.toLowerCase())])
      const plain=await execute(runtime,base,row,0,values)
      const large=await execute(runtime,expanded(base,blocked,row,level,prefix),row,level,values)
      assert.deepEqual(large.effect,plain.effect)
      assert.equal(large.record.positions,plain.record.positions+level*2)
      for(let i=0;i<refs.length;i++)assert.equal(large.target[i+2],plain.target[i+2]+2*prefix)
      const line=[plain.record,large.record].map(r=>JSON.stringify(r)+'\n').join('')
      await stream.writeFile(line)
      hash.update(line)
      used.add(row.id)
      seen.add(row.syntax)
      increment(tally.selected,op)
      tally.pairs.push({id:row.id,order:+row.order,op,level,prefix,syntax:sha(row.syntax),
        original:sha(row.world),positions:[plain.record.positions,large.record.positions]})
      if(used.size<=4||used.size%8===0)console.log('verified pairs',used.size)
      break
    }
  }
  assert.equal(used.size,128)
  tally.sha256=hash.digest('hex')
  tally.rows=used.size*2
}

await load()
const {runtime}=await openModel('wireVSS',{weights:false})
try{
  await mkdir(out,{recursive:true})
  const file=await open(join(out,'rows.jsonl'),'wx')
  try{await prepare(runtime,file)}finally{await file.close()}
  await writeFile(join(out,'metadata.json'),JSON.stringify(tally,null,2)+'\n',{flag:'wx'})
  console.log(JSON.stringify({selected:tally.selected,rows:tally.rows,skipped:tally.skipped,sha256:tally.sha256}))
}finally{await runtime.lib.close()}
