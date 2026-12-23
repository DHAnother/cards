# Cards

TERA Toolbox mod that automatically switches card presets and collection effects for supported dungeons and bosses, with an in-game settings menu.

## Setup

1. Close TERA Toolbox. Back up any existing Cards configuration and protocol files you will edit.
2. Download this repository using **Code → Download ZIP**. Extract it.
3. Move the folder to `<Toolbox>\mods\`
4. Copy the files from `Cards\definitions` into `<Toolbox>\data\definitions`
5. Copy `Cards\opcodes\protocol.381290.map` into `TeraToolbox Private\data\opcodes`
6. Save your card decks in TERA's Cards UI.
7. Start Toolbox, launch TERA through it, and type `/8 cards ui` to set your deck presets.

If something doesn't work, see [Troubleshooting](#troubleshooting).

## Commands

| Command | What it does |
|---|---|
| `/8 cards` | Turn auto-switching on or off |
| `/8 cards on` / `/8 cards off` | Turn auto-switching on / off |
| `/8 cards ui` | Open the in-game menu |
| `/8 cards find NAME` | Search dungeons and bosses in the menu |
| `/8 cards msg` | Turn card-change messages on or off |

Auto-switching is on each time Toolbox starts.

## In-game menu

- **Auto-switching** and **Messages** buttons.
- **Base effect**: the collection effect that is activated on every dungeon or boss switch, unless the card type has its own. Pick it from a list.
- **Card types**: the deck preset and default collection effect (both picked from lists) for each type. Each type can also have its own base effect; **Global** uses the main base effect.
- **Dungeons and bosses**: override the card type or collection effect for any entry. **Auto** follows the entry's default. Entries with your own settings are orange.

Changes save immediately to `config.json`. Editing a whole-dungeon entry while inside it applies at once; other changes apply at the next zone or boss.

## Default presets and effects

These are the values in the included `config.json`. You can change them in the menu.

| Card type | Deck preset | Collection effect | Base effect |
|---|---|---|---|
| Ancestor | 1 | 34 - The Floristry Commission (3500 Amp CD: 3min) | 22 - Piscivore (0.01 CritP CD: 1min) |
| Azart | 2 | 37 - Azart Commander (Azart 3000 Amp) | 28 - Azart Special Forces Officer (Azart 2000 Amp) |
| Demon | 3 | 32 - Diabolical (Demon) | 22 - Piscivore (0.01 CritP CD: 1min) |
| Argon | 4 | 24 - Akalath Raid Group (Argon) | 22 - Piscivore (0.01 CritP CD: 1min) |
| Dragon | 1 | 25 - Nyah, Nyah! (Dragon) | 22 - Piscivore (0.01 CritP CD: 1min) |
| God | 5 | 26 - In God's Name (God) | 22 - Piscivore (0.01 CritP CD: 1min) |
| MagicalCreature | 6 | 29 - Pick 'n' Mix (Magical Creature) | 22 - Piscivore (0.01 CritP CD: 1min) |
| MagicalDevice | 1 | 31 - Study of Magic (Magical Device) | 22 - Piscivore (0.01 CritP CD: 1min) |
| Giant | 7 | 35 - Lie Like a Rug (Giant) | 22 - Piscivore (0.01 CritP CD: 1min) |
| Beast | 1 | 30 - Wildlife Protection Squad (Beast) | 22 - Piscivore (0.01 CritP CD: 1min) |
| Basic | 1 | 34 - The Floristry Commission (3500 Amp CD: 3min) | 22 - Piscivore (0.01 CritP CD: 1min) |

Fishing uses preset 10. Plants: Off. Essences: Off.

Some dungeons have their own effect under `overrides` in `config.json`, which replaces the card type's effect.

## Messages

When cards switch, a message shows the dungeon or boss, card type, deck and effect. It appears on screen and in your Toolbox chat line, and is only sent to your own client, never to party or other chat.

## Fishing and gathering

In the menu, open **Fishing and gathering** and pick a deck preset for each, or **Off**. The preset is applied when you use a fishing rod, use a plant or essence material item, or start gathering any plant or essence node. Ores never change your cards, and they don't switch cards while you are in a listed dungeon. The open-world boss zones (7011, 7012, 7013, 7015 and 7022) are the exception. Collection effects are not changed, and cards stay on that preset until the next switch.

Item IDs are listed in `config.json` as `rodID`, `plantItems` and `essenceItems`.

## Item shortcuts

Using **Common Pet Food** (item `206046`) activates the Demon set: your Demon deck, base effect and collection effect. **Featherlight Potion** (item `200001`) activates the Goblins set: the same, with effect `9` in place of the base effect.

## Files

- `config.json`: your settings. The menu writes it for you. Edit `effectNotes` to change the label shown next to an effect ID.
- `dungeons.json`: the default card type for each dungeon and boss.

Restart Toolbox after editing either file by hand. Automatic updates are disabled; keep your `config.json` when updating manually.

## Troubleshooting

**The menu doesn't open, or its buttons do nothing.**
The included map only lists the three card packets. Toolbox normally has the others already; if not, the console shows an error naming the missing opcode. The menu needs `S_ANNOUNCE_UPDATE_NOTIFICATION` (the window) and `C_ADMIN` (the buttons). The mod also uses `C_CONFIRM_UPDATE_NOTIFICATION` when you close the window.

**There is no on-screen message.**
Check that **Messages** is on in `/8 cards ui`. The message needs `S_DUNGEON_EVENT_MESSAGE`.

**Cards don't switch in dungeons.**
Check that **Auto-switching** is on. Zones and bosses are detected with `S_LOAD_TOPO`, `S_SPAWN_NPC` and `C_MEET_BOSS_INFO`.

**Fishing, gathering or item sets don't switch.**
Items need `C_USE_ITEM`; gathering nodes need `S_SPAWN_COLLECTION` and `C_COLLECTION_PICKSTART`. Check that Fishing, Plants or Essences isn't set to **Off**, and that the item ID is listed in `config.json`.

**My edits to `config.json` disappeared.**
Close Toolbox before editing it, because the menu rewrites the file.
