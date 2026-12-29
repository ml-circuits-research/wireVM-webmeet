// encode-precision189-draw.mjs IN.jsonl OUT_DIR SKIPPED.jsonl [SHARDS=2]
// Execute precision189 drawing requests (set colour/shape, arrow, delete, story via tool.draw-discussion)
// in the real executor under WEBMEET_EXECUTION=20 with syntacticChunker and emit packer-compatible JSONL shards.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {createReadStream,createWriteStream,mkdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createInterface} from 'node:readline'
import {openModel} from '../../../models/common/release.mjs'
import {withCourtesy} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {add,initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {get} from '../../../wireVMTools/common/wires.mjs'
import {allowedPointer,wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {execution,encoder as versionEncoder} from '../execution.mjs'
import {policy} from '../arms.mjs'
import {aligned,close} from './chunker-reader.mjs'
import {sentences} from './translate.mjs'

if(!process.env.WEBMEET_CHUNKER)throw Error('WEBMEET_CHUNKER must be set')
const [inFile,outDir,skipFile,shardsArg='2']=process.argv.slice(2)
const nShards=Math.max(1,Number(shardsArg)||2)
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const low=s=>String(s??'').trim().toLowerCase()

const run=execution(Number(process.env.WEBMEET_EXECUTION??20),process.env.WEBMEET_SHOWN?JSON.parse(readFileSync(process.env.WEBMEET_SHOWN,'utf8')):undefined)
const {runtime}=await openModel('wireVSS',{weights:false,tools:withCourtesy,observer:'typed'})
Object.assign(runtime.host,run.host,{nominalSpans:true,sourceOrder:true,discussionFocus:true,partialResults:true,syntacticChunker:true})
if(run.extensions)runtime.host.extensions=true
if(run.setTargets)runtime.host.setTargets=run.setTargets
runtime.readReply=async()=>''
runtime.inputCondition='input4'
const questionOrder=[...policyConfig.bank]
const active=await policy(runtime,'frozen',questionOrder)
const cfg=active.lib.config
versionEncoder(run,cfg)

mkdirSync(outDir,{recursive:true})
const outs=Array.from({length:nShards},(_,i)=>createWriteStream(join(outDir,`rows-${i}.jsonl`)))
const skipped=createWriteStream(skipFile)
const writeLine=(stream,line)=>stream.write(line+'\n')?Promise.resolve():new Promise(r=>stream.once('drain',r))

function sceneOf(row){
  if(row.scene&&Array.isArray(row.scene.objects))return row.scene
  const nodes=(row.board?.nodes??[]).map(n=>typeof n==='string'?[n,'blue']:[n.label,n.colour||'blue'])
  let scene=initial(nodes)
  const idByName=new Map(scene.objects.filter(o=>o.kind==='node').map(o=>[low(o.label),o.id]))
  for(const edge of row.board?.edges??[]){
    const [a,b,label='']=Array.isArray(edge)?edge:[edge.from,edge.to,edge.label??'']
    const from=idByName.get(low(a)),to=idByName.get(low(b))
    if(from&&to)[scene]=add(scene,'edge',label,{start:from,end:to})
  }
  return scene
}

let seen=0,kept=0,dropped=0
const reasons={}
const tally=(m,k)=>{m[k]=(m[k]??0)+1}

const last=(enc,type,key)=>{
  const op=cfg.ops.indexOf(type),slot=cfg.slots[op].indexOf(key)
  for(let at=enc.handles.length-2;at>=0;at--)if(allowedPointer(cfg,op,slot,enc.types,at))return enc.handles[at]
  return undefined
}

for await(const line of createInterface({input:createReadStream(inFile)})){
  if(!line)continue
  const row=JSON.parse(line)
  const say=row.say??row.turns?.[0]?.say??''
  const ops=row.ops??row.turns?.[0]?.ops??[]
  const parent=row.parent??row.id
  const shardIdx=seen%nShards
  seen++
  try{
    const read=await aligned(say)
    active.host.sourceOrder=true
    active.host.discussionFocus=true
    active.host.composeKnowledge=false
    const scene=sceneOf(row)
    const state={...start(scene),focus:row.focus??''}
    const reading=sentences(read.syntax,read.sourceOrder,read.chunks)
    const tx=request(active,state,reading)
    const expectedInput=sha([tx.enc.features])
    const values=tx.inputWires.filter(w=>w.type==='vm.value')
    const val=label=>(values.find(w=>get(w,'text')===label)??values.find(w=>low(get(w,'text')??'')===low(label)))?.id
    const ids=new Map(state.scene.objects.filter(o=>o.kind==='node').map(o=>[low(o.label),o.id]))
    const found=new Set()
    const calls=[]

    const stepCall=async call=>{
      wireTarget(cfg,tx.enc,call)
      await tx.step(call)
      calls.push(call)
    }
    const ensureFound=async label=>{
      const nodeId=ids.get(low(label))
      assert.ok(nodeId,`board node missing: ${label}`)
      if(!found.has(nodeId)){
        const qVal=val(label)
        assert.ok(qVal,`query not reachable: ${label}`)
        await stepCall({type:'tool.draw-find',args:{query:qVal}})
        found.add(nodeId)
      }
      return nodeId
    }

    for(const op of ops){
      if(op.op==='set'){
        const nodeId=await ensureFound(op.target)
        if(op.colour){
          const cVal=val(op.colour)
          assert.ok(cVal,`colour not reachable: ${op.colour}`)
          await stepCall({type:'tool.draw-set',args:{target:nodeId,property:'p.colour',value:cVal}})
        }else if(op.shape){
          const sVal=val(op.shape)
          assert.ok(sVal,`shape not reachable: ${op.shape}`)
          await stepCall({type:'tool.draw-set',args:{target:nodeId,property:'p.shape',value:sVal}})
        }else{
          throw Error('set op missing colour/shape')
        }
      }else if(op.op==='arrow'){
        const fromId=await ensureFound(op.from)
        const toId=await ensureFound(op.to)
        await stepCall({type:'tool.draw-arrow',args:{from:fromId,to:toId}})
      }else if(op.op==='delete'){
        const nodeId=await ensureFound(op.target)
        await stepCall({type:'tool.draw-delete',args:{target:nodeId}})
        ids.delete(low(op.target))
      }else if(op.op==='all-except'){
        const gqVal=val(op.groupQuery??'all nodes')??val('all')??val('nodes')??val('everything')
        assert.ok(gqVal,`groupQuery not reachable: ${op.groupQuery}`)
        const excId=ids.get(low(op.except))
        assert.ok(excId,`except node missing: ${op.except}`)
        await stepCall({type:'tool.draw-find',args:{query:gqVal}})
        if(op.act==='delete'){
          const tgt=last(tx.enc,'tool.draw-delete','target')
          assert.ok(tgt,'filtered target missing for all-except delete')
          await stepCall({type:'tool.draw-delete',args:{target:tgt}})
        }else{
          const tgt=last(tx.enc,'tool.draw-set','target')
          assert.ok(tgt,'filtered target missing for all-except set')
          const cVal=val(op.colour)
          assert.ok(cVal,`colour not reachable: ${op.colour}`)
          await stepCall({type:'tool.draw-set',args:{target:tgt,property:'p.colour',value:cVal}})
        }
      }else if(op.op==='story'){
        const rev=last(tx.enc,'tool.draw-discussion','revision')
        assert.ok(rev,'draw.revision missing')
        await stepCall({type:'tool.draw-discussion',args:{revision:rev}})
      }else{
        throw Error(`unsupported op: ${op.op}`)
      }
    }

    wireTarget(cfg,tx.enc,null)
    const r={...tx.finish(),observations:tx.observations,calls,expectedInput}
    const isStory=ops.every(o=>o.op==='story')
    if(!isStory)assert.equal(r.changed,true,'board did not change')
    else{
      const wantOff=ops.at(-1)?.mode==='off'
      assert.equal(Boolean(r.session.story?.off),wantOff,`expected story.off=${wantOff}`)
    }
    for(const op of ops)if(op.op==='all-except'){
      const excBefore=state.scene.objects.find(o=>o.kind==='node'&&low(o.label)===low(op.except))
      const excAfter=r.session.scene.objects.find(o=>o.id===excBefore?.id)
      assert.ok(excAfter,`excepted node ${op.except} was deleted`)
      if(op.act==='set'){
        assert.equal(excAfter.colour,excBefore.colour,`excepted node ${op.except} colour changed`)
        const changedOthers=r.session.scene.objects.filter(o=>o.kind==='node'&&o.id!==excBefore.id)
        assert.ok(changedOthers.every(o=>o.colour===op.colour),'non-excepted nodes did not all get colour')
      }else if(op.act==='delete'){
        const remaining=r.session.scene.objects.filter(o=>o.kind==='node')
        assert.equal(remaining.length,1,'expected only excepted node to remain')
      }
    }
    const outRow={
      id:`${parent}-0-t0-w`,
      parent,
      writer:'precision189',
      kind:row.pattern??'draw-p189',
      history:[],
      reply:r.response||'Done.',
      split:'train',
      say,
      calls,
      focus:state.focus??'',
      scene:state.scene,
      syntax:read.syntax,
      sourceOrder:read.sourceOrder,
      chunks:read.chunks,
      expectedInput:r.expectedInput,
      after:r.session.scene,
      afterDigest:sha(r.session.scene),
      afterFocus:r.session.focus??'',
      replySyntax:''
    }
    await writeLine(outs[shardIdx],JSON.stringify(outRow))
    kept++
  }catch(e){
    const msg=String(e.message??e).split('\n')[0].slice(0,120)
    dropped++;tally(reasons,msg)
    await writeLine(skipped,JSON.stringify({id:row.id,parent,say,why:msg}))
  }
}

await Promise.all([...outs.map(s=>new Promise(r=>s.end(r))),new Promise(r=>skipped.end(r))])
await close()
await runtime.lib.close()
console.log(JSON.stringify({in:seen,kept,dropped,reasons}))
process.exit(0)
