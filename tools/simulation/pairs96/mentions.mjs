// Offline alignment of each preassigned span. This has no inference role:
// do not generate a command or infer the writer's intent from the words.
const word=char=>/[\p{L}\p{N}_]/u.test(char??'')
const normalize=s=>s.normalize('NFC').toLowerCase().replace(/\s+/gu,' ').trim()
export function compareSpans(text,spans){
  const input=normalize(text)
  const absent=[],adjusted=[]
  for(const phrase of spans){
    const n=normalize(phrase)
    if(!n)throw Error('Empty target span')
    let i=-1
    do{
      i=input.indexOf(n,i+1)
    }while(i>=0&&(word(input[i-1])&&word(n[0])||word(input[i+n.length])&&word(n.at(-1))))
    if(i<0)absent.push(phrase)
    else if(!text.includes(phrase))adjusted.push(phrase)
  }
  return {absent,adjusted}
}
