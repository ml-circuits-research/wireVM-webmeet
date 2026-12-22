// The suffix identifies the last visitor in a contiguous group, inclusive.
// Keep the original pilot and the revised second pilot separate in the ledger.
export const groups=[8,16,36,56,76,100].map((end,index,list)=>{
  const first=1+(list[index-1]??0)
  return {first,end,count:end-first+1,suffix:String(end).padStart(3,'0')}
})
