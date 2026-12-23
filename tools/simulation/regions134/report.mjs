import {table} from './files.mjs'

const transition=(p,f)=>[p.outcome[f].rightOnly,p.outcome[f].leftOnly].join(' / ')
const tally=(v,k)=>v?.[k]??0
const countWins=(t,k)=>['B','I','C'].map(a=>t.totals[a][k])
const roles=['B','I','C','N']

export function markdown(summary){
  const {tables}=summary
  const edits=tables.edit,rest=tables.noEdit
  const main=edits.hindsight.completeSemantic
  const sort=(a,b)=>a.localeCompare(b,'en',{numeric:true})
  const reports=keys=>keys.filter(k=>tables[k]).map(k=>[k,tables[k]])
  const select=prefix=>Object.keys(tables).filter(k=>k.startsWith(prefix)).sort(sort)
  const populations=reports(['edit','noEdit','single','multi',...select('setup/')])
  const strata=reports(['edit','noEdit','single','multi',...select('setup/'),...select('graph/'),...select('edits/'),
    'teacher/accepted','teacher/failed','B/whole','B/split','B/separated','B/lost','B/otherSplit',
    'C/whole','C/split','C/separated','C/lost','C/otherSplit',...select('partition/')])
  const first=edits.labels.first,raw=edits.labels
  const parts=[
    '# What changing the input partition actually recovered','',
    'All 2,307 development assignments use the same paths100 wireVSS policy. There were '+
      main.matched+' drawings and '+rest.hindsight.completeSemantic.matched+' remarks with all three outcomes. '+
      'Missing and failed inputs remain in the assigned counts. None entered a projection comparison as a success.',
    '',
    'B uses boundary92. I keeps the input intact. C uses every structural component. '+
      'These runs have the same five parameter rules. N keeps the B partition and disables only name completion. '+
      'The N result is excluded from every projection bound.','',
    '## Real outputs','',
    'A completed graph satisfies the original completeSemantic measure. Strict also checks identifiers, automatic placement, revision and focus. '+
      'Only clean strict requires both strict equality and clean completion. '+
      'The broad unasked column follows networks115. The tolerance93 column permits a wrong name in an available slot and a reversed arrow on the same pair as slips.','',
    table(['Group','Arm','Assigned','Seen','Complete','Semantic','Strict','Clean strict','Unasked','Tolerance93 unasked',
      'Original changed','Lost','After refusal','Question','Reversal','Missing endpoint'],
      populations.flatMap(([g,t])=>roles.map(k=>{
        const a=t.totals[k]
        return [g,k,t.assigned,a.observed,a.completeSemantic,a.semantic,a.strict,a.completeStrict,a.unasked,
          a.toleranceUnasked,a.originalChanged,a.lost,a.lossAfterRefusal,a.question,a.reversal,a.missingEnd]
      }))),
    '',
    '## Paired changes and hindsight limits','',
    'Each pair shows gains / losses in clean graph completion. Any is the maximum with advance knowledge of which one whole outcome is correct. '+
      'None counts observed requests where all three failed. Neither value measures a learned selector. '+
      'The last two columns count unasked outcomes present in all three, a separate minimum.','',
    table(['Group','Assigned','Paired','B','I','C','B to I','B to C','I to C','Any','None','Unavoidable unasked','Tolerance93'],
      strata.map(([g,t])=>{
        const h=t.hindsight.completeSemantic
        return [g,t.assigned,h.matched,...countWins(t,'completeSemantic'),
          ...['BI','BC','IC'].map(p=>transition(t.paired[p],'completeSemantic')),
          h.any,h.none,t.hindsight.unasked.all,t.hindsight.toleranceUnasked.all]
      })),
    '',
    'A single fixed projection can reach '+main.bestFixed+' clean drawings on the matched cases. '+
      'Allowing one hindsight choice per typed graph gives '+main.bestPerGraph+', one per family gives '+
      main.bestPerFamily+', and one per request gives '+main.any+'. The last choice adds '+
      main.aboveB+' to B and '+main.aboveBestFixed+' to the best fixed projection. '+
      'Graph categories come from expected outcomes. They cannot serve as inference inputs.','',
    'The eight binary patterns use B, I and C in that order. One indicates clean completion.','',
    table(['Group','000','001','010','011','100','101','110','111'],populations.map(([g,t])=>
      [g,...Array.from({length:8},(_,i)=>t.hindsight.completeSemantic.patterns[i.toString(2).padStart(3,'0')])])),
    '',
    '## Which unasked changes disappear?','',
    'Between matched runs, a prevented change can mean the drawing was completed, the board was left unchanged, or a different partial result occurred. '+
      'An unchanged result with clean completion is counted only in the completed column.','',
    table(['Group','Pair','Rule','Avoided','Completed','Unchanged','Other','Introduced','Previously complete'],
      reports(['edit','noEdit']).flatMap(([g,t])=>['BI','BC','IC','NB'].flatMap(p=>
        ['unasked','toleranceUnasked'].map(k=>{
          const {avoided:a,introduced:b}=t.paired[p].harm[k]
          return [g,p,k,a.n,a.restored,a.unchanged,a.other,b.n,b.restored]
        })))),
    '',
    'For each pair of projection runs, count families gaining or losing more clean drawings. '+
      'The range drops one family at a time. It describes concentration of the change, with no independence claim.','',
    table(['Pair','Family gains','Losses','Ties','Net','Range','Identical partition','Different program','Different board or focus'],
      ['BI','BC','IC'].map(p=>{
        const a=edits.paired[p],h=a.support.completeSemantic
        return [p,h.positive,h.negative,h.tied,h.net,h.omitOneRange?.join(' to '),a.same.n,a.same.callsDiffer,a.same.boardDiffers]
      })),
    '',
    '## Can one part still refer to both ends?','',
    'Each group below needs exact current value addresses for the assigned endpoint names. Existing handles can still connect nodes across groups. '+
      'Coverage is measured independently of the selected tool. An endpoint missing from the intact reading has its own category. '+
      'The separated row combines sourceFirst and targetFirst. Do not sum those three rows together.','',
    table(['Arm','Split requests','Intact names','Lost names','Arrows','Separated'],['B','C'].map(k=>{
      const t=edits.exposure[k]
      return [k,t.split,t.intact,t.lost,t.arrows,t.separated]
    })),
    '',
    table(['Arm','Endpoint availability','Arrows','Delivered','Both with I','Only this arm','Only I','Neither','Missing I'],
      ['B','C'].flatMap(k=>Object.entries(edits.exposure[k].byStatus).map(([label,v])=>{
        const a=v.versus.I
        return [k,label,v.assigned,v.delivered,a.both,a.leftOnly,a.rightOnly,a.neither,a.unknown]
      }))),
    '',
    '## Separate name completion contrast','',
    'N to B enables the name rule. Every row here uses the same boundary92 grouping. '+
      'Attempts include retries. Proposals exclude the repeated terminal rejected request. '+
      'A requested hint names any assigned new node. A committed addition must appear in the recorded creation and survive its circuit.','',
    table(['Arm','Attempts','Retries','Proposals','Unresolved hints','Requested hints','Requested resolved','Requested additions',
      'Corrections','Committed corrections','Other label calls','Uncertain traces'],['N','B'].map(k=>{
      const r=raw[k]
      return [k,r.attempted,r.retries,r.proposals,r.unavailable,r.assignedHints,r.assignedResolutions,r.assignedAdditions,
        r.corrections,r.committed,r.otherLabelCommands,r.missingTrace]
    })),
    '',
    'Only the first correction after a verified common call prefix is paired locally. '+
      'An assigned label on both sides could still name two different requested nodes. '+
      'Later board changes can include different command choices and transaction outcomes.','',
    table(['Evidence','Gained','Lost','Both','Neither','Unknown'],[
      ['All corrections, assignment membership',raw.B.correctedMembership],
      ['Committed corrections, assignment membership',raw.B.committedMembership],
      ['First correction, assignment membership',first.membership],
      ['First correction, requested node committed',first.assignedAdded]].map(([g,v])=>
      [g,...['gained','lost','both','neither','unknown'].map(k=>tally(v,k))])),
    '',
    table(['First divergence','Paired','Different program','Different board or focus','Complete gains','Complete losses',
      'Unasked avoided','Unasked introduced'],Object.entries(raw.after).map(([key,v])=>[key,v.paired,
        v.programDifferent,v.sceneOrFocusDifferent,tally(v.complete,'gained'),tally(v.complete,'lost'),
        tally(v.unasked,'lost'),tally(v.unasked,'gained')])),
    '',
    '## What could flatter these results?','',
    'The networks are visible development examples, and their wording and structures can resemble training. '+
      'A goal omitted by an author still counts. Differences in split outcomes include changes to history and transaction boundaries. '+
      'A correct picture can hide failed intermediate calls. Lax matching of new labels can conceal a serious naming error. '+
      'Address availability cannot establish why a projection failed. Choosing with knowledge of each target overstates what a real selector could do.',
    '',
    'The summary holds all paired counts and source hashes. The compressed rows link every assignment to its packet and offset. '+
      'The records retain actual corrections separately from the final scores.','']
  return parts.join('\n')
}
