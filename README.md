# Wakethief

![A fight across the deck of a warship at night](media/play.gif)

### [Play it now](https://shahal806.github.io/wakethief/)

Runs in the browser on a phone or a computer. Nothing to sign up for, no ads.

Five warships are racing a storm to the harbour with the cores they stripped out of the city's breakwater. You are Vesna Kade, one engine on your back and hardly any fuel. The only way to refuel is to fly in the wake of the ship you are chasing. Catch it, board it, get through the crew, break the core and jump before it goes up. Then do it again. The last captain used to be yours.

## Install it

The game works offline once it is installed.

- **Android:** open the page in Chrome and choose *Install the game* on the title screen, or *Install app* in the Chrome menu.
- **Windows, Mac, Linux:** open it in Chrome or Edge and click the install icon in the address bar.
- **iPhone, iPad:** Share, then *Add to Home Screen*.

## Controls

| | Phone | Keyboard and mouse | Gamepad |
|--|--|--|--|
| Move | Left thumb | W A S D | Left stick |
| Look | Drag on the right | Mouse | Right stick |
| Jump, hold to fly | Fly | Space | A |
| Blade, or dive from the air | Blade | Left click or J | X |
| Dash, slip an attack | Dash | Shift or K | B |

Pause with Esc, P, Start or the top-right button. The ship counter shows your next move. Glide low behind the stern to catch the wake, then climb to deck height. A perfect slip boosts damage by 60% for a short time. When the core breaks, fly beyond the hull until the countdown says Clear.

If it runs slowly, set Picture to low in Settings. It also lowers the resolution by itself when it needs to.

## Build it

```
npm install
npm start        # http://localhost:8000
npm run build    # src into docs, and the offline file list
npm test         # a scripted player has to finish all five ships
```

`src/sim.js` has all the rules and no drawing, which is how the test can play the whole game in a few seconds. `src/main.js`, `world.js` and `actor.js` do the picture. `model` has the Blender and Python scripts that make the ships, the characters, the textures, the sound effects and the music. `docs` is the site itself.

## Browser regression test

After `npm run build`, run these commands in a Python virtual environment.

```
python -m pip install playwright
python -m playwright install chromium
python tests/browser.py
```

To reuse an installed Chromium, skip the browser download and set `CHROMIUM` to its executable path. The test serves `docs` on a temporary loopback port. It clicks through restart, timeout and retry, advances all five ships with the built-in pilot, checks the victory menu and starts again offline. Manual frame stepping skips intermediate graphics and sound, so check real-time performance separately.

## Licence

[MIT](LICENSE). Made by [Shahal806](https://github.com/Shahal806) for PointBreak Studio. Other people's work used here is listed in [THIRD-PARTY.md](THIRD-PARTY.md).
