// Training contrasts. The shared drawing request is held fixed within a family.
import assert from 'node:assert/strict'
export function variations(row){
  const {replies,body,edits,lead,decline,more,action,provisional,axis}=row
  assert(replies.length===3&&edits.length&&body&&decline&&more&&provisional.body)
  const drawing={body,edits}
  const variants=[['drawing',[drawing]]]
  for(const [i,branch] of ['high','low','unknown'].entries()){
    const index=replies[i]
    variants.push([branch,[{...drawing,index,lead}]])
    variants.push([branch+'-ask',[{index,body:more,ask:action}]])
  }
  variants.push(['decline',[{...drawing,body:lead?body+' '+decline:decline+' '+body,decline:true,lead}]])
  // Visitor explicitly asks to leave the question open. The later, independent
  // account is attached to that real open question even if it has a prior score.
  const response=replies[provisional.value===3?2:provisional.value>3?0:1]
  variants.push(['delayed',[
    {...drawing,body:provisional.body+' '+body,stated:[[axis,provisional.value]]},
    {index:response,body:provisional.more,ask:provisional.action}
  ]])
  return variants
}
