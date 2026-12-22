// Offline training plans only. The label inventory belongs to a single board theme.
// Wording is assigned separately, after both lookup and direct execution agree.
import assert from 'node:assert/strict'
import {digest,rng,shuffled} from '../backward31/core.mjs'
import {edit,verify,world} from '../contrasts74/world.mjs'

const selections=['it','this one','that one','the selection','the selected node']
const references=['it','that one','the same node']
const lengths=['short','one sentence','with a concrete detail','two short sentences','with some background']
const styles=['a correction to an old label','a title agreed by the group','a quick board update',
  'wording for a printed version','a more useful caption','a correction from a colleague',
  'a new display name','a direct editing instruction','a choice of terminology','a change of plan']

// Reserve unused theme entries before filling the board. Vary whether the
// replacement has any words in common with the old label, independently of
// how the visitor points at the object. Preserve original spelling and case.
function replacement(format,subject,spare,pick,r,domain){
  const old=subject.label
  const [fresh,other]=spare
  const number=()=>1+r(89)
  const code=()=>pick('ABCDEFGHJKLMNPRSTUVWXYZ')+'-'+number()
  if(format<9)return fresh
  if(format<11)return fresh+' '+number()
  if(format<13)return old+' '+code()
  if(format===13)return fresh+' '+pick(['Check-in','Follow-up','Walk-through','Sign-off'])
  if(format===14)return old+' '+pick(domain==='places'?['East','West','North','South']:['II','v2','Updates','Records'])
  if(format===15)return pick(domain==='places'?['Main','New','West','East','Central']:['Revised','Updated','New','Final'])+' '+old
  if(format===16)return fresh+' and '+other
  if(format===17)return old+' and '+fresh
  if(format===18)return pick(['Notes on','Guide to','Record of','Plan for'])+' '+fresh
  return fresh+' '+pick(['Checklist','Notes','Schedule','Overview','Log'])
}

export function buildRename(runtime,theme,index,choice,attempt){
  assert(Number.isInteger(choice)&&choice>=0&&choice<20)
  assert.equal(theme.labels.length,8)
  const family='connections86-'+theme.name+'-'+index
  const id=family+'-r'+choice
  const seed=id+'/'+attempt
  // Every theme supplies all 20 label formats. Swap the format and reference
  // pairing between themes so a selected object does not predict a label type.
  const format=(7*choice+index)%20
  const min=choice>=16?4:3
  const max=format===16?6:7
  const {scene,order,pick,r,value,hint}=world(seed,min+rng(seed)(max-min+1))
  const labels=shuffled(theme.labels,r)
  scene.objects.forEach((o,i)=>o.label=labels[i])
  const [a,b,c]=order
  const next=replacement(format,a,labels.slice(scene.objects.length),pick,r,theme.name)
  const normalized=s=>s.toLowerCase().replaceAll('-',' ').trim()
  assert(!scene.objects.some(o=>normalized(o.label)===normalized(next)),'Label collision')

  const history=[]
  let kind,subject=a.label,focus=''
  if(choice<6){
    kind='named node'
  }else if(choice<10){
    kind='selected node'
    focus=a.id
    subject=pick(selections)
  }else if(choice<13){
    kind='position on the board'
    subject=hint(a,(choice+index)%2?'left':'right')
  }else if(choice<16){
    kind='previously inspected node'
    history.push([edit('inspect',[a],[a.label])])
    subject=pick(references)
  }else{
    kind='independent edits and rename'
  }
  const rename=edit('rename',[a],[subject],next)
  const change=(op,o)=>edit(op,[o],[o.label],op==='scale'?pick(['grow','shrink']):value(op,o))
  let edits=[rename]
  if(choice>=16){
    const actions=shuffled(['colour','shape','scale'],r)
    edits.push(change(actions[0],b))
    if(choice>=18)edits.push(change(actions[1],c))
    edits=shuffled(edits,r)
  }
  const trail=verify(runtime,scene,[...history,edits],focus)
  const key=digest([scene,focus,trail.map(t=>t.calls)])
  const guide={setting:theme.setting,kind,
    order:(choice+index+Math.floor(index/20))%2?'new label first':'reference first',
    length:pick(lengths),style:pick(styles)}
  return {id,family,zone:'R',split:'train',key,guide,scene,focus,trail}
}
