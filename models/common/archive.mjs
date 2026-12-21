const dec=new TextDecoder()
export async function unpack(zip){
  const view=new DataView(zip), result=new Map()
  let p=0
  while(view.getUint32(p,true)===0x04034b50){
    if(view.getUint16(p+8,true)!==8)throw Error('Unsupported compression')
    const n=view.getUint16(p+26,true)
    const key=dec.decode(new Uint8Array(zip,p+30,n))
    const begin=p+30+n+view.getUint16(p+28,true), end=begin+view.getUint32(p+18,true)
    const stream=new Blob([zip.slice(begin,end)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
    const content=await new Response(stream).arrayBuffer()
    if(content.byteLength!==view.getUint32(p+22,true))throw Error('Incomplete archive')
    result.set(key,key.endsWith('.json')?JSON.parse(dec.decode(content)):content)
    p=end
  }
  return result
}
