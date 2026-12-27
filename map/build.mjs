// Draws the profile map from live commit counts, cuts it into linked tiles,
// and writes them into the README.
// Run: GITHUB_TOKEN=$(gh auth token) node map/build.mjs
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { GENERIC, TERRAIN } from "./terrain.mjs";

const OWNER = "zntznt";
const FRESH_DAYS = 30;
const DAY = 864e5;
const at = (path) => new URL(path, import.meta.url);
const config = JSON.parse(readFileSync(at("projects.json"), "utf8"));
const JOIN_AT = 10;                    // commits a new repo needs before it gets land
const SPARE_COLORS = ["#7FA8F0", "#E3A0D8", "#9ADBC5", "#D9B26F", "#C5E07A", "#F2A07B", "#A3B8C9", "#E8D36A"];
let projects = config.projects;

// ---- data -------------------------------------------------------------------

const COMMITS = "name isPrivate defaultBranchRef { target { ... on Commit { committedDate history { totalCount } } } }";

async function loadRepos() {
  const listed = projects.map((p, i) => `r${i}: repository(owner: "${OWNER}", name: "${p.repo ?? p.name}") { ${COMMITS} }`);
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}` },
    body: JSON.stringify({ query: `{ ${listed.join("\n")}
      user(login: "${OWNER}") { repositories(first: 100, privacy: PUBLIC, isFork: false, isArchived: false, ownerAffiliations: OWNER, orderBy: { field: CREATED_AT, direction: DESC }) { nodes { ${COMMITS} } } } }` }),
  });
  const body = await res.json();
  // A listed repo that is gone is fine. Any other error stops here and leaves the last map up.
  const errors = (body.errors ?? []).filter((e) => e.type !== "NOT_FOUND");
  assert(res.ok && body.data?.user && !errors.length, `GitHub API: ${res.status} ${JSON.stringify(errors.length ? errors : body)}`);

  const measure = (p, repo) => {
    const head = repo.defaultBranchRef.target;
    p.commits = head.history.totalCount;
    p.fresh = Date.now() - Date.parse(head.committedDate) < FRESH_DAYS * DAY;
    return p;
  };
  // GitHub follows renames, so a renamed repo is still found under its old name.
  const known = new Set(config.ignore);
  const shown = projects.filter((p, i) => {
    const repo = body.data[`r${i}`];
    if (!repo?.defaultBranchRef || repo.isPrivate) return console.warn(`${p.name}: no public repo found, left off the map`), false;
    known.add(repo.name);
    return measure(p, repo);
  });
  const fresh = body.data.user.repositories.nodes
    .filter((repo) => !known.has(repo.name) && repo.defaultBranchRef?.target.history.totalCount >= JOIN_AT)
    .map((repo) => measure({ name: repo.name }, repo));
  return { shown, fresh };
}

// ---- hex grid: pointy-top, odd rows shifted right -----------------------------

const W = 1200, H = 890, R = 22;
const DX = Math.sqrt(3) * R, DY = 1.5 * R;
const COLS = 31, ROWS = 27;
const X0 = (W - (COLS - 0.5) * DX) / 2 + DX / 2, Y0 = 21;

const id = (c, r) => r * COLS + c;
const cell = (i) => [i % COLS, Math.floor(i / COLS)];
const center = (i) => {
  const [c, r] = cell(i);
  return [X0 + (c + (r % 2) / 2) * DX, Y0 + r * DY];
};
// Side k runs from corner k to corner k+1, so neighbour k is the hex across it.
const corner = ([x, y], k) => {
  const a = (Math.PI / 3) * k - Math.PI / 2;
  return [x + R * Math.cos(a), y + R * Math.sin(a)];
};
const neighbours = (i) => {
  const [c, r] = cell(i), s = r % 2;
  return [[c + s, r - 1], [c + 1, r], [c + s, r + 1], [c + s - 1, r + 1], [c - 1, r], [c + s - 1, r - 1]]
    .map(([a, b]) => (a >= 0 && b >= 0 && a < COLS && b < ROWS ? id(a, b) : -1));
};
const gap = (a, b) => Math.hypot(center(a)[0] - center(b)[0], center(a)[1] - center(b)[1]) / DX;
// Seeded by hex, so the world keeps its shape as it grows.
const noise = (i, salt = 0) => {
  let h = Math.imul(i + 1, 374761393) ^ Math.imul(salt + 1, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32;
};

// Sea kept clear for the title and the legend.
const reserved = (i) => {
  const [x, y] = center(i);
  if (Math.hypot(x - 112, y - 694) < 80) return true;   // the small island
  return x < 46 || x > W - 46 || y < 50 || y > 840 || (x < 490 && y < 215) || (x > 800 && y > 745);
};

// ---- the world ----------------------------------------------------------------

function growLand() {
  const owner = new Map();
  const roots = projects.map((p) => Math.sqrt(p.commits));
  const scale = Math.min(2, 474 / roots.reduce((a, b) => a + b));
  projects.forEach((p, n) => {
    p.capital = id(...p.seat);
    p.quota = Math.max(7, Math.round(roots[n] * scale));
    p.land = [p.capital];
    owner.set(p.capital, n);
  });
  const growing = new Set(projects.keys());
  while (growing.size) {
    const n = [...growing].reduce((a, b) =>
      projects[a].land.length / projects[a].quota <= projects[b].land.length / projects[b].quota ? a : b);
    const p = projects[n];
    let best = -1, bestCost = Infinity;
    for (const h of p.land) for (const next of neighbours(h)) {
      if (next < 0 || owner.has(next) || reserved(next)) continue;
      const mine = neighbours(next).filter((x) => owner.get(x) === n).length;
      const cost = gap(next, p.capital) + noise(next) * 1.7 - mine * 0.45;
      if (cost < bestCost) [best, bestCost] = [next, cost];
    }
    // shortcut: a hemmed-in territory stops growing, move its seat when that shows
    if (best < 0) { console.warn(`${p.name} is hemmed in at ${p.land.length}/${p.quota} hexes`); growing.delete(n); continue; }
    owner.set(best, n);
    p.land.push(best);
    if (p.land.length >= p.quota) growing.delete(n);
  }
  return owner;
}

// Outline of a set of hexes as closed loops.
function outline(hexes) {
  const inside = new Set(hexes), next = new Map();
  const key = ([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  for (const h of inside) neighbours(h).forEach((n, k) => {
    if (!inside.has(n)) next.set(key(corner(center(h), k)), key(corner(center(h), k + 1)));
  });
  let d = "";
  while (next.size) {
    const start = next.keys().next().value;
    let here = start, loop = [];
    do { loop.push(here); const to = next.get(here); next.delete(here); here = to; } while (here !== start);
    d += `M${loop.join("L")}Z`;
  }
  return d;
}

const f = (n) => +n.toFixed(1);
// A new repo gets the roomiest free spot on the coast, and keeps it from then on.
function settle(p) {
  const owner = growLand(), free = (h) => h >= 0 && !owner.has(h) && !reserved(h);
  const room = (h) => [...Array(COLS * ROWS).keys()].filter((x) => free(x) && gap(x, h) < 3.2).length;
  const coast = [...Array(COLS * ROWS).keys()].filter((h) => free(h) && neighbours(h).some((x) => owner.has(x)));
  assert(coast.length, `no room left on the map for ${p.name}`);
  const spot = coast.map((h) => [h, room(h)]).reduce((a, b) => (b[1] > a[1] ? b : a))[0];
  const count = (key, value) => projects.filter((q) => q[key] === value).length;
  const least = (key, values) => values.reduce((a, b) => (count(key, b) < count(key, a) ? b : a));
  Object.assign(p, { seat: cell(spot), color: least("color", SPARE_COLORS), terrain: least("terrain", GENERIC) });
  projects.push(p);
  config.projects.push(p);
  console.log(`new on the map: ${p.name}, on generic ${p.terrain}`);
}

function saveProjects() {
  const line = ({ name, repo, seat, color, terrain }) => "    " + JSON.stringify({ name, repo, seat, color, terrain });
  writeFileSync(at("projects.json"), `{\n  "ignore": ${JSON.stringify(config.ignore)},\n  "projects": [\n${config.projects.map(line).join(",\n")}\n  ]\n}\n`);
}

// ---- names --------------------------------------------------------------------
// Each name is lettered across its own land, as large as the land allows.

const onName = (p, x, y, pad = 0) =>
  Math.abs(x - p.label.x) < p.label.w / 2 + pad && Math.abs(y - p.label.y) < p.label.size * 0.42 + pad;

function placeNames() {
  for (const p of projects) {
    const mine = p.land.map(center);
    const [mx, my] = [0, 1].map((k) => mine.reduce((sum, c) => sum + c[k], 0) / mine.length);
    const onLand = (x, y) => mine.some(([a, b]) => Math.hypot(a - x, b - y) < R * 0.97);
    const spots = mine.flatMap(([x, y]) => [-0.5, 0, 0.5].flatMap((i) => [-0.5, 0, 0.5].map((j) => [x + i * DX, y + j * DY])))
      .sort((a, b) => Math.hypot(a[0] - mx, a[1] - my) - Math.hypot(b[0] - mx, b[1] - my));
    for (let size = Math.max(32, Math.min(84, Math.round(7.4 * Math.sqrt(mine.length)))); ; size--) {
      const w = p.name.length * size * 0.44;
      let spot = spots.find(([x, y]) => [...Array(17).keys()].every((i) =>
        [-0.3, 0.3].every((dy) => onLand(x + (i / 16 - 0.5) * (w + 12), y + dy * size))));
      // A tiny territory lets its name hang over the edge rather than shrink out of sight.
      if (!spot && size <= 22) spot = spots[0];
      if (spot) { p.label = { x: spot[0], y: spot[1], size, w }; break; }
    }
  }
}

// ---- roads --------------------------------------------------------------------

function walk(from, to, open) {
  const came = new Map([[from, -1]]), queue = [from];
  for (const h of queue) {
    if (h === to) break;
    for (const n of neighbours(h).filter(open).sort((a, b) => noise(a, 3) - noise(b, 3)))
      if (!came.has(n)) { came.set(n, h); queue.push(n); }
  }
  if (!came.has(to)) return null;
  const path = [];
  for (let h = to; h !== -1; h = came.get(h)) path.unshift(h);
  return path;
}

// Every territory gets a stop just under its name. The roads are the shortest set
// that joins all the stops, going around names where the land allows it.
function buildRoads(owner) {
  const underName = (h) => projects.some((p) => onName(p, ...center(h), 10));
  for (const p of projects) {
    const aim = [p.label.x, p.label.y + p.label.size * 0.42 + 16];
    const far = (h) => Math.hypot(center(h)[0] - aim[0], center(h)[1] - aim[1]);
    const free = p.land.filter((h) => !underName(h));
    p.stop = (free.length ? free : p.land).reduce((a, b) => (far(b) < far(a) ? b : a));
  }
  const options = [];
  projects.forEach((a, i) => projects.slice(i + 1).forEach((b) => {
    const path = walk(a.stop, b.stop, (h) => owner.has(h) && !underName(h)) ?? walk(a.stop, b.stop, (h) => owner.has(h));
    if (path) options.push({ a, b, path });
  }));
  options.sort((x, y) => x.path.length - y.path.length);
  const group = new Map(projects.map((p) => [p, p]));
  const find = (p) => (group.get(p) === p ? p : find(group.get(p)));
  return options.filter(({ a, b }) => find(a) !== find(b) && group.set(find(a), find(b)));
}

// Points along a road, rounded at the bends.
function curve(hexes) {
  const p = hexes.map(center), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const points = [p[0]];
  for (let i = 1; i < p.length - 1; i++) {
    const a = i === 1 ? p[0] : mid(p[i - 1], p[i]), c = mid(p[i], p[i + 1]);
    for (const t of [0.25, 0.5, 0.75, 1]) points.push([0, 1].map((k) => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * p[i][k] + t * t * c[k]));
  }
  points.push(p.at(-1));
  return points;
}

// The walker keeps to the longest stretch of road that fits inside one tile.
function placeWalker(roads, tiles) {
  let best = { stretch: [] };
  for (const tile of tiles) {
    const fits = (h) => {
      const [x, y] = center(h);
      if (projects.some((p) => onName(p, x, y - 14, 16))) return false;
      return x - 14 > tile.x && x + 14 < tile.x + tile.w && y - 34 > tile.y && y + 8 < tile.y + tile.h;
    };
    for (const { path } of roads) {
      let run = [];
      for (const h of path) {
        run = fits(h) ? [...run, h] : [];
        if (run.length > best.stretch.length) best = { tile, stretch: run };
      }
    }
  }
  return best;
}

// ---- tiles --------------------------------------------------------------------
// GitHub allows one link per image, so the map is cut into rectangles that each
// link to one repo. This finds the cuts that put the least land under a wrong link.

const UNIT = 10;
const MIN_W = 60, MIN_H = 90;          // shorter rows would leave gaps on a phone
const TILE_COST = 15;                  // in 10px squares: what one more tile must save

function cutTiles(owner) {
  const cols = W / UNIT, rows = H / UNIT, SEA = projects.length;
  // sums[n][y][x]: weight of project n above and left of x, y
  const sums = [...projects, null].map(() => Array.from({ length: rows + 1 }, () => new Float64Array(cols + 1)));
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const px = (x + 0.5) * UNIT, py = (y + 0.5) * UNIT;
    let near = -1, best = R;
    const row = Math.round((py - Y0) / DY);
    for (let r = Math.max(0, row - 1); r <= Math.min(ROWS - 1, row + 1); r++) for (let c = 0; c < COLS; c++) {
      const [cx, cy] = center(id(c, r)), d = Math.hypot(cx - px, cy - py);
      if (d < best) [near, best] = [id(c, r), d];
    }
    const town = projects.findIndex((p) => onName(p, px, py, 4));
    const who = town >= 0 ? town : owner.get(near) ?? SEA;
    const weight = town >= 0 ? 12 : who === SEA ? 0.15 : 1;
    sums.forEach((sum, n) => {
      sum[y + 1][x + 1] = sum[y][x + 1] + sum[y + 1][x] - sum[y][x] + (n === who ? weight : 0);
    });
  }
  const area = (n, x0, y0, x1, y1) => sums[n][y1][x1] - sums[n][y0][x1] - sums[n][y1][x0] + sums[n][y0][x0];
  const band = (y0, y1) => {
    const best = [{ cost: 0, tiles: [] }];
    for (let x1 = MIN_W / UNIT; x1 <= cols; x1++) for (let x0 = 0; x0 <= x1 - MIN_W / UNIT; x0++) {
      if (!best[x0]) continue;
      let all = 0, top = -1, who = SEA;
      for (let n = 0; n <= SEA; n++) {
        const a = area(n, x0, y0, x1, y1);
        all += a;
        if (a > top) [top, who] = [a, n];
      }
      const cost = best[x0].cost + all - top + TILE_COST;
      if (!best[x1] || cost < best[x1].cost) best[x1] = { cost, from: x0, who };
    }
    const tiles = [];
    for (let x = cols; x > 0; x = best[x].from)
      tiles.unshift({ x: best[x].from * UNIT, y: y0 * UNIT, w: (x - best[x].from) * UNIT, h: (y1 - y0) * UNIT, who: best[x].who });
    return { cost: best[cols].cost, tiles };
  };

  const best = [{ cost: 0, rows: [] }];
  for (let y1 = MIN_H / UNIT; y1 <= rows; y1++) for (let y0 = 0; y0 <= y1 - MIN_H / UNIT; y0++) {
    if (!best[y0]) continue;
    const { cost, tiles } = band(y0, y1), total = best[y0].cost + cost;
    if (!best[y1] || total < best[y1].cost) best[y1] = { cost: total, rows: [...best[y0].rows, tiles] };
  }
  return best[rows].rows;
}

// ---- drawing ------------------------------------------------------------------

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, c, t) => "#" + rgb(a).map((v, i) => Math.round(v + (rgb(c)[i] - v) * t).toString(16).padStart(2, "0")).join("");

const THEMES = {
  day: {
    sea: "#17627F", shoals: ["#1F7391", "#2B88A4", "#4BA6BB"], seaGrid: "#ffffff", cliff: "#0E3547",
    ink: "#14213D", paper: "#FFFFFF", title: "#FFFFFF", land: (c) => c, mark: (c) => mix(c, "#14213D", 0.52), road: "#FFFFFF",
  },
  night: {
    sea: "#0A0F2C", shoals: ["#0F1740", "#152154", "#1F3072"], seaGrid: "#8FA3FF", cliff: "#04061A",
    ink: "#050820", paper: "#FFF3C4", title: "#FFF3C4", land: (c) => mix(mix(c, "#000000", 0.6), "#111741", 0.22), mark: (c) => mix(c, "#111741", 0.22), road: "#C8CFFF",
  },
};

const font = (file) => readFileSync(at(`fonts/${file}.woff2`)).toString("base64");

// One small island with no name.
function drawIslet(t, night) {
  const islet = [0, 1, 2, 3, 4, 5].map((k) => corner([112, 694], k).map(f)).join("L");
  return `<g fill="none" stroke-linejoin="round"><path d="M${islet}Z" stroke="${t.shoals[1]}" stroke-width="44"/><path d="M${islet}Z" stroke="${t.shoals[2]}" stroke-width="20"/></g>
