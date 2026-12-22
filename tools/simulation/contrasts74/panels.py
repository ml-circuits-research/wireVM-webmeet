"""Run frozen graders with the current rVSS input transport in a separate tree.

The scoring source and fixtures stay untouched. The archived reader manifest is
needed by the old cache checks. Every new input is read from its real words
with the ordered bundle. Log all changes to SOP separately.
"""
from pathlib import Path
import hashlib,json,os,shutil,subprocess,sys,tempfile

workspace = Path(__file__).resolve().parents[4]
w = Path('wireVM-webmeet')
n = Path('nlu-demo/benchmarks/webmeet')
scripts = n/'scripts/context'
sim = w/'tools/simulation'
sha = lambda b: hashlib.sha256(b).hexdigest()
stage,suite,*options = sys.argv[1:]
# Freeze the pre-R84 execution profile for the matched training experiment.
os.environ['WEBMEET_ARCHIVE_CONTROL']='1'
drawing_studies=json.loads((Path(__file__).resolve().parents[1]/"mass38/drawing-studies.json").read_bytes())
assert stage in ('reading77','order74','segments81','intents85','opening86','blend86',*drawing_studies)
assert suite in ('cases','transfer','diagram','knowledge','replies','train')
assert (len(options)==3)==(suite=='train')
key='wireVSS-mass38-'+stage+'-731'
zipfile=w/'runs/mass38'/(key+'.zip')
entry=json.loads((workspace/zipfile.with_suffix('.json')).read_bytes())
assert entry['params']['sourceOrder'] and entry['sha256']==sha((workspace/zipfile).read_bytes())
dest = n/'results/context/stories35/controls'/key
tmp = Path(tempfile.mkdtemp(dir='/dev/shm',prefix=stage+'-'+suite+'-'))
for path in (w/'tools',n/'scripts'):
    shutil.copytree(workspace/path,tmp/path,ignore=shutil.ignore_patterns('__pycache__'))
for path in ('soplang-nlu','sop-llm-dataset',w/'models',w/'wireVMTools',w/'tests',w/'runs',
             w/'node_modules',n/'cases',n/'results'):
    if (workspace/path).exists():
        (tmp/path).symlink_to(workspace/path)
if suite in ('diagram','knowledge'):
    # Keep exactly the release used for validating the frozen input caches.
    archive=subprocess.check_output(['git','-C',workspace/'nlu-demo','archive',
        'bdda0842b0a8befbe4e4532df9840afec59132e6','docs/build/manifest.mjs','docs/build/nlu/soplang-nlu.mjs',
        'docs/build/nlu/rvss.zip','docs/build/nlu/soplang-nlu-assets.zip'])
    subprocess.run(['tar','-x','-C',tmp/'nlu-demo'],input=archive,check=True)
    assert sha((tmp/'nlu-demo/docs/build/nlu/soplang-nlu.mjs').read_bytes())=='fc79a9eda629c34bbd497400a213bc8040f6e8be6b82ff4a6b9e87a91fe06399'
else:
    (tmp/'nlu-demo/docs').symlink_to(workspace/'nlu-demo/docs')

if suite in ('cases','transfer'):
    program=sim/'lookup41/evaluate.mjs'
    expected='5481fd4c73adfdc4a3875f558c42e820b6bc77c6f8e0dfb9592632fb8c1784e5'
    args=['wireVSS',stage,suite]
    changes=[('rec.syntax=await readReply(r.text);syntax=sentences(rec.syntax)',
              'const read=await ordered(r.text);rec.syntax=read.syntax;syntax=read.rows')]
elif suite in ('diagram','knowledge'):
    program=scripts/'exchanges/panel.mjs'
    expected='150a70e45a55e65540164fefa693653b0f8d21d7758bcfc3d2a22490e52b3e6e'
    args=['wireVSS',zipfile,suite,dest/(suite+'.jsonl')]
    changes=[('const reading=sentences(input.syntax)',
              'const reading=(await ordered(input.say,input.syntax,c.id)).rows'),
             ('model.run(runtime,state,sentences(syntax))',
              'model.run(runtime,state,(await ordered(say,syntax,c.id)).rows)')]
elif suite=='replies':
    program=scripts/'mass38/replies41/run.mjs'
    expected='b2855cc6a1a8278c3c276cbbbe2fa9fc4a5d406440d693da914ca82f967b4dc6'
    args=[zipfile]
    changes=[('function input(r){','async function input(r){'),
             ('return sentences(t.syntax)','return (await ordered(r.say,t.syntax,r.key)).rows'),
             ('state,input(row)','state,await input(row)'),('const syntax=input(item)','const syntax=await input(item)')]
else:
    cohort,part,parts=options
    assert cohort in ('trunk59','compose71') and 0<=int(part)<int(parts)
    program=sim/'train70/measure.mjs'
    expected='9889b64a10b5f4f3b6a236af394a5f9f7f587c4db35a465801d38988a1936e28'
    args=['wireVSS',stage,cohort,'partial',part,parts]
    changes=[('const log=[]',"""const log=[]
const wording=JSON.parse(readFileSync(file('messages-'+cohort+'.json')))
assert.equal(wording.inputs,sha(body))"""),
             ('request(runtime,state,sentences(r.syntax))',
              'request(runtime,state,(await ordered(wording.messages[r.uid],r.syntax,r.uid)).rows)')]

body=(tmp/program).read_bytes()
assert sha(body)==expected
code=body.decode()
for old,new in changes:
    assert code.count(old)==1,old
    code=code.replace(old,new)
lib=os.path.relpath(sim/'contrasts74/reader.mjs',program.parent)
extra="""
import {aligned as currentReading,close as closeAligned} from 'READER_PATH'
import {writeFileSync as writeReceipt} from 'node:fs'
let handed=0
const differences=[]
async function ordered(say,prior,id){
  const {syntax,sourceOrder}=await currentReading(say)
  if(prior&&prior!==syntax)differences.push({id,prior,syntax})
  ++handed
  return {syntax,rows:sentences(syntax,sourceOrder)}
}
""".replace('READER_PATH',lib)
code=extra+code+"""
await closeAligned()
writeReceipt('reader-ledger.json',JSON.stringify({handed,differences}))
"""
(tmp/program).write_text(code)
def run(*args):
    subprocess.run(['node','--preserve-symlinks',*args],cwd=tmp,check=True)
print('Inputs',tmp,stage,suite,options,flush=True)
run(program,*args)
if suite=='knowledge':
    run(scripts/'knowledge-recount.mjs',dest/'knowledge.json',dest/'knowledge.jsonl')
stamp=dict(parameterRules=[],weights=entry['sha256'],reader=entry['params']['reader'],suite=suite,options=options,
           grader=expected,adapted=sha(code.encode()),driver=sha(Path(__file__).read_bytes()),
           **json.loads((tmp/'reader-ledger.json').read_bytes()))
receipt=workspace/w/'tests/lineage/simulation'/stage/('transport-'+'-'.join([suite,*options])+'.json')
with receipt.open('x') as stream:
    json.dump(stamp,stream,indent=2)
    stream.write('\n')
print('Ordered inputs',stamp['handed'],'changed readings',len(stamp['differences']))
