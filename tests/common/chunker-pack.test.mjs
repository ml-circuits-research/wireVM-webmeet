import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {words,takenOut} from '../../models/textVSA/words.mjs'
import {wire,str,ref,atom} from '../../wireVMTools/common/wires.mjs'
import {sentences} from '../../tools/simulation/starts162/translate.mjs'
import {chunkReading} from '../../models/common/chunker-reading.mjs'
import {loadChunker} from '../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs'
import {initial,start} from '../../wireVMTools/diagram/scene.mjs'

function fakeSaidWords(manifest){
  const vocab=['[UNK]','hello','world']
  const width=4,count=vocab.length
  const buf=new ArrayBuffer(count*(4+width))
  const scales=new Float32Array(buf,0,count).fill(1)
  new Int8Array(buf,4*count,count*width).fill(1)
  void scales
  const files=new Map([['said',buf],['vocab.json',vocab]])
  return words({files,math:{width},manifest})
}

test('takenOut and textVSA/words strip profile.live-source only when manifest.said.noLiveSource is true',()=>{
  assert.equal(takenOut('syntax.nominal'),true)
  assert.equal(takenOut('vm.evidence'),true)
  assert.equal(takenOut('profile.live-source'),false)
  assert.equal(takenOut('profile.live-source',true),true)

  const rep={
    handles:['c0','user','u0.x0','literal.hello','source.1.u0.x0'],
    features:[null,null,null,null],
    message:{
      wires:[
        wire('user','channel.turn',atom('speaker','user')),
        wire('u0.x0','syntax.nominal',str('head','hello')),
        wire('literal.hello','vm.value',str('text','hello'),ref('source','u0.x0'))
      ],
      markers:[
        wire('source.1.u0.x0','profile.live-source',atom('turn',1),str('wire','u0.x0'),ref('syntax','u0.x0'))
      ],
      words:['hello'],
      pauses:[true]
    }
  }
  const pubRead=fakeSaidWords({said:{pieces:3,width:4}})
  const pubRes=pubRead(rep)
  assert.equal(pubRes.gone.has(1),true)   // u0.x0 syntax.nominal
  assert.equal(pubRes.gone.has(3),false)  // profile.live-source KEPT for published textVSA
  assert.equal(pubRes.held.has(2),true)   // literal.hello vm.value

  const chunkRead=fakeSaidWords({said:{pieces:3,width:4,noLiveSource:true}})
  const chunkRes=chunkRead(rep)
  assert.equal(chunkRes.gone.has(1),true) // u0.x0 syntax.nominal
  assert.equal(chunkRes.gone.has(3),true) // profile.live-source STRIPPED when noLiveSource=true
  assert.equal(chunkRes.held.has(2),true) // literal.hello vm.value
})

test('translate.mjs round-trips serialized multi-part chunker readings',()=>{
  const weights='models/textVSA/weights/chunker-i8.sc.gz'
  let bytes
  try{bytes=readFileSync(weights)}catch{return}
  return loadChunker(bytes).then(chunker=>{
    const reading=chunkReading('Add Kiln. Thanks a lot!',chunker.read('Add Kiln. Thanks a lot!'))
    assert.equal(reading.fromChunker,true)
    const syntax=reading.map(u=>u.map(w=>['@'+w.id,w.type,...w.slots.map(([k,t,v])=>k+'='+(t==='ref'?'$'+v:t==='str'?JSON.stringify(v):v))].join(' ')).join('\n')).join(' || ')
    const sourceOrder=reading.length>1?reading.map(u=>u.sourceOrder):reading[0].sourceOrder
    const chunks=reading.length>1?reading.map(u=>u.chunks):reading[0].chunks
    const rebuilt=sentences(syntax,JSON.parse(JSON.stringify(sourceOrder)),JSON.parse(JSON.stringify(chunks)))
    assert.equal(rebuilt.fromChunker,true)
    assert.equal(rebuilt.length,reading.length)
    for(let i=0;i<reading.length;i++){
      assert.deepEqual([...rebuilt[i]],[...reading[i]])
      assert.deepEqual(rebuilt[i].sourceOrder,reading[i].sourceOrder)
      assert.deepEqual(rebuilt[i].chunks,reading[i].chunks)
      assert.equal(rebuilt[i].fromChunker,true)
    }
  })
})

test('reread-chunker upgrades courtesy-only speech.ack rows and keeps non-courtesy remarks as speech.ack',()=>{
  const weights='models/textVSA/weights/chunker-i8.sc.gz'
  let shown
  try{readFileSync(weights);shown=readFileSync('runs/v41/shown-words.json')}catch{return}
  void shown
  const dir=mkdtempSync(join(tmpdir(),'reread-courtesy-'))
  try{
    const scene=start(initial([['Kiln','grey']])).scene
    const makeRow=(id,say)=>({
      id,parent:'p-'+id,writer:'test',split:'train',say,
      syntax:'',sourceOrder:[],history:[],scene,focus:'',after:scene,
      calls:[{type:'tool.dialog-reply',args:{choice:'speech.ack',source:'user'}}]
    })
    const inFile=join(dir,'in.jsonl'),outFile=join(dir,'out.jsonl'),skipFile=join(dir,'skip.jsonl')
    writeFileSync(inFile,[
      makeRow('r1','Thanks a lot!'),
      makeRow('r2','Good morning!'),
      makeRow('r3','Sorry, my coffee went cold.'),
      makeRow('r4','Bye for now!')
    ].map(x=>JSON.stringify(x)).join('\n')+'\n')
    const stdout=execFileSync('node',['--import','./tools/simulation/starts162/hooks.mjs','tools/simulation/starts162/reread-chunker.mjs',inFile,outFile,skipFile],{
      env:{...process.env,WEBMEET_CHUNKER:weights,WEBMEET_EXECUTION:'20',WEBMEET_SHOWN:'runs/v41/shown-words.json',OMP_NUM_THREADS:'1'},
      encoding:'utf8'
    })
    const summary=JSON.parse(stdout.trim().split('\n').at(-1))
    assert.equal(summary.kept,4)
    assert.equal(summary.dropped,0)
    const rows=readFileSync(outFile,'utf8').trim().split('\n').map(JSON.parse)
    assert.equal(rows[0].calls[0].args.choice,'speech.thanks')
    assert.equal(rows[1].calls[0].args.choice,'speech.greet')
    assert.equal(rows[2].calls[0].args.choice,'speech.ack')
    assert.equal(rows[3].calls[0].args.choice,'speech.bye')
    assert.ok(rows.every(r=>Array.isArray(r.chunks)&&r.chunks.length>0))
  }finally{
    rmSync(dir,{recursive:true,force:true})
  }
})
