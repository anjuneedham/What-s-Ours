#!/bin/sh
# Everybody at every age, or the ones named: leads.sh denny14 neander17 ... Then the lighter copies.
cd "$(dirname "$0")"; PY=${PY:-/opt/blend/v/bin/python}
for x in ${@:-denny14 neander14 denny15 neander15 denny16 neander16 denny17 neander17}; do
  export WHO=${x%??} AGE=${x#"${x%??}"}; $PY denny.py >"${TMP_OUT:-/tmp}/$x.log" 2>&1 && $PY denny_move.py >>"${TMP_OUT:-/tmp}/$x.log" 2>&1 && grep -h "bin\|ribbons" "${TMP_OUT:-/tmp}/$x.log" || { echo "$x failed"; tail -4 "${TMP_OUT:-/tmp}/$x.log"; }
done
node ../look/light.mjs
