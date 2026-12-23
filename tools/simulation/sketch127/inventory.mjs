// Offline checks of every pre-author witness, including failed attempts.
import assert from 'node:assert/strict'
import {semanticKey} from '../paths100/design.mjs'
import {validatePlan} from '../paths100/verify.mjs'
import {fold,campaigns,schedule,stage} from './design.mjs'

export const signature=goals=>semanticKey(JSON.parse(JSON.stringify(goals).toLowerCase()))
const inc=(counts,k)=>counts[k]=(counts[k]??0)+1
const empty=()=>({plans:0,words:{},sizes:{},edges:{},topologies:{},style:{},receiver:{},lower:{},
  aside:{},suffix:{},operations:{},calls:{},cross:{},maxPositions:0})
function add(t,p){
  const {n,topology,voice,style,receiver,lower,aside,suffix}=p.spec
  const turn=p.trail[0]
  t.plans++
  for(const [field,value] of Object.entries({words:voice,sizes:n,topologies:topology,style,
    receiver:p.context.traversal,lower,aside,suffix,edges:p.goals.length-1,calls:turn.calls.length,
    cross:[n,voice,receiver,lower].join('/')}))inc(t[field],value)
  for(const call of turn.calls)inc(t.operations,call.type)
  t.maxPositions=Math.max(t.maxPositions,turn.proof.positions)
}
export function inventory(plans,attempts,roster){
  const families=Object.fromEntries(roster.eligible.map(k=>[k,{fold:fold(k),plans:0}]))
  const familyFolds={},failures={},byWriter={},byFold={},perPacket=[],total=empty()
  const checks=['id','program','arguments','semantic','signature']
  const seen=Object.fromEntries(checks.map(k=>[k,new Set()]))
  const labels=new Set()
  for(const f of Object.values(families))inc(familyFolds,f.fold)
  for(const a of attempts)inc(failures,a.reason)
  assert.equal(plans.length%100,0)
  for(let i=0;i<plans.length/100;i++){
    const rows=plans.slice(i*100,i*100+100),writer=campaigns[i%3]
    assert.equal(new Set(rows.map(p=>p.family)).size,100)
    assert.deepEqual(rows.map(p=>p.spec),schedule(i))
    const one=empty()
    for(const p of rows){
      assert(p.split==='train'&&p.zone===stage&&p.fold===families[p.family].fold)
      assert.equal(p.scene.objects.length,0)
      assert.equal(p.focus,'')
      validatePlan(p)
      for(const k of checks){
        const value=k==='signature'?signature(p.goals):p[k]
        assert(value&&!seen[k].has(value),'Repeated '+k)
        seen[k].add(value)
      }
      const created=p.goals[0].create
      assert.equal(created.length,p.spec.n)
      for(const label of created)labels.add(label.toLowerCase())
      assert.deepEqual(new Set(p.goals.slice(1).flatMap(g=>[g.from,g.to])),new Set(created))
      assert.equal(p.trail[0].calls.length,created.length+p.goals.length-1+Number(!!p.spec.style))
      for(const t of [one,total,byFold[p.fold]??=empty(),byWriter[writer]??=empty()])add(t,p)
      families[p.family].plans++
    }
    assert.equal(Object.keys(one.cross).length,100)
    perPacket.push({packet:i,writer,stats:one})
  }
  const exposures=Object.values(families).map(f=>f.plans)
  const unique=Object.fromEntries(checks.map(k=>[k,seen[k].size]))
  unique.labels=labels.size
  return {families,perPacket,summary:{total,byFold,byWriter,unique,familyFolds,
    exposure:[Math.min(...exposures),Math.max(...exposures)],attempts:attempts.length,failures}}
}
