// Shared by the review build, the joint policies of the first page and the packer, which carries out the turns
// before an old training row as they were recorded: the settings of 23 December 2026.
export const editorParameters=Object.freeze(['name','arrow','property','size'])
export function editorExecution(parameters=editorParameters){
  return {
    partialResults:true,discussionFocus:true,
    parameterRules:Object.fromEntries(parameters.map(key=>[key,true]))
  }
}

// One description of how a model is run, by version. An archive names its version; the page, the review build,
// the loader, the data builders and the measuring scripts read it here and set nothing else. The tools hold the
// version of the page only. An archive of another version does not open: its versions 1 to 19 and what each of them
// changed are in the history of this file, up to 7f7b2ce.
export const executions=Object.freeze({
  20:Object.freeze({
    host:Object.freeze({
      partialResults:true,
      discussionFocus:true,
      // The rules by which a tool reads its parameters from the message (wireVMTools/diagram/parameters/index.mjs).
      parameterRules:Object.freeze({name:true,arrow:true,pairs:true,property:true,size:true,lookup:true,delete:true,layout:true,series:true,clear:true,negation:true}),
      // A name that is not on the drawing is answered with a statement, and a node that is named and that nothing
      // acted on is told.
      statesMisses:true,statesUntouched:true,
      // A node or an arrow that is already there is not drawn a second time.
      reuseNodes:true,reuseArrows:true,
      // The virtual machine keeps a register of the conversation and resolves from it what points back at it.
      conversationRegister:true,
      // The policy is shown the current request and the results of its own calls. The drawing is hidden and no
      // earlier message is shown: the tools read the drawing.
      inputView:Object.freeze({world:'rest',requests:false,replies:false}),
      // The values a tool can be pointed at are laid out in the order of the text, not by their spelling.
      valueOrder:'text',
      // A layout of the whole drawing chooses which node stands where, so that arrows cross each other and run over
      // other nodes as little as possible, and a tree or a flow orders every row by the row above (scene.mjs).
      layoutOrder:true,
      // An acknowledgement is worded anew at every reply (wireVMTools/misc/acknowledge.mjs).
      variedReplies:true,
      // A shape or a size that would make a node stand on another lays the drawing out again by its layout, where
      // the visitor has not placed the nodes by hand. A part arranged where other nodes stand moves to a free place.
      reshapeArranges:true,
      // The reply to an edit is a sentence about what changed (wireVMTools/diagram/said.mjs).
      fullReplies:true,
      // A row of nodes may be the target of an edit or an end of an arrow (selection-menu.mjs).
      setTargets:true,
      // A question about the drawing is answered in sentences.
      saidAnswers:true,
      // The lookup is also given a description that holds no name, "the last two", "the others" (described.mjs).
      describedLookup:true,
      // Two words that stand side by side and that the reading divides, and a text to be written that is no nominal,
      // are offered whole as values (wireVMTools/common/adjacent.mjs, said-values.mjs).
      adjacentValues:true,saidValues:true,
      // Off by default: when true, textVSA takes requests, vm.value candidates and tool chunks from syntacticChunker
      // instead of a syntax reading (wireVMTools/common/chunker-input.mjs).
      syntacticChunker:false,
      // Off by default: when true, dialog-reply runs smallTalk after the drawing part (models/textVSA/smalltalk.mjs).
      smallTalk:false
    }),
    // Both are read before the menu is compiled: the tools appended to the menu (extension-menu.mjs) and the slots
    // that take a row (selection-menu.mjs).
    extensions:true,
    setTargets:true,
    // The placeholders come from the reading of soplang-nlu: a word is the content of a name where the reading puts
    // it in a nominal, unless the list of words of the archive shows it. The list is made from the data and the books
    // of the tools with the rows of a fit (tools/simulation/starts162/shown-words.mjs). A word outside a nominal that
    // is not in the list is written as one code for an unknown word (models/common/placeholders.mjs).
    placeholders:'role',
    shown:'archive',
    unknown:'coded',
    splitter:'cutter-r3.json'
  })
})
