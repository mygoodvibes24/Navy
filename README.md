# Cold Spillway

1979. One Navy SEAL, one captured desert dam, one night to stop a flood.

An original third-person stealth game for the browser. Three missions and a final confrontation.

**Play:** https://mygoodvibes24.github.io/Navy/

To run it from a download, start the small included server with `node tests/serve.js 8080` and open http://127.0.0.1:8080/. There is nothing to build.

## Controls

Keyboard and mouse, controller, and touch are all live at once. Turn the on-screen phone controls on or off from the main menu or the pause menu.

| Action | Keys | Controller | Touch |
|---|---|---|---|
| Move / look | WASD / mouse | Left / right stick | Left side / drag right |
| Sprint | Hold Shift | Click a stick | Push stick fully |
| Sneak | C | B / Circle | SNEAK |
| Cover | Space | X / Square | COVER |
| Subdue, use | E | A / Cross | ACT |
| Drag body | Hold F | Hold Y / Triangle | DRAG |
| Aim / use gear | Right / left mouse | LT / RT | AIM / USE |
| Pick gear | 1-4 or wheel | LB, RB, D-pad | Tap a slot |
| Radio hint / pause | R / Esc | View / Menu | TIP / II |

## Files

- `js/levels.js` - maps, patrols, dialogue
- `js/game.js` - player, guards, missions, screens
- `js/world.js` - scenery, sight lines, pathfinding
- `js/people.js` - characters, their animation, and the weapons
- `js/view.js` - surface textures, glow, colour and resolution scaling
- `js/audio.js`, `js/input.js` - sound and music, controls
- `tools/menu_art.js` - shoots the menu pictures `assets/menu.jpg` and `assets/menu-tall.jpg`
- `tools/build_people.py` - builds the character files in `assets/people`
- `tests/play.js` - automated playthrough (`node tests/play.js`, needs Playwright)

## Credits

- Three.js, MIT licence (`assets/three-LICENSE.txt`)
- Body, clothing and hair base meshes: MakeHuman and MPFB, CC0
- Spoken lines: made with the Kokoro voice model, Apache 2.0 (`tools/build_voices.py`)
- Concrete, metal, asphalt and wood surfaces: Poly Haven, CC0

Story, levels, weapons, animation, music and sound effects were made for this game.
