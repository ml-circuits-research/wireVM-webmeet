#!/bin/bash
# repack.sh FROM TO LANES [LEFT_OUT.txt]: the rows of a folder packed again under the version WEBMEET_EXECUTION, for a
# version that shows the policy other words. LEFT_OUT lists the conversations that were built again elsewhere. The
# recorded fingerprint of the input is dropped, since the input is what changes; the packer still checks that the
# taught calls run and give the recorded drawing. Where a row of an earlier day no longer does, the lane is packed
# without it and rejected-N.jsonl says why.
# From version 18 WEBMEET_SHOWN names the list of words of the fit, made once for all its folders just before:
#   node tools/simulation/starts162/shown-words.mjs --write runs/NAME/shown-words.json 10 100
cd "$(dirname "$0")/../../.."; F=$1; T=$2; K=${4:-/dev/null}; export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1; mkdir -p $T; echo ${WEBMEET_EXECUTION:?} > $T/execution.txt
one(){ i=$1; python3 - $F/rows-$i.jsonl $T/rows-$i.jsonl $K <<'P'
import sys,json
gone=set(open(sys.argv[3]).read().split());a=b=0
with open(sys.argv[2],'w') as o:
    for l in open(sys.argv[1]):
        i=l.find('"parent":"');p=l[i+10:l.index('"',i+10)];a+=1
        if p in gone:continue
        r=json.loads(l);r.pop('expectedInput',None);o.write(json.dumps(r,ensure_ascii=False)+'\n');b+=1
print(sys.argv[1],'rows',a,'kept',b)
P
[ -s $T/rows-$i.jsonl ] || { rm -f $T/rows-$i.jsonl; return; }
P="nice $HOME/nlp-venv/bin/python -B tools/simulation/starts162"
$P/fit.py pack $T/rows-$i.jsonl $T/pack-$i > $T/pack-$i.log 2>&1 && { rm $T/rows-$i.jsonl; return; }
# Some row of an earlier day is not replayed by the tools of today: keep those that are.
rm -rf $T/pack-$i; $P/packable.py $T/rows-$i.jsonl $T/kept-$i.jsonl $T/rejected-$i.jsonl > $T/packable-$i.log 2>&1 || { echo "lane $i not checked: $(tail -1 $T/packable-$i.log | cut -c1-200)"; return; }
echo "lane $i kept $(wc -l < $T/kept-$i.jsonl) of $(wc -l < $T/rows-$i.jsonl)"
$P/fit.py pack $T/kept-$i.jsonl $T/pack-$i > $T/pack-$i.log 2>&1 && rm $T/rows-$i.jsonl $T/kept-$i.jsonl || echo "lane $i failed: $(tail -1 $T/pack-$i.log | cut -c1-300)"; }
export -f one; export F T K; ls $F/rows-*.jsonl | sed 's/.*rows-\([0-9]*\).jsonl/\1/' | xargs -P $3 -I{} bash -c 'one {}'
echo "$F packs $(ls $T/pack-*/links.npz | wc -l) of $(ls $F/rows-*.jsonl | wc -l), $(date +%H:%M:%S)"
