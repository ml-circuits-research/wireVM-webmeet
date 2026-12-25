// A row of nodes as the target of an edit. Version 13 of execution (owner, 25 December: one operation on all the
// nodes a lookup gave, in place of one call a node; a request about all nodes changed five or six at most).
// A lookup of all of a kind gives, beside its outcome, a selection: the row of what it found. The target of a
// change of look, of size or of a deletion may be that row, and the tool then works on each of its nodes with the
// protections it has for one. Nothing else moves: the same operations, the same slots, one class more allowed in
// one slot of three operations.
const selection='draw.selection'
const operations=['tool.draw-set','tool.draw-scale','tool.draw-delete']
export const selectionOperations=Object.freeze(operations)
// Part of the contract that names a menu: an archive fitted without rows as targets has another menu.
export const selectionDigest='row-targets-1:'+operations.join(',')
function require(ok){
  if(!ok)throw Error('Incompatible row target contract')
}
// The pointer of the slot target may land on a selection.
export function selectionMenu(config){
  const {classes,ops,slots,domain}=config,at=classes.indexOf(selection)
  require(at>0&&slots.length===ops.length&&domain.length===ops.length)
  const updated=domain.slice()
  for(const operation of operations){
    const op=ops.indexOf(operation),i=op<0?-1:slots[op].indexOf('target')
    require(op>0&&i>=0&&domain[op][i].length===classes.length)
    updated[op]=domain[op].slice()
    updated[op][i]=domain[op][i].slice()
    updated[op][i][at]=true
  }
  return {...config,domain:updated}
}
export function selectionProfile(profile){
  const fields={...profile.fields}
  for(const op of operations){
    const entry=fields[op]
    require(entry?.target&&!entry.target.to.includes(selection))
    fields[op]={...entry,target:{...entry.target,to:[...entry.target.to,selection]}}
  }
  // A selection may come from a lookup, as it does from the three tools that make one.
  const row=fields[selection]
  require(row?.source?.type&&!row.source.type.includes('tool.draw-find'))
  fields[selection]={...row,source:{...row.source,type:[...row.source.type,'tool.draw-find']}}
  return {...profile,fields}
}
// What the lookup may give more, and what an edit of a row may.
export function selectionEffects(effects){
  const find=effects['tool.draw-find']
  return {...effects,'tool.draw-find':{...find,may:[...find.may,selection]}}
}
export const selectionValue=(op,key,wire)=>key==='target'&&operations.includes(op)&&wire?.type===selection
