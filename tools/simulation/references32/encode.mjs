// Offline reconstruction of two supervised choices plus their stop labels.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {open} from 'node:fs/promises'
import {createInterface} from 'node:readline'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {encoder} from '../../context/encode.mjs'
import {policy} from '../arms.mjs'
import {readReply,closeReader,readerHash} from '../exchanges/reader.mjs'

const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.inputCondition='input4'
const active=await policy(runtime,'frozen')
const codec=encoder(active)
const trace=await open(process.argv[2],'wx')
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex')
const ordered=x=>Array.isArray(x)?x.map(ordered):x&&typeof x==='object'?
  Object.fromEntries(Object.keys(x).sort().map(k=>[k,ordered(x[k])])):x

async function turn(state,r){
  assert.deepEqual(state.scene,r.scene)
  assert.equal(state.focus,r.focus??'')
  assert.equal(r.calls.length,1)
  const syntax=sentences(r.syntax)
  assert.deepEqual(syntax,sentences(await readReply(r.say)))
  const tx=request(active,state,syntax)
  const {enc}=tx, cfg=active.lib.config
  const action=wireTarget(cfg,enc,r.calls[0])
  await tx.step(r.calls[0])
  const targets=[action,wireTarget(cfg,enc,null)]
  const result=await active.remember({...tx.finish(),calls:r.calls,observations:tx.observations})
  assert(!result.error&&!result.session.pending)
  assert.deepEqual(result.session.scene,r.after)
  assert.equal(result.presentation.text,r.reply)
  assert.equal(result.replySyntax,await readReply(r.reply))
  assert.equal(cfg.ops[action[1]],r.calls[0].type)
  assert.equal(targets[1][1],0)
  const k=cfg.slots[action[1]].indexOf('target')
  assert(k>=0)
  assert.equal(enc.handles[action[k+2]],r.calls[0].args.target)
  return {session:result.session,encoded:{enc,targets},audit:{
    context:enc.context,input:digest(r.syntax),reply:digest(result.replySyntax),
    text:digest(result.presentation.text),before:digest(ordered(state.scene)),after:digest(ordered(result.session.scene)),
    targets,pointer:action[k+2],operation:cfg.ops[action[1]]}}
}

async function example(row){
  assert.equal(row.split,'train')
  assert.equal(row.history.length,1)
  const past=row.history[0]
  assert.equal(past.calls[0].type,'tool.draw-inspect')
  const initial={...start(past.scene),focus:past.focus??''}
  const previous=await turn(initial,past)
  assert.equal(previous.audit.before,previous.audit.after)
  const final=await turn(previous.session,row)
  assert.equal(previous.audit.pointer,final.audit.pointer)
  assert.equal(past.calls[0].args.target,row.calls[0].args.target)
  assert.deepEqual(final.audit.context.turns.slice(-2),['user','assistant'])
  assert.notDeepEqual(row.scene,row.after)
  await trace.writeFile(JSON.stringify({
    id:row.id,parent:row.parent,writer:row.writer,readerHash,previous:previous.audit,final:final.audit
  })+'\n')
  return codec.encode([previous.encoded,final.encoded])
}

try{
  console.log(JSON.stringify(codec.header))
  for await(const line of createInterface({input:process.stdin})){
    const x=JSON.parse(line)
    console.log(JSON.stringify(x.seeds?codec.atoms(x.seeds):await example(x)))
  }
}finally{await trace.close();await closeReader();await runtime.lib.close()}
