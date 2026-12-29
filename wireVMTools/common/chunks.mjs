// The syntactic-chunk wires: the words of a message in groups, for the tools. One flat kind of wire in the place of the
// four of the syntax schema (owner, 27 December 2026):
//   text      the words of the group
//   kind      verb, nominal, or one of the small words: auxiliary, modifier, negation, marker, conjunction, discourse
//   request   which request of the message the group belongs to, counted from 1
//   verb      the group that this one hangs from, mostly its verb
//   form      of a verb: imperative, declarative, interrogative, nonfinite, as the reading has it (owner, 27 December 2026)
//   role      subject or complement of that verb
//   marker    the word that ties the group to its verb: "from", "to", "except"
//   negated   what the group says is denied
// chunksOf is the function of the same name in soplang-nlu/lib/chunks.mjs, which makes the chunks from a reading of a
// message; a small model is to write them straight from the words later. groupsOf is what the tools read.
const slots=(w,key)=>w?w.slots.filter(([k])=>k===key).map(([,,v])=>v):[]
const is=(w,type)=>w?.type==='syntax.'+type
const word={auxiliary:'auxiliary',modifier:'modifier',negation:'negation',discourse:'discourse',marker:'marker',conjunction:'conjunction'}

// near: the verb of a group may be the nominal it hangs from, "the arrow from A", in place of the verb above both.
export function chunksOf(rows,requests,{near=false}={}){
  const wires=new Map(rows.map(w=>[w.id,w])),order=rows.sourceOrder??[],chunks=[],at=new Map()
  // The groups: neighbouring words of one wire, a nominal whole, of a clause or a relation each kind of word alone.
  for(const [i,p] of order.entries()){
    const w=wires.get(p.wires[0]),said=String(p.value).toLowerCase()
    const slot=w.slots.find(([,t,v])=>t==='str'&&String(v).toLowerCase()===said)?.[0]
    const kind=is(w,'nominal')?'nominal':slot==='verb'?'verb':word[slot]??(is(w,'clause')?'modifier':is(w,'relation')?'marker':'conjunction')
    const last=chunks.at(-1)
    if(last&&last.wire===w.id&&last.kind===kind&&kind==='nominal'&&!p.symbol&&!order[i-1].symbol){last.parts.push(i);Object.assign(last,{text:last.parts.map(k=>order[k].value).join(' ')});continue}
    const c={id:'k'+(chunks.length+1),text:p.value,kind,request:requests?.[i]??1,wire:w.id,parts:[i]}
    chunks.push(c)
    if((kind==='nominal'||kind==='verb')&&!at.has(w.id))at.set(w.id,c)
  }
  // What a wire hangs from: the verb of its clause, its role there, the marker of its relation.
  const every=new Map(),use=(id,x)=>{if(!every.has(id))every.set(id,[]);every.get(id).push(x)}
  for(const w of rows){
    if(is(w,'clause'))for(const role of ['subject','complement'])for(const id of slots(w,role))use(id,{from:w.id,role,denied:!slots(w,'verb').length&&slots(w,'negation').length>0})
    if(is(w,'relation'))for(const id of slots(w,'to'))use(id,{from:slots(w,'from')[0],marker:slots(w,'marker').join(' ')||undefined,denied:slots(w,'negation').length>0})
  }
  // A group used twice, "the number we focus on is …", keeps the use outside the clause that describes it.
  const within=(from,id,seen=new Set())=>from===id||!seen.has(from)&&!!seen.add(from)&&(every.get(from)??[]).some(u=>within(u.from,id,seen))
  const uses=new Map([...every].map(([id,all])=>[id,all.find(u=>!within(u.from,id))??all[0]]))
  for(const w of rows)if(is(w,'coordination'))for(const id of slots(w,'conjunct'))if(!uses.has(id)&&uses.has(w.id))uses.set(id,uses.get(w.id))
  const anchor=(id,seen=new Set())=>{
    if(!id||seen.has(id))return
    seen.add(id)
    const w=wires.get(id)
    if(is(w,'clause'))return at.get(id)?.kind==='verb'?at.get(id).id:anchor(slots(w,'ellipsis')[0],seen)
    if(is(w,'coordination'))return anchor(slots(w,'conjunct')[0],seen)
    if(near&&at.has(id))return at.get(id).id
    return anchor(uses.get(id)?.from,seen)
  }
  for(const c of chunks){
    const w=wires.get(c.wire),u=uses.get(c.wire)
    if(c.kind==='nominal'||c.kind==='verb'){
      const verb=u&&anchor(u.from)
      if(verb&&verb!==c.id)c.verb=verb
      if(u?.role&&(c.verb||c.kind==='nominal'))c.role=u.role
      if(u?.marker)c.marker=u.marker
      if(u?.denied||c.kind==='verb'&&slots(w,'negation').length)c.negated=true
      if(c.kind==='verb'&&slots(w,'form')[0]!=='fragment')c.form=slots(w,'form')[0]
    }else if(is(w,'clause')){const verb=anchor(c.wire);if(verb)c.verb=verb}
  }
  // A reading may hang two groups from each other; one of them then stands alone, so that every walk upwards ends.
  const named=new Map(chunks.map(c=>[c.id,c]))
  for(const c of chunks)for(let g=named.get(c.verb),n=chunks.length;g&&n--;g=named.get(g.verb))if(g===c)delete c.verb
  return chunks
}

