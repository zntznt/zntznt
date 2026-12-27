// The drawings that cover each territory. See README.md in this folder for how to add one.
// Run `node map/terrain.mjs > sheet.svg` to see them all on one sheet.
//
// Each drawing fits a 24 x 24 box around 0,0 and is one color: `currentColor`.
// `move` is how it moves while its project is active: spin, flip, hop, push, beat, lean, or "".

const s = (d, w = 1.8) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const b = (d) => `<path d="${d}" fill="currentColor"/>`;
const dot = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor"/>`;
const ring = (x, y, r, w = 1.8) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="currentColor" stroke-width="${w}"/>`;
const hexagon = (x, y, r) => "M" + [0, 1, 2, 3, 4, 5].map((k) => {
  const a = (Math.PI / 3) * k - Math.PI / 2;
  return `${(x + r * Math.cos(a)).toFixed(1)},${(y + r * Math.sin(a)).toFixed(1)}`;
}).join("L") + "Z";
const grid = (draw) => [-8, 0, 8].flatMap((x, i) => [-8, 0, 8].map((y, j) => draw(x, y, i, j))).join("");

// Stand-ins for projects that have no drawings of their own yet.
export const GENERIC = ["woods", "dunes", "meadow", "stones", "marsh"];

export const TERRAIN = {
  outline: [
    { move: "", art: dot(-10, -7, 2) + s("M-5-7H10") + dot(-5, 0, 2) + s("M0 0H10") + dot(-5, 7, 2) + s("M0 7H7") },
    { move: "", art: dot(-10, -7, 2) + s("M-5-7H7") + dot(-10, 0, 2) + s("M-5 0H11") + dot(-5, 7, 2) + s("M0 7H9") },
    { move: "spin", art: s("M-8-8H8V8H-8Z") + dot(-4, -4, 1.7) + dot(4, 4, 1.7) + dot(0, 0, 1.7) + dot(4, -4, 1.7) + dot(-4, 4, 1.7) },
    { move: "spin", art: s("M-8-8H8V8H-8Z") + dot(-3.5, -3.5, 1.7) + dot(3.5, 3.5, 1.7) },
    { move: "beat", art: s("M-10-8H-3V-1H-10Z") + s("M-9-5L-7-3L-3-9M2-5H10M-10 6H10") },
    { move: "beat", art: s("M-5-9Q-9-9-9-5V-3Q-9 0-11 0Q-9 0-9 3V5Q-9 9-5 9M5-9Q9-9 9-5V-3Q9 0 11 0Q9 0 9 3V5Q9 9 5 9") + dot(-3, 0, 1.6) + dot(3, 0, 1.6) },
  ],
  columns: [
    { move: "", art: s("M-10-8H10M-10 9H10") + s("M-6-7V8M0-7V8M6-7V8", 2.6) },
    { move: "beat", art: s("M-11-3L0-10L11-3Z") + s("M-7 0V8M0 0V8M7 0V8", 2.6) + s("M-10 10H10") },
    { move: "lean", art: s("M0-10V9M-5 9H5M-9-7H9M-9-7L-12 1H-6ZM9-7L6 1H12Z", 1.6) },
    { move: "", art: s("M0-10L9-7V0Q9 7 0 10Q-9 7-9 0V-7Z") + s("M-4 0L-1 3L5-4") },
  ],
  cards: [
    { move: "flip", art: s("M-7-10H7V10H-7Z") + s("M-3-4L1 0L-3 4M2 5H4") },
    { move: "flip", art: s("M-9-7L4-10L8 7L-5 10Z") + s("M-4-3L0 0L-2 4") },
    { move: "lean", art: s("M-10-5L-2-9L5 6L-3 10ZM0-9L9-6L5 6", 1.6) },
    { move: "flip", art: s("M-7-10H7V10H-7Z") + s("M-3-5H3M-3-1H3M-3 3H0", 1.5) },
  ],
  dials: [
    { move: "spin", art: ring(0, 0, 9) + s("M0-5V0L4 3") },
    { move: "spin", art: s("M-7-10H7M-7 10H7M-5-10C-5-3 5 3 5 10M5-10C5-3-5 3-5 10") + b("M-3 9L0 4L3 9Z") },
    { move: "beat", art: ring(0, 2, 8) + s("M-2-10H2M0-10V-6M6-6L8-8M0 2L3-2") },
    { move: "flip", art: s("M-8-10H4L8-6V10H-8Z") + ring(0, 1, 4, 1.5) + s("M0-1V1H2", 1.4) },
  ],
  pools: [
    { move: "hop", art: ring(0, 2, 8) + s("M-5 3Q-2.5 0 0 3T5 3") + s("M0-12V-7") },
    { move: "push", art: ring(-5, -4, 4.5) + ring(6, 6, 4.5) + s("M-1.5-1L2.5 3") },
    { move: "spin", art: s("M0-9L9 0L0 9L-9 0Z") + dot(0, 0, 2.5) },
    { move: "beat", art: s("M-8-9V9H8V-9") + b("M-6 0Q-3-3 0 0T6 0V7H-6Z") },
    { move: "spin", art: s("M6-6A8.500 8.500 0 1 0 8 3M7-11V-5H1") },
  ],
  peaks: [
    { move: "", art: s("M-12 8L-3-9L3 1L6-4L12 8") + s("M-6-2L-3-1L-1-4", 1.4) },
    { move: "beat", art: s("M-11 8L0-10L11 8") + s("M0-10L3-1L0 8", 1.4) },
    { move: "", art: s("M-11 5Q-6-4 0 3Q5-5 11 4") },
    { move: "", art: s("M-11 2Q-9-9 1-9Q11-8 10 1Q9 9-1 9Q-10 9-11 2ZM-6 1Q-5-5 1-5Q6-4 5 1Q4 5-1 5Q-6 5-6 1Z", 1.5) + dot(0, 0, 1.4) },
    { move: "beat", art: s("M-4 9L-6-1L-1-10L4-1L3 9ZM-1-10V9M5 9L6 2L9-1L11 3L10 9Z", 1.5) },
  ],
  belts: [
    { move: "push", art: s("M-12-5H12M-12 5H12") + s("M-7-2L-4 0L-7 2M0-2L3 0L0 2M7-2L10 0L7 2", 1.5) },
    { move: "spin", art: s("M-9-9H9V9H-9Z") + ring(0, 0, 4) + s("M0-7V-4M0 7V4M-7 0H-4M7 0H4") },
    { move: "lean", art: s("M-8 10H2M-3 10V4L-7-4L4-9M4-9L9-7M4-9L6-3") + dot(-7, -4, 1.8) },
    { move: "", art: s("M-10 10V-4L-3 1V-4L4 1V-4L10 1V10ZM-7-6V-10") },
  ],
  rooms: [
    { move: "beat", art: s("M3-8H8V8H-8V-8H-3") + dot(0, 1, 1.8) },
    { move: "", art: s("M-10-9H2V1H10V9H-3V3H-10Z") },
    { move: "hop", art: s("M-9 8H-4V3H1V-2H6V-7H10") },
    { move: "", art: s("M-8 9V-2Q-8-10 0-10Q8-10 8-2V9ZM-3-9V9M3-9V9M-8 0H8", 1.5) },
    { move: "lean", art: s("M-5 4V7H5V4Q9 1 9-3Q9-10 0-10Q-9-10-9-3Q-9 1-5 4Z") + dot(-3.5, -3, 2) + dot(3.5, -3, 2) },
    { move: "spin", art: ring(-5, 0, 4.5) + s("M0 0H11M7 0V4M11 0V3") },
  ],
  mosaic: [
    { move: "spin", art: grid((x, y, i, j) => dot(x, y, 1.4 + ((i * 2 + j) % 4) * 0.9)) },
    { move: "beat", art: grid((x, y, i, j) => {
      const r = 3.8 - ((i + j * 2) % 4) * 0.8;
      return b(`M${x} ${(y - r).toFixed(1)}L${(x + r).toFixed(1)} ${y}L${x} ${(y + r).toFixed(1)}L${(x - r).toFixed(1)} ${y}Z`);
    }) },
    { move: "spin", art: b("M-9-9H-3V-3H-9ZM3-9H9V-3H3ZM-3-3H3V3H-3ZM-9 3H-3V9H-9ZM3 3H9V9H3Z") },
    { move: "beat", art: b("M-8-6H-4V-9H0V-6H4V-9H8V-6H10V0H7V4H3V8H-3V4H-7V0H-10V-6Z") },
  ],
  cutlines: [
    { move: "spin", art: `<path d="M-7-7H7V7H-7Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="3 2.5"/>` + s("M-11-7H-9M-7-11V-9M11 7H9M7 11V9", 1.4) },
    { move: "spin", art: s("M-4-10H4V-3H11V4H4V11H-4V4H-11V-3H-4Z", 1.6) },
    { move: "lean", art: s("M-10 10L-8 3L6-11L10-7L-4 7ZM-8 3L-4 7M3-8L7-4", 1.6) },
    { move: "", art: s("M-9 9V-10L10 9ZM-5 5V-1L1 5Z", 1.6) },
    { move: "push", art: s("M-12-4H12V5H-12ZM-8-4V0M-4-4V-1M0-4V0M4-4V-1M8-4V0", 1.5) },
  ],
  meeples: [
    { move: "hop", art: b("M0-10A4 4 0 0 1 3.500-4Q10-3 10 0Q9 2 5 1Q6 6 8 10H2L0 6L-2 10H-8Q-6 6-5 1Q-9 2-10 0Q-10-3-3.500-4A4 4 0 0 1 0-10Z") },
    { move: "hop", art: b("M-6-6A3 3 0 0 1-3.500-1.500Q1-1 1 1Q0 3-2.500 2Q-2 6-1 9H-5L-6 6L-7 9H-11Q-10 6-9.500 2Q-12 3-13 1Q-13-1-8.500-1.500A3 3 0 0 1-6-6Z") + dot(8, -4, 3) },
    { move: "hop", art: b("M0-11A4 4 0 0 1 3-4.500Q3 2 7 7V10H-7V7Q-3 2-3-4.500A4 4 0 0 1 0-11Z") },
    { move: "beat", art: b("M-10-6L-5 0L0-9L5 0L10-6L8 8H-8Z") },
  ],
  units: [
    { move: "push", art: s("M-10-6H10V7H-10Z") + s("M-10-6L10 7M10-6L-10 7", 1.5) },
    { move: "push", art: s("M-10-6H10V7H-10Z") + `<ellipse cx="0" cy=".5" rx="6" ry="3.5" fill="none" stroke="currentColor" stroke-width="1.6"/>` },
    { move: "beat", art: s("M-4-4L-9-9M4-4L9-9M-4 4L-9 9M4 4L9 9") + dot(0, 0, 2.2) },
    { move: "spin", art: ring(0, 0, 6.5) + s("M0-11V-3M0 11V3M-11 0H-3M11 0H3") },
    { move: "hop", art: s("M-8 0L0-7L8 0M-8 7L0 0L8 7", 2.4) },
  ],
  tents: [
    { move: "lean", art: s("M-11 8L0-7L11 8Z") + s("M0-7V-11L6-9L0-7M-3 8L0 1L3 8") },
    { move: "lean", art: s("M-6 10V-10M-6-10L9-5L-6 0") },
    { move: "beat", art: s("M-9 9L9 5M-9 5L9 9") + s("M0-10Q7-3 4 2Q0 5-4 2Q-7-2-2-5Q-2-8 0-10Z", 1.6) },
  ],
  comb: [
    { move: "beat", art: s(hexagon(-5.5, -4, 6) + hexagon(5.5, -4, 6) + hexagon(0, 5.5, 6), 1.6) },
    { move: "beat", art: b(hexagon(0, 0, 8)) },
    { move: "hop", art: s("M-7 2Q-7-3 0-3Q8-3 9 2Q8 7 0 7Q-7 7-7 2ZM-1-3V7M4-2V6M-1-3Q-8-11-9-6Q-9-3-1-3Q0-12 4-10Q7-7-1-3", 1.5) },
    { move: "", art: s("M0-10Q8 0 6 5Q3 10 0 10Q-3 10-6 5Q-8 0 0-10ZM-3 4Q-2 7 1 7", 1.6) },
  ],
  // daytrack: sliders, the strip of written and blank entries, the nightly lock, a chart with its gap
  sliders: [
    { move: "push", art: s("M-11-7H11M-11 0H11M-11 7H11", 1.5) + dot(-3, -7, 3) + dot(6, 0, 3) + dot(-7, 7, 3) },
    { move: "push", art: s("M-7-5H7A5 5 0 0 1 7 5H-7A5 5 0 0 1-7-5Z") + dot(4, 0, 4.2) + s("M-7 0H-3") },
    { move: "", art: b("M-12-5H-6V5H-12ZM-4-5H2V5H-4Z") + s("M5-4H10V4H5Z", 1.8) },
    { move: "beat", art: s("M-7-1H7V9H-7ZM-4.5-1V-5Q-4.5-10 0-10Q4.5-10 4.500-5V-1") + dot(0, 4, 1.8) },
    { move: "", art: s("M-10-9V9H10", 1.6) + s("M-6 4L-3-1L0 1M5-2L9-7", 2.2) + dot(0, 1, 1.9) + dot(5, -2, 1.9) },
  ],

  // ---- generic ----
  woods: [
    { move: "lean", art: s("M0-11L7-1H3L8 6H-8L-3-1H-7ZM0 6V10", 1.7) },
    { move: "lean", art: ring(0, -3, 7) + s("M0 10V-2M0 2L4-1") },
    { move: "", art: s("M-6-9L-1 0H-11ZM-6 0V4M6-3L11 6H1ZM6 6V10", 1.6) },
  ],
  dunes: [
    { move: "push", art: s("M-12 4Q-5-6 0 1Q5-5 12 4M-8 9Q-3 5 2 9") },
    { move: "", art: s("M-11 6Q-3-7 2-6Q1 0 11 6Z") },
    { move: "lean", art: s("M0 10V-9M0 3H-6V-3M0-1H6V-6", 2.4) },
  ],
  meadow: [
    { move: "lean", art: s("M0 9V0M-5 9Q-5 4-8 1M5 9Q5 4 8 1") + dot(0, -4, 3) },
    { move: "", art: s("M-10 6Q-9 0-11-3M-7 6V-4M-4 6Q-5 1-2-2M4 9Q5 3 3 0M7 9V-1M10 9Q9 4 12 1", 1.5) },
    { move: "spin", art: [0, 1, 2, 3, 4].map((k) => ring(+(5.5 * Math.cos(k * 1.257)).toFixed(1), +(5.5 * Math.sin(k * 1.257)).toFixed(1), 3, 1.5)).join("") + dot(0, 0, 2) },
  ],
  stones: [
    { move: "", art: s("M-11 7L-8-1L-2-3L2 7ZM3 7L5 1L9 0L12 7Z") },
    { move: "", art: s("M-8 9V-7H-4V9M4 9V-7H8V9M-10-7H10V-10H-10Z", 1.6) },
    { move: "hop", art: s("M-7 9H7M-6 9Q-8 4 0 4Q8 4 6 9M-4 4Q-5-1 0-1Q5-1 4 4M-2-1Q-3-6 0-6Q3-6 2-1", 1.6) },
  ],
  marsh: [
    { move: "lean", art: s("M-5 9V-3M1 9V-7M7 9V0M-9 9H11") + s("M-5-3V-7M1-7V-11M7 0V-4", 4) },
    { move: "push", art: s("M-11-4Q-8-7-5-4T1-4T7-4M-7 1Q-4-2-1 1T5 1T11 1M-11 6Q-8 3-5 6T1 6T7 6", 1.6) },
    { move: "beat", art: s("M1 0L10-3A10 7 0 1 1 7-6Z") },
  ],
};

if (process.argv[1]?.endsWith("terrain.mjs")) {
  const rows = Object.entries(TERRAIN), step = 60;
  console.log(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 ${rows.length * step}"><rect width="100%" height="100%" fill="#fff"/>` + rows.map(([name, all], y) =>
    `<text x="12" y="${y * step + 35}" font-family="sans-serif" font-size="16">${name}</text>` + all.map(({ art, move }, x) =>
      `<g transform="translate(${150 + x * 68} ${y * step + 28})" color="#14213d"><path d="${hexagon(0, 0, 22)}" fill="#F6CF4B"/>${art}<text y="31" font-family="sans-serif" font-size="8" text-anchor="middle">${move}</text></g>`).join("")).join("") + "</svg>");
}
