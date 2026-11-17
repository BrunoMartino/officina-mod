#!/usr/bin/env sh
# Copies the layout, its mod and its theme into the Herdr app's home.
# Nothing else there is touched; your own roles.json is kept.
set -eu
here=$(cd "$(dirname "$0")/.." && pwd)
home=${HERDR_APP_HOME:-$HOME/.config/herdr-app}
[ -d "$home" ] || { echo "No Herdr app home at $home" >&2; exit 1; }
mkdir -p "$home/mods/officina" "$home/layouts" "$home/themes"
keep=""
[ -f "$home/mods/officina/roles.json" ] && keep=$(cat "$home/mods/officina/roles.json")
cp -R "$here/mods/officina/." "$home/mods/officina/"
[ -n "$keep" ] && printf '%s\n' "$keep" > "$home/mods/officina/roles.json"
cp "$here/themes/officina.json" "$home/themes/officina.json"
[ -f "$here/layouts/officina.png" ] && cp "$here/layouts/officina.png" "$home/layouts/officina.png"
cp "$here/layouts/officina.json" "$home/layouts/officina.json"
echo "Installed in $home. Switch with: herdr-app do layout.switch --name officina"
