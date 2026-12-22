// Training-only symbolic programs. Bind to actual observation types during proof.
// No visitor text or runtime decision is taken from these definitions.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'

const repo=fileURLToPath(new URL('../../../',import.meta.url))
export const ledger=join(repo,'tests/lineage/simulation/factsPlans38')
export const data=join(repo,'../sop-llm-dataset/datasets/common/simulation/batches/factsPlans38')
export const read=p=>JSON.parse(readFileSync(p))
export const lines=p=>readFileSync(p,'utf8').trimEnd().split('\n').map(JSON.parse)
export const digest=v=>createHash('sha256').update(typeof v==='string'||Buffer.isBuffer(v)?v:JSON.stringify(v)).digest('hex')
export const hash=p=>digest(readFileSync(p))
export const save=(p,b)=>{
  if(existsSync(p)||process.argv.includes('--check'))assert.deepEqual(readFileSync(p),Buffer.from(b),p)
  else writeFileSync(p,b,{flag:'wx'})
}
export const writeRows=(p,records)=>save(p,records.map(t=>JSON.stringify(t)).join('\n')+'\n')
export const menuPath=join(repo,'tests/lineage/simulation/product38/menu.json')
export const menu=read(menuPath)

const req=(op,args)=>{
  const type='tool.'+op
  const item=menu.operations.find(o=>o.op===type)
  assert(item&&!item.error)
  assert.deepEqual(Object.keys(args),item.slots.map(s=>s.key))
  return {type,args}
}
const user='party.user'
const val=text=>({text})
const subject=i=>({from:i,type:'dialog.subject'})
const address=i=>({from:i,type:'dialog.address'})
const set=(field,v,who=user,act='write')=>req('frame-set',{subject:who,field:'field.'+field,act:'act.'+act,value:val(v)})
const link=(role,kind,parent=user,fresh=false)=>req('frame-link',{parent,relation:'relation.role',role:val(role),kind:(fresh?'fresh.':'kind.')+kind})
const find=v=>req('frame-find',{field:'field.name',value:val(v)})
const resolve=v=>req('dialog-resolve',{mention:val(v)})
const ask=i=>req('dialog-ask',{address:address(i)})
const owner=i=>req('dialog-owner',{subject:subject(i)})
const loc=(field,who=user)=>req('frame-address',{subject:who,field:'field.'+field})
const report=i=>req('dialog-report',{finding:{from:i,type:'dialog.finding'}})
const pending=()=>req('dialog-pending',{source:'user'})
const write=(i,v,act='write')=>req('frame-update',{address:address(i),act:'act.'+act,value:val(v)})
const get=i=>req('frame-get',{address:address(i)})
const lookup=(field,who=user)=>req('frame-lookup',{subject:who,field:'field.'+field})
const confirm=(field,v)=>req('frame-confirm',{subject:user,field:'field.'+field,value:val(v)})
const step=(intent,...calls)=>({intent,calls})
const bank={
  names:'Asha Niko Petra Noah Arlo Mae Jasmin Dante Alina Viktor Fiona Mara Ada Jan Noor Emma Silvia Hadi Farah Ruben Milan Mira David Lucia Rafael Maja Henrik Leo Alma Mario Nico Franz Adael Nora Andres Aria Lina Irene Naomi Aaron Zoe Jonas Kai Clara Julien Soren Mirae Ivan Morgan Denis Jamal Yara Vera Bianca Bruno Kenji Elena Theo Carla Miles Iris Julian Louis Camille Omar Layla Sasha Jordan Matteo Mateo Natalia Simon Ravi Leah Amara Linae Martin Luna Hanna Victor Alex Jamie'.split(' '),
  cities:'Riga Athens Graz Milan Vienna Nice Ghent Lisbon Sofia Oxford Kyoto Dublin Durham Lyon York Bristol Prague Bucharest Krakow Mumbai Berlin Tallinn Cardiff Ottawa Venice Naples Boston Seoul Galway Lagos Porto Paris Rome Turin Leeds Detroit Oslo Lima Sydney Tokyo'.split(' '),
  hobbies:'pottery weaving chess cycling hiking photography baking climbing gardening astronomy drawing fishing kayaking knitting sailing dancing embroidery running birding origami painting'.split(' '),
  work:'teacher surgeon pilot baker designer mechanic chemist architect librarian editor chef gardener carpenter photographer lawyer biologist nurse florist'.split(' '),
  colour:'red blue green yellow silver orange black white violet brown pink gold'.split(' '),
  mood:'calm tired hopeful anxious excited restless nervous proud relieved homesick curious happy'.split(' '),
  activity:'painting cooking studying gardening hiking travelling jogging cycling writing packing'.split(' '),
  likes:'tea jazz opera puzzles snow coffee beaches olives forests cartoons trains'.split(' '),
  goal:'teach explore travel graduate volunteer compete publish perform build learn'.split(' '),
  days:'Monday Tuesday Wednesday Thursday Friday Saturday Sunday'.split(' '),
  places:'London Bristol Dundee Cambridge Durham Liverpool Manchester Cardiff Oxford York Edinburgh'.split(' '),
  cause:'fog rain snow traffic flooding wind hail strikes repairs'.split(' '),
  role:'cousin neighbour teammate colleague classmate roommate friend partner'.split(' '),
  alias:'coach mentor trainer tutor manager adviser supervisor guide'.split(' '),
  pets:'cat dog rabbit hamster parrot puppy kitten horse'.split(' '),
  event:'concert talk workshop race festival meeting ceremony conference'.split(' '),
  types:'bulldog poodle terrier labrador collie husky beagle spaniel'.split(' ')
}
function draw(key,seed){
  const b=bank[key]
  return b[parseInt(digest(seed+'/'+key).slice(0,8),16)%b.length]
}
function world(f,i){
  const seed='factsPlans38-v1/'+f+'/'+i
  const next=(k,j=0)=>draw(k,seed+'/'+j)
  const two=k=>{
    const first=next(k)
    for(let j=1;;j++)if(next(k,j)!==first)return [first,next(k,j)]
  }
  const [name,second]=two('names'),[city,otherCity]=two('cities'),[hobby,otherHobby]=two('hobbies')
  const work=next('work'),mood=next('mood'),goal=next('goal'),activity=next('activity'),likes=next('likes')
  const event=next('event'),day=next('days'),place=next('places'),cause=next('cause')
  const role=bank.role[(i+(f==='relation'?3:0))%8],alias=bank.alias[i]
  const pet=bank.pets[i],colour=next('colour'),age=String(19+parseInt(digest(seed).slice(0,4),16)%50)
  const k=['city','hobby','name','city','hobby','name','hobby','city'][i]
  const [answer,fix]={city:[city,otherCity],hobby:[hobby,otherHobby],name:[name,second]}[k]
  const tracks={
    introduction:[
      step('give the visitor’s own first name',set('name',name)),
      step('tell where the visitor lives',set('city',city)),
      step('recall the visitor’s first name',lookup('name'),report(0)),
      step('check if this is the visitor’s city',confirm('city',city),report(0)),
      step('check a different city without moving or correcting',confirm('city',otherCity),report(0))],
    correction:[
      step('give the visitor’s own hobby',set('hobby',hobby)),
      step('repeat precisely the same hobby as a statement',set('hobby',hobby)),
      step('state a different hobby without explicitly correcting the earlier one',set('hobby',otherHobby)),
      step('answer yes to the pending question and explicitly correct the hobby',set('hobby',otherHobby,user,'correct')),
      step('recall the corrected hobby',lookup('hobby'),report(0))],
    question:[
      step('invite a question specifically about the visitor’s '+k,loc(k),ask(0)),
      step('answer the last question, keep it very short',pending(),write(0,answer)),
      step('check what the assistant has recorded for that '+k,loc(k),get(0),report(1)),
      step('explicitly correct the previously recorded '+k,loc(k),write(0,fix,'correct')),
      step('ask which '+k+' is now on record',lookup(k),report(0))],
    relation:[
      step('introduce a person by relationship, name and job',link(role,'person'),set('name',name,subject(0)),set('work',work,subject(0))),
      step('ask for that person’s job by name',find(name),lookup('work',subject(0)),report(1)),
      step('refer back with a possessive pronoun, ask for their job again',resolve('their'),lookup('work',subject(0)),report(1)),
      step('the same named person also has a second role in the visitor’s life',find(name),req('identity-also',{subject:subject(0),parent:user,role:val(alias)})),
      step('ask the name of the person holding the second role, without naming them',link(alias,'person'),lookup('name',subject(0)),report(1))],
    choice:[
      step('introduce a person by relationship, name and home city',link(role,'person'),set('name',name,subject(0)),set('city',city,subject(0))),
      step('introduce ANOTHER person with the same role, give their name and city',link(role,'person',user,true),set('name',second,subject(0)),set('city',otherCity,subject(0))),
      step('ask where a person with this role lives, omit their name so it is ambiguous',link(role,'person'),lookup('city',subject(0)),report(1)),
      step('clarify which person by giving the requested name only',req('dialog-pick',{choice:val(i%2?name:second)}),get(0),report(1)),
      step('ask for the home city by that role again, still leaving the name ambiguous',link(role,'person'),lookup('city',subject(0)),report(1)),
      step('clarify by explicitly excluding the named person, leave the other name unsaid',req('identity-except',{choice:val(i%2?name:second)}))],
    animal:[
      step('give a pet’s species and name',link(pet,'animal'),set('name',name,subject(0))),
      step('use a pronoun to state the pet’s colour',resolve('it'),set('colour',colour,subject(0))),
      step('ask who owns this named pet',find(name),owner(0),report(1)),
      step('correct the record by denying this colour, giving no replacement',find(name),set('colour',colour,subject(0),'deny')),
      step('ask what colour is recorded for the pet by name',find(name),lookup('colour',subject(0)),report(1))],
    calendar:[
      step('share a named event and the weekday it takes place',link(event,'event'),set('name',name,subject(0)),set('time',day,subject(0))),
      step('give the city where the named event is taking place and the name of a companion attending it',find(name),set('place',place,subject(0)),set('companion',second,subject(0))),
      step('state the cause of a delay to that named event',find(name),set('cause',cause,subject(0))),
      step('ask the weekday of that named event',find(name),lookup('time',subject(0)),report(1)),
      step('ask where the event is using a pronoun',resolve('it'),lookup('place',subject(0)),report(1))],
    everyday:[
      step('give the visitor’s own age and job',set('age',age),set('work',work)),
      step('describe the visitor’s current mood',set('feeling',mood)),
      step('give the visitor’s main aspiration, use an infinitive',set('goal',goal)),
      step('state what the visitor is doing now and one thing they like',set('activity',activity),set('likes',likes)),
      step('ask what the visitor said they were doing',lookup('activity'),report(0))],
    nested:[
      step('introduce someone by name and relationship',link(role,'person'),set('name',name,subject(0))),
      step('introduce that named person’s dog by name and breed',find(name),link('dog','animal',subject(0)),set('name',second,subject(1)),set('type',bank.types[i],subject(1))),
      step('ask who owns this named dog',find(second),owner(0),report(1)),
      step('ask the assistant to ask a question about the colour of that named dog',find(second),loc('colour',subject(0)),ask(1)),
      step('reply briefly to the last question with the colour',pending(),write(0,colour))]
  }
  return {id:f+'-'+i,plan:f,parent:f+'-'+i,split:f==='nested'?'development':'train',variant:i,turns:tracks[f]}
}

export const families=['introduction','correction','question','relation','choice','animal','calendar','everyday','nested']
export const scenes=families.flatMap(f=>Array.from({length:8},(_,i)=>world(f,i)))
export const probes=[
  {name:'inverse',calls:[req('frame-inverse',{field:'field.city',value:val('Lisbon')})]},
  {name:'related-out',calls:[req('frame-related',{subject:user,relation:'relation.role',direction:'direction.out'})]},
  {name:'related-in',calls:[req('frame-related',{subject:user,relation:'relation.role',direction:'direction.in'})]},
  {name:'reply',calls:[{type:'tool.dialog-reply',args:{choice:'speech.ack',source:'user'}}]}]
if(process.argv[1]===fileURLToPath(import.meta.url)){
  mkdirSync(data,{recursive:true})
  mkdirSync(ledger,{recursive:true})
  writeRows(join(data,'plans.jsonl'),scenes)
  writeRows(join(data,'probes.jsonl'),probes)
  console.log('typed plans',scenes.length,scenes.reduce((n,r)=>n+r.turns.length,0))
}
