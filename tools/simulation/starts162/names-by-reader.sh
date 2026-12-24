#!/bin/bash
# names-by-reader.sh rvss|brainvss|spacy-direct OUT_PREFIX: how a reader reads the names of the elements asked for,
# on 16 processes, one merged table. OUT_PREFIX.json keeps the names that are not exactly one nominal, with the roles.
cd "$(dirname "$0")/../../.."; D=tools/simulation/starts162; n=16
export SOP_NLU_SYNTAX_PYTHON=${SOP_NLU_SYNTAX_PYTHON:-$HOME/spacy-venv/bin/python} OMP_NUM_THREADS=1
for i in $(seq 0 $((n-1))); do node --import ./$D/hooks.mjs $D/names-by-reader.mjs "$1" "$2.$i.json" $i $n > "$2.$i.log" 2>&1 || echo "lane $i failed" & done; wait
python3 - "$2" $n <<'P'
import json,sys,os,collections
p,n=sys.argv[1],int(sys.argv[2]);count=collections.Counter();lines=[];requests=rejected=0
for i in range(n):
    d=json.load(open(f'{p}.{i}.json'));count.update(d['count']);lines+=d['lines'];requests+=d['requests'];rejected+=d['rejected']
json.dump(dict(reader=d['reader'],requests=requests,rejected=rejected,count=count,lines=lines),open(p+'.json','x'))
for i in range(n):os.remove(f'{p}.{i}.json');os.remove(f'{p}.{i}.log')
total=sum(v for k,v in count.items() if k!='not in the text as written')
print(d['reader'],'| requests',requests,'| rejected by the reader',rejected,'| names found in the text',total)
for k,v in count.most_common():print(str(v).rjust(6),k,'' if k=='not in the text as written' else f'({100*v/total:.1f}%)')
P
