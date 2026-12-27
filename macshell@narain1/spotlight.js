import St from 'gi://St';
import Clutter from 'gi://Clutter';
import Shell from 'gi://Shell';
import Gio from 'gi://Gio';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const MAX_RESULTS = 6;

// Spotlight-style launcher: centered rounded search field with app results.
export class Spotlight {
    constructor() {
        this._results = [];
        this._sel = 0;
        this._modalGrab = null;

        this._box = new St.BoxLayout({
            style_class: 'macshell-spotlight',
            orientation: Clutter.Orientation.VERTICAL,
            reactive: true,
            visible: false,
        });
        const row = new St.BoxLayout({style_class: 'macshell-spotlight-row'});
        row.add_child(new St.Icon({
            icon_name: 'system-search-symbolic',
            style_class: 'macshell-spotlight-icon',
        }));
        this._entry = new St.Entry({
            hint_text: 'Spotlight Search',
            style_class: 'macshell-spotlight-entry',
            x_expand: true,
            can_focus: true,
        });
        row.add_child(this._entry);
        this._list = new St.BoxLayout({
            style_class: 'macshell-spotlight-list',
            orientation: Clutter.Orientation.VERTICAL,
            visible: false,
        });
        this._box.add_child(row);
        this._box.add_child(this._list);
        Main.layoutManager.addTopChrome(this._box);

        this._entry.clutter_text.connect('text-changed', () => this._search());
        this._entry.clutter_text.connect('key-press-event', (_a, ev) => this._onKey(ev));
    }

    destroy() {
        this.close();
        this._box.destroy();
    }

    toggle() {
        this._box.visible ? this.close() : this.open();
    }

    open() {
        const m = Main.layoutManager.primaryMonitor;
        this._box.set_width(Math.min(680, m.width - 80));
        this._box.set_position(
            m.x + Math.floor((m.width - this._box.width) / 2),
            m.y + Math.floor(m.height * 0.22));
        this._box.show();
        this._entry.set_text('');
        this._modalGrab = Main.pushModal(this._box, {actionMode: Shell.ActionMode.POPUP});
        if (!this._modalGrab) {
            this._box.hide();
            return;
        }
        this._outsideId = this._box.connect('captured-event', (_a, ev) => {
            if (ev.type() === Clutter.EventType.BUTTON_PRESS) {
                const [x, y] = ev.get_coords();
                const [bx, by] = this._box.get_transformed_position();
                if (x < bx || y < by || x > bx + this._box.width || y > by + this._box.height) {
                    this.close();
                    return Clutter.EVENT_STOP;
                }
            }
            return Clutter.EVENT_PROPAGATE;
        });
        this._entry.grab_key_focus();
        this._search();
    }

    close() {
        if (!this._box.visible) return;
        if (this._outsideId) this._box.disconnect(this._outsideId);
        this._outsideId = 0;
        if (this._modalGrab) Main.popModal(this._modalGrab);
        this._modalGrab = null;
        this._box.hide();
    }

    _onKey(ev) {
        switch (ev.get_key_symbol()) {
        case Clutter.KEY_Escape:
            this.close();
            return Clutter.EVENT_STOP;
        case Clutter.KEY_Down:
            this._select(this._sel + 1);
            return Clutter.EVENT_STOP;
        case Clutter.KEY_Up:
            this._select(this._sel - 1);
            return Clutter.EVENT_STOP;
        case Clutter.KEY_Return:
        case Clutter.KEY_KP_Enter:
            this._activate();
            return Clutter.EVENT_STOP;
        }
        return Clutter.EVENT_PROPAGATE;
    }

    _search() {
        const q = this._entry.get_text().trim().toLowerCase();
        this._list.destroy_all_children();
        this._results = [];
        if (q) {
            const apps = Gio.AppInfo.get_all().filter(a => a.should_show());
            const scored = [];
            for (const a of apps) {
                const name = (a.get_display_name() ?? '').toLowerCase();
                const idx = name.indexOf(q);
                if (idx < 0) continue;
                scored.push([idx === 0 ? 0 : name.includes(' ' + q) ? 1 : 2, name, a]);
            }
            scored.sort((x, y) => x[0] - y[0] || x[1].localeCompare(y[1]));
            this._results = scored.slice(0, MAX_RESULTS).map(s => s[2]);
        }
        this._results.forEach(app => {
            const item = new St.BoxLayout({style_class: 'macshell-spotlight-item'});
            item.add_child(new St.Icon({
                gicon: app.get_icon(),
                style_class: 'macshell-spotlight-app-icon',
            }));
            item.add_child(new St.Label({
                text: app.get_display_name(),
                y_align: Clutter.ActorAlign.CENTER,
            }));
            this._list.add_child(item);
        });
        this._list.visible = this._results.length > 0;
        this._sel = 0;
        this._select(0);
    }

    _select(i) {
        if (!this._results.length) return;
        this._sel = (i + this._results.length) % this._results.length;
        this._list.get_children().forEach((c, idx) => {
            if (idx === this._sel) c.add_style_class_name('selected');
            else c.remove_style_class_name('selected');
        });
    }

    _activate() {
        const app = this._results[this._sel];
        this.close();
        app?.launch([], global.create_app_launch_context(0, -1));
    }
}
