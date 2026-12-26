// A row of nodes as the target of an edit. Version 13 of execution (owner, 25 December: one operation on all the
// nodes a lookup gave, in place of one call a node; a request about all nodes changed five or six at most).
// A lookup of all of a kind gives, beside its outcome, a selection: the row of what it found. The target of a
// change of look, of size or of a deletion may be that row, and the tool then works on each of its nodes with the
// protections it has for one. Nothing else moves: the same operations, the same slots, one class more allowed in
// one slot of three operations.
// Version 19 opens three slots more. An arrow may start or end at a row, "Connect Harbour to all the others", and a
// row of arrows may be reversed. The policy is not shown the board: with one call an arrow it drew 3 of 7.
// Version 20 opens the target of the four tools that move or copy: "Put these three under Kiln", "Shift the red ones
// left by 40" (the external model had tools of its own for a group; owner, 26 December: the same tools for all).
const selection='draw.selection'
const looks={'tool.draw-set':['target'],'tool.draw-scale':['target'],'tool.draw-delete':['target']}
const joined={...looks,'tool.draw-arrow':['from','to'],'tool.draw-reverse':['edge']}
const opened={1:looks,2:joined,3:{...joined,'tool.draw-move':['target'],'tool.draw-shift':['target'],'tool.draw-place':['target'],'tool.draw-copy':['target']}}
// true, in the versions before 19, is the first table.
const table=level=>opened[Number(level)]
export const selectionOperation=(op,level)=>!!table(level)[op]
// Part of the contract that names a menu: an archive fitted without rows as targets has another menu.
export const selectionDigest=level=>'row-targets-'+Number(level)+':'+Object.keys(table(level)).join(',')
function require(ok){
  if(!ok)throw Error('Incompatible row target contract')
}
// The pointer of the slot target may land on a selection.
export function selectionMenu(config,level){
  const {classes,ops,slots,domain}=config,at=classes.indexOf(selection)
  require(at>0&&slots.length===ops.length&&domain.length===ops.length)
  const updated=domain.slice()
  for(const [operation,keys] of Object.entries(table(level))){
    const op=ops.indexOf(operation)
    require(op>0)
    updated[op]=domain[op].slice()
    for(const key of keys){
      const i=slots[op].indexOf(key)
      require(i>=0&&domain[op][i].length===classes.length)
      updated[op][i]=domain[op][i].slice()
      updated[op][i][at]=true
    }
  }
  return {...config,domain:updated}
}
export function selectionProfile(profile,level){
  const fields={...profile.fields}
  for(const [op,keys] of Object.entries(table(level)))for(const key of keys){
    const entry=fields[op]
    require(entry?.[key]&&!entry[key].to.includes(selection))
    fields[op]={...entry,[key]:{...entry[key],to:[...entry[key].to,selection]}}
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
export const selectionValue=(op,key,wire,level)=>!!table(level)[op]?.includes(key)&&wire?.type===selection
