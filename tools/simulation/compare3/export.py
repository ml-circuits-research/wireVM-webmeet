# export.py WEIGHTS.safetensors|base TOOLS.json MENU.zip OUT [f16|q8_0]     a fit as one file for llama.cpp, with what policy.mjs needs
#
# Puts the trained weights into those of the base model, which are not changed on disk, and writes OUT.gguf, OUT.txt
# (the declarations as the model reads them) and OUT.json, the file to hand to measure.sh.
import json,os,shutil,subprocess,sys
from pathlib import Path
import torch
from safetensors import safe_open
from safetensors.torch import load_file,save_file
from transformers import AutoTokenizer
sys.path.insert(0,str(Path(__file__).parent))
from functiongemma import BASE,prefix
TOOLKIT=Path(__file__).resolve().parents[4]/'local-llm/llama.cpp'
source,tools,menu,out,kind=(sys.argv[1:]+['f16'])[:5]
weights=load_file(BASE/'model.safetensors')
if source!='base':
    with safe_open(source,'pt') as f:method=f.metadata()['method']
    tuned=load_file(source)
    if method=='full':
        assert set(weights)-set(tuned)=={'model.embed_tokens.weight'} and not set(tuned)-set(weights)
        weights.update({k:v.to(weights[k].dtype) for k,v in tuned.items()})
    else:
        for k in [k for k in tuned if k.endswith('.down')]:
            name=k[:-5]+'.weight';assert name in weights
            weights[name]=(weights[name].float()+2.0*tuned[k[:-5]+'.up'].float()@tuned[k].float()).to(weights[name].dtype)
folder=Path(out+'-weights');folder.mkdir()
save_file(weights,folder/'model.safetensors',metadata={'format':'pt'})
for f in ('config.json','tokenizer.model','tokenizer.json','generation_config.json','special_tokens_map.json','tokenizer_config.json','added_tokens.json'):shutil.copyfile(BASE/f,folder/f)
subprocess.run([sys.executable,TOOLKIT/'convert_hf_to_gguf.py',folder,'--outfile',out+'.gguf','--outtype',kind],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
shutil.rmtree(folder)                                  # made above; the weights stay where the fit wrote them
text,_=prefix(AutoTokenizer.from_pretrained(BASE),tools)
Path(out+'.txt').write_text(text.removeprefix('<bos>'))   # the server puts the first mark itself
Path(out+'.json').write_text(json.dumps({'server':os.environ.get('SERVER','http://127.0.0.1:18271'),'menu':str(Path(menu).resolve()),'declarations':str(Path(out+'.txt').resolve())},indent=1)+'\n')
print({'gguf':os.path.getsize(out+'.gguf')})
