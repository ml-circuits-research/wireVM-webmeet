#!/bin/bash
# trial-checks.sh DOCS TAG "check args" ...: browser checks side by side, each with its own file.
cd /home/salboaie/work/sopworlds; S=/tmp/claude-1000/s/004332530541/scratchpad; source /tmp/profile/browserenv; T=$1; shift
for t in "$@"; do ( set -- $t; f=$1; shift; o=$S/$T-${f%.mjs}${2:-}.txt; timeout 112 node $S/$f "$@" < /dev/null > $o 2>&1; echo "$f $* exit $?" | sed 's#/home[^ ]*/docs##' >> $o ) & done; wait
