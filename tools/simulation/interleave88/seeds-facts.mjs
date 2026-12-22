// Candidate generation only. Obtain expected answers from the published SOP
// records, independently of the runtime query and answer implementation.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import initSQL from '../../../models/common/assets/sql/sql.mjs'
import {dataset} from '../../../models/common/release.mjs'
import {fact as readFact,normalizeTerm,verifyDatabase} from '../../../wireVMTools/common/knowledge-context.mjs'
import {parse} from '../../../wireVMTools/common/parser.mjs'
import {all,get} from '../../../wireVMTools/common/wires.mjs'
import {digest,literal} from '../backward31/core.mjs'

const assets=new URL('../../../models/common/assets/',import.meta.url)
const sha=x=>createHash('sha256').update(x).digest('hex')
const read=p=>JSON.parse(readFileSync(p))
const topics={
  'legs.value':'animal leg count', 'baby.value':'term for the animal’s young',
  'sound.value':'animal sound', 'habitat.value':'animal habitat',
  'habitat.in':'animal living in this habitat', 'eats.out':'animal diet',
  'eats.in':'animal eating this food','next.out':'next day of the week',
  'population.value':'recorded country population estimate, no year',
  'country.out':'country containing the city', 'capital.out':'national capital',
  'capital.in':'country with this capital'
}
export function factCalls(fact,priorCount=0){
  assert(Number.isSafeInteger(priorCount)&&priorCount>=0)
  const {entity,source,field,direction}=fact
  return [{type:'tool.knowledge-find',args:{query:literal(entity),source}},
    {type:'tool.knowledge-get',args:{batch:'batch.t'+(priorCount+1),field,direction}}]
}

function query(db,sql){
  const stmt=db.prepare(sql)
  const rows=[]
  try{while(stmt.step())rows.push(stmt.getAsObject())}finally{stmt.free()}
  return rows
}

// Check the archive against the original source file as well as the SQL index.
// A source path in a citation predates the move under worlds/common.
function readSource(row,cache){
  const path=row.path.replace(/^worlds\//,'worlds/common/')
  assert(path.startsWith('worlds/common/k.')&&!path.includes('..'))
  if(!cache.has(path)){
    const data=readFileSync(join(dataset,path))
    assert.equal(sha(data),row.digest,path)
    const wires=parse(data.toString(),{ordered:true})
    cache.set(path,new Map(wires.map(w=>[w.id,w])))
  }
  const source=cache.get(path).get(row.id)
  assert(source,row.id)
  const raw=readFact(source)
  const [snapshot]=parse(row.sop,{ordered:true})
  assert.deepEqual(raw,readFact(snapshot))
  return raw
}

// Ignore unsupported projection routes. Require a single complete cited record
// per subject, field and direction, even if multiple sources agree on a value.
export async function factCandidates(sources={}){
  const blob=readFileSync(new URL('knowledge/catalog.json',assets))
  const build=read(join(dataset,'worlds/knowledge/build.json'))
  assert.equal(sha(blob),build.catalog)
  sources.knowledgeCatalog=build.catalog
  const catalog=JSON.parse(blob)
  assert.equal(catalog.access,readFileSync(join(dataset,'worlds/knowledge/access.sop'),'utf8'))
  const contract=read(new URL('../../../tests/lineage/simulation/conversationPlans38/contract.json',import.meta.url))
  assert.equal(contract.split,'train')
  const routes=contract.knowledge.filter(t=>t.supportedDirection&&t.relevantSource)
  const SQL=await initSQL({wasmBinary:readFileSync(new URL('sql/sql.wasm',assets))})
  const candidates=new Map(),cache=new Map(),windows=new Map()
  const keyFor=(source,entity)=>JSON.stringify([source,normalizeTerm(entity)])
  for(const source of new Set(routes.map(t=>t.source))){
    const domain=source.slice('knowledge.'.length)
    const items=catalog.domains[domain]
    assert.deepEqual(items,build.domains[domain])
    for(const item of items){
      const bytes=readFileSync(join(dataset,'worlds/common/catalog',item.file))
      const db=new SQL.Database(await verifyDatabase(bytes,item.sha256,item.unpacked))
      try{
        db.run('PRAGMA query_only=ON')
        for(const t of query(db,'SELECT t.key AS term, count(*) AS n, sum(length(cast(f.sop AS blob))+1) AS bytes FROM term t JOIN fact f ON t.hit=f.rowid GROUP BY t.key')){
          const k=keyFor(source,t.term)
          const window=windows.get(k)??{n:0,bytes:0}
          window.n+=t.n
          window.bytes+=t.bytes
          windows.set(k,window)
        }
        const filter=routes.filter(t=>t.source===source)
        const kinds=[...new Set(filter.map(t=>t.kind))]
        assert(kinds.every(k=>/^[a-z.]+$/.test(k)))
        const where=kinds.map(k=>"instr(f.sop,' "+k+" ')>0").join(' OR ')
        const sql='SELECT f.id,f.sop,f.partial,s.path,s.digest,s.license FROM fact f JOIN source s ON f.source=s.rowid WHERE '+where+' ORDER BY f.rowid'
        for(const row of query(db,sql)){
          const wire=readSource(row,cache)
          const subject=get(wire,'name'),sources=all(wire,'core.source')
          assert(subject&&sources.length)
          for(const {kind,field,direction} of filter){
            if(wire.type!==kind)continue
            const key=field.slice(3)
            const values=all(wire,key).map(String)
            if(!values.length)continue
            const inverse=direction==='direction.in'
            for(const entity of inverse?values:[subject]){
              const group=JSON.stringify([source,field,direction,normalizeTerm(entity)])
              const topic=topics[key+'.'+direction.slice(10)]
              assert(topic,group)
              const answer=inverse?[subject]:values
              const value=answer.join(', ')
              const citation={record:wire.id,sources,path:row.path,sha256:row.digest,license:row.license}
              const target={id:'fact88-'+digest(group).slice(0,20),source,field,direction,entity,
                value,values:answer,subject,recordValues:values,citation,answer:value+' ['+sources.join(', ')+']',
                guide:{entity,topic}}
              if(!candidates.has(group))candidates.set(group,[])
              candidates.get(group).push({target,partial:row.partial})
            }
          }
        }
      }finally{db.close()}
    }
  }
  const facts=[]
  for(const entries of candidates.values()){
    if(entries.length!==1||entries[0].partial)continue
    const {target}=entries[0]
    const window=windows.get(keyFor(target.source,target.entity))
    if(!window||window.n>catalog.maxFacts||window.bytes>catalog.maxBytes)continue
    if(!target.value||normalizeTerm(target.entity)===normalizeTerm(target.value))continue
    target.calls=factCalls(target)
    facts.push(target)
  }
  return facts
}
