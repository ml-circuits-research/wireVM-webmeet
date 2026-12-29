// What a message puts out of reach, read from its clauses: negated, excepted, kept.
import test from 'node:test'
import assert from 'node:assert/strict'
import {outOfReach,nameOutOfReach,pointsBack,spared,keptAlone} from '../../wireVMTools/diagram/parameters/negation.mjs'
import {requestScope,parameters} from '../../wireVMTools/diagram/parameters/index.mjs'
import {untouchedNodes} from '../../wireVMTools/diagram/untouched.mjs'
import {initial} from '../../wireVMTools/diagram/scene.mjs'
import {wire,str,ref,atom} from '../../wireVMTools/common/wires.mjs'

// A reading as the reader gives it: wires in the order of the text, each word of a string slot a part, a marker or a
// word of joining whole.
const w=(id,type,...slots)=>wire(id,'syntax.'+type,...slots.map(([k,v])=>String(v).startsWith('→')?ref(k,String(v).slice(1)):k==='form'?atom(k,v):str(k,v)))
function reading(...sentences){
  return sentences.map(rows=>{
    const order=rows.flatMap(row=>row.slots.filter(s=>s[1]==='str').flatMap(s=>(['marker','conjunction'].includes(s[0])?[s[2]]:String(s[2]).split(' ')).map(v=>[v,row.id])))
    rows.sourceOrder=order.map(([value,k],i)=>({value,first:i,last:i,wires:[k]}))
    return rows
  })
}
const scene=initial([['Parser','red'],['Cache','red'],['Queue','red'],['Store','red']])
const id=label=>scene.objects.find(o=>o.label===label).id
const reach=text=>{const m=outOfReach(requestScope(text),scene);return Object.fromEntries([...m].map(([k,v])=>[scene.objects.find(o=>o.id===k).label,v.how]))}
const c={ink:{red:1},cat:{style:{}},book:{shape:{circle:1},scale:{small:1}},parameterRules:{negation:true}}

const forbid=reading([w('x0','clause',['form','imperative'],['auxiliary','Do'],['negation','not'],['verb','remove'],['complement','→x1']),w('x1','nominal',['head','Parser'])])
const butNot=reading([w('x0','clause',['form','imperative'],['verb','Delete'],['complement','→x1']),w('x1','nominal',['head','Cache']),
  w('x2','coordination',['conjunction','but'],['conjunct','→x0'],['conjunct','→x3']),w('x3','clause',['form','fragment'],['negation','not'],['complement','→x4'],['ellipsis','→x0']),w('x4','nominal',['head','Parser'])])
const except=reading([w('x0','clause',['form','imperative'],['verb','Make'],['modifier','blue'],['complement','→x1']),w('x1','nominal',['dependent','all'],['head','nodes']),
  w('x2','relation',['marker','except'],['from','→x0'],['to','→x3']),w('x3','nominal',['head','Parser'])])
const apart=reading([w('x0','clause',['form','imperative'],['verb','Colour'],['modifier','green'],['complement','→x1']),w('x1','nominal',['head','everything']),
  w('x2','relation',['marker','apart from'],['from','→x0'],['to','→x4']),w('x3','nominal',['head','Cache']),w('x4','coordination',['conjunction','and'],['conjunct','→x3'],['conjunct','→x5']),w('x5','nominal',['head','Queue'])])
const instead=reading([w('x0','clause',['form','imperative'],['verb','Remove'],['complement','→x2']),w('x1','nominal',['head','Cache']),
  w('x2','coordination',['conjunction','instead of'],['conjunct','→x1'],['conjunct','→x3']),w('x3','nominal',['head','Parser'])])
const other=reading([w('x0','clause',['form','imperative'],['verb','Delete'],['modifier','other'],['complement','→x1']),w('x1','nominal',['dependent','every'],['head','node']),
  w('x2','relation',['marker','than'],['from','→x0'],['to','→x3']),w('x3','nominal',['head','Parser'])])
