// Upper bound: is every new label offered to the model as a value, in the whole reading and in its part?
import {readFileSync,writeFileSync} from 'node:fs'
import {openModel} from '../../../models/common/release.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {policy} from '../arms.mjs'
import {aligned,readReply,close} from '../contrasts74/reader.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {get} from '../../../wireVMTools/common/wires.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {project} from '../boundary92/project.mjs'
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
Object.assign(runtime.host,{sourceOrder:true,nominalSpans:true,discussionFocus:true,partialResults:true})
Object.assign(runtime,{inputCondition:'input4',readReply})
const active=await policy(runtime,'frozen'),n=s=>s.toLowerCase().trim().replace(/^(the|a|an) /,'')
const values=x=>new Set(request(active,start(initial([])),x).inputWires.filter(w=>w.type==='vm.value').map(w=>n(get(w,'text')??'')))
const [file,result]=process.argv.slice(2)
const passed=new Map(JSON.parse(readFileSync(result)).rows.map(r=>[r.id,r])),T={}
for(const q of readFileSync(file,'utf8').trim().split('\n').map(JSON.parse)){
  const fresh=q.nodes.filter(x=>!q.board.nodes.includes(x))
  const x=await aligned(q.text),whole=sentences(x.syntax,x.sourceOrder),parts=project(whole).parts
  const W=values(whole),P=new Set(parts.flatMap(p=>[...values(p)])),r=passed.get(q.id)
  const all=fresh.every(l=>P.has(n(l))),bad=fresh.filter(l=>!P.has(n(l)))
  for(const g of [q.group,'ALL']){
    const t=T[g]??={requests:0,reachable:0,exactWhenReachable:0,exactWhenNot:0,labels:0,unreachable:0,unreachableOneWord:0,oneWord:0,onlyInWhole:0,cut:0}
    t.requests++;t.reachable+=all;t[all?'exactWhenReachable':'exactWhenNot']+=r.exact;t.cut+=parts.length>1
    t.labels+=fresh.length;t.unreachable+=bad.length;t.oneWord+=fresh.filter(l=>!l.includes(' ')).length
    t.unreachableOneWord+=bad.filter(l=>!l.includes(' ')).length;t.onlyInWhole+=bad.filter(l=>W.has(n(l))).length
  }
}
console.table(T);await runtime.lib.close();await close()
