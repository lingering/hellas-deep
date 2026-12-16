# Hellas Deep

An original strategy board game for 1 to 4 players, played in the browser. Rival crews share a colony at the bottom of a Martian crater: ride the tether between the orbital station and the basin floor, place crew, build on the hex map, fill orders, and stay ahead of a moving dust storm. The rules are enforced for you.

## Ways to play

- **Against the computer**, easy or hard
- **On one screen**, passing the device around
- **In an online room**: one person opens a room and sends the invite link

## Two sets of rules

**Standard** is the lighter game. **Expedition** adds supply lines between buildings, licences to use a rival's technology, and three shared town charters. Choose on the start page.

## Put it on GitHub Pages

1. Create a repository (for example `hellas-deep`) and add everything in this folder to its root.
2. In the repository: Settings, Pages, "Deploy from a branch", then branch `main`, folder `/ (root)`.
3. A minute or two later the game is at `https://<your-name>.github.io/hellas-deep/`.

There is nothing to build or install. All paths are relative, so it also works in a subfolder of an existing site.

## How online rooms work

GitHub Pages only serves files, so players' browsers connect directly to each other (WebRTC). The free public PeerJS broker introduces them, and Google's and Cloudflare's public STUN servers help them find a route. None of these see the game itself.

- The person who opened the room runs the game and must keep their tab open. If they close it, they can reopen the room from the start page and players reconnect.
- Some strict networks (certain offices, schools and mobile carriers) block direct connections. Fixing that needs a paid or self-hosted TURN server, added to `ICE` in `js/net.js`.
- To use your own broker, change `BROKER` in `js/net.js`.

## Files

| File | What it holds |
| --- | --- |
| `js/data.js` | Buildings, modules, orders, goals, technology: change the balance here |
| `js/engine.js` | The rules, with no page code |
| `js/bot.js` | Computer players |
| `js/art.js` | All drawings, as SVG |
| `js/net.js` | Online rooms |
| `js/ui.js` | The screen |

`node tests/simulate.js 12` plays 216 complete games between bots, checks the rules hold, and prints balance figures.
