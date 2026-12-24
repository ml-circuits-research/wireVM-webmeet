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
//   3  under test: version 2 with the structure words found by one rule in both batches, the written requests of
//      starts162 and the earlier rows. The list of version 2 came from the new batch alone and hid one use in five
//      of the structure words of the earlier rows, command words such as select, duplicate and resize among them.
//   4  under test: version 2 where every word of a label that is on the drawing is a name whatever the list says.
//      The list alone leaves a name made of common words unmasked. Tried once together with a much longer list and
//      dropped with it; this is the idea alone.
const light=Object.freeze({...editorExecution(),statesMisses:true,reuseNodes:true,
  parameterRules:Object.freeze({name:'whole',arrow:true,pairs:true,property:true,size:true,lookup:true}),
  // The virtual machine keeps a register of the conversation and resolves from it what points back at it.
  conversationRegister:true,
  // The policy is shown the current request and the results of its own calls. The drawing is hidden and no
  // earlier message is shown: the tools read the drawing.
  inputView:Object.freeze({world:'rest',requests:false,replies:false}),
  // The values a tool can be pointed at are laid out in the order of the text, not by their spelling.
  valueOrder:'text'})
export const executions=Object.freeze({
  1:Object.freeze({host:editorExecution()}),
  2:Object.freeze({
    host:light,
    words:'structure-words.json',
    // The list is fixed with the version: a model run with other words would be shown another input.
    wordsSha256:'6c7a79597545a25c076cab8faa6ca8610091332f8631331da97d1fc2e83644af',
    splitter:'cutter-r3.json'
  }),
  3:Object.freeze({
    host:light,
    words:'structure-words-both.json',
    wordsSha256:'67b0e9c7e5ec8ba0f11154749d164b9077f1064dedb668b980340b40b165cb4d',
    splitter:'cutter-r3.json'
  }),
  4:Object.freeze({
    host:light,
    words:'structure-words.json',
    wordsSha256:'6c7a79597545a25c076cab8faa6ca8610091332f8631331da97d1fc2e83644af',
    splitter:'cutter-r3.json',
    labelWords:true
  })
})
