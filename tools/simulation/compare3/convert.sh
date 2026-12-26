#!/bin/bash
# convert.sh OUT LIST SHOWN [every]     the rows of a list of folders as text for the language model, compressed
#
# LIST names a folder of rows a line (rows-*.jsonl or rows-*.jsonl.gz), and after it, where there is one, the file with the ids of
# conversations built again elsewhere. SHOWN is the word list of the packs. Four processes at a low priority.
# WEBMEET_EXECUTION must be the version the rows were built with. Writes OUT-0..3.jsonl.gz, OUT-test.jsonl.gz (written
# requests kept out of the training) and OUT.log with what was left out and why.
set -eu; cd "$(dirname "$0")/../../.."
out=$1; list=$2; export WEBMEET_SHOWN=$3 WEBMEET_EXECUTION=${WEBMEET_EXECUTION:-18}; every=${4:-1}
one(){ # share, more settings
  while read -r folder gone; do
    env ${gone:+LEFT_OUT=$gone} SHARE=$1/4 "${@:2}" nice -n 10 node --import ./tools/simulation/starts162/hooks.mjs tools/simulation/compare3/convert.mjs "$folder"/rows-*.jsonl* < /dev/null
  done < "$list"
}
export -f one
rm -f "$out".log
for k in 0 1 2 3; do one $k EVERY=$every 2>> "$out".log | gzip -4 > "$out-$k.jsonl.gz" & done; wait
one 0 KEPT=1 EVERY=${TEST_EVERY:-4} 2>> "$out".log | gzip -4 > "$out-test.jsonl.gz"
