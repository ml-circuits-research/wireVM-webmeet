// Frozen English sentence encoder. Only model parameters are cached across requests.
import {matrices,gelu,add,dot,vector} from '../common/tensors.mjs'
import {unpack} from '../common/archive.mjs'

export function normalize(x){
  const n=Math.sqrt(dot(x,x))||1
  return x.map(v=>v/n)
}

function tokenize(text,vocab){
  const input=text.toLowerCase().normalize('NFD').replace(/\p{Mn}/gu,'')
  const ids=[vocab['[CLS]']]
  for(const word of input.match(/[\p{L}\p{N}]+|[^\s\p{C}]/gu)??[]){
    if(word.length>100){ids.push(vocab['[UNK]']);continue}
    const chunks=[]
    for(let i=0;i<word.length;){
      let j=word.length,id
      while(j>i){
        const part=(i?'##':'')+word.slice(i,j)
        if(Object.hasOwn(vocab,part)){id=vocab[part];break}
        j--
      }
      if(id===undefined){chunks.splice(0,chunks.length,vocab['[UNK]']);break}
      chunks.push(id)
      i=j
    }
    ids.push(...chunks)
    if(ids.length>=127)break
  }
  return [...ids.slice(0,127),vocab['[SEP]']]
}

export async function sentenceEncoder(zip,wasm){
  const files=await unpack(zip)
  const vocab=files.get('vocab.json'),weights=files.get('weights')
  const {'embeddings.word_embeddings.weight':words,...tensors}=files.get('manifest.json')
  // Keep the large vocabulary table quantized. Expand only tokens in the current request.
  const [count,d]=words.shape
  const scales=new Float32Array(weights,words.offset,count)
  const values=new Int8Array(weights,words.offset+count*4,count*d)
  const offset=words.offset+count*(4+d)
  if(words.offset!==0||d!==384)throw Error('Incompatible sentence encoder')
  for(const spec of Object.values(tensors))spec.offset-=offset
  const {mat,row,norm}=await matrices(wasm,tensors,weights.slice(offset),1e-12)
  const tokenType=row('embeddings.token_type_embeddings',0)
  function embed(id,i){
    const x=vector(d),p=row('embeddings.position_embeddings',i)
    for(let k=0;k<d;k++)x[k]=values[id*d+k]*scales[id]+tokenType[k]+p[k]
    return norm('embeddings.LayerNorm',x)
  }
  function block(xs,prefix){
    const ax=prefix+'attention.'
    const keys=xs.map(x=>mat(ax+'self.key',x))
    const vals=xs.map(x=>mat(ax+'self.value',x))
    const scores=vector(xs.length)
    const head=32
    return xs.map(x=>{
      const q=mat(ax+'self.query',x),y=vector(d)
      for(let h=0;h<d;h+=head){
        let best=-Infinity
        for(let j=0;j<keys.length;j++){
          let sum=0
          for(let k=h;k<h+head;k++)sum+=q[k]*keys[j][k]
          scores[j]=sum/Math.sqrt(head)
          if(scores[j]>best)best=scores[j]
        }
        let total=0
        for(let j=0;j<scores.length;j++)total+=scores[j]=Math.exp(scores[j]-best)
        for(let j=0;j<vals.length;j++){
          const weight=scores[j]/total
          for(let k=h;k<h+head;k++)y[k]+=vals[j][k]*weight
        }
      }
      const z=norm(ax+'output.LayerNorm',add(x,mat(ax+'output.dense',y)))
      return norm(prefix+'output.LayerNorm',add(z,mat(prefix+'output.dense',gelu(mat(prefix+'intermediate.dense',z)))))
    })
  }
  const encode=text=>{
    let xs=tokenize(text,vocab).map(embed)
    for(let layer=0;layer<6;layer++)xs=block(xs,'encoder.layer.'+layer+'.')
    return normalize(xs.reduce(add,vector(d)))
  }
  encode.recognized=word=>Object.hasOwn(vocab,word)
  return encode
}
