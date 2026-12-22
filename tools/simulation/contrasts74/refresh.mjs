// Rebuild immutable old board examples under the same reader and host as the new text.
// Failed repairs remain in the ledger and never become successful inference.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {join,basename} from 'node:path'
import {gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {exchangeProjection} from '../../../models/common/exchanges.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {trainingSession,verifyWorld} from '../live55/world.mjs'
import {digest} from '../backward31/core.mjs'
import {policy} from '../arms.mjs'
import {aligned,readReply,readerId,close} from './reader.mjs'
const [out,first,stride,maximum='Infinity']=process.argv.slice(2)
assert(+first>=0&&+first<+stride)
const root=new URL('../../../',import.meta.url)
const schedule=JSON.parse(readFileSync(new URL('tests/lineage/simulation/compose71/schedule.json',root)))
const sha=b=>createHash('sha256').update(b).digest('hex')
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
Object.assign(runtime.host,{nominalSpans:true,sourceOrder:true,discussionFocus:true,partialResults:true})
const active=exchangeProjection(await policy(runtime,'frozen'),'input4',readReply)
const cfg=active.lib.config
const keys=Object.keys(schedule.sources).filter(k=>k.includes('lookup41-')||k.includes('composition60-'))
keys.sort((a,b)=>schedule.sources[b].rows-schedule.sources[a].rows)
mkdirSync(out,{recursive:true})
try{
  for(let k=+first;k<keys.length;k+=+stride){
    const key=keys[k],info=schedule.sources[key]
    const rootPath=join(out,basename(key))
    if(existsSync(rootPath+'.json'))continue
    const source=key.startsWith('mass38/')?key.slice(7):key
    const raw=readFileSync(new URL('runs/'+source+'/scene.jsonl',root))
    const meta=JSON.parse(readFileSync(new URL('runs/'+key+'/input4.json',root)))
    assert.equal(sha(raw),meta.accepted)
    const old=readFileSync(new URL('runs/'+key+'/input4.jsonl',root))
    assert.equal(sha(old),info.trace)
    const trace=old.toString().trimEnd().split('\n').map(JSON.parse)
    const items=raw.toString().trimEnd().split('\n').map(JSON.parse)
    assert.equal(items.length,info.rows)
    const data=[],errors={},changed={syntax:0}
    for(const [index,r] of items.entries()){
      if(index>=+maximum)break
      assert(r.split==='train'&&r.accepted&&r.history.length===0)
      assert.equal(r.id,trace[index].id)
      assert.equal(digest(r.calls),trace[index].labels)
      const entry={index,id:r.id}
      data.push(entry)
      try{
        const reading=await aligned(r.say)
        Object.assign(entry,reading)
        if(reading.syntax!==r.syntax)changed.syntax++
        const state=trainingSession(r.scene,r.focus)
        const tx=request(active,state,sentences(reading.syntax,reading.sourceOrder))
        verifyWorld(state,tx)
        entry.start=digest([tx.enc.features,tx.enc.handles])
        let i=0
        const done=await tx.predict({begin:()=>enc=>{
          const call=r.calls[i++]??null
          wireTarget(cfg,enc,call)
          return call
        }})
        if(done.partial||done.error||done.interrupted)throw Error(done.error||done.interrupted||'Partial')
        assert.equal(done.decisions,r.calls.length+1)
        assert.deepEqual(done.session.scene,r.after)
        assert.equal(!!done.session.pending,r.calls.at(-1).type==='tool.draw-ask')
        entry.accepted=true
      }catch(e){
        entry.accepted=false
        entry.error=e.message.slice(0,180)
        const code=entry.error.split('\n')[0]
        errors[code]=(errors[code]??0)+1
      }
      if(data.length%400===0)console.log(key,data.length,errors)
    }
    const body=data.map(d=>JSON.stringify(d)+'\n').join('')
    const summary={key,source:meta.accepted,trace:info.trace,reader:readerId,raw:digest(body),
      rows:data.length,accepted:data.filter(d=>d.accepted).length,errors,changed}
    writeFileSync(rootPath+'.jsonl.gz',gzipSync(body),{flag:'wx'})
    writeFileSync(rootPath+'.json',JSON.stringify(summary,null,2)+'\n',{flag:'wx'})
    console.log(key,summary.accepted,'of',summary.rows,errors)
    if(Number.isFinite(+maximum))break
  }
}finally{await runtime.lib.close();await close()}
