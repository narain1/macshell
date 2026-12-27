#!/usr/bin/env sh
set -e
d="$HOME/.local/share/gnome-shell/extensions/macshell@narain1"
mkdir -p "$d"
cp -r "$(dirname "$0")"/macshell@narain1/* "$d"/
echo "Installed to $d. Log out and in, then: gnome-extensions enable macshell@narain1"
