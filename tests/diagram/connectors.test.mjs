import test from 'node:test'
import assert from 'node:assert/strict'
import {runtime} from '../common/fixture.mjs'
import {render,verifyImage} from '../../wireVMTools/diagram/svg.mjs'
import {start,initial,edit} from '../../wireVMTools/diagram/scene.mjs'
const {host:c}=runtime
import {routesFor,connector,clear,rect} from '../../wireVMTools/diagram/geometry.mjs'
import {dump,restore} from '../../wireVMTools/common/state.mjs'
import {caps} from '../../wireVMTools/diagram/ends.mjs'
const box=(id,x,y,w=156,h=86)=>({id,x,y,extent:[w,h],shape:'rounded',primitive:'box'})
const link=(id,start,end)=>({id,start,end})
test('Short straight lines, centred elbows and distinct ports after movement',()=>{
  const a=box('a',0,0),b=box('b',320,10),e=link('e','a','b')
  assert.deepEqual(connector(e,[a,b]),[[78,5],[242,5]])
  b.y=52
  assert.deepEqual(connector(e,[a,b]),[[78,0],[160,0],[160,52],[242,52]])
  b.y=0
  const both=routesFor([e,link('r','b','a')],[a,b])
  assert.notDeepEqual(both.get('e'),both.get('r').toReversed())
  assert.equal(connector({...e,routing:'straight'},[a,box('b',300,190)]).length,2)
  const tight=connector(e,[a,box('b',165,0)])
  assert.ok(tight.length>=4)
  assert.ok(Math.hypot(tight[0][0]-tight[1][0],tight[0][1]-tight[1][1])>=20)
  const middle=box('c',160,0,100,110)
  for(const routing of ['auto','straight']){
    const path=connector({...e,routing},[a,b,middle])
    assert.ok(path.length>=4)
    for(let i=1;i<path.length;i++)assert.ok(clear(path[i-1],path[i],[rect(middle)]))
  }
})
test('A hundred moving scenes keep each orthogonal segment outside unrelated boxes',()=>{
  let seed=42
  const rand=n=>(seed=seed*16807%2147483647)%n
  for(let m=0;m<100;m++){
    const nodes=Array.from({length:8},(_,i)=>box(i,i%4*215+rand(38),Math.floor(i/4)*145+rand(40),90+rand(70),60+rand(33)))
    const edges=Array.from({length:10},(_,id)=>{const a=rand(8);return link(id,a,(a+1+rand(7))%8)})
    const paths=routesFor(edges,nodes)
    for(const {id,start,end} of edges){
      const path=paths.get(id)
      for(let i=1;i<path.length;i++){
        const p=path[i-1],q=path[i]
        const blocked=nodes.filter(o=>!(i===1&&start===o.id||i===path.length-1&&end===o.id))
        assert.ok(clear(p,q,blocked.map(o=>rect(o))))
        assert.ok(p[0]===q[0]||p[1]===q[1])
        if(i===1||i===path.length-1)assert.ok(Math.hypot(p[0]-q[0],p[1]-q[1])>=18)
      }
    }
  }
})
test('Endpoint controls survive SOP, including all markers, reset and reverse',()=>{
  let s=start(initial([['East','blue'],['West','teal']]))
  function apply(op,args){
    const [scene,focus]=edit(c,s.scene,op,args)
    verifyImage(c,scene,render(c,scene))
    s={...s,scene,focus,current:undefined}
  }
  apply('arrow',{from:'obj1',to:'obj2'})
  const edge=()=>s.scene.objects.find(o=>o.kind==='edge')
  const change=fields=>{
    for(const [property,value] of Object.entries(fields))apply('set',{target:edge().id,property,value})
  }
  change({tail:'90',tip:'270',startcap:'circle',endcap:'diamond',colour:'blue',routing:'straight'})
  s=restore(c,dump(c,s))
  assert.equal(edge().startcap,'circle')
  assert.equal(edge().endcap,'diamond')
  assert.equal(edge().routing,'straight')
  apply('reverse',{edge:edge().id})
  assert.equal(edge().tail,270)
  assert.equal(edge().tip,90)
  assert.equal(edge().endcap,'diamond')
  change({tail:'auto',tip:'auto',routing:'auto'})
  for(const kind of Object.keys(caps)){
    change({startcap:kind,endcap:kind})
    const svg=render(c,s.scene)
    assert.equal(svg.includes('marker-start="url(#cap-'+kind+'-'),kind!=='none')
    assert.equal(svg.includes('marker-end="url(#cap-'+kind+'-'),kind!=='none')
  }
  change({startcap:'circle',endcap:'diamond',tip:'270'})
  assert.equal(edge().startcap,'circle')
  assert.equal(edge().endcap,'diamond')
  assert.equal(edge().tip,270)
  change({startcap:'arrow',endcap:'arrow'})
  assert.equal(edge().startcap,'arrow')
  assert.equal(edge().endcap,'arrow')
  assert.throws(()=>change({endcap:'bad'}))
})