const leave=reading([w('x0','clause',['form','imperative'],['verb','Leave'],['complement','→x1']),w('x1','nominal',['head','Parser']),
  w('x5','coordination',['conjunction','and'],['conjunct','→x0'],['conjunct','→x6']),w('x6','clause',['form','imperative'],['verb','delete'],['complement','→x7']),w('x7','nominal',['head','Cache'])])
const rename=reading([w('x0','clause',['form','imperative'],['auxiliary','Do'],['negation',"n't"],['verb','delete'],['complement','→x1']),w('x1','nominal',['head','Parser']),
  w('x2','clause',['form','imperative'],['verb','rename'],['complement','→x3']),w('x3','nominal',['head','it'])])
const again=reading([w('x0','clause',['form','imperative'],['auxiliary','Do'],['negation','not'],['verb','remove'],['complement','→x1']),w('x1','nominal',['head','Store'])],
  [w('y0','clause',['form','imperative'],['verb','Make'],['modifier','blue'],['complement','→y1']),w('y1','nominal',['head','Store'])])

test('a negated clause, a fragment with "not", an exception, "instead of", "other than" and a verb of leaving put their nodes out of reach',()=>{
  assert.deepEqual(reach(forbid),{Parser:'negated'})
  assert.deepEqual(reach(butNot),{Parser:'excepted'})
  assert.deepEqual(reach(except),{Parser:'excepted'})
  assert.deepEqual(reach(apart),{Cache:'excepted',Queue:'excepted'})
  assert.deepEqual(reach(instead),{Parser:'excepted'})
  assert.deepEqual(reach(other),{Parser:'excepted'})
  assert.deepEqual(reach(leave),{Parser:'kept'})
})
test('a verb of wanting, a form of "be", "why not" and "keep it tiny" put nothing out of reach',()=>{
  // "I do not need Parser, remove it"
  const need=reading([w('x0','clause',['form','declarative'],['auxiliary','do'],['negation','not'],['verb','need'],['subject','→x1'],['complement','→x2']),w('x1','nominal',['head','I']),w('x2','nominal',['head','Parser']),
    w('x3','clause',['form','imperative'],['verb','remove'],['complement','→x4']),w('x4','nominal',['head','it'])])
  // "It's not Parser, it's Lexer"
  const wrong=reading([w('w1','nominal',['head','It']),w('w2','clause',['form','declarative'],['verb',"'s"],['negation','not'],['subject','→w1'],['complement','→w3']),w('w3','nominal',['head','Parser'])])
  // "Well, why not, Cache too"
  const why=reading([w('w3','clause',['form','fragment'],['modifier','why'],['negation','not'],['modifier','too'],['complement','→w4']),w('w4','nominal',['head','Cache'])])
  // "Keep Queue tiny" and "That leaves Store without a purpose"
  const tiny=reading([w('a','clause',['form','imperative'],['verb','Keep'],['modifier','tiny'],['complement','→b']),w('b','nominal',['head','Queue'])],
    [w('c','nominal',['head','That']),w('d','clause',['form','declarative'],['verb','leaves'],['subject','→c'],['complement','→e']),w('e','nominal',['head','Store'])])
  for(const text of [need,wrong,why,tiny])assert.deepEqual(reach(text),{})
})
test('a name of several words with a number is out of reach as a whole',()=>{
  const board=initial([['Silo 3 92','red'],['Bakery','red'],['Leave requests','red']])
  // "Make all nodes blue except Silo 3 92."
  const silo=reading([w('x0','clause',['form','imperative'],['verb','Make'],['modifier','blue'],['complement','→x1']),w('x1','nominal',['dependent','all'],['head','nodes']),
    w('x2','relation',['marker','except'],['from','→x0'],['to','→x3']),w('x3','nominal',['head','Silo']),w('x5','nominal',['head','3']),w('x7','nominal',['head','92']),
    w('x4','relation',['from','→x3'],['to','→x5']),w('x6','relation',['from','→x3'],['to','→x7'])])
  assert.deepEqual([...outOfReach(requestScope(silo),board).keys()],[board.objects[0].id])
  // "Leave requests to absences.": the node is named "Leave requests"; nothing is put out of reach.
  const leaveRequests=reading([w('x0','clause',['form','imperative'],['verb','Leave'],['complement','→x1']),w('x1','nominal',['head','requests']),
    w('x2','relation',['marker','to'],['from','→x0'],['to','→x3']),w('x3','nominal',['head','absences'])])
  assert.equal(outOfReach(requestScope(leaveRequests),board).size,0)
})
test('a node named again outside the negation is in reach',()=>{
  assert.deepEqual(reach(again),{})
})
test('a call that changes a node out of reach is refused in words; the others pass',()=>{
  const call=(text,op,a)=>parameters(c,scene,op,a,requestScope(text))
  assert.throws(()=>call(forbid,'delete',{target:id('Parser')}),/says not to do that to “Parser”/)
  assert.throws(()=>call(except,'set',{target:id('Parser'),property:'colour',value:'blue'}),/leaves “Parser” out/)
  assert.throws(()=>call(leave,'scale',{target:id('Parser'),direction:'grow'}),/leave “Parser” as it is/)
  assert.throws(()=>call(butNot,'delete',{target:id('Parser')}),/leaves “Parser” out/)
  assert.deepEqual(call(butNot,'delete',{target:id('Cache')}).target,id('Cache'))
  assert.deepEqual(call(except,'set',{target:id('Cache'),property:'colour',value:'blue'}).target,id('Cache'))
})
test('a negated verb with a clause that points back rules out the deletion and not the other change',()=>{
  const scope=()=>requestScope(rename)
  assert.equal(pointsBack(scope(),['it','that','this']),true)
  assert.throws(()=>parameters(c,scene,'delete',{target:id('Parser')},scope()),/says not to do that/)
  assert.equal(parameters(c,scene,'scale',{target:id('Parser'),direction:'grow'},scope()).target,id('Parser'))
})
test('a name that the message leaves out is not made a node',()=>{
  const add=reading([w('x0','clause',['form','imperative'],['verb','Add'],['complement','→x1']),w('x1','nominal',['head','Lexer']),
    w('x2','coordination',['conjunction','but'],['conjunct','→x0'],['conjunct','→x3']),w('x3','clause',['form','fragment'],['negation','not'],['complement','→x4'],['ellipsis','→x0']),w('x4','nominal',['head','Linker'])])
  assert.equal(nameOutOfReach(requestScope(add),'Linker').how,'excepted')
  assert.equal(nameOutOfReach(requestScope(add),'Lexer'),undefined)
})
test('the note of what was left does not name a node that the message leaves out',()=>{
  const after={...scene,objects:scene.objects.filter(o=>o.label!=='Cache')}
  assert.deepEqual(untouchedNodes(scene,after,[{type:'tool.draw-delete',args:{target:id('Cache')}}],instead),[])
})

