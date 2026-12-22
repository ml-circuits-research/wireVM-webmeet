// Inspect stored counts. No model, reader or training dataset is needed.
import {readFile} from 'node:fs/promises'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const [scope='all',kind='summary',subject='all',prefix='']=process.argv.slice(2)
assert(['original','paired','extended','all'].includes(scope))
const path=new URL('../../../tests/lineage/simulation/mixed35/'+scope+'.json',import.meta.url)
const s=JSON.parse(await readFile(path))
const bytes=gunzipSync(await readFile(new URL(path.href+'.gz')))
assert.equal(createHash('sha256').update(bytes).digest('hex'),s.ledgerDigest)
const d=JSON.parse(bytes)
const print=(fact,n,total,code)=>{
  if(!fact.startsWith(prefix))return
  const [verdict,reason]=d.reasons[code]??['','']
  console.log([fact,n,total,verdict,reason].join('\t'))
}
switch(kind){
  case 'summary':
    console.log(scope,'training only',s.n,'turns',s.missingDirections.length,'direction gaps')
    console.table(s.outcomes)
    console.table(s.scoreCounts)
    console.log(s.wantedEmpty.length,'wanted gaps requiring a wider training audit')
    break
  case 'pending':
    for(const [situation,fact,key] of s.wantedEmpty)console.log([situation,fact,d.reasons[key][1]].join('\t'))
    for(const gap of s.missingDirections)console.log(['all',gap,'No confirmed answer in this direction'].join('\t'))
    break
  case 'situations':
    d.situations.forEach((key,i)=>console.log(key,d.denominator[i]))
    break
  case 'pair':{
    const i=d.situations.indexOf(subject)
    assert(i>=0,'Unknown situation '+subject)
    d.programs.forEach((fact,j)=>print(fact,d.counts[i][j],d.denominator[i],d.reasonsByPair[i][j]))
    break
  }
  case 'position':{
    const i=Number(subject)
    assert(Number.isInteger(i)&&i>=1&&i<=d.unseenPositions.to)
    const row=d.byPosition[i-1]
    if(!row)console.log('No programs reached position',i)
    else d.positionFacts.forEach((k,j)=>print(d.programs[k],row.numbers[j],row.eligible,row.codes[j]))
    break
  }
  case 'arguments':
    for(const x of d.argumentsWithinOp)print(x.fact,x.turns,x.eligible,x.verdict)
    break
  case 'axis':
    console.table(s.axis)
    break
  default:throw new Error('Use summary, pending, situations, pair, position, arguments or axis.')
}
