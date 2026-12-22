#!/usr/bin/env bash
set -eu
work=$1
i=$2
lanes=$3
export WEBMEET_ACK=1
node tools/simulation/reference51/match.mjs "$work" "$i" "$lanes"
for arm in mixed51 named51;do
  key=$arm-$i
  mkdir -p "$work/packed/$key"
  ln -s "$work/$key" "runs/$key"
  ln -s "$work/packed/$key" "runs/mass38/$key"
  "$HOME/nlp-venv/bin/python" -Bu tools/simulation/mass38/pack.py "$key"
done
