// What a message wants written, offered as one value where the reading takes it apart: "if signed" of "Put if signed
// on the arrow from Mill to Oven", "at least once" of "the arrow should say at least once", "only on weekdays".
// A nominal is offered whole by the reading; a text that is a condition, a time or a clause was not, so the policy
// had nothing to point at: 245 written messages were left out of the training data for that (26 December).
// The machine offers a run of two to five words that opens right after a verb, after "with" or "as", after a colon
// or as a short sentence of its own, and that ends where the sentence ends, at a sign or before a small word that
// joins the next part. Which of them is meant is the policy's to choose. Version 19 of execution.
const word=/^[\p{L}\p{N}][\p{L}\p{N}'’&.-]*$/u
const introduces=['with','as']
export function saidValues(sentences,known,longest=5){
  const result=new Map(),fold=s=>s.toLowerCase(),seen=new Set([...known].map(fold))
  for(const [sentence,rows] of sentences.entries()){
    const source=(rows.sourceOrder??[]).flatMap(p=>String(p.value).split(/\s+/u).filter(Boolean).map(value=>({...p,value})))
    // A word has a role where the slot of a wire it belongs to holds it.
    const held=new Set(rows.flatMap(w=>w.slots.flatMap(([key,,v])=>String(v).split(/\s+/u).map(k=>key+' '+w.id+' '+fold(k)))))
    const plain=p=>!!p&&!p.literal&&word.test(p.value)
    const role=(p,...keys)=>plain(p)&&p.wires.some(id=>keys.some(key=>held.has(key+' '+id+' '+fold(p.value))))
    for(let first=0;first<source.length;first++){
      const before=source[first-1]
      // A short sentence that opens with its verb is an order, "Delete Kiln", and no text to write.
      const alone=(!before||!plain(before)&&!before.literal&&before.value!==',')&&!role(source[first],'verb')
      if(!plain(source[first])||!(alone||role(before,'verb')||role(before,'marker')&&introduces.includes(fold(before.value))))continue
      for(let last=first+1;last<source.length&&last-first<longest&&plain(source[last]);last++){
        const next=source[last+1],ends=!plain(next)
        // A sentence of its own is offered only whole: its first words are as often an order.
        if(!ends&&(alone||!role(next,'marker','conjunction')))continue
        const run=source.slice(first,last+1),text=run.map(p=>p.value).join(' ')
        // "Make Kiln red", "the red ones smaller": a nominal and what the verb makes of it, no text to write.
        if(role(run[0],'head','dependent')&&run.some(p=>role(p,'modifier'))&&run.every(p=>role(p,'head','dependent','modifier')))continue
        if(seen.has(fold(text)))continue
        seen.add(fold(text))
        result.set(text,new Set(run.flatMap(p=>p.wires).map(id=>'u'+sentence+'.'+id)))
      }
    }
  }
  return result
}
