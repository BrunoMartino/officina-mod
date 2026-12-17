#!/usr/bin/env bash
# Runs the affresco cli generator over a list: NAME WIDTH HEIGHT SEED per line.
# Skips outputs that exist, so a list can be run again after a fall.
#
#   AFFRESCO_GEN=/path/to/generator.sh ./queue.sh batch8.txt
#
# AFFRESCO_GEN   the generator: called as  GEN prompts/NAME.txt WIDTH HEIGHT raw/NAME.png, with SEED in the environment
# AFFRESCO_COPY  optional: a folder that also receives each finished image
set -u
cd "$(dirname "$0")" || exit 1

list=${1:-}
[ -n "$list" ] && [ -f "$list" ] || { echo "usage: AFFRESCO_GEN=/path/to/generator.sh $0 LIST" >&2; exit 2; }
gen=${AFFRESCO_GEN:-}
[ -n "$gen" ] && [ -x "$gen" ] || { echo "AFFRESCO_GEN must point at the generator script (got \"$gen\")" >&2; exit 2; }
copy=${AFFRESCO_COPY:-}

name_ok='^[a-z0-9][a-z0-9-]*$'
number_ok='^[0-9]+$'
failed=0
mkdir -p raw
while read -r name w h seed _; do
  [ -z "$name" ] && continue
  # A name becomes a file path: letters, digits and dashes only.
  if ! [[ $name =~ $name_ok && $w =~ $number_ok && $h =~ $number_ok && $seed =~ $number_ok ]]; then
    echo "bad line, skipped: $name $w $h $seed" >&2; failed=1; continue
  fi
  [ -f "prompts/$name.txt" ] || { echo "no prompt for $name" >&2; failed=1; continue; }
  [ -e "raw/$name.png" ] && { echo "skip $name"; continue; }
  echo "start $name $(date +%T)"
  if ! SEED=$seed "$gen" "prompts/$name.txt" "$w" "$h" "raw/$name.png" 2>"raw/$name.log" </dev/null; then
    echo "FAILED $name" >&2; failed=1
  fi
  if [ -n "$copy" ] && [ -s "raw/$name.png" ]; then
    mkdir -p "$copy" && cp -n "raw/$name.png" "$copy/"
  fi
  echo "done $name $(date +%T)"
done < "$list"
exit "$failed"
