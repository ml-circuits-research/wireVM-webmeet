// check.mjs FILE...: structure of written conversations. Prints every problem.
import {readFileSync} from 'node:fs'
const colours=new Set('red green blue teal gold purple violet orange yellow pink grey black white brown'.split(' '))
const layouts=new Set('row column grid tree flow ring hub'.split(' '))
const shapes=new Set('circle ellipse rectangle diamond hexagon star document database cloud triangle'.split(' '))
let bad=0,n=0;const kinds={},ids=new Set()
for(const file of process.argv.slice(2))for(const [i,line] of readFileSync(file,'utf8').trim().split('\n').entries()){
  n++
  const fail=m=>{bad++;console.log(file+':'+(i+1),m)}
  let f;try{f=JSON.parse(line)}catch{fail('not JSON');continue}
  if(ids.has(f.id))fail('duplicate id '+f.id);ids.add(f.id)
  kinds[f.kind]=(kinds[f.kind]??0)+1
  const on=new Set(f.board.nodes),links=new Set(f.board.edges.map(String))
  for(const e of f.board.edges)if(!e.every(x=>on.has(x)))fail('board edge without its node')
  for(const [t,turn] of f.turns.entries()){
    if(!turn.length||!turn.some(s=>s.text.trim()))fail('empty turn')
    for(const s of turn)for(const [op,a,b,c] of s.do){
      const at='turn '+(t+1)+' '+[op,a,b].join(' ')+': '
      const need=x=>{if(!on.has(x))fail(at+x+' is not on the drawing yet')}
      const said=turn.map(x=>x.text).join('')
      const names=x=>{if(!said.includes('{'+x+'}'))fail(at+'{'+x+'} is not written in this message')}
      if(op==='node'){if(on.has(a))fail(at+'already there');names(a);on.add(a)}
      else if(op==='arrow'){need(a);need(b);if(a===b||links.has(a+','+b))fail(at+'arrow repeated or to itself');links.add(a+','+b)}
      else if(op==='colour'){need(a);if(!colours.has(b)||!said.toLowerCase().includes(b))fail(at+'colour must be a listed word in the message')}
      else if(op==='shape'){need(a);if(!shapes.has(b)||!said.toLowerCase().includes(b))fail(at+'shape must be a listed word in the message')}
      else if(op==='grow'||op==='shrink')need(a)
      else if(op==='rename'){need(a);if(on.has(b))fail(at+'name taken');names(b);on.delete(a);on.add(b)
        for(const e of [...links]){const p=e.split(',');if(p.includes(a)){links.delete(e);links.add(p.map(x=>x===a?b:x)+'')}}}
      else if(op==='delete'){need(a);on.delete(a);for(const e of [...links])if(e.split(',').includes(a))links.delete(e)}
      else if(op==='missing'){if(on.has(a))fail(at+'is on the drawing');names(a)}
      else if(op==='layout'){if(!layouts.has(a))fail(at+'unknown layout');if(on.size<2)fail(at+'a layout needs at least two nodes')}
      else if(op==='move'){need(a);if(!['left','right','up','down'].includes(b)||!Number.isInteger(c)||c<1||!said.includes(String(c)))fail(at+'a direction and a whole number of pixels that is written in the message')}
      else if(op==='select')need(a)
      else if(op==='label'){need(a);need(b);if(!links.has(a+','+b))fail(at+'no arrow from '+a+' to '+b+' yet');if(typeof c!=='string'||!c||!said.includes(c.length===1&&'ABCDEFGH'.includes(c)?'{'+c+'}':c))fail(at+'the label must be written in the message')}
      else fail(at+'unknown operation')
    }
  }
}
console.log({conversations:n,problems:bad,kinds})
