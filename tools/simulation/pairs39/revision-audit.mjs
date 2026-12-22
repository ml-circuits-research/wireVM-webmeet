// Re-execute the affected offline labels with independent argument objects.
// Keep the original typed bytes and containing train cohort unchanged.
import {createGunzip,gunzipSync} from 'node:zlib'
import {createReadStream,readFileSync,writeFileSync,existsSync} from 'node:fs'
import {createInterface} from 'node:readline'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {openModel,dataset} from '../../../models/common/release.mjs'
import {lineage} from '../drawPlans38/menu.mjs'
import {digest} from '../backward31/core.mjs'
import {attempt} from './pair.mjs'

const data=join(dataset,'datasets/common/simulation/batches/pairs39')
const design=gunzipSync(readFileSync(join(data,'design.jsonl.gz'))).toString().trim().split('\n').map(JSON.parse)
const index=new Map(design.map((p,i)=>[p.id,i]))
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
const changes=[]
let total=0
try{
  for(let lane=0;lane<3;lane++){
    const file=join(data,'typed-'+lane+'.jsonl.gz')
    const stream=createReadStream(file).pipe(createGunzip())
    for await(const line of createInterface({input:stream})){
      total++
      const w=JSON.parse(line)
      const [first,second]=w.indices
      const a=w.calls[first],b=w.calls[second]
      if(a.args.revision===undefined||a.args.revision==='rev')continue
      assert.equal(a.args.revision,b.args.revision)
      assert.equal(a.args.revision,'d1')
      const i=index.get(w.parent)
      const recipe=Number(w.id.split('-').at(-1))
      const log={}
      const fresh=attempt(runtime,design[i],i,recipe,w.trial,log)
      assert.equal(fresh.calls[first].args.revision,'rev')
      assert.equal(fresh.calls[second].args.revision,'d1')
      const old=digest(line)
      a.args.revision='rev'
      assert.deepEqual(fresh,w)
      changes.push({id:w.id,parent:w.parent,original:old,replayed:digest(fresh),calls:fresh.calls,
        response:digest(fresh.reply),after:digest(fresh.after),unchangedBrief:digest(fresh.brief)})
    }
  }
  const report={total,onlyChange:'Initial revision captured as d1 instead of rev. No archived labels replaced.',changes}
  const path=new URL('pairs39/revision-audit.json',lineage)
  if(!existsSync(path))writeFileSync(path,JSON.stringify(report,null,2)+'\n',{flag:'wx'})
  assert.deepEqual(JSON.parse(readFileSync(path,'utf8')),report)
  console.log({total,affected:changes.length})
}finally{
  await runtime.lib.close()
}
