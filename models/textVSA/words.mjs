// The way in of textVSA (owner, 27 December 2026, 12:29): the policy reads the words of a message and not its syntax.
// The wires syntax.* and vm.evidence are taken out with their links. A wire that carries a text of the message holds
//   TYPE*vm.value + TEXT*its text (P1 for a name) + POSITION*k for every place k where the message says it
//   + PAUSE*before and PAUSE*after where a mark, the end of a line or of the sentence stands beside it: "Mould, Casting" is not one name
// and beside it what the text means: the mean over its words of the vectors of their pieces in a table, 192 numbers for each piece of the vocabulary of BERT.
// tools/simulation/starts162/textvsa.py makes the table and does the same for a fit.
import {seed} from '../common/encoder.mjs'
import {add,vector} from '../common/tensors.mjs'

const most=2048
export const takenOut=(type,noLiveSource=false)=>type==='vm.evidence'||type.startsWith('syntax.')||(noLiveSource&&type==='profile.live-source')
// Where a text stands among the words, first and last place, every time it is said. The reader keeps some pairs as one word, "up to", and a text may end inside it.
export function spans(words,text){
  const want=text.split(/\s+/u).join(''),out=[],parts=words.flatMap((w,k)=>w.split(/\s+/u).filter(Boolean).map(part=>[part,k]))
  if(want)for(let i=0;i<parts.length;i++){
    let got=''
    for(let j=i;j<parts.length;j++){
      got+=parts[j][0]
      if(!want.startsWith(got))break
      if(got===want){out.push([parts[i][1],parts[j][1]]);break}
    }
  }
  return out
}
// The pieces of one word, as the tokenizer of BERT cuts it: lower case, no accents, every sign apart, then the longest pieces of the vocabulary.
export function pieces(word,vocab){
  const plain=word.replace(/[\u0000\ufffd]/gu,'').toLowerCase().normalize('NFD').replace(/\p{Mn}/gu,''),out=[]
  for(const run of plain.match(/[\p{P}$+<=>^`|~]|[\u4e00-\u9fff]|[^\s\p{C}\p{P}$+<=>^`|~\u4e00-\u9fff]+/gu)??[]){
    const chars=[...run],cut=[]
    if(chars.length>100){out.push(vocab.get('[UNK]'));continue}
    for(let i=0;i<chars.length;){
      let j=chars.length,id
      for(;j>i;j--)if((id=vocab.get((i?'##':'')+chars.slice(i,j).join('')))!==undefined)break
      if(id===undefined){cut.splice(0,cut.length,vocab.get('[UNK]'));break}
      cut.push(id);i=j
    }
    out.push(...cut)
  }
  return out
}
export function words({files,math,manifest,shared}){
  const {width}=math,{pieces:count,width:wide}=manifest.said??{}
  const source=files.has('said')?files:shared
  const body=source?.get('said'),vocab=new Map(source?.get('vocab.json')?.map((piece,i)=>[piece,i]))
  if(wide!==width||vocab.size!==count||body?.byteLength!==count*(4+width))throw Error('Mismatched table of words')
  const scales=new Float32Array(body,0,count),values=new Int8Array(body,4*count,count*width),known=new Map()
  function meaning(text){
    let sum=known.get(text)
    if(sum)return sum
    sum=vector(width)
    const own=text.split(/\s+/u).filter(Boolean)
    for(const word of own){
      const cut=pieces(word,vocab)
      for(const id of cut){const share=scales[id]/cut.length/own.length;for(let k=0;k<width;k++)sum[k]+=values[id*width+k]*share}
    }
    if(known.size>8192)known.clear()
    known.set(text,sum)
    return sum
  }
  const position=seed('rposition'),before=[seed('rpause'),seed('vbefore')],after=[seed('rpause'),seed('vafter')]
  const noLiveSource=Boolean(manifest.said?.noLiveSource)
  // For explicitly quoted inside-vocabulary labels (e.g. "me"), substitute a neutral proper-name token vector
  // so textVSA reads it in the same distribution as NAMES=0.5 training without conflating mention with pronoun use.
  const mentionTokens=['alder','birch','cedar','maple','oak','pine','willow','elm','ash','rowan','larch','aspen','hazel','beech','poplar','spruce','holly','juniper','cypress','sycamore','walnut','cherry','plum','peach','apple','pear','lemon','mango','olive','cobalt','amber','garnet','jasper','quartz','opal','jade','ruby','ivory','coral','indigo','violet','crimson','scarlet','silver','copper','bronze','pewter','granite','marble','slate','linen','cotton','velvet','flint','basalt','chalk','plaster','timber','canvas','mortar','gravel','pebble','harbor'].filter(t=>vocab.has(t))
  // For the wires of a message, counted from the first that is not known to every message: which are taken out, and what is added to the others.
  return rep=>{
    const first=rep.handles.length-rep.features.length,at=new Map(rep.handles.map((h,i)=>[h,i-first])),gone=new Set(),held=new Map(),{wires,markers=[],words:said,pauses,quotedWords}=rep.message
    for(const {id,type,slots} of wires){
      const cell=at.get(id)
      if(!(cell>=0))continue
      if(takenOut(type))gone.add(cell)
      else if(type==='vm.value'){
        const text=String(slots.find(([key])=>key==='text')?.[2]??''),places=[]
        for(const [from,to] of spans(said,text)){
          for(let k=from;k<=to;k++)places.push([position,seed('vPLACE '+Math.min(k,most-1))])
          if(pauses[from])places.push(before)
          if(pauses[to+1]??true)places.push(after)
        }
        const semanticText=quotedWords?.has(text)&&mentionTokens.length?mentionTokens[seed(text.toLowerCase())%mentionTokens.length]:text
        held.set(cell,{places,meaning:meaning(semanticText)})
      }
    }
    if(noLiveSource)for(const {id,type} of markers){
      if(type!=='profile.live-source')continue
      const cell=at.get(id)
      if(cell>=0)gone.add(cell)
    }
    return {gone,held}
  }
}
