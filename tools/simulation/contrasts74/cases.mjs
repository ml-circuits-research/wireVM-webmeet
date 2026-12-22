// The unit is a fully specified situation, including the preceding turns.
import assert from 'node:assert/strict'
import {world,edit,actions,vocab} from './world.mjs'
export const counts={B:6000,C:2400,D:2592,E:3000,F:2500,G:2400,H:1200,I:1200,J:800}
const modes=['name','colour','left','right','reverse']
const tags=['name','name','left','right','name','colour']
const count=(x)=>x==='arrow'?2:x==='node'?0:1
const ask=k=>[edit('count',[],[],k)]
const prop=['colour','shape','size','rename']
function instruction(kind,fields={}){
  return {kind,...fields}
}
export function cases(zone,index,attempt){
  const id='contrast74-'+zone+'-'+String(index).padStart(4,'0')
  const seed=id+'/'+attempt
  const n=zone==='F'?0:zone==='D'?8+index%3:4+index%7
  const w=world(seed,n,zone==='G'&&Math.floor(index/24)%3===1?'two words':'')
  const {pick,row,order,hint,scene}=w
  const [x,y]=order
  const make=(action,targets,phrases,value)=>{
    assert.equal(count(action),targets.length)
    return edit(action,targets,phrases,value??w.value(action,targets[0]))
  }
  const goal=(op,targets,mode='name',value)=>make(op,targets,targets.map(o=>hint(o,mode)),value)
  const result=(suffix,edits,guide,history=[])=>({id:id+suffix,family:id,zone,scene,steps:[...history,edits],guide})
  const pair=(a,b)=>[a,b]
  if(zone==='F'){
    const format=index%5
    const number=format<2?1:2
    const names=Array.from({length:number},(_,i)=>{
      const length=1+(Math.floor(index/5)+i)%4
      return length===1?w.label(pick(['single','compound','letters and digits','hyphenated'])):w.wordCount(length)
    })
    const stubs=names.map((label,i)=>({label,id:'obj'+(i+1)}))
    const list=names.map(v=>edit('node',[],[],v))
    if(format===1||format===4){
      const target=stubs[Math.floor(index/20)%number]
      list.push(edit('colour',[target],[target.label],pick(vocab.colour.filter(c=>c!=='grey'))))
    }
    if(format>=3)list.push(edit('arrow',stubs,names))
    return [result('',list,instruction('empty board',{opening:pick(['greeting then request','start directly','describe the desired result','introduce a real use for the diagram'])}))]
  }
  if(zone==='G'){
    const a=['name','name','left','right','name','colour'][index%6]
    const b=['name','left','name','right','colour','name'][index%6]
    const phrasing=['start first','destination first','use leads to','explain what follows what','use ->','use →','describe a route','describe a dependency'][Math.floor(index/6)%8]
    const build=(u,v,m,p,suffix)=>result(suffix,[make('arrow',[u,v],[hint(u,m),hint(v,p)])],instruction('directed arrow',{phrasing}))
    return pair(build(x,y,a,b,'a'),build(y,x,b,a,'b'))
  }
  if(zone==='B'){
    const position=Math.floor(index/7)%n
    const discussed=row[position]
    const other=pick(row.filter(o=>o!==discussed))
    const item=['inspect colour','inspect shape','inspect size','inspect position','inspect connections','remark','remark'][Math.floor(index/70)%7]
    const intro=edit(item==='remark'?'remark':'inspect',[discussed],[discussed.label])
    const history=[[intro]]
    const gap=Math.floor(index/21)%3
    if(gap)history.push(ask('node'))
    if(gap>1)history.push(ask('edge'))
    const action=prop[(index+Math.floor(index/7))%4]
    const ref=pick(['it','that one','its','this node','that node','the same one'])
    const v=w.value(action,discussed)
    const guide=instruction('follow-up',{first:item,final:pick(['brief','with a reason','start with a short digression','casual','ask politely'])})
    return pair(result('a',[make(action,[discussed],[ref],v)],guide,history),
      result('b',[goal(action,[other],'name',action!=='rename'&&v===other[action]?undefined:v)],guide,history))
  }
  if(zone==='C'){
    const op=prop[index%4],mode=modes[Math.floor(index/4)%modes.length]
    const v=w.value(op,x)
    const context=['put the new value first','describe a mistake before asking','give a reason involving a place or a person first','lead with a time and another topic','mention the old and the new value','work in a brief side story'][Math.floor(index/20)%6]
    const old=op==='rename'?x.label:x[op]
    const left=make(op,[x],[hint(x,mode)],v)
    const right=make(op,[y],[hint(y,mode)],v===y[op]?undefined:v)
    return pair(result('a',[left],instruction('target in context',{context,...context.includes('old')?{old}:{}})),
      result('b',[right],instruction('concise direct request')))
  }
  if(zone==='D'){
    const a=actions[index%6],b=actions[Math.floor(index/6)%6],k=Math.floor(index/36)
    const orderOf=[a,b]
    if(k%3>=1)orderOf.push(k%2===1?a:b)
    if(k%3===2)orderOf.push(actions[(k+index)%6])
    const place=(Math.floor(k/3)%orderOf.length)
    const sequence=orderOf.slice(place).concat(orderOf.slice(0,place))
    const pool=[...order]
    const groups=sequence.map((op,i)=>{
      const objects=pool.splice(0,count(op))
      const mode=k%4===0?'name':pick(tags)
      return {op,objects,mode,value:w.value(op,objects[0])}
    })
    const j=groups.findIndex(g=>g.objects.length)
    const h=groups.findIndex((g,i)=>i!==j&&g.objects.length)
    const style=['one shared verb when possible','numbered list','separate sentences','a thought added at the end','one short line separated by commas','drop repeated verbs when clear'][Math.floor(k/3)%6]
    const version=swap=>{
      const g=structuredClone(groups)
      if(swap){
        if(h>=0){
          const t=g[j].objects[0]
          g[j].objects[0]=g[h].objects[0]
          g[h].objects[0]=t
          if(g[j].op===g[h].op&&g[j].value&&g[j].value===g[h].value)g[h].value=w.value(g[h].op,g[h].objects[0])
        }else if(j>=0){
          g[j].objects[0]=pool[0]
        }else{
          ;[g[0].value,g[1].value]=[g[1].value,g[0].value]
        }
      }
      return g.map(({op,objects,mode,value})=>{
        const targets=objects.map(o=>row.find(t=>t.id===o.id))
        if(['colour','shape','size'].includes(op)&&value===targets[0][op])value=w.value(op,targets[0])
        return goal(op,targets,mode,value)
      })
    }
    return pair(result('a',version(false),instruction('independent changes',{style})),
      result('b',version(true),instruction('independent changes',{style})))
  }
  if(zone==='E'){
    const op=index%2?'node':'rename'
    const words=[1,1,1,2,2,3,3,4,4][Math.floor(index/2)%9]
    const form=['quoted label','unquoted label','name before the target or generic noun','plain with a reason after it','name followed by thanks','a correction to a label','use a colon','use =','use a dash'][Math.floor(index/18)%9]
    const one=goal(op,op==='node'?[]:[x],'name',w.wordCount(words))
    return [result('',[one],instruction('complete label',{form}))]
  }
  if(zone==='H'){
    const k=index%4
    const a=prop[k],b=prop[(k+1+Math.floor(index/4)%3)%4]
    const mode=pick(tags)
    const guide=instruction('property change',{style:pick(['use an unusual verb','very brief','focus on the result','explain why this is needed'])})
    return pair(result('a',[goal(a,[x],mode)],guide),result('b',[goal(b,[x],mode)],guide))
  }
  if(zone==='I'){
    const note=edit('remark',[x],[x.label])
    const style=pick(['a time of day','a detail about a person','an everyday noun','a colour in the surroundings','a memory','a passing impression'])
    return pair(result('a',[note],instruction('comment only',{include:style})),
      result('b',[goal(prop[index%4],[x])],instruction('request after a comment',{include:style})))
  }
  assert.equal(zone,'J')
  const name=x.label+' '+pick(['North','West','Note','Two','Details','Copy','Annex','B','South','Map'])
  const guide=instruction('new node without the word add',{style:pick(['missing item','one more needed','name first','describe the desired board'])})
  return pair(result('a',[edit('node',[],[],name)],guide),
    result('b',[goal(prop[index%4],[x])],instruction('change existing item')))
}
