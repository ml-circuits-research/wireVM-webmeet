import assert from 'node:assert/strict'
import {performance} from 'node:perf_hooks'
import {openModel} from '../../../models/common/release.mjs'
import {empty,execute,inspect,program,put,load,digest,nodes,shuffled,rng,replay,decompose,target,supplement,mk as mkdir} from './core.mjs'
const vocabulary=[
 'Parcel Dispatch Locker Van Depot Driver Route Address Receipt Pickup Sender Recipient Label Return',
 'Press Editor Story Photo Draft Desk Proof Calendar News Archive Cover Issue Copy Print',
 'Brew Kettle Roast Grind Shop Basket Tasting Mill Blend Order Sack Market Bag Sales',
 'Lamp Camera Stage Microphone Lights Speaker Booth Channel Track Sound Scene Screen Projection Cue',
 'Patient Clinic Exam Doctor Radiology Visit Lobby Intake Sample Ward Nurse Report Pharmacy Records',
 'Train Ticket Track Station Platform Signal Junction Gate Transit Terminal Bus Garage Stop Service',
 'Garden Seed Tray Water Crop Glasshouse Harvest Plant Orchard Soil Compost Pump Field Store',
 'Invoice Account Refund Card Payment Receipt Order Stock Charge Register Loan Funds Cash Audit',
 'Client Cache Server Cluster Service Worker Queue Router Firewall Index Portal Token Search Proxy',
 'Studio Design Sample Pattern Fabric Label Dye Cutter Parcel Button Dress Vendor Sketch Fitting',
 'Mail Message Folder Inbox Alert Digest Filter Spam Reply Archive Draft Queue Feed Attachment',
 'Dock Ship Captain Ferry Island Pilot Crew Harbor Cargo Route Marina Bridge Port Customs',
 'Page Library Book Reader Shelf Loan Counter Author Publisher Index Review Chapter Return Desk',
 'Panel Solar Battery Meter Circuit Grid Fuse Switch Power Wind Turbine Energy Cable Plant'
].map(s=>s.split(' '))
const suffix=['Office','Team','Log','Check','Review','Desk','Unit','Group','Backup','Board','List','Hub','Room','Control']
const shades=['blue','teal','orange','green','red','purple','yellow','pink','gold','brown','cyan','navy']
const forms=['circle','diamond','triangle','square','star','cloud','hexagon','document','ellipse']
const sizes=[4,6,10],writers=supplement?['opus']:['opus','qwen']
if(supplement){
  assert(['memory','multiple','balanced'].includes(supplement))
  mkdir('.')
}
const count=supplement==='balanced'?360:supplement==='memory'?64:supplement==='multiple'?320:156
const steps=supplement==='balanced'?1512:supplement==='memory'?384:supplement==='multiple'?960:1008
const {runtime}=await openModel('wireVSS',{weights:false})
const all=[],started=performance.now()
try{
for(const writer of writers)for(const size of sizes)for(let k=0;k<count;k++){
  const parent=[supplement?'b32-'+supplement:'b31',writer,size,k].join('-'),random=rng(parent)
  const pick=a=>a[random(a.length)]
  const words=shuffled(pick(vocabulary),random),root=words.pop()
  const labels=shuffled([root,root+' '+pick(suffix),...words.slice(0,size-2)],random)
  assert.equal(new Set(labels).size,size)
  const a=labels.indexOf(root),b=labels.findIndex(s=>s.startsWith(root+' '))
  const pair=supplement?supplement==='memory':k>=144
  const [i,j]=random(2)?[a,b]:[b,a]
  const other=shuffled(labels.map((_,n)=>n).filter(n=>n!==a&&n!==b),random)
  const colours=shuffled(shades,random),shapes=shuffled(forms,random)
  // Independently specify a goal graph with unique colours for property references.
  const additions=labels.map(n=>[-1,'add',n])
  const placement=labels.map((_,index)=>[index,'x',index*480]).slice(1).reverse()
  const props=[...placement,[i,'colour',colours[0]],[j,'colour',colours[1]],[other[0],'shape',shapes[0]]]
  const links=[[other[0],'arrow',other[1]]]
  if(size>4)links.push([other[1],'arrow',other[2]])
  const base=target(empty(),[...additions,...props,...links])
  const edits=decompose(empty(),target(empty(),additions))
  const middle=replay(runtime,empty(),edits).session.scene
  const placed=replay(runtime,middle,placement).session.scene
  assert.deepEqual(placed,target(middle,placement))
  const rest=decompose(placed,base)
  const construction=[edits,placement,rest]
  for(const order of [rest,props.slice(placement.length).reverse().concat(links)]){
    assert.deepEqual(replay(runtime,placed,order).session.scene,base)
  }
  const how=supplement==='balanced'?['name','position','property'][k%3]:pair?'pronoun':supplement==='multiple'?'name':k%9===1?'position':k%9===4?'property':'name'
  const mk=n=>{
    const q=other[random(other.length)],colour=colours[3]
    if(pair)return [ [n,['colour','shape','size'][k%3],[colour,shapes[2],k%2?'large':'small'][k%3]] ]
    if(supplement==='balanced'){
      return [[[n,'colour',colour]],[[n,'shape',shapes[2]]],[[n,'arrow',q]],[[n,'size',k%2?'small':'large']],[[n,'rename',words[size]]]][Math.floor(k/3)%5]
    }
    if(supplement==='multiple'){
      const changes=[
       [n,'colour',colour],[n,'size',k%2?'large':'small'],[n,'shape',shapes[1]],[n,'rename',words[size]],[n,'arrow',q]
      ]
      // Separate targets allow the executor to check both orders of every pair.
      const more=[[j,'shape',shapes[2]],[j,'colour',colours[4]],[j,'size',k%2?'small':'large'],[j,'rename',words[size+1]]]
      const first=changes[k%changes.length]
      const second=more[Math.floor(k/changes.length)%more.length]
      if(first[1]===second[1]&&second[1]==='rename')second[1]='colour',second[2]=colours[5]
      return k%4===3?[second]:k%4===0&&first[1]==='arrow'?[first]:[first,second]
    }
    switch(k%12){
      case 0:return [[n,'colour',colour]]
      case 1:return [[n,'size','large']]
      case 2:return [[n,'arrow',j]]
      case 3:return [[n,'shape',shapes[2]]]
      case 4:return [[n,'rename',words[size]]]
      case 5:return [[q,'arrow',n]]
      case 6:return [[n,'size','small']]
      case 7:return [[n,'colour',colour],[j,'size','large']]
      case 8:return [[n,'shape',shapes[1]]]
      case 9:return [[n,'rename',words[size+1]]]
      case 10:return [[n,'colour',colour],[q,'shape',shapes[3]]]
      case 11:return [[-1,'add',words[size]]]
    }
  }
  const branches=[]
  for(const n of pair?[i,j]:[i]){
    const goal=target(base,mk(n))
    const changes=decompose(base,goal)
    const {calls}=program(base,changes)
    const result=replay(runtime,base,changes)
    assert.deepEqual(result.session.scene,goal)
    if(changes.length>1)assert.deepEqual(replay(runtime,base,[...changes].reverse()).session.scene,goal)
    const prior=pair?[inspect(nodes(base)[n])]:[]
    const reply=pair?execute(runtime,base,prior,[]).response:null
    branches.push({goal,calls,prior,reply,referent:pair?labels[n]:null})
  }
  const row={parent,writer,split:'train',size,how,scene:base,construction,branches}
  all.push(row)
  if(supplement==='balanced'&&Math.floor(k/3)%5<2){
    const label=decompose(base,branches[0].goal)[0][2]
    const choice=[[-1,'add',label]]
    const goal=target(base,choice)
    const {calls}=program(base,choice)
    assert.deepEqual(replay(runtime,base,choice).session.scene,goal)
    row.sibling='create-'+parent
    all.push({...row,parent:row.sibling,sibling:parent,create:true,how:'creation',branches:[{goal,calls,prior:[],reply:null,referent:null}]})
  }
}
assert.equal(all.reduce((n,r)=>n+r.branches.length,0),steps)
if(process.argv.includes('--check'))assert.deepEqual(all,load('goals.jsonl'))
else{
 put('goals.jsonl',all)
 put('generation.json',[{parents:all.length,steps,ms:performance.now()-started,sha256:digest(all)}])
}
console.log('Verified',all.length, 'goal graphs',digest(all),Math.round(performance.now()-started))
}finally{await runtime.lib.close()}
