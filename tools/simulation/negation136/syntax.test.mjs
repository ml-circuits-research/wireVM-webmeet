import assert from 'node:assert/strict'
import test from 'node:test'
import {wire,atom,str,ref} from '../../../wireVMTools/common/wires.mjs'
import {marks,ownership,scope,planned} from './syntax.mjs'
import {inspectPart,visibleChange} from './events.mjs'

const neg=(s='X')=>str('negation',s)
const form=f=>atom('form',f)
const verb=str('verb','P')
const clause=(id,...slots)=>wire(id,'syntax.clause',...slots)
const noun=id=>wire(id,'syntax.nominal',str('head',id))
const relation=(id,a,b,...extra)=>wire(id,'syntax.relation',ref('from',a),ref('to',b),...extra)
const roles=[{ids:['a']},{ids:['b']}]
const token=(id,value)=>({wires:[id],value})
const source=[token('c','X'),token('a','A'),token('b','B')]
const fixture=(f='imperative',...extra)=>[noun('a'),noun('b'),
  clause('c',form(f),verb,...extra,ref('subject','a')),relation('r','c','b')]
const read=(rows,order=source,anchors=roles)=>scope(ownership(rows),marks(rows,order),anchors)

test('an unmarked predicate is never negated from surface tokens',()=>{
  const rows=fixture('imperative',str('modifier','X'))
  assert.equal(read(rows).kind,'noLocalMark')
  assert.equal(marks(rows,source).clauses.length,0)
})

test('a repeated or missing coordinate cannot establish a unique mark',()=>{
  const rows=fixture('imperative',neg())
  assert(read(rows).isolatedImperative)
  assert.equal(read(rows,[]).kind,'ambiguousMark')
  assert.equal(read(rows,[...source,token('c','X')]).kind,'ambiguousMark')
  assert.equal(read(fixture('imperative',neg(),neg())).kind,'ambiguousMark')
})

test('polarity on a relation cannot negate its parent clause',()=>{
  const rows=fixture()
  rows[3]=relation('r','c','b',neg())
  assert.equal(read(rows,[token('r','X')]).kind,'relationOnly')
})

test('finite ownership and isolated imperative are separate observations',()=>{
  const rows=fixture('declarative',neg())
  assert.equal(read(rows).kind,'sameFiniteClause')
  assert(!read(rows).isolatedImperative)
  assert.equal(read(fixture('nonfinite',neg())).kind,'fragmentOrNonfinite')
  assert.equal(read(fixture('fragment',neg(),ref('ellipsis','c'))).kind,'ambiguousMark')
})

test('a disconnected introductory remark and a coordinated negative differ',()=>{
  const rows=[...fixture(),clause('d',form('declarative'),verb,neg())]
  const order=[token('d','X')]
  assert.equal(read(rows,order).kind,'otherDisconnectedClause')
  rows.push(wire('j','syntax.coordination',ref('conjunct','c'),ref('conjunct','d')))
  assert.equal(read(rows,order).kind,'otherLinkedClause')
})

test('cross-clause roles and role ambiguity can never pass',()=>{
  const rows=[noun('a'),noun('b'),clause('c',form('imperative'),verb,neg(),ref('subject','a')),
    clause('d',form('declarative'),verb,ref('subject','b')),relation('r','c','d')]
  assert.equal(read(rows).kind,'mixedOwners')
  rows.push(relation('s','c','b'))
  assert.equal(read(rows).kind,'unclear')
  const ambiguous=fixture('imperative',neg())
  ambiguous[3]=relation('r','c','b',atom('attachment','ambiguous'))
  assert.equal(read(ambiguous).kind,'unclear')
})

test('pre-recorded anchor positions require unique alignment',()=>{
  const rows=fixture('imperative',neg())
  const anchors=[1,2].map(i=>({role:String(i),matches:[{start:i,end:i}]}))
  const bind=()=>planned(ownership(rows),marks(rows,source),source,anchors)
  assert.equal(bind().kind,'sameFiniteClause')
  anchors[0].matches.push({start:1,end:1})
  assert.equal(bind().kind,'unclear')
})

function attempt({weak=false,repeat=false,one=false}={}){
  const rows=fixture('imperative',neg())
  const ctx={graph:ownership(rows),marked:marks(rows,source),size:source.length,
    fromPointer:k=>k==='first'?['a']:k==='second'?['b']:[],fromPositions:()=>[]}
  const find={type:'tool.draw-find',args:{query:'first'}}
  const change={type:'tool.draw-set',args:{target:'obj2',value:'second'}}
  const calls=[...one?[]:repeat?[find,find]:[find],change]
  const receipts=calls.map((call,i)=>call.type===find.type?
    {position:i+1,type:find.type,rows:[],matches:['obj2'],status:'found',resolution:{overrode:weak}}:
    {position:i+1,type:change.type,status:'changed',rows:['v']})
  const step={calls,receipts,observations:[wire('v','draw.view',ref('object','obj2'))]}
  return inspectPart(ctx,step,0,false)[0]
}

test('same-circuit lookup, both roles and actual edit target are required',()=>{
  const event=attempt()
  assert(event.strict)
  assert.equal(event.target,'obj2')
  for(const params of [{weak:true},{repeat:true},{one:true}])assert.equal(attempt(params).kind,'unclear')
})

test('visible change checks the affected ID, persistence and rollback',()=>{
  const event=attempt()
  const before={objects:[{id:'obj2',kind:'node',size:'medium'}]}
  const after={objects:[{id:'obj2',kind:'node',size:'large'}]}
  assert(visibleChange(before,after,event))
  assert(!visibleChange(before,before,event))
  assert(!visibleChange(before,after,{...event,target:'obj3'}))
  assert(!visibleChange(before,after,{...event,active:false}))
})
