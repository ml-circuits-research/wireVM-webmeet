// Pack visible development prefixes from archived readings. No policy, reader or optimization.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {createInterface} from 'node:readline'
import {encoder} from '../../context/encode.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {trainingSession,verifyWorld} from '../live55/world.mjs'
import {policy} from '../arms.mjs'

const fingerprint=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex')
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
Object.assign(runtime.host,{sourceOrder:true,nominalSpans:true,discussionFocus:true,partialResults:true})
// Same input4 declaration as the production input4 packer. Installing the
// projection outside policy() skips its input contract fingerprint.
runtime.inputCondition='input4'
runtime.readReply=()=>assert.fail('No new readings')
const active=await policy(runtime,'frozen')
const codec=encoder(active)
const report=data=>console.log(JSON.stringify(data))
try{
  report(codec.header)
  for await(const line of createInterface({input:process.stdin})){
    const row=JSON.parse(line)
    if(row.seeds){report(codec.atoms(row.seeds));continue}
    assert.equal(row.split,'development')
    assert.equal(row.kind,'whole')
    assert.equal(row.history.length,0)
    assert.equal(row.scene.objects.length+row.scene.bars.length,0)
    const before=trainingSession(row.scene,row.focus)
    const tx=request(active,before,sentences(row.syntax,row.sourceOrder))
    verifyWorld(before,tx)
    assert.equal(fingerprint([tx.enc.features,tx.enc.handles]),row.expectedStart)
    assert.deepEqual(tx.enc.context,row.context)
    const targets=[]
    for(const call of row.calls){
      assert(['tool.draw-node','tool.draw-set','tool.draw-arrow'].includes(call.type))
      targets.push(wireTarget(active.lib.config,tx.enc,call))
      await tx.step(call)
    }
    targets.push(wireTarget(active.lib.config,tx.enc,null))
    assert.deepEqual(targets,row.targets)
    const finished=tx.finish()
    assert(!finished.error&&!finished.partial&&!finished.interrupted&&!finished.session.pending)
    assert.equal(fingerprint(finished.session.scene),row.afterDigest)
    report({...codec.encode([{enc:tx.enc,targets}]),memory:[tx.enc.worldCount]})
  }
}finally{await runtime.lib.close()}
