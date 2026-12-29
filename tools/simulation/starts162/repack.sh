#!/bin/bash
# repack.sh FROM TO LANES [LEFT_OUT.txt]: the rows of a folder packed again under the version WEBMEET_EXECUTION, for a
# version that shows the policy other words. LEFT_OUT lists the conversations that were built again elsewhere. The
# recorded fingerprint of the input is dropped, since the input is what changes; the packer still checks that the
# taught calls run and give the recorded drawing. A row of an earlier day that no longer does is left out, and
# pack-N/input4.skipped.jsonl says why; more than two of a hundred end the lane with an error.
# From version 18 WEBMEET_SHOWN names the list of words of the fit, made once for all its folders just before:
#   node tools/simulation/starts162/shown-words.mjs --write runs/NAME/shown-words.json
cd "$(dirname "$0")/../../.."; F=$1; T=$2; K=${4:-/dev/null}; export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1; mkdir -p $T; echo ${WEBMEET_EXECUTION:?} > $T/execution.txt
[ -n "${WEBMEET_CHUNKER:-}" ] && export WEBMEET_CHUNKER
[ -n "${WEBMEET_GROUNDED:-}" ] && export WEBMEET_GROUNDED
one(){ i=$1
[ -e "$T/pack-$i/links.npz" ] && return
rm -rf "$T/pack-$i" "$T/rows-$i.jsonl"
python3 - $F/rows-$i.jsonl $T/rows-$i.jsonl $K <<'P'
import sys,json
gone=set(open(sys.argv[3]).read().split());a=b=0
with open(sys.argv[2],'w') as o:
    for l in open(sys.argv[1]):
        # The id was cut out of the text until 26 December, 18:20: a row written with a space after the colon was never
        # found in the list, and 121,606 rows to be left out came near a fit.
        r=json.loads(l);a+=1
        if r['parent'] in gone:continue
        r.pop('expectedInput',None);o.write(json.dumps(r,ensure_ascii=False)+'\n');b+=1
print(sys.argv[1],'rows',a,'kept',b)
assert not gone or b<a or 'rows-' not in sys.argv[1],'a list of rows to leave out that leaves none out'
P
[ -s $T/rows-$i.jsonl ] || { rm -f $T/rows-$i.jsonl; return; }
P="nice -n 10 $HOME/nlp-venv/bin/python -B tools/simulation/starts162"
WEBMEET_SKIP=1 $P/fit.py pack $T/rows-$i.jsonl $T/pack-$i > $T/pack-$i.log 2>&1 && rm $T/rows-$i.jsonl || { echo "lane $i failed: $(tail -1 $T/pack-$i.log | cut -c1-300)"; return; }
[ -f $T/pack-$i/input4.skipped.jsonl ] && echo "lane $i without $(wc -l < $T/pack-$i/input4.skipped.jsonl) rows"; }
export -f one; export F T K; ls $F/rows-*.jsonl | sed 's/.*rows-\([0-9]*\).jsonl/\1/' | xargs -P $3 -I{} bash -c 'one {}'
echo "$F packs $(ls $T/pack-*/links.npz | wc -l) of $(ls $F/rows-*.jsonl | wc -l), $(date +%H:%M:%S)"
