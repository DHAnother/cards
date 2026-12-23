const fs = require('fs');
const path = require('path');
const dungeons = require('./dungeons.json');

const CONFIG = path.join(__dirname, 'config.json');
const TYPES = ['Ancestor', 'Azart', 'Demon', 'Argon', 'Dragon', 'God', 'MagicalCreature', 'MagicalDevice', 'Giant', 'Beast', 'Basic'];
// Collection effect used when a dungeon is left on "auto"
const TYPE_EFFECTS = { Ancestor: 33, Azart: 28, Demon: 32, Argon: 24, Dragon: 22, God: 26, MagicalCreature: 29, MagicalDevice: 31, Giant: 35, Beast: 22, Basic: 22 };
const presetKey = type => type + 'Preset';
const rowKey = d => [d.zone, d.hunting || 0, d.template || 0].join(':');
// Life skill card swaps. A preset of 0 means off. nodes = gatherable IDs in the world (ores, 101-106, are left out)
const ACTIVITIES = [
	{ key: 'fishPreset', name: 'Fishing', items: 'rodID' },
	{ key: 'plantPreset', name: 'Plants', items: 'plantItems', nodes: [1, 2, 3, 4, 5, 6] },
	{ key: 'essencePreset', name: 'Essences', items: 'essenceItems', nodes: [201, 202, 203, 204, 205, 206] }
];
// Open-world zones with bosses in dungeons.json: fishing and gathering still switch cards here
const OPEN_WORLD = [7011, 7012, 7013, 7015, 7022];
const isId = (n, max) => Number.isInteger(n) && n >= 1 && n <= max;

