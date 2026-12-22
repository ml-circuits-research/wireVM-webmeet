// Offline label generation only. These words occur in scene labels, never as a parser or routing table.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {openModel} from '../../../models/common/release.mjs'
import {initial} from '../../../wireVMTools/diagram/scene.mjs'
import {verifyImage,render} from '../../../wireVMTools/diagram/svg.mjs'
import {call,execute,digest,rng,shuffled} from '../backward31/core.mjs'
import {publish,text} from '../drawPlans38/pool.mjs'
import {labelPool} from '../drawPlans38/world.mjs'

const topics={
  travel:['Airport Arrival Baggage Booking Border Cabin Cargo City Departure Ferry Flight Guest Hotel Journey Luggage Passenger Platform Port Railway Route Shuttle Ticket Train Travel Trip Visa',
    'Access Alerts Check Confirmation Control Counter Desk Details Guide Information List Map Office Options Pass Plan Policy Records Request Review Schedule Service Status Support Team Updates'],
  design:['Brand Campaign Client Colour Content Design Draft Editor Feedback Font Graphic Icon Image Layout Logo Mobile Page Photo Product Project Style Theme Video Website Workflow',
    'Archive Board Brief Collection Concepts Files Gallery Guide Ideas Kit Library List Notes Options Plan Preview Queue Request Research Resources Review Samples Selection Sheet Studio Team Templates'],
  operations:['Account Address Billing Budget Customer Data Delivery Document Expense Finance Inventory Invoice Item Order Payment Price Product Purchase Refund Report Sales Service Shipping Stock Store Supplier',
    'Approval Archive Audit Check Contact Control Details Form History List Log Management Policy Processing Queue Records Request Review Schedule Search Status Summary Team Tracking Updates'],
  research:['Analysis Archive Article Author Citation Data Draft Ethics Experiment Field Grant Interview Lab Literature Model Paper Pilot Project Research Results Sample Science Study Survey Test Trial',
    'Access Analysis Approval Archive Collection Design Details Findings Group History Index Lab List Log Meeting Notes Plan Report Request Results Review Schedule Summary Team Updates']
}
const topicsList=Object.entries(topics).map(([theme,[a,b]])=>[theme,a.split(' '),b.split(' ')])
const suffix=['Archive','Board','Checklist','Dashboard','Details','Group','Guide','History','Log','Notes','Office','Overview','Plan','Portal','Queue','Records','Report','Schedule','Summary','Team']
const extra=['Annual','Current','Daily','Final','Initial','Local','Main','Monthly','New','Open','Pending','Private','Public','Regional','Shared','Updated','Weekly']
const voices=['polite question','short note','quick correction','matter of fact','teammate on a call','informal','slightly hesitant','confident instruction']
const archive=new URL('../../../tests/lineage/simulation/rename39/',import.meta.url)
const runs=new URL('../../../runs/rename39/',import.meta.url)
const r=rng('rename39/allocation')
const sample=(xs,rand=r)=>xs[rand(xs.length)]
const plans=[]
for(const size of [4,5,6,8,10])for(const role of ['name','long-name','colour','shape','position'])
  for(const theme of Object.keys(topics)){
    const key={size,role,theme}
    plans.push({id:'rename39-'+digest(key).slice(0,16),...key})
  }
assert.equal(plans.length,100)
publish('fresh-plans.jsonl',text(plans),archive)
const names=shuffled(labelPool,r)
const used=new Set(),boards=new Set(),labels=[],prompts=[]
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
const host=runtime.host
const shapes=Object.keys(host.book.primitives)
const colours=Object.keys(host.ink).filter(k=>!['gray','white'].includes(k))
function phrase(theme,words,rand){
  const [,a,b]=topicsList.find(t=>t[0]===theme)
  for(;;){
    const parts=[sample(a,rand),sample(b,rand)]
    if(words>=3)parts.unshift(sample(extra,rand))
    if(words===4)parts.push(sample(suffix,rand))
    const label=parts.join(' ')
    if(new Set(parts).size===words&&!used.has(label)){
      used.add(label)
      return label
    }
  }
}
try{
  for(const p of plans){
    const amounts=shuffled([2,2,2,2,2,2,3,4],r)
    const ranks=shuffled(Array.from({length:Math.max(8,p.size)},(_,i)=>i%p.size),r)
    const quotation=shuffled([true,true,true,true,false,false,false,false],r)
    for(let j=0;j<8;j++){
      const id=p.id+'-'+j,rr=rng('rename39/'+id)
      const newName=phrase(p.theme,amounts[j],rr)
      const palette=shuffled(colours,rr)
      const forms=shuffled(shapes,rr)
      const list=Array.from({length:p.size},(_,i)=>[names.pop(),palette[i]])
      const order=shuffled(Array.from({length:p.size},(_,i)=>i),rr)
      const target=order[ranks[j]]
      if(p.role==='long-name')list[target][0]=phrase(sample(Object.keys(topics),rr),2,rr)
      if(j===7&&p.role==='name')list[target][0]=sample(forms,rr)
      const scene=initial(list)
      const arranged=order.map(i=>scene.objects[i])
      scene.layout.manual=true
      scene.layout.order=arranged.map(o=>o.id)
      for(const [rank,o] of arranged.entries()){
        o.shape=forms[rank]
        o.size=sample(['small','medium','large'],rr)
        o.x=(rank-3)*900
      }
      assert(!boards.has(digest(scene)))
      boards.add(digest(scene))
      verifyImage(host,scene,render(host,scene))
      const selected=scene.objects[target],rename=call(selected,'rename',newName)
      const result=execute(runtime,scene,[rename],[newName])
      assert.equal(result.session.scene.objects.find(o=>o.id===selected.id).label,newName)
      labels.push({id,parent:p.id,split:'train',how:p.role,size:p.size,theme:p.theme,words:amounts[j],
        quoted:quotation[j],rank:ranks[j],target:selected.id,newName,scene,calls:[rename],
        after:result.session.scene,reply:result.response})
      prompts.push({id,parent:p.id,board:arranged.map(o=>[o.label,o.colour,o.shape]),
        target:selected.label,reference:p.role==='long-name'?'name':p.role,newName,
        brief:sample(voices,rr)+', '+(quotation[j]?'quotation marks':'plain text')})
    }
  }
}finally{await runtime.lib.close()}
assert.equal(labels.length,800)
const body=text(labels),path=new URL('fresh-witnesses.jsonl.gz',archive)
if(!existsSync(path))writeFileSync(path,gzipSync(body,{level:9}),{flag:'wx'})
assert.equal(digest(gunzipSync(readFileSync(path)).toString()),digest(body))
const system=readFileSync(new URL('system.txt',import.meta.url),'utf8').trimEnd()
const promptsText=text(shuffled(prompts,r))
const summary={plans:plans.length,worlds:labels.length,labels:used.size,assignments:digest(text(plans)),
  witnesses:digest(body),briefs:digest(promptsText),system:digest(system)}
publish('fresh.json',JSON.stringify(summary,null,2)+'\n',archive)
publish('system.txt',system,runs)
publish('briefs.jsonl',promptsText,runs)
console.log(summary)
