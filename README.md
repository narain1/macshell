# MacShell

A macOS-style desktop for Linux, built as a GNOME Shell extension (tested on GNOME Shell 50, Wayland).

GNOME's compositor (Mutter) does not allow layer-shell panels, so instead of shipping a whole compositor, MacShell reshapes the existing shell.

## Features (v0.1)
- Menu bar: logo menu (About, Settings, Force Quit, Sleep, Restart, Shut Down, Lock, Log Out), bold focused-app name, clock on the right, translucent bar.
- Window buttons on the left (close, minimize, maximize).
- Floating translucent rounded dock (styles Ubuntu Dock).

## Install
    ./install.sh
    # log out/in on Wayland, then:
    gnome-extensions enable macshell@narain1

## Roadmap
- Dock magnification and bounce, running-app dots
- Per-app menu bar items (global menu)
- Control Center popover, Spotlight-style launcher
- macOS-like GTK theme and icon set, traffic-light window buttons
- Mission Control-style overview, wallpaper and fonts (Inter / SF-like)