module.exports = function Cards(mod) {
	const config = require('./config.json');
	config.overrides = config.overrides || {};
	config.typeEffects = Object.assign({}, TYPE_EFFECTS, config.typeEffects);
	config.typeBaseEffects = config.typeBaseEffects || {};
	let zone;
	const nodes = new Map(); // gatherables currently spawned
	let enabled = true;

	const resolve = d => {
		const o = config.overrides[rowKey(d)] || {};
		const type = o.type || d.type;
		return { type, effect: o.effect || config.typeEffects[type] };
	};

	// A card type can have its own base effect; otherwise the global one is used
	const baseEffect = type => config.typeBaseEffects[type] || config.defaultEffect;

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

	let activity; // last life skill announced, to avoid repeating the message

	function apply(d) {
		if (!enabled) return;
		activity = null;
		const { type, effect } = resolve(d);
		clearEffects();
		if (type !== 'clear') {
			activate(baseEffect(type));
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
		nodes.clear();
		const d = dungeons.find(d => d.zone === zone && !d.hunting);
		if (d) apply(d);
	});
	// DSU announces bosses through the boss info packet; everything else by spawn
	mod.hook('C_MEET_BOSS_INFO', '*', event => { if (zone === 9034) onBoss(event); });
	mod.hook('S_SPAWN_NPC', '*', event => { if (zone !== 9034) onBoss(event); });

	// Only the deck preset changes here; collection effects stay as they are
	function useActivity(a) {
		const preset = config[a.key];
		// Never override dungeon cards
		if (!enabled || !isId(preset, 99) || (!OPEN_WORLD.includes(zone) && dungeons.some(d => d.zone === zone))) return;
		mod.toServer('C_CHANGE_CARD_PRESET', 1, { preset: preset - 1 });
		if (activity !== a.key + preset) announce(`${a.name}: deck ${preset}`);
		activity = a.key + preset;
	}

	mod.hook('C_USE_ITEM', '*', event => {
		const a = ACTIVITIES.find(a => (config[a.items] || []).includes(Number(event.id)));
		if (a) useActivity(a);
	});

	// Gathering a node: remember what spawned, then match it when gathering starts
	try {
		mod.hook('S_SPAWN_COLLECTION', '*', event => { nodes.set(String(event.gameId), event.id); });
		mod.hook('C_COLLECTION_PICKSTART', '*', event => {
			const node = nodes.get(String(event.gameId));
			const a = node && ACTIVITIES.find(a => a.nodes && a.nodes.includes(node));
			if (a) useActivity(a);
		});
	} catch (e) {
		mod.command.message('Cards: gathering nodes are not supported by this Toolbox.');
	}

	// Item shortcuts: Demon deck and effect, paired with the Demon base effect or the goblin one
	const ITEMS = {
		206046: { name: 'Demon Set', base: () => baseEffect('Demon') },
		200001: { name: 'Goblins Set', base: () => 9 }
	};
	mod.hook('C_USE_ITEM', '*', event => {
		const item = ITEMS[Number(event.id)];
		if (!enabled || !item) return;
		activity = null;
		clearEffects();
		activate(item.base());
		activate(config.typeEffects.Demon);
		mod.toServer('C_CHANGE_CARD_PRESET', 1, { preset: config.DemonPreset - 1 });
		announce(item.name);
	});

	const editable = dungeons.filter(d => d.type !== 'clear');
	const write = () => fs.writeFileSync(CONFIG, JSON.stringify(config, null, 2));

	// Change one of a dungeon's own settings; an empty value goes back to the default
	function override(d, prop, value) {
		const o = Object.assign({}, config.overrides[rowKey(d)]);
		if (value) o[prop] = value;
		else delete o[prop];
		if (Object.keys(o).length) config.overrides[rowKey(d)] = o;
		else delete config.overrides[rowKey(d)];
		write();
		// Re-apply straight away after editing the whole-dungeon entry you are standing in
		if (d.zone === zone && !d.hunting) apply(d);
	}

	function toggleMessages() {
		config.notify = config.notify === false;
		write();
	}

	// In-game window: the game's update-notice popup, with links that run /8 cards commands
	const link = (cmd, text, on, color) => `<a href="admincommand:/@cards ${cmd};"><font color="${color || (on ? '#56ff56' : '#fff317')}">[${text}]</font></a> `;
	const back = (cmd = 'menu') => link(cmd, 'Back') + '<br><br>';
	const PAGE = 12;
	const PRESETS = 11; // deck presets offered in the menu
	// Labels come from effectNotes in config.json
	const effectName = n => {
		const note = (config.effectNotes || {})[n];
		return note ? `${n} - ${String(note).replace(/[<>&"]/g, '')}` : `Effect ${n}`;
	};
	const plain = text => String(text || '').toLowerCase().replace(/[^a-z0-9]/g, '');

	// What each value list reads and writes, and which page to return to
	function target(kind, key) {
		const setting = (object, prop, label, from, extra) => Object.assign({
			label, from, max: 37,
			get: () => object[prop] || 0,
			set: n => { if (n) object[prop] = n; else delete object[prop]; write(); }
		}, extra);
		if (kind === 'base') return setting(config, 'defaultEffect', 'Base effect', 'menu');
		if (TYPES.includes(key)) {
			if (kind === 'te') return setting(config.typeEffects, key, `${key} Collection effect ID`, 'menu types');
			if (kind === 'tp') return setting(config, presetKey(key), `${key} deck preset`, 'menu types', { max: 99 });
			if (kind === 'tb') return setting(config.typeBaseEffects, key, `${key} base effect`, 'menu types', { zero: `Global (${effectName(config.defaultEffect)})` });
		}
		if (kind === 'ac' && ACTIVITIES.some(a => a.key === key)) {
			const a = ACTIVITIES.find(a => a.key === key);
			return setting(config, key, `${a.name} deck preset`, 'menu activities', { max: 99, zero: 'Off' });
		}
		const d = kind === 'de' && editable[Number(key)];
		if (d) return {
			label: `${d.name} effect`, from: `menu dg ${key}`, max: 37, zero: 'Auto (follow card type)',
			get: () => (config.overrides[rowKey(d)] || {}).effect || 0,
			set: n => override(d, 'effect', n)
		};
	}

	function show(page, a, b, c) {
		let body = '';
		if (page === 'toggle') { enabled = !enabled; page = ''; }
		if (page === 'notify') { toggleMessages(); page = ''; }

		if (page === 'set') { // set <kind> <key> <number>
			const t = target(a, b), n = Number(c);
			if (t && (isId(n, t.max) || (t.zero && n === 0))) {
				t.set(n);
				body = `<font color="#56ff56">Saved ${t.label}: ${n}</font><br>`;
				[page, a] = t.from.split(' ').slice(1).concat(b);
			} else {
				body = '<font color="#ff5555">Not saved: pick a value from the list.</font><br>';
				page = '';
			}
		}

		const d = editable[Number(a)];
		if (page === 'pick' && target(a, b)) { // value list: pick <kind> <key>
			const t = target(a, b), current = t.get();
			body += back(t.from) + `${t.label}<br><br>`;
			if (t.zero) body += link(`menu set ${a} ${b} 0`, t.zero, !current) + '<br>';
			const preset = a === 'tp' || a === 'ac';
			for (let n = 1; n <= (preset ? PRESETS : 37); n++) body += link(`menu set ${a} ${b} ${n}`, preset ? `Preset ${n}` : effectName(n), n === current) + '<br>';
		} else if (page === 'dg' && d) {
			if (b === 'type' && TYPES.includes(c)) override(d, 'type', c === d.type ? null : c);
			const now = resolve(d), set = (config.overrides[rowKey(d)] || {}).effect;
			body += back('menu list 1') + `${d.name}<br><br>Card type:<br>`;
			body += TYPES.map(t => link(`menu dg ${a} type ${t}`, t, t === now.type)).join('');
			body += `<br><br>Collection effect: ${now.effect}${set ? '' : ' (auto)'}<br>`;
			body += link(`menu pick de ${a}`, 'Choose effect');
		} else if (page === 'activities') {
			body += back() + 'Click a value to change it.<br><br>';
			for (const a of ACTIVITIES) body += `${a.name}: ` + link(`menu pick ac ${a.key}`, config[a.key] ? `Preset ${config[a.key]}` : 'Off') + '<br>';
		} else if (page === 'types') {
			body += back() + 'Click a value to change it.<br><br>';
			for (const t of TYPES) {
				body += `${t}: Preset: ` + link(`menu pick tp ${t}`, config[presetKey(t)]) + 'Effect: ' + link(`menu pick te ${t}`, config.typeEffects[t]) + 'Base: ' + link(`menu pick tb ${t}`, config.typeBaseEffects[t] || 'global') + '<br>';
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
			body += 'Base effect (unless a card type has its own): ' + link('menu pick base -', effectName(config.defaultEffect)) + '<br><br>';
			body += link('menu types', 'Card types') + link('menu list 1', 'Dungeons and bosses') + link('menu activities', 'Fishing and gathering');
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
		if (arg === 'msg') {
			toggleMessages();
			return mod.command.message(`Cards messages ${config.notify ? 'on' : 'off'}.`);
		}
		if (arg === 'find') return show('list', 1, rest.join(''));
		if (!['', 'on', 'off'].includes(arg)) return mod.command.message('Unknown option. Use: on, off, ui, find, msg.');
		enabled = arg === 'on' ? true : arg === 'off' ? false : !enabled;
		mod.command.message(`Cards ${enabled ? 'enabled' : 'disabled'}.`);
	});

	this.destructor = () => {
		mod.command.remove('cards');
	};
};
