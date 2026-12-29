// The two switched rules: whole names, and an arrow the text states. Mechanics only, no policy accuracy.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {wire,str,ref} from '../../wireVMTools/common/wires.mjs'
import {initial} from '../../wireVMTools/diagram/scene.mjs'
import {requestScope,parameters} from '../../wireVMTools/diagram/parameters/index.mjs'
const c={ink:{red:1},cat:{style:{}},book:{shape:{circle:1},scale:{small:1}},parameterRules:{arrow:true,name:'whole',pairs:true}}
// Words in one array form one nominal; '>' is an arrow symbol and '.' ends the sentence.
function read(...chunks){
  const sentences=[[]];let order=[],n=0
  const end=()=>{sentences.at(-1).sourceOrder=order;order=[]}
  for(const chunk of chunks){
    if(chunk==='.'){end();sentences.push([]);continue}
    const id='x'+n++,symbol=chunk==='>',atoms=symbol?['->']:[chunk].flat()
    sentences.at(-1).push(wire(id,'syntax.nominal',...atoms.map((v,j)=>str(j===atoms.length-1?'head':'dependent',v))))
    for(const value of atoms)order.push({value,first:order.length,last:order.length,wires:[id],symbol})
  }
  end()
  return requestScope(sentences)
}
const name=(ctx,hint,scene=initial([]))=>parameters(c,scene,'node',{name:hint},ctx).name
test('a name is completed from its other mentions and its nominal',()=>{
  assert.equal(name(read(['Crew','Tender'],'.',['Crew','Tender'],'.','Quay'),'Tender'),'Crew Tender')
  assert.equal(name(read(['Mess','Hall']),'Hall'),'Mess Hall')
  // In lower case the nominal does not say where a name ends: "motor channels into spin test".
  assert.equal(name(read(['motor','channels']),'motor'),'motor')
  assert.equal(name(read(['box','Orchard']),'box Orchard'),'Orchard')
  assert.equal(name(read(['Print','Shop']),'Print Shop'),'Print Shop')
})
test('a name the policy chose whole keeps its letter, its number and its last word',()=>{
  assert.equal(name(read('Depot','to',['Store','A'],'and',['Store','B']),'Store A'),'Store A')
  assert.equal(name(read('Client','to',['Server','One'],'and',['Server','Two']),'Server Two'),'Server Two')
  assert.equal(name(read('add',['Stage','left'],'and','Trapdoor'),'Stage left'),'Stage left')
  assert.equal(name(read('put','Quarry','at','Orchard'),'Quarry'),'Quarry')
  // A small word before the name is still no part of it.
  assert.equal(name(read('add',['the','Kiln']),'the Kiln'),'Kiln')
})
test('the word for the nodes before the first name of a list is no part of it',()=>{
  // One word of the reading: "Make nodes Alder, Birch, Cedar and Damson."
  assert.equal(name(read('Make',['nodes Alder'],['Birch'],['Cedar']),'nodes Alder'),'Alder')
  assert.equal(name(read('Make',['node Alder'],['Birch']),'node Alder'),'Alder')
  assert.equal(name(read('Make',['Nodes Alder']),'Nodes Alder'),'Nodes Alder')
  assert.equal(name(read('Make',['night Alder']),'night Alder'),'night Alder')
})
test('a name does not take in the label of another node or the word for a node',()=>{
  // The reader gives one nominal to the old label and the new name of a rename.
  const scene=initial([['White Shell','red'],['Quay','red']])
  const renamed=parameters(c,scene,'rename',{target:'obj1',name:'Rain Rail'},read('call',['White','Shell','Rain','Rail'])).name
  assert.equal(renamed,'Rain Rail')
  // A piece of a label of the drawing is still completed to that label.
  assert.equal(name(read(['White','Shell']),'Shell',scene),'White Shell')
  assert.equal(name(read('add','a',['tallwing','node']),'tallwing'),'tallwing')
  // A nominal that also holds another label says nothing about this name, not even about its nearer words.
  const fed=initial([['Breakfast Nook 95','red']])
  assert.equal(name(read(['Breakfast','Nook','95','feeding','path'],'to','erwood'),'path to erwood',fed),'path to erwood')
})
test('an arrow moves one end to a stated pair and never leaves both selected ends',()=>{
  const scene=initial([['Ferry','red'],['Quarry','red'],['Choir','red'],['Pilot','red']])
  const ctx=()=>read('Ferry','>','Quarry','.','Pilot','>','Choir')
  assert.deepEqual(parameters(c,scene,'arrow',{from:'obj4',to:'obj1'},ctx()),{from:'obj4',to:'obj3'})
  assert.deepEqual(parameters(c,scene,'arrow',{from:'obj1',to:'obj2'},ctx()),{from:'obj1',to:'obj2'})
  const off={...c,parameterRules:{arrow:true,name:true}}
  assert.deepEqual(parameters(off,scene,'arrow',{from:'obj4',to:'obj1'},ctx()),{from:'obj4',to:'obj1'})
})

