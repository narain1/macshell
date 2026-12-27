import St from 'gi://St';
import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import Shell from 'gi://Shell';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

const WM_PREFS = 'org.gnome.desktop.wm.preferences';

export default class MacShell extends Extension {
    enable() {
        this._saved = {};
        this._buildSystemMenu();
        this._buildAppName();
        this._moveClockRight();
        this._styleDock();
        this._windowButtonsLeft();
        Main.panel.add_style_class_name('macshell-panel');
    }

    disable() {
        Main.panel.remove_style_class_name('macshell-panel');
        this._sysMenu?.destroy();
        this._sysMenu = null;
        if (this._focusId) {
            global.display.disconnect(this._focusId);
            this._focusId = null;
        }
        this._appButton?.destroy();
        this._appButton = null;
        this._restoreClock();
        this._unstyleDock();
        this._restoreButtons();
        this._saved = null;
    }

    // Left-most "logo" menu, like the Apple menu.
    _buildSystemMenu() {
        const btn = new PanelMenu.Button(0.0, 'MacShell System Menu', false);
        btn.add_child(new St.Icon({
            icon_name: 'start-here-symbolic',
            style_class: 'system-status-icon macshell-logo',
        }));
        const item = (label, fn) => {
            const i = new PopupMenu.PopupMenuItem(label);
            i.connect('activate', fn);
            btn.menu.addMenuItem(i);
        };
        const run = cmd => () => GLib.spawn_command_line_async(cmd);
        item('About This Computer', run('gnome-control-center about'));
        btn.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        item('System Settings…', run('gnome-control-center'));
        item('App Store…', run('gnome-software'));
        btn.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        item('Force Quit…', run('gnome-system-monitor'));
        btn.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        item('Sleep', run('systemctl suspend'));
        item('Restart…', run('systemctl reboot'));
        item('Shut Down…', run('systemctl poweroff'));
        item('Lock Screen', () => Main.screenShield.lock(true));
        item('Log Out…', run('gnome-session-quit --logout'));
        this._sysMenu = btn;
        Main.panel.addToStatusArea('macshell-system', btn, 0, 'left');
        // Hide the Activities button.
        this._activities = Main.panel.statusArea.activities;
        this._activities?.hide();
    }

    // Bold name of the focused app next to the logo.
    _buildAppName() {
        this._appButton = new PanelMenu.Button(0.0, 'MacShell App Name', true);
        this._appLabel = new St.Label({
            y_align: Clutter.ActorAlign.CENTER,
            style_class: 'macshell-app-name',
        });
        this._appButton.add_child(this._appLabel);
        Main.panel.addToStatusArea('macshell-app', this._appButton, 1, 'left');
        const update = () => {
            const app = Shell.WindowTracker.get_default().focus_app;
            this._appLabel.text = app ? app.get_name() : 'Finder';
        };
        this._focusId = global.display.connect('notify::focus-window', update);
        update();
    }

    _moveClockRight() {
        const box = Main.panel.statusArea.dateMenu?.container;
        if (!box) return;
        this._clockParent = box.get_parent();
        this._clockIndex = this._clockParent.get_children().indexOf(box);
        this._clockParent.remove_child(box);
        Main.panel._rightBox.add_child(box);
        this._clockBox = box;
    }

    _restoreClock() {
        this._activities?.show();
        if (!this._clockBox) return;
        Main.panel._rightBox.remove_child(this._clockBox);
        this._clockParent.insert_child_at_index(this._clockBox, this._clockIndex);
        this._clockBox = null;
    }

    // Floating, translucent, rounded dock (styling the Ubuntu Dock).
    _styleDock() {
        this._dockTimer = GLib.idle_add(GLib.PRIORITY_DEFAULT, () => {
            Main.uiGroup.add_style_class_name('macshell');
            this._dockTimer = null;
            return GLib.SOURCE_REMOVE;
        });
    }

    _unstyleDock() {
        if (this._dockTimer) GLib.source_remove(this._dockTimer);
        Main.uiGroup.remove_style_class_name('macshell');
    }

    // Close/minimize/maximize on the left, as on macOS.
    _windowButtonsLeft() {
        this._wm = new Gio.Settings({schema_id: WM_PREFS});
        this._saved.layout = this._wm.get_string('button-layout');
        this._wm.set_string('button-layout', 'close,minimize,maximize:');
    }

    _restoreButtons() {
        this._wm?.set_string('button-layout', this._saved.layout);
        this._wm = null;
    }
}