<path d="M${islet}Z" transform="translate(0 9)" fill="${t.cliff}"/><path d="M${islet}Z" fill="${night ? "#2B2F55" : "#EDE6D3"}" stroke="${t.ink}" stroke-width="3"/>
<path d="M102 682Q109 681 112 690L122 708M103 708L113 692" fill="none" stroke="${night ? t.paper : t.ink}" stroke-width="4" stroke-linecap="round"/>`;
}

function draw(theme, { owner, roads, walker }, view) {
  const t = THEMES[theme], night = theme === "night";
  const land = outline(owner.keys());
  const inView = ([x, y], dx = 50, dy = dx) => x > view.x - dx && x < view.x + view.w + dx && y > view.y - dy && y < view.y + view.h + dy;
  const seen = (h) => inView(center(h));
  // Moving parts must sit fully inside one tile. Two halves would drift out of step.
  const whole = (h) => {
    const [x, y] = center(h);
    return x - 17 >= view.x && x + 17 <= view.x + view.w && y - 17 >= view.y && y + 17 <= view.y + view.h;
  };
  const taken = new Set(roads.flatMap((r) => r.path));
  const labels = [], terrain = [], tints = [], used = new Set();
  projects.forEach((p, n) => {
    if (!p.land.some(seen)) return;
    tints.push(`<path d="${outline(p.land)}" fill="${t.land(p.color)}"/>`);
    const glyphs = TERRAIN[p.terrain];
    terrain.push(`<g color="${t.mark(p.color)}">` + p.land
      .filter((h) => seen(h) && !taken.has(h) && !projects.some((q) => onName(q, ...center(h), 13)) && noise(h, 1) < 0.8)
      .map((h) => {
        const k = Math.floor(noise(h, 2) * glyphs.length);
        used.add(`<g id="${p.terrain}${k}">${glyphs[k].art}</g>`);
        const moves = p.fresh && whole(h) && glyphs[k].move && noise(h, 4) < 0.6;
        const use = `<use href="#${p.terrain}${k}"${moves ? ` class="${glyphs[k].move}" style="animation-delay:-${(noise(h, 6) * 12).toFixed(1)}s"` : ""}/>`;
        return `<g transform="translate(${center(h).map(f).join(" ")})">${use}</g>`;
      })
      .join("") + "</g>");

    const { x, y, size, w } = p.label;
    if (inView([x, y], w / 2 + 20, size)) labels.push(`<text class="town" x="${f(x)}" y="${f(y + size * 0.27)}" font-size="${size}" stroke-width="${f(5 + size * 0.09)}" fill="${night ? "#FFFFFF" : t.ink}" stroke="${night ? t.ink : t.land(p.color)}">${p.name}</text>`);
  });

  const seaHexes = [...Array(COLS * ROWS).keys()].filter((h) => !owner.has(h) && seen(h))
    .map((h) => "M" + [0, 1, 2, 3, 4, 5].map((k) => corner(center(h), k).map(f)).join("L") + "Z").join("");
  const landHexes = [...owner.keys()].filter(seen)
    .map((h) => "M" + [0, 1, 2, 3].map((k) => corner(center(h), k).map(f)).join("L")).join("");
  const line = (hexes) => `M${curve(hexes).map((q) => q.map(f)).join("L")}`;
  const nearRoads = roads.filter((q) => q.path.some(seen)).map((q) => line(q.path)).join("");
  // Out along the road, a pause, and back again.
  const steps = walker.stretch.length > 1 ? curve(walker.stretch) : [];
  const at = (i) => `translate(${f(steps[i][0])}px,${f(steps[i][1])}px)`;
  const last = steps.length - 1;
  const legs = steps.map((_, i) => `${f(5 + (i / last) * 40)}%{transform:${at(i)}}${f(95 - (i / last) * 40)}%{transform:${at(i)}}`).join("");
  const here = last > 0 && (view === walker.tile || view.w === W);
  const overlaps = (x0, y0, x1, y1) => view.x < x1 && view.x + view.w > x0 && view.y < y1 && view.y + view.h > y0;
  const title = overlaps(40, 0, 500, 200), legend = overlaps(780, 770, W, 860);
  const words = title || legend || labels.length;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view.x} ${view.y} ${view.w} ${view.h}" preserveAspectRatio="xMidYMid slice">
