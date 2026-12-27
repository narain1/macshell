#!/usr/bin/env bash
# Run a headless, fully isolated GNOME Shell with MacShell loaded, for screenshot-driven development.
# Settings live in a throwaway keyfile, so your real session's dconf is untouched.
# Usage: dev/run-nested.sh   (then: dev/shot.sh out.png)
set -e
root="$(cd "$(dirname "$0")/.." && pwd)"
T=/tmp/macshell-nested
rm -rf "$T"; mkdir -p "$T/data/gnome-shell/extensions" "$T/config/macshell" "$T/config/glib-2.0/settings"
cp -r "$root/macshell@narain1" "$T/data/gnome-shell/extensions/"
touch "$T/config/macshell/dev"
cat > "$T/config/glib-2.0/settings/keyfile" <<'EOF'
[org/gnome/shell]
enabled-extensions=['macshell@narain1', 'ubuntu-dock@ubuntu.com']
disable-user-extensions=false
disable-extension-version-validation=true
favorite-apps=['org.gnome.Nautilus.desktop', 'firefox_firefox.desktop', 'org.gnome.Terminal.desktop']
EOF
echo "$T" > /tmp/macshell-nested.path
export XDG_DATA_HOME="$T/data" XDG_CONFIG_HOME="$T/config" GSETTINGS_BACKEND=keyfile
exec dbus-run-session -- bash -c '
  echo "$DBUS_SESSION_BUS_ADDRESS" > /tmp/macshell-nested.bus
  exec gnome-shell --headless --wayland --no-x11 --virtual-monitor 1600x900 2>&1
'
