// check.mjs FILE...: structure of written conversations. Prints every problem.
import {readFileSync} from 'node:fs'
const colours=new Set('red green blue teal gold purple violet orange yellow pink grey black white brown'.split(' '))
const layouts=new Set('row column grid tree flow ring hub triangle square diamond pentagon hexagon octagon oval heart eight arc horseshoe vee wave spiral zigzag stairs diagonal snake ladder honeycomb pyramid funnel cross fan sunflower'.split(' '))
const shapes=new Set('circle ellipse rectangle diamond hexagon star document database cloud triangle'.split(' '))
const cardinals=[null,...'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ')]
const letter=x=>typeof x==='string'&&x.length===1&&'ABCDEFGH'.includes(x)
let bad=0,n=0;const kinds={},ids=new Set()
for(const file of process.argv.slice(2))for(const [i,line] of readFileSync(file,'utf8').trim().split('\n').entries()){
  n++
  const fail=m=>{bad++;console.log(file+':'+(i+1),m)}
  let f;try{f=JSON.parse(line)}catch{fail('not JSON');continue}
  if(ids.has(f.id))fail('duplicate id '+f.id);ids.add(f.id)
  kinds[f.kind]=(kinds[f.kind]??0)+1
  const on=new Set(f.board.nodes),links=new Set(f.board.edges.map(String))
  // After a sketch or links the tool has drawn nodes and arrows that this file cannot know: a node named in
  // full ("Side gate") and an arrow are then left to the builder, which runs the real editor.
  let drawn=false
  for(const e of f.board.edges)if(!e.every(x=>on.has(x)))fail('board edge without its node')
  for(const [t,turn] of f.turns.entries()){
    if(!turn.length||!turn.some(s=>s.text.trim()))fail('empty turn')
    for(const s of turn)for(const [op,a,b,c] of s.do){
      const at='turn '+(t+1)+' '+[op,a,b].join(' ')+': '
      const need=x=>{if(!on.has(x)&&!(drawn&&!letter(x)))fail(at+x+' is not on the drawing yet')}
      const said=turn.map(x=>x.text).join('')
      const names=x=>{if(!said.includes('{'+x+'}'))fail(at+'{'+x+'} is not written in this message')}
      if(op==='node'){if(on.has(a))fail(at+'already there');names(a);on.add(a)}
      else if(op==='arrow'){need(a);need(b);if(a===b||links.has(a+','+b))fail(at+'arrow repeated or to itself');links.add(a+','+b)}
      else if(op==='links'){if(a!==undefined&&(!layouts.has(a)||!said.toLowerCase().includes(a)))fail(at+'the layout must be a listed word in the message');if(on.size<2)fail(at+'links need at least two nodes');drawn=true}
      else if(op==='sketch'){if(typeof a!=='string'||!a||letter(a)||!said.includes(a))fail(at+'the subject must be written in the message as it is, without braces');drawn=true}
      else if(op==='discussion'){if(a!=='on'&&a!=='off')fail(at+'on or off')}
      else if(op==='answer'){if(!Array.isArray(a)||a.length>2||a.some(x=>!Array.isArray(x)||typeof x[0]!=='string'||![1,2,4,5].includes(x[1])))fail(at+'up to two dimensions of the profile, each with a score of 1, 2, 4 or 5')}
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
      // A question about the drawing: it is answered and nothing changes.
      else if(op==='list'){if(!on.size)fail(at+'nothing on the drawing to read out')}
      else if(op==='describe')need(a)
      else if(op==='unlink'){need(a);need(b);if(!links.has(a+','+b))fail(at+'no arrow from '+a+' to '+b);links.delete(a+','+b)}
      else if(op==='series'){
        if(typeof a!=='string'||!a||!Number.isInteger(b)||!Number.isInteger(c)||c<=b||c-b>39)fail(at+'a stem and two whole numbers, the second larger, at most 40 nodes')
        else{if(!said.includes(a+b)||!said.includes(a+c))fail(at+'both ends must be written in the message');for(let k=b;k<=c;k++){if(on.has(a+k))fail(at+a+k+' already there');on.add(a+k)}}
      }
      else if(op==='count'){
        if(!Number.isInteger(a)||a<1||a>40||!(said.includes(String(a))||cardinals[a]&&said.toLowerCase().includes(cardinals[a])))fail(at+'a whole number of nodes from 1 to 40 that is written in the message, in digits or as a word')
        else{let from=0;for(const x of on){const n=x[0]==='L'&&x.length>1&&[...x.slice(1)].every(ch=>'0123456789'.includes(ch))?+x.slice(1):0;if(n>from)from=n};for(let k=1;k<=a;k++)on.add('L'+(from+k))}
      }
      else if(op==='label'){need(a);need(b);if(!links.has(a+','+b))fail(at+'no arrow from '+a+' to '+b+' yet');if(typeof c!=='string'||!c||!said.includes(c.length===1&&'ABCDEFGH'.includes(c)?'{'+c+'}':c))fail(at+'the label must be written in the message')}
      else fail(at+'unknown operation')
    }
  }
}
console.log({conversations:n,problems:bad,kinds})
