# Cold Spillway

1979. One Navy SEAL, one captured desert dam, one night to stop a flood.

An original third-person stealth game for the browser. Three missions and a final confrontation.

**Play:** https://mygoodvibes24.github.io/Navy/

Or download the repository and open `index.html`. There is nothing to build.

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
- `js/models.js`, `js/audio.js`, `js/input.js` - characters, sound, controls
- `tests/play.js` - automated playthrough (`node tests/play.js`, needs Playwright)

Three.js (MIT licence) is included in `assets/`. All other art, music and sound is generated in code.
