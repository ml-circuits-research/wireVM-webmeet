// Emit matched training prefixes from archived readings. No neural calls.
import assert from 'node:assert/strict'
import {isDeepStrictEqual as equal} from 'node:util'
import {gzipSync} from 'node:zlib'
import {join} from 'node:path'
import {root,hash,sha,immutable,roster} from './selection.mjs'
import {host,candidates,overlap,replay} from './transaction.mjs'

const tag=process.argv[2]
assert(tag&&/^[a-z][a-z0-9-]*$/.test(tag)&&process.argv.length===3,'Pass a fresh run tag')
const archive=join(root,'runs/recover158',tag)
const receipts=join(root,'tests/lineage/simulation/recover158',tag)
const methods=[
  'tools/simulation/recover158/selection.mjs','tools/simulation/recover158/transaction.mjs',
  'tools/simulation/recover158/replay.mjs','tools/simulation/load.mjs','tools/simulation/shared93/variants.mjs',
  'tools/simulation/spans132/literals.mjs','tools/simulation/live55/world.mjs','tools/simulation/arms.mjs',
  'tools/context/encode.mjs','models/common/assets/manifest.json',
  ...['encoder','exchanges','space','editor-execution','release','runtime','committed-replies','training/translate']
    .map(k=>'models/common/'+k+'.mjs'),
  ...['common/wires','common/source-order','common/inference','common/vm','common/receipts','common/state',
    'common/policy-contract','profiling/sequence','misc/acknowledgement','diagram/draw','diagram/lookup',
    'diagram/lookup-book','diagram/scene','diagram/parameters/index','diagram/parameters/name',
    'diagram/parameters/references','diagram/parameters/target','diagram/parameters/scope']
    .map(k=>'wireVMTools/'+k+'.mjs')]
const pins=()=>Object.fromEntries(methods.map(k=>[k,hash(join(root,k))]))
const code=pins()
const {pairs,report,config,inputs,reader}=roster()
const {active,codec}=await host(config)
const tables={},records=[],accepted=[],rosterLog=[]
const count=(name,key)=>{
  const t=tables[name]??={}
  t[key]=(t[key]??0)+1
}
const append=(a,item)=>a.push(JSON.stringify(item)+'\n')
function gz(dir,key,a){
  const raw=a.join('')
  const compressed=immutable(join(dir,key+'.jsonl.gz'),gzipSync(raw))
  return {lines:a.length,raw:sha(raw),compressed}
}

try{
  for(const p of pairs){
    const {edit,remark}=p
    const id=edit.row.calls[0].args.name
    const opts=[edit,remark].map(item=>candidates(active,item.row))
    const shared=[...opts[0].keys()].filter(k=>opts[1].has(k))
    const witness={id:p.id,parent:p.parent,inputs:[edit.source,remark.source],
      offered:opts.map(o=>o.size),shared:shared.length,empty:edit.row.scene.objects.length===0}
    const pair=[edit,remark]
    const origin=[]
    for(const item of pair){
      const trial=await replay({active,codec},item)
      origin.push(trial)
      const {proof}=trial
      count('original.'+item.row.kind,trial.physical?'verified':proof.complete?'wrongEffect':'incomplete')
      count('originalReply.'+item.row.kind,proof.sameReply?'same':'different')
      append(records,{id:p.id,kind:item.row.kind,arm:'original',proof})
    }
    if(!shared.includes(id)){
      witness.exact='notShared'
      count('exact','notShared')
    }
    for(const hint of shared){
      const exact=hint===id
      const role=opts.map(o=>overlap(o,id,hint))
      const source=opts.map(o=>o.get(hint))
      const variants=[]
      for(const [i,item] of pair.entries()){
        const trial=await replay({active,codec},item,hint)
        const {proof}=trial
        assert.equal(proof.targets[0][2],source[i].address)
        const status=proof.fact.status
        const kind=item.row.kind
        count('status.'+role[i]+'.'+kind,status)
        count('resolution.'+role[i],(proof.fact.rawStatus??'unknown')+'->'+status)
        count('intervention.'+role[i],trial.physical?'verified':proof.complete?'wrongEffect':'incomplete')
        count('interventionReply.'+role[i]+'.'+kind,proof.sameReply?'same':'different')
        append(records,{id:p.id,kind,arm:exact?'exact':'control',role:role[i],source:source[i],proof})
        variants.push(trial)
      }
      const joint=variants.map(t=>t.proof.fact.status).join('/')
      count('joint.'+(exact?'exact':'control'),joint)
      if(!exact)continue
      const validity=variants.map((trial,i)=>!!(origin[i].physical&&trial.physical&&
        equal(origin[i].proof.board,trial.proof.board)))
      const clean=variants.every(({proof:{fact:f}})=>f.status==='missing'&&f.rawStatus==='missing'&&
        !f.objects.length&&!f.guessed&&!f.overrode)
      const reason=!validity.every(Boolean)?'unverified':!clean?'nonMissingOrCorrected':'eligible'
      Object.assign(witness,{exact:reason,validity,joint,reply:variants.map((v,i)=>
        v.proof.response===origin[i].proof.response)})
      count('exact',reason)
      count(witness.empty?'blank':'populated',reason)
      if(reason==='eligible'){
        for(const i of [0,1]){
          const original=origin[i].physical,recovery=variants[i].physical
          assert.equal(original.start,recovery.start)
          assert.deepEqual(original.record.gold.map(t=>t.slice(2)),recovery.record.gold.map(t=>t.slice(2)))
          assert(recovery.record.gold[0][1]>original.record.gold[0][1])
          append(accepted,{id:p.id,parent:p.parent,original,recovery})
        }
      }
    }
    append(rosterLog,witness)
  }
  assert.equal(rosterLog.length,91)
  assert.equal(accepted.length,2*(tables.exact.eligible??0))
  assert.equal(records.length,182+2*Object.values(tables['joint.control']??{}).reduce((a,b)=>a+b,0)
    +2*Object.values(tables['joint.exact']??{}).reduce((a,b)=>a+b,0))
  assert.deepEqual(code,pins())
  for(const [k,h] of Object.entries(inputs))assert.equal(hash(join(root,k)),h)
  const ledger={version:'recover158.assigned.v1',tag,code,inputs,reader,weightLoad:false,
    neuralPredictions:false,split:'train',currentReading:'archived input4 whole',
    parameterRules:active.host.parameterRules,condition:'input4',boundaries:false,replyReread:false,
    report,tables,archive:'runs/recover158/'+tag,
    header:immutable(join(archive,'header.json'),JSON.stringify(codec.header)+'\n'),
    rows:gz(archive,'attempts',records),physical:gz(archive,'matched',accepted),
    pairs:gz(receipts,'pairs',rosterLog)}
  const summary=immutable(join(receipts,'summary.json'),JSON.stringify(ledger,null,2)+'\n')
  console.log(JSON.stringify({tag,summary,report,tables,rows:ledger.rows,physical:ledger.physical}))
}finally{
  await active.lib.close()
}
