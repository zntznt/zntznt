# The map

`build.mjs` draws the hex map on [my profile](https://github.com/zntznt) from my public repos. It runs every Monday, and whenever something in this folder changes on `main`.

## What happens by itself

- **Land** follows commits. More commits, more hexes.
- **Terrain moves** on projects with a commit in the last 30 days.
- **A new public repo joins** once it has 10 commits. It gets a free spot on the coast, a color and a generic terrain, all saved in `projects.json`. Forks, archived repos and names under `ignore` stay off.
- **A renamed repo** keeps its land. A deleted or private one leaves the map.

## What needs doing

A project on generic terrain (`woods`, `dunes`, `meadow`, `stones`, `marsh`) is waiting for its own drawings. To list them, run:

```sh
GITHUB_TOKEN=$(gh auth token) node map/build.mjs
```

The last line names every project still on generic terrain. An AI assistant can do the steps below: ask it to "give the new projects on the map their own terrain".

## Give a project its own terrain

1. **Read the project's README.** If it is missing or thin, read its main screens, commands or design notes instead. Find the three to six things you handle in it. Draw those, not its logo and not a general idea of its topic. Pointliner has bullets and dice. Hinterland has mountains and ore.
2. **Add the drawings to `terrain.mjs`**, under a new name above the `generic` line. Copy the shape of a neighbor:

   ```js
   tents: [
     { move: "lean", art: s("M-11 8L0-7L11 8Z") + dot(0, 4, 2) },
   ],
   ```

   - Fit each one in a 24 × 24 box around `0,0`.
   - Use one color, `currentColor`, through the helpers `s` (line), `b` (filled shape), `dot` and `ring`.
   - Keep lines between 1.4 and 2.6 wide. They are seen at about 15 px, so leave out small detail.
   - Set `move` to what the thing would do: `spin`, `flip`, `hop`, `push`, `beat`, `lean`, or `""` to hold still. Leave some still.
3. **Point the project at it.** In `projects.json`, change its `terrain` to the new name.
4. **Check its color** against its neighbors on the map. If two are hard to tell apart, change `color`.
5. **Look at it.** `node map/terrain.mjs > sheet.svg` puts every drawing on one sheet. Then run the build and look at the tiles through the root `README.md`.
6. **Commit `map/` and `README.md` together.** Do not edit `README.md` or `tiles/` by hand, because the build overwrites them.

## Fields in `projects.json`

| Field | Meaning |
|---|---|
| `name` | The name on the map. Shorten it if the repo's name is long, and put the real one in `repo` |
| `repo` | The repo's name, when it differs from `name` |
| `seat` | Column and row of the hex its land grows from. Move it if the build says the project is hemmed in |
| `color` | The color of its land |
| `terrain` | A set of drawings in `terrain.mjs` |

To keep a repo off the map, remove its line and add its name to `ignore`.
