// Run via pworker. Compare every logit, eligible argument score and call on
// training worlds only. These timings include tracing and are not browser data.
import {readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {openModel,manifest,asset} from '../../models/common/release.mjs'
import {openStrategy} from '../../models/index.mjs'
import {restore,dump} from '../../wireVMTools/common/state.mjs'
import {sentences} from '../../models/common/training/translate.mjs'
import {policy,observer} from '../simulation/arms.mjs'

const [out]=process.argv.slice(2)
const sha=x=>createHash('sha256').update(x).digest('hex')
const digest=x=>sha(JSON.stringify(x))
const inputs=await readFile('runs/context-train-1/rows.jsonl')
const metadata=JSON.parse(await readFile('tests/lineage/context/train.json'))
assert.equal(sha(inputs),metadata.sha256)
const rows=inputs.toString().trim().split('\n').map(JSON.parse)
const mode='wireVSS',item=manifest.active[mode]
const output=async row=>{
  const s=JSON.stringify(row)
  await writeFile(out,s+'\n',{flag:'a'})
  console.log(s)
}
await writeFile(out,'',{flag:'wx'})
const archives=[
  ['copied','runs/context-window-1/wire-4096-init.zip'],
  ['relative','models/wireVSS/weights/candidates/mixed-v1/wireVSS-mixed-relative.zip'],
  ['split','models/wireVSS/weights/candidates/mixed-v1/wireVSS-mixed-split.zip']
]
for(const [arm,file] of archives){
  const editor=arm==='copied'
  const {runtime:base}=await openModel(mode,{weights:false,observer:editor?undefined:observer('frozen')})
  try{
    const runtime=editor?base:await policy(base,'frozen')
    if(editor)for(const x of [base.host,base.lib.config])Object.assign(x,{positions:4096,workingWires:8192,limit:12})
    const bytes=Uint8Array.from(await readFile(file)).buffer
    const load=k=>k===item.name+'.zip'?bytes:asset(k)
    async function factory(reusePrefix){
      let trace,cost
      const {model}=await openStrategy(mode,{item,runtime,load,reusePrefix,
        trace:x=>trace.push(x),profileCost:x=>cost.push(x)})
      return async row=>{
        trace=[];cost=[]
        const start=performance.now()
        const r=await model.run(runtime,restore(runtime.host,row.before),sentences(row.syntax))
        const elapsedMs=performance.now()-start
        assert.equal(cost.length,trace.length)
        return {quality:{trace,calls:r.calls,error:r.error??null,answer:r.response,after:dump(runtime.host,r.session)},
          measurement:{elapsedMs,cost:cost.map(t=>({positions:t.positions,reused:t.reused,
            encode:t.encoded-t.started,graphAndCatalog:t.propagated-t.encoded,layersAndKeys:t.layers-t.propagated,
            pointersAndOp:t.end-t.layers}))}}
      }
    }
    const pair=[await factory(false),await factory(true)]
    const selected=rows.filter(r=>r.level===0).slice(0,16)
    for(const n of [230,480,1000,2000])selected.push(rows.find(r=>r.level===n))
    for(const [i,r] of selected.entries()){
      const res=[]
      for(const j of i%2?[1,0]:[0,1])res[j]=await pair[j](r)
      assert.deepEqual(res[0].quality,res[1].quality,'Output difference '+r.id)
      const quality=res[0].quality
      await output({arm,weights:sha(new Uint8Array(bytes)),source:metadata.sha256,id:r.id,level:r.level,
        decisions:quality.trace.length,identical:true,error:quality.error,traceSha256:digest(quality),
        reference:res[0].measurement,reused:res[1].measurement})
    }
  }finally{await base.lib.close()}
}