// A reading with a clause: the subject, the verb and a list of objects.
function clause(verb,subject,...objects){
  const rows=[wire('x0','syntax.nominal',str('head',subject)),
    wire('x1','syntax.clause',str('form','declarative'),str('verb',verb),ref('subject','x0'),ref('complement','x9')),
    ...objects.map((name,i)=>wire('o'+i,'syntax.nominal',str('head',name))),
    wire('x9','syntax.coordination',str('conjunction','and'),...objects.map((_,i)=>ref('conjunct','o'+i)))]
  const order=[[subject,'x0'],[verb,'x1'],...objects.flatMap((name,i)=>i===objects.length-1?[['and','x9'],[name,'o'+i]]:[[name,'o'+i]])]
  rows.sourceOrder=order.map(([value,id],i)=>({value,first:i,last:i,wires:[id],symbol:false}))
  return requestScope([rows])
}
test('one subject and a list of objects: an arrow between two objects is moved to the subject',()=>{
  const scene=initial([['Table','red'],['Estimates','red'],['Series','red'],['Chair','red']])
  const ctx=verb=>clause(verb,'Table','Estimates','Series','Chair')
  // The policy chains the list. The text states an arrow from the subject to each object.
  assert.deepEqual(parameters(c,scene,'arrow',{from:'obj1',to:'obj2'},ctx('invites')),{from:'obj1',to:'obj2'})
  assert.deepEqual(parameters(c,scene,'arrow',{from:'obj2',to:'obj3'},ctx('invites')),{from:'obj1',to:'obj3'})
  assert.deepEqual(parameters(c,scene,'arrow',{from:'obj3',to:'obj4'},ctx('invites')),{from:'obj1',to:'obj4'})
  // A verb that the book reads the other way keeps its direction.
  assert.deepEqual(parameters(c,scene,'arrow',{from:'obj2',to:'obj3'},ctx('requires')),{from:'obj2',to:'obj1'})
  // One object only: nothing is stated about a list and the hint stays.
  const one=clause('invites','Table','Estimates')
  assert.deepEqual(parameters(c,scene,'arrow',{from:'obj3',to:'obj2'},one),{from:'obj3',to:'obj2'})
})

