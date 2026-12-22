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

The included map only lists the three card packets. The menu and messages also need Toolbox to have opcodes for `S_ANNOUNCE_UPDATE_NOTIFICATION`, `C_ADMIN`, `C_CONFIRM_UPDATE_NOTIFICATION` and `S_DUNGEON_EVENT_MESSAGE`.

## Commands

| Command | What it does |
|---|---|
| `/8 cards` | Turn auto-switching on or off |
| `/8 cards on` / `/8 cards off` | Turn auto-switching on / off |
| `/8 cards ui` | Open the in-game menu |
| `/8 cards find NAME` | Search dungeons and bosses in the menu |
| `/8 cards msg` | Turn card-change messages on or off |
| `/8 cards window` | Open the Toolbox settings window (needs the Toolbox GUI) |

Auto-switching is on each time Toolbox starts.

## In-game menu

- **Auto-switching** and **Messages** buttons.
- **Base effect**: the collection effect that is always activated (default `17`). Pick it from a list.
- **Card types**: the deck preset and default collection effect (both picked from lists) for each type. Each type can also have its own base effect; **Global** uses the main base effect.
- **Dungeons and bosses**: override the card type or collection effect for any entry. **Auto** follows the entry's default. Entries with your own settings are orange.

Changes save immediately to `config.json`. Editing a whole-dungeon entry while inside it applies at once; other changes apply at the next zone or boss.

## Messages

When cards switch, a message shows the dungeon or boss, card type, deck and effect. It appears on screen and in your Toolbox chat line, and is only sent to your own client, never to party or other chat.

## Item shortcuts

Using item `206046` activates the Demon set, and item `200001` activates the Goblins set.

## Files

- `config.json`: your settings. The menu writes it for you. Edit `effectNotes` to change the label shown next to an effect ID. `secondaryEffect` and the fishing settings are unused.
- `dungeons.json`: the default card type and effect for each dungeon and boss.

Restart Toolbox after editing either file by hand. Automatic updates are disabled; keep your `config.json` when updating manually.