<style>
${words ? `@font-face{font-family:Gotisch;src:url(data:font/woff2;base64,${font("grenze-gotisch")})}
@font-face{font-family:Grenze;src:url(data:font/woff2;base64,${font("grenze")})}` : ""}
text{font-family:Grenze,Georgia,serif}
.town,.title{font-family:Gotisch,Georgia,serif}
.town{text-anchor:middle;stroke-linejoin:round;paint-order:stroke}
.spin,.flip,.hop,.push,.beat,.lean{animation:spin 12s infinite}
.flip{animation-name:flip}.hop{animation-name:hop}.push{animation-name:push}.beat{animation-name:beat}.lean{animation-name:lean}
${here ? `.walk{transform:${at(Math.floor(last / 2))};animation:walk ${Math.round(walker.stretch.length * 4.500)}s linear infinite}
.step{animation:step .45s ease-in-out infinite alternate}
@keyframes walk{0%{transform:${at(0)}}${legs}100%{transform:${at(0)}}}
@keyframes step{from{transform:rotate(-5deg)}to{transform:translateY(-3px) rotate(5deg)}}` : ""}
@keyframes spin{0%,88%{transform:none}96%{transform:rotate(200deg)}100%{transform:rotate(180deg)}}
@keyframes flip{0%,90%,100%{transform:none}95%{transform:scaleX(0)}}
@keyframes hop{0%,88%,100%{transform:none}91%{transform:translateY(-7px)}94%{transform:none}97%{transform:translateY(-3px)}}
@keyframes push{0%,84%,100%{transform:none}92%{transform:translateX(5px)}}
@keyframes beat{0%,86%,100%{transform:none}93%{transform:scale(1.28)}}
@keyframes lean{0%,84%,100%{transform:none}89%{transform:rotate(-10deg)}95%{transform:rotate(10deg)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>
<defs>${[...used].join("")}<path id="land" d="${land}"/><clipPath id="sheet"><rect width="${W}" height="${H}" rx="14"/></clipPath></defs>
<g clip-path="url(#sheet)">
<rect width="${W}" height="${H}" fill="${t.sea}"/>
<g fill="none" stroke-linejoin="round">${t.shoals.map((c, i) => `<use href="#land" stroke="${c}" stroke-width="${[104, 66, 32][i]}"/>`).join("")}</g>
<path d="${seaHexes}" fill="none" stroke="${t.seaGrid}" stroke-opacity=".09"/>
${drawIslet(t, night)}
<use href="#land" transform="translate(0 10)" fill="${t.cliff}" stroke="${t.cliff}" stroke-width="4" stroke-linejoin="round"/>
${tints.join("\n")}
<path d="${landHexes}" fill="none" stroke="${t.ink}" stroke-opacity="${night ? 0.5 : 0.13}"/>
${terrain.join("\n")}
<g fill="none" stroke="${t.ink}" stroke-width="2.500" stroke-linejoin="round" stroke-dasharray="1 6" stroke-linecap="round">${projects.filter((p) => p.land.some(seen)).map((p) => `<path d="${outline(p.land)}"/>`).join("")}</g>
<use href="#land" fill="none" stroke="${t.ink}" stroke-width="3.500" stroke-linejoin="round"/>
<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${nearRoads}" stroke="${t.ink}" stroke-width="7.500"/><path d="${nearRoads}" stroke="${t.road}" stroke-width="3.800"/></g>
${projects.filter((p) => seen(p.stop)).map((p) => `<circle cx="${f(center(p.stop)[0])}" cy="${f(center(p.stop)[1])}" r="7" fill="${t.road}" stroke="${t.ink}" stroke-width="3"/>`).join("")}
${labels.join("\n")}
${here ? `<g class="walk"><path class="step" d="M0-26A7.500 7.500 0 0 1 5.500-13Q10-5 11 3H-11Q-10-5-5.500-13A7.500 7.500 0 0 1 0-26Z" fill="#E5383B" stroke="${night ? t.paper : t.ink}" stroke-width="2.500" stroke-linejoin="round"/></g>` : ""}
${title ? `<text class="title" x="44" y="118" font-size="130" fill="${t.title}">zntznt</text>
<g font-size="25" fill="${t.title}"><text x="50" y="152">I'm Zeo. I make things to help me think,</text><text x="50" y="180">and a few things just to see if I can.</text></g>` : ""}
${legend ? `<g fill="${t.title}" font-size="24" text-anchor="end"><text x="1156" y="800">More commits, more land</text><text x="1156" y="830">Land moves where I've worked lately</text></g>` : ""}
</g>
</svg>
`;
}

// ---- run ----------------------------------------------------------------------

const { shown, fresh } = await loadRepos();
projects = shown;
for (const p of projects) assert(TERRAIN[p.terrain], `${p.name}: there is no terrain called "${p.terrain}"`);
fresh.forEach(settle);
const owner = growLand();
placeNames();
const roads = buildRoads(owner);
const rows = cutTiles(owner);
const world = { owner, roads, walker: placeWalker(roads, rows.flat()) };

projects.forEach((p, n) => {
  const reached = new Set([p.capital]);
  for (const h of reached) neighbours(h).forEach((x) => owner.get(x) === n && reached.add(x));
  assert.equal(reached.size, p.land.length, `${p.name} is split into pieces`);
  assert(rows.flat().some((tile) => tile.who === n), `no tile links to ${p.name}`);
});

if (fresh.length) saveProjects();
rmSync(at("tiles"), { recursive: true, force: true });
mkdirSync(at("tiles"));
let count = 0;
// No spaces between tiles: any gap in the markup shows as a gap in the map.
const html = rows.map((row) => row.map((tile, i) => {
  const name = String(++count).padStart(2, "0"), p = projects[tile.who];
  for (const theme of Object.keys(THEMES)) writeFileSync(at(`tiles/${name}-${theme}.svg`), draw(theme, world, tile));
  const alt = count === 1 ? "zntznt. I'm Zeo. I make things to help me think, and a few things just to see if I can. This is a map of my projects, and each territory links to its code." : p?.name ?? "zntznt.com";
  // Rounded down, so a row can never add up to more than 100% and wrap.
  const width = Math.floor((tile.w / W) * 1e6) / 1e4;
  return `<a href="${p ? `https://github.com/${OWNER}/${p.repo ?? p.name}` : "https://zntznt.com"}"><picture>` +
    `<source media="(prefers-color-scheme: dark)" srcset="map/tiles/${name}-night.svg">` +
    `<img src="map/tiles/${name}-day.svg" width="${width}%" align="top" alt="${alt}"></picture></a>`;
}).join("")).join("<br>");
writeFileSync(at("../README.md"), `<!-- Drawn by map/build.mjs. Edits here are overwritten. -->\n<p>${html}</p>\n`);
console.log(projects.map((p, n) => `${n + 1} ${p.name}: ${p.commits} commits, ${p.land.length} hexes${p.fresh ? ", moving" : ""}`).join("\n"));
const waiting = config.projects.filter((p) => GENERIC.includes(p.terrain)).map((p) => p.name);
if (waiting.length) console.log(`still on generic terrain: ${waiting.join(", ")}. See map/README.md`);