test('a name of several words stands as the policy chose it',()=>{
  // Also where the reader takes its last word for a verb: the policy was offered "Cat" alone too.
  const rows=[wire('x0','syntax.nominal',str('head','Cat')),
    wire('x1','syntax.clause',str('form','declarative'),str('verb','points'),ref('subject','x0')),
    wire('x2','syntax.relation',str('marker','to'),ref('from','x1'),ref('to','x3')),wire('x3','syntax.nominal',str('head','Mouse'))]
  rows.sourceOrder=[['Cat','x0'],['points','x1'],['to','x2'],['Mouse','x3']].map(([value,id],i)=>({value,first:i,last:i,wires:[id],symbol:false}))
  assert.equal(parameters(c,initial([]),'node',{name:'Cat points'},requestScope([rows])).name,'Cat points')
  // A capitalised word keeps its place in a name even where the reader takes it for a verb.
  rows[1]=wire('x1','syntax.clause',str('form','declarative'),str('verb','Points'),ref('subject','x0'))
  rows.sourceOrder[1].value='Points'
  assert.equal(parameters(c,initial([]),'node',{name:'Cat Points'},requestScope([rows])).name,'Cat Points')
  // A word of connection inside a name stays: only the role the reader gives ends a name.
  assert.equal(name(read('add',['Contract','after','Service'],'please'),'Contract after Service'),'Contract after Service')
  assert.equal(name(read('add',['Sales','leads'],'and','Marketing'),'Sales leads'),'Sales leads')
  // What is written on an arrow is no name: "on failure", "next week".
  assert.equal(name(read('draw',['a','Production','box']),'Production box'),'Production box')
  assert.equal(name(read('say',['on','failure']),'on failure'),'on failure')
  assert.equal(name(read('rename','it',['Royal','box']),'Royal box'),'Royal box')
  assert.equal(name(read('a',['letter','box']),'letter box'),'letter box')
  assert.equal(name(read('call','it',['North','arrow']),'North arrow'),'North arrow')
})