// The chunks of one sentence for the tools, with what each names found: `verb` is the group itself and not its name.
//   value, key   the words of the group as they stand and folded, as a word of the reading has them (scope.mjs); no tool
//             reads a `text`, the name of the message itself (tools/check-tool-inputs.mjs)
//   under     the groups that hang from this one
//   ties      of a marker, the groups that it ties, up to the next marker with its word: "to" of "to Kiln and Glaze" ties
//             both, and of "to Kiln rather than to Glaze" only the first
export function groupsOf(rows){
  const groups=rows.chunks?rows.chunks.map(c=>({...c,parts:[...c.parts]})):chunksOf(rows,undefined,{near:true}),byId=new Map(groups.map(c=>[c.id,c]))
  for(const c of groups){
    const value=c.parts.map(i=>rows.sourceOrder[i].value).join(' ')
    Object.assign(c,{value,key:value.trim().normalize('NFKC').toLowerCase(),verb:byId.get(c.verb),under:[]})
  }
  for(const c of groups){
    const seen=new Set([c])
    for(let g=c.verb;g;g=g.verb){
      if(seen.has(g)){c.verb=undefined;break}
      seen.add(g)
    }
  }
  for(const [i,c] of groups.entries()){
    c.verb?.under.push(c)
    if(c.kind!=='marker')continue
    const holds=marker=>!!marker&&(' '+marker.toLowerCase()+' ').includes(' '+c.key+' ')
    const rest=groups.slice(i+1),next=rest.findIndex(x=>x.kind==='marker'&&holds(x.key))
    const marked=rest.slice(0,next<0?undefined:next).filter(x=>holds(x.marker)&&!rows.sourceOrder[x.parts[0]].symbol)
    c.ties=marked.filter(x=>x.verb===marked[0].verb)
  }
  return groups
}

// The subjects of a verb. "Make Kiln feed Glaze" has one group for what "make" acts on and what "feed" speaks of, and a
// group hangs from one verb only: a bare verb without a subject takes what the verb above it acts on, where that,
// with all that describes it, stands right before: "let Kiln 75 feed", "have each of them feed".
export function subjectsOf(verb){
  const own=verb.under.filter(c=>c.role==='subject'),above=verb.verb
  if(own.length||verb.form!=='nonfinite'||verb.key.endsWith('ing')||verb.marker||above?.kind!=='verb')return own
  const before=above.under.filter(c=>c.role==='complement'&&c.parts[0]<verb.parts[0])
  const reaches=c=>!!c&&(c.parts.at(-1)===verb.parts[0]-1||c.under.some(reaches))
  return reaches(before.at(-1))?before:own
}
