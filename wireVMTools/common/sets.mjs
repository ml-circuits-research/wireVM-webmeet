// Sets of objects, kept and worked by the virtual machine. No tool writes a loop over a set of its own and no
// tool lists the operations that take one: a slot that the contract of the menu opens to a set receives one, and
// the machine gives the tool the members one at a time (owner, 25 December: the generic mechanisms belong to the
// machine and the rules of a tool stay few; review of 25 December, 12:55, section 6).

// The class of the wire that carries a set. Its name is the one the fitted menus know.
export const setClass='draw.selection'

// One edit on every member of a set, each under the rules that hold for one.
//   members  the ids, in the order of the set
//   one      the edit of one member; it throws where a rule of the tool keeps that member
//   log      the record of how parameters were read from the wording, if the tool keeps one
// Every member reads the wording as the set found it: what the first took from the message, "blue" or "circles",
// is there for the next as well. The records of all the members are kept, in their order.
// A member that a rule keeps is left, and what the rule says is reported once. Where every member is kept the
// call fails with what the first rule said.
export function over(members,one,log){
  const base=log?.length??0,records=[],done=[],kept=[]
  for(const member of members){
    if(log)log.length=base
    try{
      one(member)
      done.push(member)
    }catch(error){
      kept.push([member,error])
    }
    if(log)records.push(...log.slice(base))
  }
  if(log){
    log.length=base
    log.push(...records)
  }
  if(!done.length)throw kept[0][1]
  return {done,kept:kept.map(([member])=>member),said:[...new Set(kept.map(([,error])=>error.message))]}
}
