#!/usr/bin/env sh
# Copies the layout, its mod and its theme into the Herdr app's home.
# Nothing else there is touched; your own roles.json is kept.
set -eu
here=$(cd "$(dirname "$0")/.." && pwd)
home=${HERDR_APP_HOME:-$HOME/.config/herdr-app}
# Under WSL the app is a Windows program, and its home is in the Windows profile. (The hook
# leaves a data/ folder in this one, which does not make it an app home: the app writes
# AGENTS.md into its own on every start.)
if [ -z "${HERDR_APP_HOME:-}" ] && [ ! -f "$home/AGENTS.md" ] && command -v cmd.exe >/dev/null 2>&1 && command -v wslpath >/dev/null 2>&1; then
  profile=$(cd /mnt/c 2>/dev/null && cmd.exe /c 'echo %USERPROFILE%' 2>/dev/null | tr -d '\r' || true)
  if [ -n "$profile" ]; then
    there="$(wslpath "$profile")/.config/herdr-app"
    if [ -f "$there/AGENTS.md" ]; then home=$there; fi
  fi
fi
[ -f "$home/AGENTS.md" ] || [ -d "$home/layouts" ] || { echo "No Herdr app home at $home (set HERDR_APP_HOME to where it is)" >&2; exit 1; }
mkdir -p "$home/mods/officina" "$home/layouts" "$home/themes"
keep=""
[ -f "$home/mods/officina/roles.json" ] && keep=$(cat "$home/mods/officina/roles.json")
cp -R "$here/mods/officina/." "$home/mods/officina/"
[ -n "$keep" ] && printf '%s\n' "$keep" > "$home/mods/officina/roles.json"
cp "$here/themes/officina.json" "$home/themes/officina.json"
[ -f "$here/layouts/officina.png" ] && cp "$here/layouts/officina.png" "$home/layouts/officina.png"
cp "$here/layouts/officina.json" "$home/layouts/officina.json"
echo "Installed in $home. Switch with: herdr-app do layout.switch --name officina"
