const n=(rows,test)=>rows.filter(test).length
const freq=(rows,key)=>{
  const t={}
  for(const row of rows){
    const k=row[key]??'unknown'
    t[k]=(t[k]??0)+1
  }
  return t
}
function armSummary(rows,k){
  const observed=rows.filter(r=>r.arms[k].observed)
  const marked=observed.filter(r=>r.clauses?.length)
  const related=observed.filter(r=>r.clauses?.length||r.relations?.length)
  const writes=related.flatMap(r=>r.arms[k].events.filter(e=>e.active))
  const count=xs=>({n:xs.length,changed:n(xs,r=>r.arms[k].changed),exact:n(xs,r=>r.arms[k].exact),
    complete:n(xs,r=>r.arms[k].complete),singleBound:n(xs,r=>r.arms[k].singleBound),
    singleStrict:n(xs,r=>r.arms[k].singleStrict)})
  const matching=key=>count(related.filter(r=>r.arms[k][key]))
  return {observed:observed.length,...count(observed),status:freq(rows.map(r=>r.arms[k]),'status'),
    anyClause:count(marked),anyMark:count(related),part:matching('anyInPart'),bound:matching('sameFinite'),
    strict:matching('strict'),events:freq(writes,'kind'),visibleEvents:freq(writes.filter(x=>x.visible),'kind'),
    transactionsRejected:n(related.flatMap(r=>r.arms[k].events),e=>!e.active),
    examples:related.filter(r=>r.arms[k].changed||r.arms[k].exact&&r.kind==='edit')
      .map(r=>({id:r.id,exact:r.arms[k].exact,complete:r.arms[k].complete,
        writes:r.arms[k].events.filter(e=>e.active).map(e=>e.kind)}))}
}

export function summarize(rows,keys){
  const table={}
  for(const kind of ['remark','edit']){
    const portion=rows.filter(r=>r.kind===kind)
    const clauses=portion.flatMap(r=>r.clauses??[]),relations=portion.flatMap(r=>r.relations??[])
    const read=portion.filter(r=>r.read)
    const slots=[...clauses,...relations].flatMap(c=>c.slotsAt)
    table[kind]={assigned:portion.length,read:read.length,noMark:n(read,r=>!r.clauses.length&&!r.relations.length),
      anyClause:n(read,r=>r.clauses.length),anyRelation:n(read,r=>r.relations.length),
      clauseWires:clauses.length,relationWires:relations.length,forms:freq(clauses,'form'),
      markedSlots:slots.length,unlocatedSlots:n(slots,a=>!a.length),multiplePositions:n(slots,a=>a.length>1),
      anchors:freq(portion.map(r=>r.assignmentScope).filter(Boolean),'kind'),
      arms:Object.fromEntries(keys.map(k=>[k,armSummary(portion,k)]))}
  }
  return table
}
const grid=(head,rows)=>[head,head.map(()=>'---'),...rows].map(cols=>'| '+cols.join(' | ')+' |').join('\n')
export function report(panels){
  const groups=Object.entries(panels).flatMap(([panel,v])=>Object.entries(v.table)
    .map(([kind,t])=>({panel,kind,t,models:v.proof.policies})))
  const arms=groups.flatMap(({panel,kind,t,models})=>Object.entries(t.arms)
    .map(([arm,v])=>({panel,kind,v,model:models[arm].stage+' '+models[arm].variant})))
  const out=['# What the syntax evidence supports','',
    'Only visible development material appears here. Each arm reuses one archived wireVSS run with boundary92. No new model, reader, verifier or tool decision was run.','',
    grid(['Development source','Kind','Assigned','Read','No mark','Clause','Relation','Imperative','Declarative','Other forms','Slots missing source'],
      groups.map(({panel,kind,t})=>[panel,kind,t.assigned,t.read,t.noMark,t.anyClause,t.anyRelation,
        t.forms.imperative??0,t.forms.declarative??0,t.clauseWires-(t.forms.imperative??0)-(t.forms.declarative??0),
        t.unlocatedSlots])),
    '',
    'Clause and relation count messages with at least one such mark. Forms count marked clause wires. A missing reading is never an unmarked reading.','',
    '## Erroneous changes on remarks','',
    'The first two marked columns show exposure to indiscriminate checks. The bound column requires a matching visible write with all role anchors on one marked finite clause. Single additionally requires exactly one committed drawing write. Strict single also requires two anchored roles on an isolated imperative.','',
    grid(['Source','Policy','Observed','Changed','Any mark','Any clause','In same part','Bound','Single','Strict single'],
      arms.filter(r=>r.kind==='remark').map(({panel,model,v})=>[panel,model,v.observed,v.changed,
        v.anyMark.changed,v.anyClause.changed,v.part.changed,v.bound.changed,v.singleBound,v.singleStrict])),
    '',
    '## Correct commands potentially interrupted','',
    'Exact uses each original exactBoard score. Complete uses order108 complete or networks115 completeSemantic. Both are actual archived outcomes. A blanket mark check can affect a valid instruction even when the negated proposition is about a different subject.','',
    grid(['Source','Policy','Observed','Exact','Any mark','Any clause','In same part','Bound','Strict','Complete','Complete with any clause','Complete strict exposure'],
      arms.filter(r=>r.kind==='edit').map(({panel,model,v})=>[panel,model,v.observed,v.exact,v.anyMark.exact,
        v.anyClause.exact,v.part.exact,v.bound.exact,v.strict.exact,v.complete,v.anyClause.complete,v.strict.complete])),
    '',
    '## Interpretation','',
    'The syntax slot describes the polarity of a grammatical clause or relation. A named object can occur in a negative statement about a past choice, a question, or an instruction. None of the calls includes a typed predicate pointer establishing that the chosen operation is the one negated. Even a single linked change is structural evidence only. No prevented mistake or recovered execution is claimed.',
    '',
    'The paired record IDs, packet coordinates, source hashes, typed origins and original outcomes are retained. No marker is inferred by searching the visitor message. This audit cannot identify unmarked semantic negatives without independent annotation.','']
  return out.join('\n')
}
