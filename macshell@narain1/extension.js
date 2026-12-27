import St from 'gi://St';
import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import Shell from 'gi://Shell';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import {Spotlight} from './spotlight.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

const DEV_FLAG = GLib.build_filenamev([GLib.get_user_config_dir(), 'macshell', 'dev']);
const DEV_XML = `<node><interface name="org.macshell.Dev">
  <method name="Screenshot"><arg type="s" direction="in" name="path"/><arg type="b" direction="out" name="ok"/></method>
  <method name="Eval"><arg type="s" direction="in" name="code"/><arg type="s" direction="out" name="result"/></method>
</interface></node>`;
const WM_PREFS = 'org.gnome.desktop.wm.preferences';

export default class MacShell extends Extension {
    enable() {
        this._saved = {};
        this._buildSystemMenu();
        this._buildAppName();
        this._moveClockRight();
        this._styleDock();
        this._windowButtonsLeft();
        this._buildSearchButton();
        this._tweakSettings();
        Main.panel.add_style_class_name('macshell-panel');
        this._startDevBus();
        this._modeId = Main.sessionMode.connect('updated', () => this._syncLockMode());
        this._syncLockMode();
    }

    // The lock screen has no app menu, like macOS.
    _syncLockMode() {
        const locked = Main.sessionMode.currentMode === 'unlock-dialog';
        for (const b of [this._sysMenu, this._appButton, this._searchButton])
            if (b) b.visible = !locked;
    }

    disable() {
        this._stopDevBus();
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
        this._restoreSettings();
        this._searchButton?.destroy();
        this._searchButton = null;
        this._spotlight?.destroy();
        this._spotlight = null;
        if (this._modeId) Main.sessionMode.disconnect(this._modeId);
        this._modeId = null;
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

    // Spotlight-style search entry in the menu bar.
    _buildSearchButton() {
        this._spotlight = new Spotlight();
        const btn = new PanelMenu.Button(0.0, 'MacShell Search', true);
        btn.add_child(new St.Icon({
            icon_name: 'system-search-symbolic',
            style_class: 'system-status-icon',
        }));
        btn.connect('button-press-event', () => {
            this._spotlight.toggle();
            return Clutter.EVENT_STOP;
        });
        this._searchButton = btn;
        Main.panel.addToStatusArea('macshell-search', btn, 0, 'right');
        // Keep the clock as the right-most item.
        if (this._clockBox) {
            Main.panel._rightBox.remove_child(this._clockBox);
            Main.panel._rightBox.add_child(this._clockBox);
        }
    }

    // Settings that make the clock and dock behave like macOS. Restored on disable.
    _tweakSettings() {
        const defs = [
            ['org.gnome.desktop.interface', {
                'clock-show-weekday': true,
                'clock-show-date': true,
                'clock-show-seconds': false,
                'show-battery-percentage': false,
            }],
            ['org.gnome.shell.extensions.dash-to-dock', {
                'dock-position': 'BOTTOM',
                'dock-fixed': false,
                'extend-height': false,
                'dash-max-icon-size': 56,
                'background-opacity': 0.25,
                'running-indicator-style': 'DOTS',
                'show-trash': true,
                'click-action': 'focus-or-previews',
            }],
        ];
        this._schemaSaved = [];
        const src = Gio.SettingsSchemaSource.get_default();
        for (const [schema, kv] of defs) {
            if (!src.lookup(schema, true)) continue;
            const gs = new Gio.Settings({schema_id: schema});
            const old = {};
            for (const [k, v] of Object.entries(kv)) {
                if (!gs.settings_schema.has_key(k)) continue;
                old[k] = gs.get_value(k);
                const t = old[k].get_type_string();
                const gv = t === 'b' ? GLib.Variant.new_boolean(v)
                    : t === 'd' ? GLib.Variant.new_double(v)
                    : t === 'i' ? GLib.Variant.new_int32(v)
                    : GLib.Variant.new_string(String(v));
                gs.set_value(k, gv);
            }
            this._schemaSaved.push([gs, old]);
        }
    }

    _restoreSettings() {
        for (const [gs, old] of this._schemaSaved ?? [])
            for (const [k, v] of Object.entries(old)) gs.set_value(k, v);
        this._schemaSaved = null;
    }

    // Dev-only D-Bus API (org.macshell.Dev), enabled by touching ~/.config/macshell/dev.
    _startDevBus() {
        if (!GLib.file_test(DEV_FLAG, GLib.FileTest.EXISTS)) return;
        globalThis.macshell = {Main, spotlight: () => this._spotlight, ext: this, St, Clutter, GLib, Gio, Shell};
        this._dev = Gio.DBusExportedObject.wrapJSObject(DEV_XML, this);
        this._dev.export(Gio.DBus.session, '/org/macshell/Dev');
        this._devName = Gio.DBus.session.own_name('org.macshell.Dev',
            Gio.BusNameOwnerFlags.REPLACE, null, null);
    }

    _stopDevBus() {
        if (this._devName) Gio.DBus.session.unown_name(this._devName);
        this._devName = 0;
        this._dev?.unexport();
        this._dev = null;
        delete globalThis.macshell;
    }

    async ScreenshotAsync([path], invocation) {
        try {
            const shooter = new Shell.Screenshot();
            const [content] = await shooter.screenshot_stage_to_content();
            const stream = Gio.MemoryOutputStream.new_resizable();
            await Shell.Screenshot.composite_to_stream(
                content.get_texture(), 0, 0, -1, -1, 1, null, 0, 0, 1, stream);
            stream.close(null);
            const bytes = stream.steal_as_bytes();
            Gio.File.new_for_path(path).replace_contents(
                bytes.get_data(), null, false, Gio.FileCreateFlags.NONE, null);
            invocation.return_value(new GLib.Variant('(b)', [true]));
        } catch (e) {
            invocation.return_dbus_error('org.macshell.Error', String(e));
        }
    }

    EvalAsync([code], invocation) {
        try {
            const r = (0, eval)(code);
            invocation.return_value(new GLib.Variant('(s)', [String(r)]));
        } catch (e) {
            invocation.return_value(new GLib.Variant('(s)', ['ERR ' + e]));
        }
    }
}
