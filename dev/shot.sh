#!/usr/bin/env bash
# Take a screenshot via MacShell's dev D-Bus API. Targets the nested session if running.
# Usage: dev/shot.sh /tmp/out.png [nested|real]
out="${1:-/tmp/macshell.png}"
if [ "${2:-nested}" = nested ] && [ -f /tmp/macshell-nested.bus ]; then
  export DBUS_SESSION_BUS_ADDRESS="$(cat /tmp/macshell-nested.bus)"
fi
gdbus call --session --dest org.macshell.Dev --object-path /org/macshell/Dev \
  --method org.macshell.Dev.Screenshot "$out"
