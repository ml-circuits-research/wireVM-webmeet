// Time the policy on requests previously rejected by the atomic executor.
// There is no artificial STOP, retry, or credit from this diagnostic.
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {loadCandidate} from '../load.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {closeReader} from '../exchanges/reader.mjs'
const [mode,stage]=process.argv.slice(2)
assert(['wireVSS','toolVSS'].includes(mode)&&/^[a-z]+[0-9]+$/.test(stage))
const base=new URL('../../../tests/lineage/simulation/lookup41/',import.meta.url)
const rows=readFileSync(new URL('transfer.jsonl',base),'utf8').trimEnd().split('\n').map(JSON.parse)
const evidence=gunzipSync(readFileSync(new URL(mode+'-'+stage+'-transfer.jsonl.gz',base))).toString().trimEnd().split('\n').map(JSON.parse)
const archive=new URL('../../../models/'+mode+'/weights/candidates/mass38/'+mode+'-mass38-'+stage+'-731.zip',import.meta.url)
const {model,runtime}=await loadCandidate(mode,archive,undefined,undefined,{reusePrefix:true,partialResults:true})
try{
  for(const [i,{id,syntax,base:prior}] of evidence.entries()){
    if(!prior.error||!syntax)continue
    assert.equal(rows[i].id,id)
    const {objects}=rows[i]
    const scene=initial(objects.map(o=>[o.label,o.colour]))
    scene.layout.manual=true
    for(const [j,o] of objects.entries())Object.assign(scene.objects[j],o)
    const tx=request(runtime,start(scene),sentences(syntax))
    const t=performance.now()
    let decisions=0
    const run={begin(){
      const choose=model.begin()
      return enc=>{
        const proposal=choose(enc)
        decisions++
        if(!(decisions&(decisions-1)))console.log(JSON.stringify({id,decisions,proposal,wires:enc.features.length,ms:performance.now()-t}))
        return proposal
      }
    }}
    const outcome=await tx.predict(run)
    console.log(JSON.stringify({id,decisions,ms:performance.now()-t,partial:outcome.partial,error:outcome.error,
      interrupted:outcome.interrupted,operations:outcome.calls.map(c=>c.type)}))
  }
}finally{await runtime.lib.close();await closeReader()}
