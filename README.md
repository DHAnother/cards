# Cards

TERA Toolbox mod that automatically switches card presets and collection effects for supported dungeons and bosses.

## Setup

1. Close TERA Toolbox. Back up any existing Cards configuration and protocol files you will edit.
2. Download this repository using **Code → Download ZIP**. Extract it.
3. Move the folder to `<Toolbox>\mods\`
4. Copy the files from `Cards\definitions` into `<Toolbox>\data\definitions`
5. Copy `Cards\opcodes\protocol.381290.map` into `TeraToolbox Private\data\opcodes`
6. Save your card decks in TERA's Cards UI, then open `Cards\config.json`. Set each category's `Preset` value to the corresponding in-game preset number. For example:

   ```json
   "argonPreset": 3,
   "magicaldevicePreset": 2
   ```

   This selects preset **3** for Argon and preset **2** for Magical Device. Use positive whole numbers matching your saved presets. Multiple categories can share the same preset.

7. Keep `defaultEffect` at `17`. `secondaryEffect` and the fishing settings are unused.
8. Save `config.json`, start Toolbox, and launch TERA through it. Enter a supported dungeon to apply the configured cards.

Cards starts enabled. Use `/8 cards` to toggle it, `/8 cards on` or `/8 cards off`, `/8 cards ui` for the in-game menu, `/8 cards msg` to toggle card-change messages, and `/8 cards window` for the Toolbox settings window.

Changes in the settings window save immediately and apply from the next zone or boss, with no restart. Dungeon defaults are in `dungeons.json`.

Restart Toolbox after editing `config.json` or `dungeons.json` by hand. Automatic updates are disabled; preserve your configuration when updating manually.
