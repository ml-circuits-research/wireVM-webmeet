// check.mjs FILE...: structure of written conversations. Prints every problem.
import {readFileSync} from 'node:fs'
const colours=new Set('red green blue teal gold purple violet orange yellow pink grey black white brown'.split(' '))
const layouts=new Set('row column grid tree flow ring hub triangle square diamond pentagon hexagon octagon oval heart eight arc horseshoe vee wave spiral zigzag stairs diagonal snake ladder honeycomb pyramid funnel cross fan sunflower'.split(' '))
const shapes=new Set('circle ellipse rectangle diamond hexagon star document database cloud triangle'.split(' '))
const cardinals=[null,...'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ')]
const vague={2:['couple','pair'],3:['few','some'],4:['several'],5:['handful','bunch'],12:['dozen']}
const letter=x=>typeof x==='string'&&x.length===1&&'ABCDEFGH'.includes(x)
// Said to the assistant beside the drawing (build.mjs): a courtesy, a fact the visitor tells of themselves, a question about one.
const courtesies=['greeting','thanks','praise','apology','complaint','farewell']
const fields=['name','age','city','work','hobby','likes','feeling','goal']
const told=new Set(['reply','fact','recall','assistant-fact','assistant-recall','confirm'])
let bad=0,n=0;const kinds={},ids=new Set()
for(const file of process.argv.slice(2))for(const [i,line] of readFileSync(file,'utf8').trim().split('\n').entries()){
  n++
  const fail=m=>{bad++;console.log(file+':'+(i+1),m)}
  let f;try{f=JSON.parse(line)}catch{fail('not JSON');continue}
  if(ids.has(f.id))fail('duplicate id '+f.id);ids.add(f.id)
  kinds[f.kind]=(kinds[f.kind]??0)+1
  f.board.edges??=[]   // a board of nodes alone
  const on=new Set(f.board.nodes),links=new Set(f.board.edges.map(String))
  // After a sketch or links the tool has drawn nodes and arrows that this file cannot know: a node named in
  // full ("Side gate") and an arrow are then left to the builder, which runs the real editor.
  let drawn=false
  // The steps of the history, one a message that asks for a change, and the groups.
  const groups=new Set(),bars=new Set(),past=[],future=[]
  const snap=()=>[[...on],[...links],[...groups]]
  const restore=step=>[on,links,groups].forEach((set,i)=>{set.clear();for(const x of step[i])set.add(x)})
  for(const e of f.board.edges)if(!e.every(x=>on.has(x)))fail('board edge without its node')
  const begun=snap()
  for(const [t,turn] of f.turns.entries()){
    if(!turn.length||!turn.some(s=>s.text.trim()))fail('empty turn')
    const steps=turn.flatMap(s=>s.do.map(o=>o[0])),kept=snap()
    // A step that stands alone in its message may have a courtesy beside it.
    const alone=turn.flatMap(x=>x.do).filter(o=>!told.has(o[0])).length===1
    for(const s of turn)for(const raw of s.do){
      const [op,a,b,c]=raw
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
      else if(op==='reverse'){need(a);need(b);if(!links.has(a+','+b))fail(at+'no arrow from '+a+' to '+b);links.delete(a+','+b);links.add(b+','+a)}
      else if(op==='redirect'||op==='reconnect'){need(a);need(b);need(c);const to=op==='redirect'?a+','+c:c+','+b;if(!links.has(a+','+b))fail(at+'no arrow from '+a+' to '+b);if(links.has(to)||c===a||c===b)fail(at+'the new end must be a third node without that arrow');links.delete(a+','+b);links.add(to)}
      else if(op==='swap'){need(a);need(b);if(a===b)fail(at+'two different nodes')}
      else if(op==='copy'){need(a);if(b!==undefined){if(on.has(b))fail(at+'name taken');names(b);on.add(b)}}
      else if(op==='place'){need(a);need(c);if(!['above','below','left','right'].includes(b)||a===c)fail(at+'above, below, left or right of another node')}
      else if(op==='nudge'){need(a);if(!['left','right','up','down','top','bottom','farleft','farright'].includes(b))fail(at+'unknown direction')}
      else if(op==='stretch'){need(a);if(!['wider','narrower','taller','shorter'].includes(b)||!Number.isInteger(c)||!said.includes(String(c)))fail(at+'wider, narrower, taller or shorter and a whole number that is written in the message')}
      else if(op==='size'){need(a);if(![b,c].every(n=>Number.isInteger(n)&&n>0&&said.includes(String(n))))fail(at+'a width and a height that are written in the message')}
      else if(op==='group'){const all=raw.slice(1);if(all.length<3)fail(at+'two nodes at least and a name');all.slice(0,-1).forEach(need);const name=all.at(-1);if(on.has(name))fail(at+'name taken');names(name);groups.add(name)}
      else if(op==='ungroup'){if(!groups.has(a))fail(at+'no such group');names(a);groups.delete(a)}
      else if(op==='undo'||op==='redo'){if(!alone)fail(at+'a step of the history stands alone in its message')
        const stack=op==='undo'?past:future,step=stack.pop();if(!step)fail(at+'no change to go to');else{(op==='undo'?future:past).push(snap());restore(step)}}
      else if(op==='clear'){if(!on.size||!alone)fail(at+'something to clear, and nothing else asked');on.clear();links.clear();groups.clear()}
      else if(op==='help'){}
      else if(op==='reply'){if(!courtesies.includes(a))fail(at+'greeting, thanks, praise, apology, complaint or farewell');if(steps.filter(k=>k==='reply').length>1)fail(at+'one courtesy a message')}
      else if(op==='fact'){if(!fields.includes(a))fail(at+'a field of '+fields.join(' '));if(typeof b!=='string'||!b||letter(b)||!said.includes(b))fail(at+'the value must be written in the message as it is, without braces')}
      else if(op==='recall'){if(!fields.includes(a))fail(at+'a field of '+fields.join(' '))}
      else if(op==='assistant-fact'){if(!fields.includes(a))fail(at+'a field of '+fields.join(' '));if(typeof b!=='string'||!b||letter(b)||!said.includes(b))fail(at+'the value must be written in the message as it is, without braces')}
      else if(op==='assistant-recall'){if(!fields.includes(a))fail(at+'a field of '+fields.join(' '))}
      else if(op==='confirm'){if(!['user','assistant','both'].includes(a))fail(at+'user, assistant or both');if(!fields.includes(b))fail(at+'a field of '+fields.join(' '));if(typeof c!=='string'||!c||letter(c)||!said.includes(c))fail(at+'the value must be written in the message as it is, without braces')}
      else if(op==='export'){if(turn.flatMap(x=>x.do).at(-1)!==raw)fail(at+'an export comes last in its message')}
      else if(op==='examples'){}
      else if(op==='reset'){if(!alone||JSON.stringify(snap())===JSON.stringify(begun))fail(at+'a change since the start of the conversation, and nothing else asked');restore(begun)}
      else if(op==='howmany'){if(!['node','edge','group'].includes(a))fail(at+'node, edge or group')}
      else if(op==='explain'){if(!t)fail(at+'nothing was changed before the first message')}
      else if(op==='at'){need(a);if(![b,c].every(n=>Number.isInteger(n)&&n>=0&&said.includes(String(n))))fail(at+'two whole numbers that are written in the message')}
      else if(op==='bend'){need(a);need(b);const n=raw[4];if(!links.has(a+','+b))fail(at+'no arrow from '+a+' to '+b);if(!['left','right','up','down'].includes(c)||!Number.isInteger(n)||n<1||!said.includes(String(n)))fail(at+'a direction and a whole number of pixels that is written in the message')}
      else if(op==='bar'){names(a);if(on.has(a))fail(at+'a bar is not a node: another letter');if(!Number.isInteger(b)||b<0||!said.includes(String(b)))fail(at+'a whole number that is written in the message');bars.add(a)}
      else if(op==='clearchart'){if(!bars.size||!alone)fail(at+'a chart to clear, and nothing else asked');bars.clear()}
      else if(op==='cannot'){if(!alone)fail(at+'it stands alone in its message')}
      else if(op==='series'){
        if(typeof a!=='string'||!a||!Number.isInteger(b)||!Number.isInteger(c)||c<=b||c-b>39)fail(at+'a stem and two whole numbers, the second larger, at most 40 nodes')
        else{if(!said.includes(a+b)||!said.includes(a+c))fail(at+'both ends must be written in the message');for(let k=b;k<=c;k++){if(on.has(a+k))fail(at+a+k+' already there');on.add(a+k)}}
      }
      else if(op==='count'){
        // One node, "another box", needs no number in its words. What the words say of the nodes is written in them.
        const words=said.toLowerCase(),looks=b??{},stem=looks.name?looks.name+' ':'L'
        if(!Number.isInteger(a)||a<1||a>40||!(a===1||words.includes(String(a))||cardinals[a]&&words.includes(cardinals[a])||vague[a]?.some(k=>words.includes(k))))fail(at+'a whole number of nodes from 1 to 40 that is written in the message, in digits, as a word, or as a quantity of the list')
        else if(typeof looks!=='object'||Object.entries(looks).some(([k,v])=>!['colour','shape','size','name'].includes(k)||typeof v!=='string'||!words.includes(v.toLowerCase())||k==='colour'&&!colours.has(v)||k==='shape'&&!shapes.has(v)&&v!=='square'||k==='size'&&!['tiny','small','large','huge','big'].includes(v)))fail(at+'colour, shape, size and name as they are written in the message')
        else{let from=0;for(const x of on){const n=x.startsWith(stem)&&x.length>stem.length&&[...x.slice(stem.length)].every(ch=>'0123456789'.includes(ch))?+x.slice(stem.length):0;if(n>from)from=n};for(let k=1;k<=a;k++)on.add(stem+(from+k))}
      }
      else if(op==='label'){need(a);need(b);if(!links.has(a+','+b))fail(at+'no arrow from '+a+' to '+b+' yet');if(typeof c!=='string'||!c||!said.includes(c.length===1&&'ABCDEFGH'.includes(c)?'{'+c+'}':c))fail(at+'the label must be written in the message')}
      else fail(at+'unknown operation')
    }
    if(steps.some(k=>!['undo','redo','list','describe','help','explain','howmany','cannot','missing','select','discussion','answer','reply','fact','recall','assistant-fact','assistant-recall','confirm','export','examples'].includes(k))){past.push(kept);future.length=0}
  }
}
console.log({conversations:n,problems:bad,kinds})