test('beside a layout a node is deleted only where the message holds a sign of removing',()=>{
  const rules={ink:{red:1},cat:{style:{}},book:{shape:{circle:1},scale:{small:1}},parameterRules:{layout:true,delete:true}}
  const hexagon=()=>requestScope(reading([w('x0','clause',['form','imperative'],['verb','Arrange'],['complement','→x1']),w('x1','nominal',['head','everything']),
    w('x2','relation',['marker','as'],['from','→x0'],['to','→x3']),w('x3','nominal',['dependent','a'],['head','hexagon'])]))
  assert.throws(()=>parameters(rules,scene,'delete',{target:id('Queue')},hexagon()),/Nothing in the message asks to delete “Queue”, so it stays/)
  // Looked up by this part of the message it stays too: a lookup is no request to delete.
  const found=hexagon()
  found.lookups=[id('Queue')]
  assert.throws(()=>parameters(rules,scene,'delete',{target:id('Queue')},found),/Nothing in the message asks/)
  // Named beside the layout, or pointed back at, it goes too.
  const named=requestScope(reading([w('x0','clause',['form','imperative'],['verb','Use'],['complement','→x1']),w('x1','nominal',['dependent','a'],['head','grid']),
    w('x2','clause',['form','imperative'],['verb','drop'],['complement','→x3']),w('x3','nominal',['head','Queue'])]))
  assert.doesNotThrow(()=>parameters(rules,scene,'delete',{target:id('Queue')},named))
  const back=requestScope(reading([w('x0','clause',['form','imperative'],['verb','Use'],['complement','→x1']),w('x1','nominal',['dependent','a'],['head','grid']),
    w('x2','clause',['form','imperative'],['verb','remove'],['complement','→x3']),w('x3','nominal',['head','it'])]))
  assert.doesNotThrow(()=>parameters(rules,scene,'delete',{target:id('Queue')},back))
  const plain=requestScope(reading([w('x0','clause',['form','imperative'],['verb','Remove'],['complement','→x1']),w('x1','nominal',['dependent','the'],['dependent','middle'],['head','one'])]))
  assert.doesNotThrow(()=>parameters(rules,scene,'delete',{target:id('Queue')},plain))
})
test('what is left out of all of them: "excluding", "leaving ... out", "all but", "that isn\'t", "without touching"',()=>{
  const order=(...more)=>reading([w('x0','clause',['form','imperative'],['verb','Make'],['modifier','blue'],['complement','→x1']),w('x1','nominal',['dependent','all'],['head','nodes']),...more])
  const beside=(verb,...modifier)=>order(w('x2','clause',['form','nonfinite'],['verb',verb],...modifier.map(v=>['modifier',v]),['complement','→x3']),w('x3','nominal',['head','Parser']))
  assert.deepEqual(reach(beside('excluding')),{Parser:'excepted'})
  assert.deepEqual(reach(beside('leaving','out')),{Parser:'excepted'})
  assert.deepEqual(reach(beside('leaving')),{})
  assert.deepEqual(reach(order(w('x2','coordination',['conjunction','but'],['conjunct','→x1'],['conjunct','→x3']),w('x3','nominal',['head','Parser']))),{Parser:'excepted'})
  assert.deepEqual(reach(order(w('x2','relation',['marker','that'],['from','→x1'],['to','→x3']),w('x3','clause',['form','declarative'],['verb','is'],['negation',"n't"],['complement','→x4']),w('x4','nominal',['head','Parser']))),{Parser:'excepted'})
  assert.deepEqual(reach(order(w('x2','relation',['marker','without'],['from','→x0'],['to','→x3']),w('x3','clause',['form','nonfinite'],['verb','touching'],['complement','→x4']),w('x4','nominal',['head','Parser']))),{Parser:'excepted'})
})
test('a node that is left out may be given another change after the others got theirs, and never theirs',()=>{
  const context=requestScope(except),call=(target,value)=>parameters(c,scene,'set',{target:id(target),property:'colour',value},context)
  assert.throws(()=>call('Parser','gold'),/leaves “Parser” out/)
  call('Cache','blue')
  assert.throws(()=>call('Parser','blue'),/leaves “Parser” out/)
  assert.equal(call('Parser','gold').target,id('Parser'))
  assert.throws(()=>parameters(c,scene,'delete',{target:id('Parser')},context),/leaves “Parser” out/)
})
test('a node left out of all of them stays out where a later sentence names it',()=>{
  const twice=reading([w('x0','clause',['form','imperative'],['verb','Delete'],['complement','→x1']),w('x1','nominal',['dependent','every'],['head','node']),
    w('x2','relation',['marker','except'],['from','→x0'],['to','→x3']),w('x3','nominal',['head','Parser'])],
    [w('y0','clause',['form','imperative'],['verb','Rename'],['complement','→y1']),w('y1','nominal',['head','Parser'])])
  // In reach for the new name, which is asked for; a deletion of it is refused all the same.
  assert.deepEqual(reach(twice),{Parser:'spared'})
  assert.deepEqual([...outOfReach(requestScope(twice),scene,true).keys()],[id('Parser')])
})

