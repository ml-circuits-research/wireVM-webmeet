// The text of the messages read so far, by the word order of their reading. The policies are handed a reading; the
// language model is shown the words as they were typed.
const texts=new Map()
const key=order=>JSON.stringify(order.flat().map(p=>[p.value,p.first,p.last]))
export const keep=(order,text)=>texts.set(key(order),text)
export const textOf=order=>texts.get(key(order))
