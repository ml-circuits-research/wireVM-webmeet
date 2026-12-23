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
//      answered with a statement, words outside the structure words are numbered placeholders, the policy is shown
//      the request without the drawing and without earlier messages, and the splitter is the retrained one. The two files are in tests/lineage/simulation/starts162.
export const executions=Object.freeze({
  1:Object.freeze({host:editorExecution()}),
  2:Object.freeze({
    host:{...editorExecution(),statesMisses:true,reuseNodes:true,
      parameterRules:{name:'whole',arrow:true,pairs:true,property:true,size:true,lookup:true},
      // The policy is shown the current request and the results of its own calls. The drawing is hidden and no
      // earlier message is shown: the tools read the drawing.
      inputView:{world:'rest',requests:false,replies:false},
      // The values a tool can be pointed at are laid out in the order of the text, not by their spelling.
      valueOrder:'text'},
    words:'structure-words.json',
    // The list is fixed with the version: a model run with other words would be shown another input.
    wordsSha256:'6c7a79597545a25c076cab8faa6ca8610091332f8631331da97d1fc2e83644af',
    splitter:'cutter-r3.json'
  }),
  // 4, a trial against 2 that changes one thing: what of the drawing the policy is shown. Version 2 hides every
  // wire of the drawing. Version 4 hides its content and keeps the register of the conversation: the node last
  // talked about, a question that is open, a selection. (3 was a trial of a longer list of words; it did not
  // lower the unasked changes and is deleted.) After the comparison one of 2 and 4 is deleted.
  4:Object.freeze({
    host:{...editorExecution(),statesMisses:true,reuseNodes:true,
      parameterRules:{name:'whole',arrow:true,pairs:true,property:true,size:true,lookup:true},
      inputView:{world:'register',requests:false,replies:false},
      valueOrder:'text'},
    words:'structure-words.json',
    wordsSha256:'6c7a79597545a25c076cab8faa6ca8610091332f8631331da97d1fc2e83644af',
    splitter:'cutter-r3.json'
  })
})
