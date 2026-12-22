const fs = require('fs');
const path = require('path');
const dungeons = require('./dungeons.json');

const CONFIG = path.join(__dirname, 'config.json');
const TYPES = ['ancestor', 'azart', 'demon', 'argon', 'dragon', 'god', 'magical', 'device', 'giant', 'beast', 'basic'];
// Collection effect used when a dungeon is left on "auto"
const TYPE_EFFECTS = { ancestor: 33, azart: 28, demon: 32, argon: 24, dragon: 22, god: 26, magical: 29, device: 31, giant: 35, beast: 22, basic: 22 };
const presetKey = type => (type === 'device' ? 'magicaldevice' : type) + 'Preset';
const rowKey = d => [d.zone, d.hunting || 0, d.template || 0].join(':');
const isId = (n, max) => Number.isInteger(n) && n >= 1 && n <= max;

module.exports = function Cards(mod) {
	const config = require('./config.json');
	config.overrides = config.overrides || {};
	config.typeEffects = Object.assign({}, TYPE_EFFECTS, config.typeEffects);
	let zone;
	let enabled = true;

	const resolve = d => {
		const o = config.overrides[rowKey(d)] || {};
		const type = o.type || d.type;
		return { type, effect: o.effect || d.effect || config.typeEffects[type] };
	};

	function clearEffects() {
		for (let id = 0; id < 39; id++) mod.toServer('C_DEACTIVATE_CARD_COMBINE_LIST', 1, { id });
	}
	const activate = id => mod.toServer('C_ACTIVATE_CARD_COMBINE_LIST', 1, { id });

	// Shown only on your own screen: these go to the client, never to the server
	function announce(text) {
		if (config.notify === false) return;
		mod.send('S_DUNGEON_EVENT_MESSAGE', 2, { type: 41, chat: false, channel: 0, message: text });
		mod.command.message(text);
	}

	function apply(d) {
		if (!enabled) return;
		const { type, effect } = resolve(d);
		clearEffects();
		if (type !== 'clear') {
			activate(config.defaultEffect);
			activate(effect);
			mod.toServer('C_CHANGE_CARD_PRESET', 1, { preset: config[presetKey(type)] - 1 });
		}
		announce(type === 'clear' ? `${d.name}: effects cleared` : `${d.name}: ${type} deck ${config[presetKey(type)]}, effect ${effect}`);
	}

	const onBoss = event => {
		const d = dungeons.find(d => d.zone === zone && d.hunting === event.huntingZoneId && d.template === event.templateId);
		if (d) apply(d);
	};

	mod.hook('S_LOAD_TOPO', '*', event => {
		zone = event.zone;
		const d = dungeons.find(d => d.zone === zone && !d.hunting);
		if (d) apply(d);
	});
	// DSU announces bosses through the boss info packet; everything else by spawn
	mod.hook('C_MEET_BOSS_INFO', '*', event => { if (zone === 9034) onBoss(event); });
	mod.hook('S_SPAWN_NPC', '*', event => { if (zone !== 9034) onBoss(event); });

	// Item shortcuts: [effects to activate, label]
	const ITEMS = { 206046: [[22, 32], 'Demon Set'], 200001: [[9, 32], 'Goblins Set'] };
	mod.hook('C_USE_ITEM', '*', event => {
		const item = ITEMS[Number(event.id)];
		if (!enabled || !item) return;
		clearEffects();
		item[0].forEach(activate);
		announce(`Card change: ${item[1]}`);
	});

	// Settings window, built on the same tera-mod-ui library other Toolbox mods use
	const id = d => 'd_' + rowKey(d).replace(/:/g, '_');
	const editable = dungeons.filter(d => d.type !== 'clear');
	const fields = [
		{ key: 'enabled', name: 'Switch cards automatically', type: 'bool' },
		{ key: 'notify', name: 'On-screen message on card change', type: 'bool' },
		{ key: 'defaultEffect', name: 'Base effect, always on', type: 'number', min: 1, max: 38 }
	];
	for (const t of TYPES) fields.push(
		{ key: `preset_${t}`, name: `${t}: deck preset`, type: 'number', min: 1, max: 99 },
		{ key: `effect_${t}`, name: `${t}: effect ID`, type: 'number', min: 1, max: 38 });
	for (const d of editable) fields.push(
		{ key: `${id(d)}_effect`, name: `${d.name}: effect (0 = auto)`, type: 'number', min: 0, max: 38 },
		{ key: `${id(d)}_type`, name: `${d.name}: card type`, type: 'select', options: TYPES.map(t => ({ key: t, name: t })) });

	function values() {
		const v = { enabled, notify: config.notify !== false, defaultEffect: config.defaultEffect };
		for (const t of TYPES) {
			v[`preset_${t}`] = config[presetKey(t)];
			v[`effect_${t}`] = config.typeEffects[t];
		}
		for (const d of editable) {
			v[`${id(d)}_effect`] = (config.overrides[rowKey(d)] || {}).effect || 0;
			v[`${id(d)}_type`] = resolve(d).type;
		}
		return v;
	}

	// Invalid numbers are ignored, keeping the previous value
	function save(v) {
		const num = (n, max, old) => isId(n, max) ? n : old;
		enabled = !!v.enabled;
		config.notify = !!v.notify;
		config.defaultEffect = num(v.defaultEffect, 38, config.defaultEffect);
		for (const t of TYPES) {
			config[presetKey(t)] = num(v[`preset_${t}`], 99, config[presetKey(t)]);
			config.typeEffects[t] = num(v[`effect_${t}`], 38, config.typeEffects[t]);
		}
		for (const d of editable) {
			const o = {};
			const type = v[`${id(d)}_type`], effect = v[`${id(d)}_effect`];
			if (TYPES.includes(type) && type !== d.type) o.type = type;
			if (isId(effect, 38)) o.effect = effect;
			if (Object.keys(o).length) config.overrides[rowKey(d)] = o;
			else delete config.overrides[rowKey(d)];
		}
		fs.writeFileSync(CONFIG, JSON.stringify(config, null, 2));
	}

	let ui;
	if (global.TeraProxy.GUIMode) {
		const Settings = require('tera-mod-ui').Settings;
		ui = new Settings(mod, fields, values(), { width: 520, height: 640 });
		ui.on('update', save);
	}

	function openUI() {
		if (!ui) return mod.command.message('The settings window needs the Toolbox GUI (TeraToolbox.exe).');
		ui.update(values());
		ui.show();
	}

	// In-game window: the game's update-notice popup, with links that run /8 cards commands
	const link = (cmd, text, on, color) => `<a href="admincommand:/@cards ${cmd};"><font color="${color || (on ? '#56ff56' : '#fff317')}">[${text}]</font></a> `;
	const back = (cmd = 'menu') => link(cmd, 'Back') + '<br><br>';
	const PAGE = 12;
	// Labels describe how this mod uses each ID; the rest have no known name
	const EFFECT_NOTES = { 9: 'Goblins / Sky Cruiser', 17: 'base: amp and crit power', 22: 'general', 24: 'argon', 26: 'god', 28: 'azart', 29: 'magical creature', 31: 'magical device', 32: 'demon', 33: 'ancestor', 35: 'giant', 37: 'Fusion Lab Trial' };
	const effectName = n => EFFECT_NOTES[n] ? `${n} - ${EFFECT_NOTES[n]}` : `Effect ${n}`;
	const plain = text => String(text || '').toLowerCase().replace(/[^a-z0-9]/g, '');

	// Where each number lives in values(), and which page to return to
	function target(kind, key) {
		if (kind === 'base') return { field: 'defaultEffect', label: 'Base effect', max: 38, from: 'menu' };
		if (kind === 'te' && TYPES.includes(key)) return { field: `effect_${key}`, label: `${key} effect ID`, max: 38, from: 'menu types' };
		if (kind === 'tp' && TYPES.includes(key)) return { field: `preset_${key}`, label: `${key} deck preset`, max: 99, from: 'menu types' };
		const d = kind === 'de' && editable[Number(key)];
		if (d) return { field: `${id(d)}_effect`, label: `${d.name} effect (0 = auto)`, max: 38, from: `menu dg ${key}`, d };
	}

	function change(field, value, d) {
		const v = values();
		v[field] = value;
		save(v);
		if (ui) ui.update(values());
		// Re-apply straight away after editing the whole-dungeon entry you are standing in
		if (d && d.zone === zone && !d.hunting) apply(d);
	}

	function show(page, a, b, c) {
		let body = '';
		if (page === 'toggle') { change('enabled', !enabled); page = ''; }
		if (page === 'notify') { change('notify', config.notify === false); page = ''; }

		if (page === 'set') { // set <kind> <key> <number>
			const t = target(a, b), n = Number(c);
			if (t && (isId(n, t.max) || (t.d && n === 0))) {
				change(t.field, n, t.d);
				body = `<font color="#56ff56">Saved ${t.label}: ${n}</font><br>`;
				[page, a] = t.from.split(' ').slice(1).concat(b);
			} else {
				body = '<font color="#ff5555">Not saved: enter a number first.</font><br>';
				page = 'num';
				c = 0;
			}
		}

		const d = editable[Number(a)];
		if (page === 'pick' && target(a, b)) { // effect list: pick <kind> <key>
			const t = target(a, b), current = values()[t.field];
			body += back(t.from) + `${t.label}<br><br>`;
			if (t.d) body += link(`menu set ${a} ${b} 0`, t.d.effect ? `Auto (effect ${t.d.effect})` : 'Auto (follow card type)', !current) + '<br>';
			for (let n = 1; n <= 38; n++) body += link(`menu set ${a} ${b} ${n}`, effectName(n), n === current) + '<br>';
		} else if (page === 'num' && target(a, b)) { // keypad: num <kind> <key> <typed so far>
			const t = target(a, b), n = Number(c) || 0;
			const key = (next, text) => link(`menu num ${a} ${b} ${next}`, text);
			body += back(t.from) + `${t.label}<br>Now: ${values()[t.field]}<br><br><font size="+24">New: ${n || '_'}</font><br><br>`;
			for (const digit of [1, 2, 3, 4, 5, 6, 7, 8, 9, 0]) {
				const next = n * 10 + digit;
				body += key(next <= t.max ? next : n, `&nbsp;${digit}&nbsp;`) + (digit % 3 === 0 && digit ? '<br><br>' : '');
			}
			body += key(Math.floor(n / 10), 'Delete') + key(0, 'Clear') + '<br><br>' + link(`menu set ${a} ${b} ${n}`, 'Save', true);
		} else if (page === 'dg' && d) {
			if (b === 'type') change(`${id(d)}_type`, c, d);
			const now = resolve(d), set = values()[`${id(d)}_effect`];
			body += back('menu list 1') + `${d.name}<br><br>Card type:<br>`;
			body += TYPES.map(t => link(`menu dg ${a} type ${t}`, t, t === now.type)).join('');
			body += `<br><br>Collection effect: ${now.effect}${set ? '' : ' (auto)'}<br>`;
			body += link(`menu pick de ${a}`, 'Choose effect');
		} else if (page === 'types') {
			body += back() + 'Click a number to change it.<br><br>';
			for (const t of TYPES) {
				body += `${t}: preset ` + link(`menu num tp ${t} 0`, config[presetKey(t)]) + 'effect ' + link(`menu pick te ${t}`, config.typeEffects[t]) + '<br>';
			}
		} else if (page === 'list') { // list <page> <search>
			const q = plain(b);
			const found = editable.map((d, n) => ({ d, n }))
				.filter(x => plain(x.d.name).includes(q))
				.sort((x, y) => (y.d.zone === zone) - (x.d.zone === zone));
			const pages = Math.max(1, Math.ceil(found.length / PAGE));
			const p = Math.min(pages, Math.max(1, Number(a) || 1));
			body += back() + (q ? `Search: ${q} ` + link('menu list 1', 'Show all') : 'To search, type /8 cards find NAME') + '<br><br>';
			for (const { d, n } of found.slice((p - 1) * PAGE, p * PAGE)) {
				const changed = config.overrides[rowKey(d)];
				const now = resolve(d);
				body += link(`menu dg ${n}`, d.name, false, changed ? '#ff9933' : d.zone === zone ? '#56ff56' : null) + `${now.type} ${now.effect}<br>`;
			}
			if (!found.length) body += 'No dungeon or boss matches.<br>';
			body += `<br>Page ${p} of ${pages} `;
			if (p > 1) body += link(`menu list ${p - 1} ${q}`, 'Previous');
			if (p < pages) body += link(`menu list ${p + 1} ${q}`, 'Next');
			body += '<br>Orange entries have your own settings.';
		} else {
			body += link('menu toggle', enabled ? 'Auto-switching: on' : 'Auto-switching: off', enabled) + '<br>';
			body += link('menu notify', config.notify === false ? 'Messages: off' : 'Messages: on', config.notify !== false) + '<br><br>';
			body += 'Base effect, always on: ' + link('menu pick base -', effectName(config.defaultEffect)) + '<br><br>';
			body += link('menu types', 'Card types') + link('menu list 1', 'Dungeons and bosses');
		}
		mod.send('S_ANNOUNCE_UPDATE_NOTIFICATION', 1, { id: 0, title: 'Cards', body });
	}

	mod.hook('C_ADMIN', 1, { order: -100 }, event => {
		if (!event.command.startsWith('cards ') || !event.command.includes(';')) return;
		event.command.split(';').filter(Boolean).forEach(c => mod.command.exec(c));
		return false;
	});
	mod.hook('C_CONFIRM_UPDATE_NOTIFICATION', 1, event => { if (event.id === 0) return false; });

	mod.command.add('cards', (arg, ...rest) => {
		arg = String(arg || '').toLowerCase();
		if (arg === 'ui' || arg === 'menu') return show(...rest);
		if (arg === 'window') return openUI();
		if (arg === 'msg') {
			change('notify', config.notify === false);
			return mod.command.message(`Cards messages ${config.notify ? 'on' : 'off'}.`);
		}
		if (arg === 'find') return show('list', 1, rest.join(''));
		if (!['', 'on', 'off'].includes(arg)) return mod.command.message('Unknown option. Use: on, off, ui, find, msg, window.');
		enabled = arg === 'on' ? true : arg === 'off' ? false : !enabled;
		if (ui) ui.update(values());
		mod.command.message(`Cards ${enabled ? 'enabled' : 'disabled'}.`);
	});

	this.destructor = () => {
		mod.command.remove('cards');
		if (ui) ui.close();
	};
};
