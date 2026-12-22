// Reproduce the two possible views of every historical training control.
// Neither a candidate model nor a reader runs here.
import {readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {openModel} from '../../models/common/release.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../wireVMTools/common/policy-contract.mjs'
import {sentences,translator} from '../../models/common/training/translate.mjs'
import {digest} from '../interview/sol.mjs'
import {policy} from './arms.mjs'
import {detour} from './detour.mjs'
const [folder,mode,output]=process.argv.slice(2)
assert(['wireVSS','toolVSS'].includes(mode))
const data=await readFile(join(folder,'rehearsal.jsonl'))
const pin=JSON.parse(await readFile(join(folder,'rehearsal.json')))
assert.equal(digest(data),pin.sha256)
const groups=data.toString().trimEnd().split('\n').map(JSON.parse)
const ids=JSON.parse(await readFile(join(folder,'question-order.json')))
assert.equal(ids.length,groups.length)
const {runtime}=await openModel(mode,{weights:false,observer:'typed'})
const convert=translator(runtime.lib)
const base=await policy(runtime,'frozen')
const report={sha256:pin.sha256,schedule:digest(JSON.stringify(ids)),mode,turns:0,errors:[],max:0}
async function run(active,state,syntax,calls){
  const tx=request(active,state,sentences(syntax)),config=active.lib.config
  for(const call of calls){
    wireTarget(config,tx.enc,call)
    await tx.step(call)
  }
  wireTarget(config,tx.enc,null)
  report.max=Math.max(report.max,tx.enc.features.length)
  return {enc:tx.enc,...tx.finish()}
}
try{
  for(const [index,g] of groups.entries()){
    const q={question:ids[index],withQuestion:true,[g[0].module?'session':'editor']:g}
    try{
      const out=await detour(runtime,base,convert,q,run)
      report.turns+=out.length
    }catch(e){report.errors.push({index,error:e.message.slice(0,160)})}
  }
  await writeFile(output,JSON.stringify(report,null,2)+'\n',{flag:'wx'})
  console.log(report.turns,report.max,report.errors.length,report.errors[0])
  assert.equal(report.errors.length,0)
  assert.equal(report.turns,4035)
}finally{await runtime.lib.close()}
