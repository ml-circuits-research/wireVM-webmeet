// Each theme is an original board vocabulary. Build and verify the requested
// effects before assigning any wording. No evaluation text is used here.
import {writeFileSync,readFileSync,mkdirSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {openModel} from '../../../models/common/release.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {file,digest,rng,shuffled} from '../backward31/core.mjs'
import {verify,world,edit} from '../contrasts74/world.mjs'
const [out,stage='connections86']=process.argv.slice(2)
assert(out)
assert(['connections86','renames86'].includes(stage))
const rename=stage==='renames86'
const buildRename=rename?(await import('../renames86/plan.mjs')).buildRename:null
const size=rename?20:40
const source='../connections86/themes/'
const themes=[],authors={}
for(const name of ['creative','places','work']){
  const raw=readFileSync(file(source+name+'.jsonl'),'utf8')
  const entries=raw.trim().split('\n').map(JSON.parse)
  assert.equal(entries.length,100)
  for(const {setting,labels} of entries){
    assert(setting&&labels.length===8&&new Set(labels.map(x=>x.toLowerCase())).size===8)
    assert(labels.every(s=>s===s.trim()&&s.length>0))
    themes.push({name,setting,labels})
  }
  authors[name]={source:digest(raw),count:entries.length}
}
assert.equal(new Set(themes.map(t=>t.setting)).size,themes.length)
const subjects=['the selected node','it','that one','this one','the selection','the same node']
const ways=['in terms of a dependency','travel or material flow','a step leading to another',
  'incoming and outgoing links','as a connection on a diagram','a missing arrow','precedence','information moving',
  'what should feed what','the desired result','a correction to the route','a quick editing instruction']
const length=['short','with a concrete detail and explanation','two or three clauses','in passing, with some background']
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
runtime.host.discussionFocus=true
const errors=[],rows=[],seen=new Set(),counts={}
function build(theme,index,choice,attempt){
  const family='connections86-'+theme.name+'-'+index
  const id=family+'-'+choice
  const seed=id+'/'+attempt
  const n=choice>=30?5+rng(seed)(4):3+rng(seed)(6)
  const {scene,order,pick,r,value,hint}=world(seed,n)
  const labels=shuffled(theme.labels,r)
  scene.objects.forEach((o,i)=>o.label=labels[i])
  const [a,b,c,d,e]=order
  const link=(u,v,left=u.label,right=v.label)=>edit('arrow',[u,v],[left,right])
  const change=(op,x)=>edit(op,[x],[x.label],op==='scale'?pick(['grow','shrink']):value(op,x))
  const style=x=>change(pick(['colour','shape','scale']),x)
  const history=[]
  let focus='',kind,edits
  if(choice<12){
    kind='two names'
    edits=[link(a,b)]
  }else if(choice<20){
    kind=choice%2?'selection as destination':'selection as start'
    const pair=choice%2?[a.label,pick(subjects)]:[pick(subjects),b.label]
    focus=choice%2?b.id:a.id
    edits=[link(a,b,...pair)]
  }else if(choice<24){
    kind=choice%2?'discussed destination':'discussed start'
    const subject=choice%2?b:a
    history.push([edit('inspect',[subject],[subject.label])])
    const term=pick(['it','that one','the same node'])
    edits=[choice%2?link(a,b,a.label,term):link(a,b,term,b.label)]
  }else if(choice<28){
    kind='named and described'
    const mode=pick(['left','right','colour'])
    edits=[choice%2?link(a,b,a.label,hint(b,mode)):link(a,b,hint(a,mode),b.label)]
  }else if(choice<30){
    kind='two independent arrows'
    edits=[link(a,b),link(c,d)]
  }else if(choice<34){
    kind=choice%2?'merging':'branching'
    const children=[b,c,d,e].slice(0,choice<32?2:3)
    edits=children.map(x=>choice%2?link(x,a):link(a,x))
  }else if(choice<37){
    kind='route'
    const path=order.slice(0,choice-31)
    edits=path.slice(1).map((v,i)=>link(path[i],v))
  }else{
    kind='independent edits and connection'
    edits=shuffled([link(a,b),style(c),...choice===37?[]:[style(d)]],r)
  }
  const trail=verify(runtime,scene,[...history,edits],focus)
  const key=digest([scene,focus,trail.map(t=>t.calls)])
  assert(!seen.has(key),'Duplicate planned world and actions')
  const guide={setting:theme.setting,kind,length:pick(length),style:pick(ways)}
  if(edits.length===1)guide.order=(index+choice)%2?'destination first':'start first'
  return {id,family,zone:'K',split:'train',key,guide,scene,focus,trail}
}
try{
  for(const [i,t] of themes.entries()){
    for(let choice=0;choice<size;choice++){
      for(let attempt=0;;attempt++){
        try{
          const p=rename?buildRename(runtime,t,i,choice,attempt):build(t,i,choice,attempt)
          assert(!seen.has(p.key),'Repeated world and plan')
          seen.add(p.key)
          rows.push(p)
          counts[p.guide.kind]=(counts[p.guide.kind]??0)+1
          break
        }catch(e){
          errors.push({i,choice,attempt,error:e.message.slice(0,200)})
          if(attempt>=20)throw e
        }
      }
    }
    if((i+1)%25===0)console.log(i+1,rows.length,errors.length)
  }
}finally{await runtime.lib.close()}
const raw=shuffled(rows,rng(stage)).map(r=>JSON.stringify(r)+'\n').join('')
const info={count:rows.length,sha256:digest(raw),themes:authors,counts,fixed:0,attempts:errors.length}
assert.equal(seen.size,themes.length*size)
mkdirSync(out,{recursive:true})
writeFileSync(join(out,'plans.jsonl.gz'),gzipSync(raw),{flag:'wx'})
writeFileSync(join(out,'attempts.jsonl.gz'),gzipSync(errors.map(r=>JSON.stringify(r)+'\n').join('')),{flag:'wx'})
writeFileSync(join(out,'allocation.json'),JSON.stringify(info)+'\n',{flag:'wx'})
console.log(info)
