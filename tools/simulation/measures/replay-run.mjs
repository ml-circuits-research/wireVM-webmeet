// browser-smoke.mjs SITE_DOCS OUT.json: the staged site in headless Chromium, its own session and workers, files served
// from the folder with no server. A few messages of each kind; what the visitor would see is written to OUT.json.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {resolve,extname} from 'node:path'
import {pathToFileURL} from 'node:url'
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_PATH))
const [site,out]=process.argv.slice(2)
// MODEL: the model that answers, by the name it has in Settings. A fourth argument names a file with a part of the stories.
const mode=process.env.MODEL??'wireVSS'
const siteDir=resolve(site),url='https://ml-circuits-research.github.io/nlu-demo/'
const demos=JSON.parse(await readFile(process.argv[4]??resolve(siteDir,'demos.json'),'utf8'))
const conversations=demos.map(d=>d.turns.map(t=>t.say))
const browser=await chromium.launch({executablePath:process.env.CHROMIUM??'/usr/bin/chromium',headless:true})
const report={browser:browser.version(),site:siteDir,conversations:[]}
try{
  const page=await browser.newPage({viewport:{width:390,height:844}})
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e).slice(0,200)))
  await page.route(url+'**',async route=>{
    const path=resolve(siteDir,decodeURIComponent(new URL(route.request().url()).pathname.slice(new URL(url).pathname.length)))
    assert(path.startsWith(siteDir))
    if(path===siteDir)return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="en"></html>'})
    const mime={'.mjs':'text/javascript','.json':'application/json','.wasm':'application/wasm','.html':'text/html','.css':'text/css'}
    await route.fulfill({body:await readFile(path),contentType:mime[extname(path)]??'application/octet-stream'})
  })
  await page.goto(url)
  report.model=await page.evaluate(async mode=>{
    const {createSession}=await import('./session.mjs')
    const {default:meta}=await import('./model-comparison/webmeet.mjs')
    window.chat=await createSession('rvss','browser',()=>{},mode)
    return {mode,build:meta.build,joint:meta.joint[mode]}
  },mode)
  for(const turns of conversations){
    await page.evaluate(()=>window.chat.reset([]))
    const rows=[]
    for(const say of turns){
      rows.push(await page.evaluate(async text=>{
        const r=await window.chat.respond(text),state=window.chat.snapshot()
        return {say:text,reply:r.text,status:r.status,calls:String(r.program??'').split('\n').map(l=>l.replace(/^@t\d+ tool\./,'')).join(' ; '),ms:r.generationMs,
          nodes:r.board.objects.filter(o=>o.kind==='node').map(o=>o.label+(o.colour&&o.colour!=='grey'?' ['+o.colour+']':'')+(o.shape&&o.shape!=='rounded'?' ('+o.shape+')':'')),
          arrows:r.board.objects.filter(o=>o.kind==='edge').map(o=>{const l=k=>r.board.objects.find(n=>n.id===k)?.label;return l(o.start)+' > '+l(o.end)+(o.label?' "'+o.label+'"':'')}),
          layout:r.board.layout?.axis,
          profile:(state.modules?.profiling?.observations??[]).map(o=>o.axis+' '+o.score)}
      },say))
    }
    report.conversations.push(rows)
  }
  report.errors=errors
  await page.evaluate(()=>window.chat.close())
}finally{await browser.close()}
await writeFile(out,JSON.stringify(report,null,1)+'\n')
report.titles=demos.map(d=>d.id)
await writeFile(out,JSON.stringify(report,null,1)+'\n')
console.log('browser',report.browser,'| build',report.model.build,'| page errors',report.errors.length,report.errors.slice(0,3))