// "Delete/v everything , just not Parser . Rename it": /v is a verb, a comma is a boundary before the next word.
const said=text=>({parts:text.split(' . ').flatMap((sentence,s)=>{
  let boundary=false
  return sentence.split(' ').flatMap(word=>{
    if(word===','){boundary=true;return []}
    const [value,verb]=word.split('/'),kind=verb?'verb':'nominal',part={value,key:value.toLowerCase(),sentence:s,segment:s+'.0',boundary,kind,chunk:{key:value.toLowerCase(),kind,under:[]}}
    boundary=false
    return [part]
  })
}).map((part,index)=>({...part,index}))})
const left=text=>spared(said(text),scene).filter(m=>!m.taken).map(m=>scene.objects.find(o=>o.id===m.id).label).sort()
test('a node named apart from all the others, beside a sign of exception, stays out of what is asked of all',()=>{
  for(const text of ['Remove/v all of them , just not Parser','Delete/v everything . Not Parser','Delete/v everything , Parser stays/v',
    'Delete/v all of them , I still need/v Parser','Remove/v them all , leave/v Parser alone','Delete/v everything without Parser',
    'Delete/v all nodes , with the exception of Parser','Apart from Parser , delete/v everything','Delete/v everything , Parser must not be deleted/v',
    'Make/v them all red , just not Parser','Remove/v everything without touching/v Parser','Do not remove/v Parser when you take/v away all the boxes','A circle for every node , with Parser left/v alone','Axe/v them all , just let/v Parser be','Delete/v all of them but Parser . Parser goes/v purple','Remove/v all nodes , leaving/v Parser out','Make/v everything red , leave/v Parser alone','All of them smaller , Parser stays/v as it is','Bin/v every node aside from Parser , Cache is going/v too'])assert.deepEqual(left(text),['Parser'],text)
  assert.deepEqual(left('Delete/v all nodes , just not Cache , Queue or Parser'),['Cache','Parser','Queue'])
  assert.deepEqual(left('Remove/v everything , Cache and Parser stay'),['Cache','Parser'])
})
test('a node named beside no such sign, or taken in by it, is no exception',()=>{
  for(const text of ['Delete/v everything , not only Parser','Delete/v everything , we do not need/v Parser any more','Delete/v everything , Parser too',
    'Remove/v all the arrows and delete/v Parser','Make/v everything blue , do not forget/v the arrow from Parser to Cache','Delete/v Parser . I still need/v Cache',
    'Make/v every node a circle and make/v Parser red','I wanted/v to keep/v Parser , no , drop/v all the nodes , including Parser','Lose/v everything , do not leave/v Parser behind','Why keep/v Parser . Bin/v the whole lot , Parser included','Do not forget/v Parser when you turn/v all the nodes into ellipses','Delete/v all the arrows leaving/v Parser','We looked/v at everything on the left side , Parser and Cache'])assert.deepEqual(left(text),[],text)
})
test('what is left out of a deletion of all is not deleted, and what is left out of a colour may be',()=>{
  const context=text=>({...said(text),chunks:text.split(' . ').map(()=>[]),notes:[],references:[],refusals:[]}),remove=text=>parameters({...c,parameterRules:{negation:true}},scene,'delete',{target:id('Parser')},context(text))
  assert.throws(()=>remove('Delete/v everything , just not Parser'),/Parser/)
  assert.equal(remove('Make/v everything gold , just not Parser . Delete/v Parser').target,id('Parser'))
})
test('what alone is kept tells the others',()=>{
  const others=(text,hint)=>{const context=said(text);return keptAlone(context,scene,context.parts.filter(p=>hint.split(' ').includes(p.value)))?.map(k=>scene.objects.find(o=>o.id===k).label)}
  assert.deepEqual(others('Keep/v only Parser','only Parser'),['Cache','Queue','Store'])
  assert.deepEqual(others('Only Parser and the Cache stay/v','Only Parser'),['Queue','Store'])
  assert.deepEqual(others('Just keep/v Parser , Queue and Store','Just keep'),['Cache'])
  assert.deepEqual(others('Nothing but Parser should remain/v','Nothing but Parser'),['Cache','Queue','Store'])
  assert.equal(others('Make/v only Parser red','only Parser'),undefined)
  assert.equal(others('Keep/v only Parser','Parser'),undefined)
  assert.equal(others('Only the title stays/v','Only the title'),undefined)
})
test('a shared endpoint in a negated "Not from X to Y" sentence stays free when the other endpoint is blocked',()=>{
  const board=initial([['Harbor','red'],['Cache','red'],['Intake','red']])
  const bid=label=>board.objects.find(o=>o.label===label).id
  const req=reading([
    w('a0','clause',['form','imperative'],['verb','Link'],['complement','→a1']),w('a1','nominal',['head','Harbor']),
    w('a2','relation',['marker','to'],['from','→a0'],['to','→a3']),w('a3','nominal',['head','Cache']),
    w('b0','clause',['form','fragment'],['negation','not']),
    w('b1','relation',['marker','from'],['negation','not'],['from','→b0'],['to','→b2']),w('b2','nominal',['head','Harbor']),
    w('b3','relation',['marker','to'],['from','→b0'],['to','→b4']),w('b4','nominal',['head','Intake'])
  ])
  const blocked=outOfReach(requestScope(req),board)
  assert.equal(blocked.has(bid('Harbor')),false,'shared endpoint Harbor must remain free')
  assert.equal(blocked.has(bid('Cache')),false,'Cache must remain free')
  assert.equal(blocked.get(bid('Intake'))?.how,'end','Intake must stay blocked as negated arrow end')

  // Comma boundary before "to Intake" stops negation propagation: "Connect from Cache, not from Harbor, to Intake."
  const paused=reading([
    w('c0','clause',['form','imperative'],['verb','Connect']),
    w('c1','relation',['marker','from'],['from','→c0'],['to','→c2']),w('c2','nominal',['head','Cache']),
    w('c3','relation',['marker','from'],['negation','not'],['from','→c0'],['to','→c4']),w('c4','nominal',['head','Harbor']),
    w('c5','relation',['marker','to'],['from','→c0'],['to','→c6']),w('c6','nominal',['head','Intake'])
  ])
  paused[0].sourceOrder[paused[0].sourceOrder.findIndex(p=>p.value==='to')].boundary=true
  const pausedBlocked=outOfReach(requestScope(paused),board)
  assert.equal(pausedBlocked.get(bid('Harbor'))?.how,'end','Harbor must stay blocked')
  assert.equal(pausedBlocked.has(bid('Cache')),false,'Cache must remain free')
  assert.equal(pausedBlocked.has(bid('Intake')),false,'comma boundary must keep Intake free')

  // Bare paired negated endpoint without "from": "Connect Harbor to Cache, but not Harbor to Intake."
  const bare=reading([
    w('d0','clause',['form','imperative'],['verb','Connect'],['complement','→d1']),w('d1','nominal',['head','Harbor']),
    w('d2','relation',['marker','to'],['from','→d0'],['to','→d3']),w('d3','nominal',['head','Cache']),
    w('d4','coordination',['conjunction','but'],['conjunct','→d0'],['conjunct','→d5']),
    w('d5','clause',['form','fragment'],['negation','not'],['complement','→d6'],['ellipsis','→d0']),
    w('d6','nominal',['head','Harbor']),
    w('d7','relation',['marker','to'],['from','→d5'],['to','→d8']),w('d8','nominal',['head','Intake'])
  ])
  const bareBlocked=outOfReach(requestScope(bare),board)
  assert.equal(bareBlocked.has(bid('Harbor')),false,'shared Harbor must stay free in "but not Harbor to Intake"')
  assert.equal(bareBlocked.has(bid('Cache')),false,'Cache must stay free')
  assert.equal(bareBlocked.get(bid('Intake'))?.how,'end','Intake must be blocked as arrow end')

  // Non-arrow "Delete Cache, but not Harbor." must still mark Harbor as 'excepted'.
  const delExcept=reading([
    w('e0','clause',['form','imperative'],['verb','Delete'],['complement','→e1']),w('e1','nominal',['head','Cache']),
    w('e2','coordination',['conjunction','but'],['conjunct','→e0'],['conjunct','→e3']),
    w('e3','clause',['form','fragment'],['negation','not'],['complement','→e4'],['ellipsis','→e0']),
    w('e4','nominal',['head','Harbor'])
  ])
  const delBlocked=outOfReach(requestScope(delExcept),board)
  assert.equal(delBlocked.get(bid('Harbor'))?.how,'excepted','non-arrow exception must stay excepted')
})
