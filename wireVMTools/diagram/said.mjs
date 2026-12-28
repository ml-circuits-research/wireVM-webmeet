// What an edit did, said in a sentence: "I added “Shipping”.", "I drew an arrow from “Kiln” to “Glaze”.",
// "I made “Kiln” blue.". Version 11 of execution (owner, 25 December: "node gather dust." reads badly). Before it
// the reply was the name of the operation and of the object in focus. Read from the drawing before and after the
// edit, so the sentence names what changed and nothing the policy only asked for.
const quoted=label=>'“'+label+'”'
const looks=['colour','shape','size','style','outline','detail']
export function saidEdit(c,op,a,before,after){
  const was=id=>before.objects.find(o=>o.id===id),is=id=>after.objects.find(o=>o.id===id)
  const node=id=>quoted((is(id)??was(id))?.label||'a node')
  const arrow=o=>'the arrow from '+node(o.start)+' to '+node(o.end)
  const thing=id=>{
    const o=is(id)??was(id)
    return o?.kind==='edge'?arrow(o):o?.kind==='group'?'the group '+quoted(o.label):node(id)
  }
  const made=after.objects.filter(o=>!was(o.id)),gone=before.objects.filter(o=>!is(o.id))
  const count=(n,word)=>n+' '+word+(n===1?'':'s')
  if(op==='node'){
    const o=made.find(o=>o.kind==='node')
    return 'I added '+quoted(o?.label??String(a.name).trim())+'.'
  }
  if(op==='arrow'){
    const e=made.find(o=>o.kind==='edge')
    return e?'I drew an arrow from '+node(e.start)+' to '+node(e.end)+(e.label?', labelled '+quoted(e.label):'')+'.':'I drew an arrow.'
  }
  if(op==='delete'||op==='remove'){
    const o=was(a.target),arrows=gone.filter(g=>g.kind==='edge'&&g.id!==a.target).length
    return 'I deleted '+(o?.kind==='edge'?arrow(o):o?.kind==='group'?'the group '+quoted(o.label):quoted(o?.label??'it'))+
      (o?.kind==='node'&&arrows?' and '+(arrows===1?'its arrow':'its '+arrows+' arrows'):'')+'.'
  }
  if(op==='rename'||op==='set'||op==='scale'){
    const old=was(a.target),now=is(a.target)
    if(old&&now){
      if(old.label!==now.label)return now.kind==='edge'?'I labelled '+arrow(now)+' '+quoted(now.label)+'.':'I renamed '+quoted(old.label)+' to '+quoted(now.label)+'.'
      if(op==='scale'&&old.size!==now.size)return 'I made '+thing(a.target)+' '+(Number(c.book.scale[now.size])>Number(c.book.scale[old.size])?'bigger':'smaller')+'.'
      const key=looks.find(k=>old[k]!==now[k])
      if(key==='shape')return 'I made '+thing(a.target)+' '+(c.saidAnswers?article(now.shape):'a')+' '+now.shape+'.'
      if(key)return 'I made '+thing(a.target)+' '+now[key]+'.'
    }
    return 'I changed '+thing(a.target)+'.'
  }
  // Where it went, read from the drawing before and after (y grows downwards).
  if(op==='move'||op==='shift'||op==='at'||op==='place'){
    const o=was(a.target),n=is(a.target),dx=o&&n?n.x-o.x:0,dy=o&&n?n.y-o.y:0
    const way=[dy<0?'up':dy>0?'down':'',dx<0?'left':dx>0?'right':''].filter(Boolean).join(' and ')
    return 'I moved '+thing(a.target)+(way?' '+way:'')+'.'
  }
  if(op==='swap')return 'I swapped '+thing(a.target)+' and '+thing(a.other)+'.'
  if(op==='dimensions'||op==='stretch')return 'I resized '+thing(a.target)+'.'
  if(op==='copy'){
    const o=made.find(o=>o.kind==='node')
    return 'I copied '+thing(a.target)+(o?' as '+quoted(o.label):'')+'.'
  }
  if(op==='layout'){
    const all=after.objects.filter(o=>o.kind==='node').length,n=a.members?.length??all
    return 'I arranged '+(n>=all?'the drawing':count(n,'node'))+' as '+(c.saidAnswers?article(a.axis):'a')+' '+a.axis+'.'
  }
  if(op==='group'){
    const o=made.find(o=>o.kind==='group')
    return 'I grouped '+count(a.members?.length??0,'node')+(o?.label?' as '+quoted(o.label):'')+'.'
  }
  if(op==='ungroup')return 'I removed '+thing(a.target)+'; its nodes stay.'
  if(op==='reverse'||op==='redirect'||op==='reconnect'){
    const e=is(a.edge)
    return e?'The arrow now runs from '+node(e.start)+' to '+node(e.end)+'.':'I changed the arrow.'
  }
  if(op==='bend')return 'I bent '+thing(a.edge)+'.'
  if(op==='clear')return 'I cleared the drawing.'
  if(op==='clear-chart')return 'I cleared the chart.'
  if(op==='bar')return 'I set the bar '+quoted(a.label)+'.'
  if(op==='shape'){
    const o=made.find(o=>o.kind==='node'),shape=String(a.shape).trim().toLowerCase()
    return 'I added '+quoted(o?.label??shape)+', '+article(shape)+' '+shape+'.'
  }
  if(op==='undo')return 'I undid the last change.'
  if(op==='redo')return 'I did that change again.'
  if(op==='reset')return 'I put the drawing back as it was at the start.'
  return 'Done.'
}
// A row of nodes made at once, the arrows of a connection of everything, and what a story told.
export function saidSeries(names,look={}){
  const own=look.shape&&look.shape!=='rounded'?look.shape:''
  if(names.length===1){
    const words=[look.size,look.colour,own].filter(Boolean)
    return 'I added '+quoted(names[0])+(words.length?', '+article(words[0])+' '+words.join(' ')+(own?'':' node'):'')+'.'
  }
  const shape=own?own+(own.endsWith('s')?'es':'s'):'nodes'
  return 'I added '+[names.length,look.size,look.colour,shape].filter(Boolean).join(' ')+', '+names[0]+' to '+names.at(-1)+'.'
}
export const saidLinks=(n,axis)=>'I connected the nodes with '+n+(n===1?' arrow':' arrows')+', as a '+axis+'.'
export const saidSketch=lines=>'I drew '+(lines.length>1?lines.slice(0,-1).join(', ')+' and '+lines.at(-1):lines[0])+'.'
// What an edit of a row did: "I made all 5 nodes orange.", "I deleted 3 nodes.", "I deleted all 4 arrows."
export function saidRow(c,op,before,after,done,slot,args){
  const was=id=>before.objects.find(o=>o.id===id),is=id=>after.objects.find(o=>o.id===id)
  const kinds=new Set(done.map(id=>was(id)?.kind)),kind=kinds.size===1?[...kinds][0]:undefined
  const every=before.objects.filter(o=>o.kind===(kind??'node')).length===done.length
  const noun=kind==='edge'?'arrows':kind==='group'?'groups':'nodes'
  const nodes=every&&done.length===2?'both '+noun:(every?'all ':'')+done.length+' '+noun
  if(op==='delete')return 'I deleted '+nodes+'.'
  if(op==='reverse')return 'I reversed '+nodes+'.'
  if(op==='copy')return 'I copied '+nodes+'.'
  if(['move','shift','place'].includes(op))return 'I moved '+nodes+'.'
  if(op==='arrow'){
    const one=is(args[slot==='from'?'to':'from'])
    return 'I drew '+done.length+(done.length===1?' arrow':' arrows')+(slot==='from'?' to ':' from ')+quoted(one.label)+'.'
  }
  const old=was(done[0]),now=is(done[0])
  if(op==='scale'&&old&&now&&old.size!==now.size)return 'I made '+nodes+' '+(Number(c.book.scale[now.size])>Number(c.book.scale[old.size])?'bigger':'smaller')+'.'
  const key=old&&now?looks.find(k=>old[k]!==now[k]):undefined
  if(key==='shape')return 'I gave '+nodes+' the shape of '+(c.saidAnswers?article(now.shape):'a')+' '+now.shape+'.'
  if(key)return 'I made '+nodes+' '+now[key]+'.'
  return 'I changed '+nodes+'.'
}
// Version 14 of execution: what a question about the drawing is answered with, as sentences, in place of a line of
// fields ("rug (rounded, grey, medium, x=320, y=0) → Side table ← outlet"); and "an" before a vowel.
export const article=word=>/^[aeiou]/iu.test(String(word))?'an':'a'
const listed=items=>items.length>1?items.slice(0,-1).join(', ')+' and '+items.at(-1):items[0]??''
const plural=(n,word)=>n+' '+word+(n===1?'':'s')
// One thing of the drawing: a node with its look and its arrows, an arrow with its ends, a group with its members.
export function saidThing(scene,o){
  const label=id=>quoted(scene.objects.find(x=>x.id===id)?.label||'a node')
  if(o.kind==='edge')return 'The arrow'+(o.label?' '+quoted(o.label):'')+' runs from '+label(o.start)+' to '+label(o.end)+'.'
  if(o.kind==='group')return 'The group '+quoted(o.label||'without a name')+' holds '+listed(o.members.map(label))+'.'
  const edges=scene.objects.filter(e=>e.kind==='edge'),out=edges.filter(e=>e.start===o.id),into=edges.filter(e=>e.end===o.id)
  const shape=o.shape==='rounded'?'rounded box':o.shape
  const plainName=id=>scene.objects.find(x=>x.id===id)?.label||'a node'
  const labelled=[...out,...into].filter(e=>e.label&&String(e.label).trim())
  const lines=labelled.map(e=>plainName(e.start)+' '+String(e.label).trim()+' '+plainName(e.end)+'.')
  lines.push(quoted(o.label)+' is '+article(o.size)+' '+o.size+', '+o.colour+' '+shape+'.')
  if(out.length)lines.push('It points to '+listed(out.map(e=>label(e.end)))+'.')
  if(into.length)lines.push(listed(into.map(e=>label(e.start)))+(into.length===1?' points':' point')+' to it.')
  if(!out.length&&!into.length)lines.push('It has no arrows.')
  return lines.join(' ')
}
// The whole drawing: its nodes by name, its arrows by their ends.
export function saidDrawing(scene){
  const nodes=scene.objects.filter(o=>o.kind==='node'),edges=scene.objects.filter(o=>o.kind==='edge')
  if(!scene.objects.length)return 'The drawing is empty.'
  const label=id=>quoted(scene.objects.find(x=>x.id===id)?.label||'a node')
  // A look that is not the plain one is said beside the name: "“Kiln” (blue star)".
  const look=o=>[o.size!=='medium'&&o.size,o.colour!=='grey'&&o.colour,o.shape!=='rounded'&&o.shape].filter(Boolean).join(' ')
  const lines=['The drawing has '+plural(nodes.length,'node')+(nodes.length?': '+listed(nodes.map(o=>quoted(o.label)+(look(o)?' ('+look(o)+')':''))):'')+'.']
  lines.push(edges.length?'It has '+plural(edges.length,'arrow')+': '+listed(edges.map(e=>label(e.start)+' → '+label(e.end)))+'.':'It has no arrows.')
  return lines.join(' ')
}
// A count: "There are 6.", "There is 1.", "There are none."
export const saidCount=n=>n?'There '+(n===1?'is':'are')+' '+n+'.':'There are none.'
