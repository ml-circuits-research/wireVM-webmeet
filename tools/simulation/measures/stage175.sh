#!/bin/bash
# stage175.sh OUT: the release page from the review slot at HEAD of wireVM-webmeet, its pins in release.mjs, and the two checks of the build. Publishes nothing.
set -e
N=/home/salboaie/work/sopworlds/nlu-demo; W=/home/salboaie/work/sopworlds/wireVM-webmeet; O=$1; [ -e "$O" ] && { echo "$O exists"; exit 1; }
[ -z "$(git -C $W status --short -- models wireVMTools tools tests | grep -v '^??')" ] || { echo "uncommitted changes"; exit 1; }
git -C $W fetch -q git@github.com:ml-circuits-research/wireVM-webmeet.git main; P=$(git -C $W rev-parse HEAD); git -C $W merge-base --is-ancestor $P FETCH_HEAD || { echo "HEAD is not pushed"; exit 1; }
A=$(git -C $W show HEAD:models/review/candidate.zip | sha256sum | cut -c1-64); cd $N
sed -i -e "s/^const policy='[0-9a-f]*'/const policy='$P'/" -e "s/^const archive='[0-9a-f]*'/const archive='$A'/" scripts/starts162/stage.mjs
node scripts/starts162/stage.mjs $O < /dev/null | tail -1
python3 - $O <<'P'
import json,re,sys,hashlib
j=json.load(open(sys.argv[1]+'/stage.json'));p='scripts/starts162/release.mjs';s=open(p).read()
pins=dict(version=j['release'],site=j['digest'],sources=hashlib.sha256(json.dumps(j['sources'],separators=(',',':'),ensure_ascii=False).encode()).hexdigest(),weights=j['weights'],toolWeights=j['toolWeights'])
for k,v in pins.items():s,n=re.subn(r"^const "+k+r"='[0-9a-f]*'",f"const {k}='{v}'",s,flags=re.M);assert n==1,k
open(p,'w').write(s);print(pins)
P
node scripts/build.mjs --verify $O/docs < /dev/null; node scripts/build.mjs --check-starts162 $O < /dev/null