test('a new node is refused when no word of its hint is written as a name',()=>{
  const refused=(ctx,hint)=>assert.throws(()=>parameters(c,initial([]),'node',{name:hint},ctx),/not written as a name/)
  // A verb, a small word of the grammar, a word the drawing uses for its own things.
  const rows=[wire('x0','syntax.nominal',str('head','Loft')),
    wire('x1','syntax.clause',str('form','declarative'),str('verb','supplies'),ref('subject','x0'),ref('complement','x2')),
    wire('x2','syntax.nominal',str('head','Trapdoor'))]
  rows.sourceOrder=[['Loft','x0'],['supplies','x1'],['Trapdoor','x2']].map(([value,id],i)=>({value,first:i,last:i,wires:[id],symbol:false}))
  refused(requestScope([rows]),'supplies')
  refused(read('put','it','there'),'there')
  // A verb without a subject may be a name that the reader took for an order: "cart, then checkout".
  const list=[wire('y0','syntax.nominal',str('head','cart')),wire('y1','syntax.clause',str('form','imperative'),str('verb','checkout'))]
  list.sourceOrder=[['cart','y0'],['checkout','y1']].map(([value,id],i)=>({value,first:i,last:i,wires:[id],symbol:false}))
  assert.equal(parameters(c,initial([]),'node',{name:'checkout'},requestScope([list])).name,'checkout')
  refused(read('two','circles','and','squares'),'circles')
  // A capitalised word inside the sentence, a quoted word and a word after "called" are names.
  assert.equal(name(read('add','Circles','and','Clubs'),'Circles'),'Circles')
  assert.equal(name(read('a','node','called','red'),'red'),'red')
  assert.equal(name(read('add','mill'),'mill'),'mill')
  // The singular of a shape names a node, as in "add a circle"; a capitalised word that opens a sentence too.
  assert.equal(name(read('add','a','circle'),'circle'),'circle')
  assert.equal(name(read('Chiller','next'),'Chiller'),'Chiller')
})
test('a node is not deleted where its sentence removes an arrow or says that the node stays',()=>{
  const d={...c,parameterRules:{...c.parameterRules,delete:true}}
  const scene=initial([['Login','red'],['Admin Panel','red'],['Manager','red']])
  const clause=(id,verb,...slots)=>wire(id,'syntax.clause',str('verb',verb),...slots)
  const nominal=(id,...words)=>wire(id,'syntax.nominal',...words.map((v,j)=>str(j===words.length-1?'head':'dependent',v)))
  function scope(rows,...order){
    rows.sourceOrder=order.map(([value,id],i)=>({value,first:i,last:i,wires:[id]}))
    return requestScope([rows])
  }
  const remove=(ctx,target)=>parameters(d,scene,'delete',{target},ctx)
  // "Delete the arrow from Login to Admin Panel": what the verb acts on is an arrow.
  const arrowGone=()=>scope([clause('c','Delete',ref('complement','a')),nominal('a','the','arrow'),
    wire('r','syntax.relation',str('marker','from'),ref('from','a'),ref('to','n')),nominal('n','Login'),
    wire('s','syntax.relation',str('marker','to'),ref('from','a'),ref('to','m')),nominal('m','Admin','Panel')],
    ['Delete','c'],['the','a'],['arrow','a'],['from','r'],['Login','n'],['to','s'],['Admin','m'],['Panel','m'])
  assert.throws(()=>remove(arrowGone(),'obj1'),/remove an arrow/)
  assert.throws(()=>remove(arrowGone(),'obj2'),/remove an arrow/)
  // After that refusal no arrow is drawn between the two ends in the same part of the message, either way.
  const part=arrowGone()
  assert.throws(()=>remove(part,'obj1'),/remove an arrow/)
  assert.throws(()=>parameters(d,scene,'arrow',{from:'obj1',to:'obj2'},part),/No arrow was drawn/)
  assert.throws(()=>parameters(d,scene,'arrow',{from:'obj2',to:'obj1'},part),/No arrow was drawn/)
  // The same arrow where no deletion was refused goes through: the tool does not read removal by itself.
  assert.equal(parameters(d,scene,'arrow',{from:'obj1',to:'obj2'},arrowGone()).to,'obj2')
  // "Unlink Login and Manager".
  const unlinked=scope([clause('c','Unlink',ref('complement','k')),wire('k','syntax.coordination',str('conjunction','and'),ref('member','n'),ref('member','m')),
    nominal('n','Login'),nominal('m','Manager')],['Unlink','c'],['Login','n'],['and','k'],['Manager','m'])
  assert.throws(()=>remove(unlinked,'obj3'),/remove a connection/)
  // "Manager stays as is": the node is the subject of a verb of staying. Denied, it may go.
  const stays=(...more)=>scope([clause('c','stays',ref('subject','m'),...more),nominal('m','Manager')],['Manager','m'],['stays','c'],...more.map(()=>['not','c']))
  assert.throws(()=>remove(stays(),'obj3'),/stays/)
  assert.deepEqual(remove(stays(str('negation','not')),'obj3'),{target:'obj3'})
  // "Remove Manager? It stays.": the subject points back and Manager is the only node named.
  const back=subject=>{
    const first=[clause('c','Remove',ref('complement','m')),nominal('m','Manager')]
    first.sourceOrder=[['Remove','c'],['Manager','m']].map(([value,id],i)=>({value,first:i,last:i,wires:[id]}))
    const second=[clause('d','stays',...subject?[ref('subject','i')]:[]),...subject?[nominal('i',subject)]:[]]
    second.sourceOrder=[...subject?[[subject,'i']]:[],['stays','d']].map(([value,id],i)=>({value,first:i,last:i,wires:[id]}))
    return requestScope([first,second])
  }
  assert.throws(()=>remove(back('It'),'obj3'),/stays/)
  assert.throws(()=>remove(back(),'obj3'),/stays/)
  // "Remove Manager. Everything stays.": another subject says nothing about Manager.
  assert.deepEqual(remove(back('Everything'),'obj3'),{target:'obj3'})
  // "Delete Manager, it keeps crashing": a verb of keeping says nothing of its subject. "Keep it." does of its object.
  const keeps=role=>{
    const first=[clause('c','Delete',ref('complement','m')),nominal('m','Manager')]
    first.sourceOrder=[['Delete','c'],['Manager','m']].map(([value,id],i)=>({value,first:i,last:i,wires:[id]}))
    const second=[clause('d','keeps',ref(role,'i')),nominal('i','it')]
    second.sourceOrder=[['it','i'],['keeps','d']].map(([value,id],i)=>({value,first:i,last:i,wires:[id]}))
    return requestScope([first,second])
  }
  assert.deepEqual(remove(keeps('subject'),'obj3'),{target:'obj3'})
  assert.throws(()=>remove(keeps('complement'),'obj3'),/stays/)
  // "They wanted Manager gone, but it stays. Colour Login.": the word points back at the node named last before it.
  const two=()=>{
    const first=[clause('c','wanted',ref('complement','m')),nominal('m','Manager'),clause('d','stays',ref('subject','i')),nominal('i','it')]
    first.sourceOrder=[['wanted','c'],['Manager','m'],['gone','c'],['it','i'],['stays','d']].map(([value,id],i)=>({value,first:i,last:i,wires:[id]}))
    const second=[clause('e','Colour',ref('complement','n')),nominal('n','Login')]
    second.sourceOrder=[['Colour','e'],['Login','n']].map(([value,id],i)=>({value,first:i,last:i,wires:[id]}))
    return requestScope([first,second])
  }
  assert.throws(()=>remove(two(),'obj3'),/stays/)
  // Sentence 1 ("Colour Login.") carries no removal cue; "gone" in sentence 0 belongs to Manager, not Login.
  assert.throws(()=>remove(two(),'obj1'),/Nothing in the message asks to delete/)
  // A deletion worded in its own way goes through, and so does one that names an arrow after the node.
  const plain=scope([clause('c','Scrap',ref('complement','n')),nominal('n','Login'),
    wire('r','syntax.relation',str('marker','with'),ref('from','n'),ref('to','a')),nominal('a','its','arrows')],
    ['Scrap','c'],['Login','n'],['with','r'],['its','a'],['arrows','a'])
  assert.deepEqual(remove(plain,'obj1'),{target:'obj1'})
  // Without the rule the tool does as it is told.
  assert.deepEqual(parameters(c,scene,'delete',{target:'obj1'},arrowGone()),{target:'obj1'})
})
test('a rename is refused when its new name is not written as one',()=>{
  const scene=initial([['Exit','red'],['Mirror','red'],['Quay','red']])
  const rename=(ctx,target,hint)=>parameters(c,scene,'rename',{target,name:hint},ctx)
  // "make Mirror circles", "turn Exit into the next smaller size".
  assert.throws(()=>rename(read('make','Mirror','circles'),'obj2','circles'),/nothing was renamed/)
  assert.throws(()=>rename(read('turn','Exit','into',['the','next','smaller','size']),'obj1','next smaller size'),/nothing was renamed/)
  // A capital inside the sentence and a word after "to" are names.
  assert.equal(rename(read('rename','Exit','to','Bigger'),'obj1','Bigger').name,'Bigger')
  assert.equal(rename(read('rename','Exit','to','step'),'obj1','step').name,'step')
  // After a form of "to be" the role the reader gives says nothing: "Quay is now cementing". A word of the editor is still none.
  const is=(...name)=>{
    const rows=[wire('q','syntax.nominal',str('head','Quay')),wire('c','syntax.clause',str('auxiliary','is'),str('modifier','now'),str('verb',name[0]),ref('subject','q'))]
    rows.sourceOrder=[['Quay','q'],['is','c'],['now','c'],[name[0],'c']].map(([value,id],i)=>({value,first:i,last:i,wires:[id]}))
    return requestScope([rows])
  }
  assert.equal(rename(is('cementing'),'obj3','cementing').name,'cementing')
  assert.throws(()=>rename(is('circles'),'obj3','circles'),/nothing was renamed/)
})

test('Opus #10 §2d: first name of a repeated capitalised multi-word pair keeps its first word',()=>{
  const pairs=[
    [['Small','Island'],['Great','Island'],'Island','Small Island'],
    [['East','Lake'],['West','Lake'],'Lake','East Lake'],
    [['Upper','City'],['Lower','City'],'City','Upper City'],
    [['Little','River'],['Big','River'],'River','Little River'],
  ]
  for(const [first,second,tailHint,expectedFirst] of pairs){
    const ctx=read('Add',first,'and',second,'.','Connect',first,'to',second)
    assert.equal(name(ctx,tailHint),expectedFirst,`${expectedFirst} vs ${second.join(' ')}`)
    // Once the first node is on the board, a second unconsumed tail hint resolves to the second name.
    const withFirst=initial([[expectedFirst,'red']])
    assert.equal(name(read('Add',first,'and',second,'.','Connect',first,'to',second),tailHint,withFirst),second.join(' '))
  }
})
