// Shared by the browser release, review build and candidate loader. Older
// archived controls can still replay the settings recorded when they ran.
export const editorParameters=Object.freeze(['name','arrow','property','size'])
export function editorExecution(parameters=editorParameters){
  return {
    partialResults:true,discussionFocus:true,
    parameterRules:Object.fromEntries(parameters.map(key=>[key,true]))
  }
}

// One description of how a model is run, by version. An archive names its version; the page, the review build,
// the loader, the data builders and the measuring scripts read it here and set nothing else.
//   1  the page of 23 December 2026, wireVSS repair112.
//   2  under test, and fixed when a model is released with it: the node tool completes a name and reuses a node
//      that is already there, the arrow tool corrects a pair the text states, a name that is not on the drawing is
//      answered with a statement, words outside the structure words are numbered placeholders, and the splitter is
//      the retrained one. The two files are in tests/lineage/simulation/starts162.
export const executions=Object.freeze({
  1:Object.freeze({host:editorExecution()}),
  2:Object.freeze({
    host:{...editorExecution(),statesMisses:true,reuseNodes:true,
      parameterRules:{name:'whole',arrow:true,pairs:true,property:true,size:true,lookup:true}},
    words:'structure-words.json',
    splitter:'cutter-r3.json'
  })
})
