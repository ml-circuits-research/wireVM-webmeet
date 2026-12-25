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
      if(key==='shape')return 'I made '+thing(a.target)+' a '+now.shape+'.'
      if(key)return 'I made '+thing(a.target)+' '+now[key]+'.'
    }
    return 'I changed '+thing(a.target)+'.'
  }
  if(op==='move'||op==='shift'||op==='at'||op==='place')return 'I moved '+thing(a.target)+'.'
  if(op==='swap')return 'I swapped '+thing(a.target)+' and '+thing(a.other)+'.'
  if(op==='dimensions'||op==='stretch')return 'I resized '+thing(a.target)+'.'
  if(op==='copy'){
    const o=made.find(o=>o.kind==='node')
    return 'I copied '+thing(a.target)+(o?' as '+quoted(o.label):'')+'.'
  }
  if(op==='layout'){
    const all=after.objects.filter(o=>o.kind==='node').length,n=a.members?.length??all
    return 'I arranged '+(n>=all?'the drawing':count(n,'node'))+' as a '+a.axis+'.'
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
  if(op==='shape')return 'New nodes are now drawn as '+a.shape+'.'
  if(op==='undo')return 'I undid the last change.'
  if(op==='redo')return 'I did that change again.'
  if(op==='reset')return 'I put the drawing back as it was at the start.'
  return 'Done.'
}
// A row of nodes made at once, the arrows of a connection of everything, and what a story told.
export const saidSeries=names=>'I added '+names.length+' nodes, '+names[0]+' to '+names.at(-1)+'.'
export const saidLinks=(n,axis)=>'I connected the nodes with '+n+(n===1?' arrow':' arrows')+', as a '+axis+'.'
export const saidSketch=lines=>'I drew '+(lines.length>1?lines.slice(0,-1).join(', ')+' and '+lines.at(-1):lines[0])+'.'
// What an edit of a row did: "I made all 5 nodes orange.", "I deleted 3 nodes."
export function saidRow(c,op,before,after,done){
  const was=id=>before.objects.find(o=>o.id===id),is=id=>after.objects.find(o=>o.id===id)
  const every=before.objects.filter(o=>o.kind==='node').length===done.length
  const nodes=(every?'all ':'')+done.length+' nodes'
  if(op==='delete')return 'I deleted '+nodes+'.'
  const old=was(done[0]),now=is(done[0])
  if(op==='scale'&&old&&now&&old.size!==now.size)return 'I made '+nodes+' '+(Number(c.book.scale[now.size])>Number(c.book.scale[old.size])?'bigger':'smaller')+'.'
  const key=old&&now?looks.find(k=>old[k]!==now[k]):undefined
  if(key==='shape')return 'I gave '+nodes+' the shape of a '+now.shape+'.'
  if(key)return 'I made '+nodes+' '+now[key]+'.'
  return 'I changed '+nodes+'.'
}
