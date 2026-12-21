// Check the wire-level execution boundary. The collection inventory separately
// checks arrays, maps and dictionaries, including the isolated old experiment.
import acorn from 'internal/deps/acorn/acorn/dist/acorn'
import {readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const root=join(import.meta.dirname,'../wireVMTools')
const known=JSON.parse(readFileSync(join(root,'../tests/audit/protocol-patterns.json')))
const inputs=new Map([
  ['common/inference.mjs:request','modelInputs'],
  ['common/request.mjs:expandedRequest','modelInputs'],
  ['profiling/frames.mjs:modelInputs','prompt'],
  ['common/prompt.mjs:prompt','clean']
])
const paramNames=/^(?:text|message|userText|requestText|userMessage|rawMessage|rawText|utterance|originalText|transcript)$/i
const nonRequests=new Set([
  'common/library-acts.mjs:need','common/parser.mjs:constructor','common/parser.mjs:fail',
  'common/sop-world-instance.mjs:require','common/sop-world-instance.mjs:fromSOP',
  'diagram/svg.mjs:label','profiling/frames.mjs:fold','profiling/identity.mjs:receipt',
  'diagram/bulk/provider.mjs:result',
  'common/knowledge-context.mjs:verified','common/restore-menu.mjs:restoreMenu',
  'common/parser.mjs:scan','common/parser.mjs:tokenize','common/parser.mjs:parse',
  'common/state.mjs:restore','diagram/scene.mjs:measure','diagram/svg.mjs:shape',
  'common/vm.mjs:answer','diagram/draw.mjs:answer','knowledge/index.mjs:need'
])
const failures=[]
function inspect(file,source){
  const patterns=[]
  const fail=(node,msg)=>failures.push(file+':'+node.loc.start.line+' '+msg)
  function walk(node,parent,scope='',raw=false){
    if(!node||typeof node!=='object')return
    const prop=node.computed?node.property?.value:node.property?.name
    if(node.type==='MemberExpression'&&paramNames.test(prop)&&
       !(file==='common/parser.mjs'&&prop==='message'&&node.object.object?.name==='errors')&&
       !(prop==='message'&&['error','err','e'].includes(node.object.name))&&
       !(file==='misc/reply.mjs'&&prop==='text'&&node.object.name==='entry'))
      fail(node,'Undeclared access to '+prop)
    if(node.type==='ImportExpression'||node.type==='ImportDeclaration'||node.type.startsWith?.('Export')){
      if(node.type==='ImportExpression'&&node.source?.type!=='Literal')fail(node,'Dynamic tool import')
      if(/discovery\/|models\/profiling\//.test(node.source?.value??''))fail(node,'Legacy profile import')
    }
    if(node.type==='Literal'&&node.regex)patterns.push(node.raw)
    if(node.callee?.name==='RegExp'||node.callee?.name==='eval'||node.callee?.name==='Function')
      fail(node,'Runtime pattern or code construction')
    if(node.type==='CallExpression'&&node.callee.name==='wrap'){
      if(node.arguments.length!==5||node.arguments[3]?.name!=='undefined')fail(node,'Message passed to extension')
    }
    if(node.params){
      const name=node.id?.name??parent?.id?.name??parent?.key?.name??'<anonymous>'
      const owner=file+':'+name
      const names=param=>{
        if(param.type==='AssignmentPattern')return names(param.left)
        if(param.type==='RestElement')return names(param.argument)
        if(param.type==='ObjectPattern')return param.properties.flatMap(p=>[p.key?.name,...names(p.value??p)])
        if(param.type==='ArrayPattern')return param.elements.filter(Boolean).flatMap(names)
        return [param.name]
      }
      for(const param of node.params){
        if(names(param).some(n=>paramNames.test(n))&&!inputs.has(owner)&&!nonRequests.has(owner))
          fail(param,'Tool parameter may be a request: '+owner)
      }
      if(inputs.has(owner)){scope=owner;raw=true}
    }
    if(raw&&node.type==='Identifier'&&node.name==='text'){
      const allowed=parent.params?.includes(node)||
        (parent.type==='CallExpression'&&parent.callee.name===inputs.get(scope)&&parent.arguments.includes(node))||
        (scope==='profiling/frames.mjs:modelInputs'&&parent.type==='BinaryExpression'&&
          parent.operator==='==='&&parent.right.name==='undefined')
      if(!allowed)fail(node,'Undeclared use of request text in '+scope)
    }
    for(const value of Object.values(node)){
      if(Array.isArray(value))for(const child of value)walk(child,node,scope,raw)
      else if(value?.type)walk(value,node,scope,raw)
    }
  }
  walk(acorn.parse(source,{ecmaVersion:'latest',sourceType:'module',locations:true}))
  if(JSON.stringify(known[file]??[])!==JSON.stringify(patterns))
    failures.push(file+' contains an unreviewed pattern')
}
const files=readdirSync(root,{recursive:true}).filter(f=>f.endsWith('.mjs')&&!f.startsWith('profiling/discovery/'))
for(const file of files)inspect(file,readFileSync(join(root,file),'utf8'))
for(const file of Object.keys(known))assert(files.includes(file),'Unknown pattern owner '+file)
if(failures.length)throw Error(failures.join('\n'))
for(const bad of ['function draw(userMessage){}','function draw({text:body}){}','const x=ctx.text','const x=/make/','wrap(rt,s,r,text,b)',
  "import('./discovery/open.mjs')","const z=new RegExp('link')"]){
  inspect('probe.mjs',bad)
  assert(failures.length>0,'Boundary probe escaped: '+bad)
  failures.length=0
}
console.log('Checked request parameters, extensions, imports and literal patterns in '+files.length+' runtime files.')
