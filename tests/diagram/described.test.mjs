// A lookup finds nodes by a description that holds no name of theirs. Mechanics only, no policy accuracy.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {wire,str} from '../../wireVMTools/common/wires.mjs'
import {initial,add,nodes} from '../../wireVMTools/diagram/scene.mjs'
import {requestScope} from '../../wireVMTools/diagram/parameters/index.mjs'
import {findParameters} from '../../wireVMTools/diagram/parameters/references.mjs'
import {openModel} from '../../models/common/release.mjs'

const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
const c={...runtime.host,describedLookup:true,setTargets:true,parameterRules:{lookup:true}}
await runtime.lib.close()
let scene=initial([['Kiln','red'],['Glaze','grey'],['Crating','red'],['Rejects','grey'],['Office','blue']])
const id=l=>nodes(scene).find(o=>o.label===l).id
for(const [a,b] of [['Kiln','Glaze'],['Glaze','Crating'],['Glaze','Rejects']])[scene]=add(scene,'edge','',{start:id(a),end:id(b)})
nodes(scene).find(o=>o.label==='Rejects').shape='circle'

// The message as one flat reading: every word hangs from the same nominal; signs stand alone.
function find(message,hint,focus=''){
  const words=message.split(' '),rows=[wire('n','syntax.nominal',...words.map((v,i)=>str(i===words.length-1?'head':'dependent',v)))]
  rows.sourceOrder=words.map((value,i)=>({value,first:i,last:i,wires:['n'],...(/^[,.:]$/.test(value)?{symbol:true}:{})}))
  const context=requestScope([rows]),r=findParameters(c,scene,hint,focus,context)
  return r.status==='found'?r.objects.map(k=>scene.objects.find(o=>o.id===k).label).join(' '):r.status
}
test('by the order in which the nodes stand, one or a number of them',()=>{
  assert.equal(find('colour the last two teal','the last two'),'Rejects Office')
  assert.equal(find('make the first three bigger','the first three'),'Kiln Glaze Crating')
  assert.equal(find('make the second one bigger','the second one'),'Glaze')
  assert.equal(find('the newest one goes','the newest one'),'Office')
  assert.equal(find('shrink the one I just added','the one I'),'Office')
})
// "The last one on the right" was the node furthest to the left, and a hint without the word of order changed the
// first node for the second, both without a word to the visitor (27 December).
test('told by its place: the end of a side, counted from a side, and a hint that leaves out the word of order',()=>{
  assert.equal(find('colour the last one on the right teal','the last one on the right'),'Office')
  assert.equal(find('colour the last two on the left teal','the last two on the left'),'Kiln Glaze')
  assert.equal(find('colour the last one from the right teal','the last one from the right'),'Kiln')
  assert.equal(find('colour the second one from the left teal','one from the left'),'Glaze')
  assert.equal(find('colour the third node from the right teal','node from the right'),'Crating')
  assert.equal(find('colour the one from the left teal','one from the left'),'Kiln')
  // "All the way" is no word for all the nodes.
  assert.notEqual(find('turn the one all the way to the right teal','turn the one all'),'Kiln Glaze Crating Rejects Office')
})
test('by the look: one, or all that have it when the description is in the plural',()=>{
  assert.equal(find('delete the blue one','the blue one'),'Office')
  assert.equal(find('shrink the red ones','the red ones'),'Kiln Crating')
  assert.equal(find('make the circles teal','the circles'),'Rejects')
  assert.notEqual(find('delete the red one','the red one'),'Kiln Crating')
})
test('the rest is what the message does not name; without a name there is no rest',()=>{
  assert.equal(find('Kiln red and the others blue','the others'),'Glaze Crating Rejects Office')
  assert.notEqual(find('Kiln red and the other two blue','the other two'),'Glaze Crating')
  assert.equal(find('make the others blue','the others'),'missing')
})
test('beside a named node, along the arrows',()=>{
  assert.equal(find('the one after Kiln can go','the one after Kiln'),'Glaze')
  assert.equal(find('make what feeds Glaze teal','what feeds Glaze'),'Kiln')
  assert.equal(find('make the one Kiln points to violet','the one'),'Glaze')
  assert.equal(find('the one before Glaze bigger','the one before'),'Kiln')
  assert.equal(find('grow the ones that Glaze points to','the ones'),'Crating Rejects')
  assert.equal(find('Kiln red and the one after it blue','the one after it',id('Kiln')),'Glaze')
  assert.equal(find('copy the two that Glaze points to','the two that'),'Crating Rejects')
  assert.equal(find('copy the two that Glaze points to','the two'),'Crating Rejects')
  assert.notEqual(find('copy the two that Kiln points to','the two'),'Glaze')
})
test('who does something to a named node stands before it, whom it does something to after it, whatever the verb',()=>{
  // Kiln -> Glaze -> Crating, Glaze -> Rejects
  for(const hint of ['the one that comes right before Glaze','whoever hands work to Glaze','whatever sends to Glaze','the node supplying Glaze',
    'what Glaze gets its work from','what Glaze is fed by','the box with an arrow to Glaze','the one that Glaze follows'])
    assert.equal(find('make '+hint+' teal',hint),'Kiln',hint)
  for(const hint of ['the one that comes right after Kiln','whoever gets something from Kiln','the one Kiln hands work to','whatever Kiln wakes',
    'the thing fed by Kiln','where the arrow from Kiln ends','the box that the arrow out of Kiln goes to','whatever follows Kiln','the one linked to Kiln'])
    assert.equal(find('make '+hint+' teal',hint),'Glaze',hint)
  assert.equal(find('grow whatever Glaze wakes','whatever Glaze wakes'),'Crating Rejects')
  assert.equal(find('grow the one that Glaze wakes','the one that Glaze wakes'),'ambiguous')
})
test('a sentence about a node is no description of its neighbour',()=>{
  for(const [message,hint] of [['the blue one needs an arrow to Glaze','the blue one'],['the blue one should feed Glaze','the blue one'],
    ['the blue one goes to Glaze','the blue one']])assert.equal(find(message,hint),'Office',message)
  assert.notEqual(find('whatever needs an arrow to Glaze','whatever needs an arrow to Glaze'),'Kiln')
})
test('after and before follow the order of the nodes only where the drawing has no arrow',()=>{
  assert.equal(find('make the one after Office teal','the one after Office'),'missing')
  const kept=scene
  scene=initial([['Kiln','red'],['Glaze','grey'],['Crating','red']])
  assert.equal(find('make the one after Kiln teal','the one after Kiln'),'Glaze')
  scene=kept
})
test('without an arrow, and all of the kind',()=>{
  assert.equal(find('delete the one with no arrows','the one with no arrows'),'Office')
  assert.equal(find('the one on its own becomes teal','the one on its own'),'Office')
  assert.equal(find('make the cards smaller','the cards'),'Kiln Glaze Crating Rejects Office')
})
test('a name goes first, and a word that is not known leaves the hint to the rest of the lookup',()=>{
  assert.equal(find('make Office bigger','Office'),'Office')
  assert.equal(find('make the summary one bigger','the summary one'),'missing')
})
test('"everything else" and "all the others" are what is left, also where the hint stops at the word for all',()=>{
  const left='Glaze Crating Rejects Office'
  assert.equal(find('colour Kiln red and everything else blue','everything else'),left)
  assert.equal(find('colour Kiln red and everything else blue','everything'),left)
  assert.equal(find('Kiln stays , make all the others small','make all'),left)
  assert.equal(find('make Kiln a star and all other boxes diamonds','all'),left)
  assert.equal(find('make Kiln a star , all of the rest circles','all'),left)
  // Nothing is left out where nothing says so.
  assert.equal(find('make everything bigger','everything'),'Kiln Glaze Crating Rejects Office')
})
test('the word for all is read with the word that says what is meant: lines are never taken for nodes',()=>{
  const arrows=nodes(scene).length,found=(message,hint)=>{
    const words=message.split(' '),rows=[wire('n','syntax.nominal',...words.map((v,i)=>str(i===words.length-1?'head':'dependent',v)))]
    rows.sourceOrder=words.map((value,i)=>({value,first:i,last:i,wires:['n']}))
    const context=requestScope([rows]),r=findParameters(c,scene,hint,'',context)
    return [r.status,new Set(r.objects.map(k=>scene.objects.find(o=>o.id===k).kind)),context.notes.at(-1)?.hint?.query]
  }
  assert.equal(arrows,5)
  for(const message of ['delete all the lines','delete all arrows','remove every arrow','all the arrows go'])
    assert.deepEqual(found(message,message.split(' ').slice(0,2).join(' ')),['found',new Set(['edge']),message.split(' ').slice(0,2).join(' ')],message)
  assert.deepEqual(found('delete all the red lines','delete all').slice(0,2),['missing',new Set()])
  assert.deepEqual(found('delete all the boxes','delete all').slice(0,2),['found',new Set(['node'])])
})
test('an exception of arrows is told by their ends, and "them all" says it whole',()=>{
  const arrows=(message,hint)=>{
    const words=message.split(' '),rows=[wire('n','syntax.nominal',...words.map((v,i)=>str(i===words.length-1?'head':'dependent',v)))]
    rows.sourceOrder=words.map((value,i)=>({value,first:i,last:i,wires:['n']}))
    const label=k=>scene.objects.find(o=>o.id===k).label
    return findParameters(c,scene,hint,'',requestScope([rows])).objects.map(k=>scene.objects.find(o=>o.id===k)).map(o=>o.kind==='edge'?label(o.start)+'>'+label(o.end):o.label).join(' ')
  }
  assert.equal(arrows('remove all the arrows except the one from Kiln to Glaze','remove all'),'Glaze>Crating Glaze>Rejects')
  assert.equal(arrows('delete every arrow except those of Kiln','every arrow'),'Glaze>Crating Glaze>Rejects')
  assert.equal(arrows('remove all arrows but make Kiln blue','all arrows'),'Kiln>Glaze Glaze>Crating Glaze>Rejects')
  assert.equal(arrows('make them all circles','them all'),'Kiln Glaze Crating Rejects Office')
  assert.equal(arrows('all circles go','all circles'),'Rejects')
})
test('the plural of a colour, both of a shape, and the look that a node does not have',()=>{
  // Kiln red, Glaze grey, Crating red, Rejects a grey circle, Office blue
  assert.equal(find('copy the reds','the reds'),'Kiln Crating')
  assert.equal(find('move the two reds up','the two reds'),'Kiln Crating')
  assert.equal(find('move both reds up','both reds'),'Kiln Crating')
  assert.equal(find('move both red ones up','both red ones'),'Kiln Crating')
  assert.notEqual(find('move both blues up','both blues'),'Office')
  for(const said of ["the ones that aren't grey",'the ones that arent grey','the ones that are not grey','whichever ones are not grey'])
    assert.equal(find('move '+said+' up',said.split(' ').slice(0,2).join(' ')),'Kiln Crating Office',said)
  assert.equal(find('move the ones that are not a circle up','the ones'),'Kiln Glaze Crating Office')
  // A negation elsewhere in the sentence is no part of the description.
  assert.equal(find('the blue one goes to Kiln not Glaze','the blue one'),'Office')
})
test('all of them but those of a description',()=>{
  assert.equal(find('move all but the last three up','all'),'Kiln Glaze')
  assert.equal(find('copy everything but the first one please','everything'),'Glaze Crating Rejects Office')
  assert.equal(find('delete everything except the red ones','everything'),'Glaze Rejects Office')
  assert.equal(find('make all nodes teal','all nodes'),'Kiln Glaze Crating Rejects Office')
})
// 26 December, evening: messages derived from a reading of the rules by another model. Each of these gave more nodes than the
// message asks for, all of them or the wrong ones, and a deletion with it took them away.
test('a condition on all of them is read, or nothing is found; never all of them',()=>{
  // Kiln and Crating are red, Office is blue; Office has no arrow.
  assert.equal(find('delete every node that is red','every node'),'Kiln Crating')
  assert.equal(find('everything that is red goes','everything'),'Kiln Crating')
  assert.equal(find("everything that isn't red goes",'everything'),'Glaze Rejects Office')
  assert.equal(find('delete everything with no arrows','everything'),'Office')
  assert.equal(find('delete every red node that feeds Glaze','every red node'),'Kiln')
  assert.notEqual(find("delete every node that doesn't feed Glaze",'every node'),'Kiln')
})
test('one look or the other: those of either',()=>{
  assert.equal(find('shrink the red or blue ones','the red or blue ones'),'Kiln Crating Office')
  assert.equal(find('delete all red and blue nodes','all red and blue nodes'),'Kiln Crating Office')
  assert.equal(find("paint the ones that aren't red or blue green",'the ones'),'Glaze Rejects')
  // The second colour is the change, no part of the look.
  assert.equal(find("make the ones that aren't red blue",'the ones'),'Glaze Rejects Office')
  assert.equal(find('delete all nodes except the red or blue ones','all nodes'),'Glaze Rejects')
})
test('linked to a named node, in the plural: on either side of it',()=>{
  assert.equal(find('make the nodes linked to Glaze teal','the nodes linked to Glaze'),'Kiln Crating Rejects')
})
test('all of them, with a named node taken in or left out, is no description by that node',()=>{
  assert.equal(find('delete all the boxes including Kiln','all the boxes'),'Kiln Glaze Crating Rejects Office')
  assert.notEqual(find('delete every box barring Kiln','every box'),'Kiln')
})
