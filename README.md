# MacShell

A macOS-style desktop for Linux, built as a GNOME Shell extension (tested on GNOME Shell 50, Wayland).

GNOME's compositor (Mutter) does not allow layer-shell panels, so instead of shipping a whole compositor, MacShell reshapes the existing shell.

## Features (v0.1)
- Menu bar: logo menu (About, Settings, Force Quit, Sleep, Restart, Shut Down, Lock, Log Out), bold focused-app name, clock on the right, translucent bar.
- Window buttons on the left (close, minimize, maximize).
- Floating translucent rounded dock (styles Ubuntu Dock).

- Spotlight-style launcher (menu bar magnifier): type to filter apps, arrows and Enter to launch, Esc to close.
- macOS-style lock screen: large clock, round avatar, pill password field, transparent menu bar.

## Develop with screenshots
    touch ~/.config/macshell/dev        # enables the org.macshell.Dev D-Bus API (off by default)
    dev/run-nested.sh &                 # isolated headless GNOME Shell with the extension loaded
    dev/shot.sh /tmp/out.png            # screenshot of the nested session
The nested session uses a throwaway settings keyfile, so your real session is untouched.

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
