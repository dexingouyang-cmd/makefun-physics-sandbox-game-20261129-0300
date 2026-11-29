// The yard: tools, presets, targets and score, with no drawing and no browser in it.
// Everything the player builds is a body — a plank, crate, wheel, ball or star — made of
// Verlet points, so it can be stacked, rolled, toppled and blasted apart by the same rules.
//
// The challenge: three gold stars sit on the tower, the bridge and the shelf. Knock a star
// loose and it is yours (+50). Roll a ball into the golden cup on the right (+25).

import { FIELD, GRAVITY, KIND_BALL, KIND_SAND, KIND_STAR, KIND_WATER, PALETTE, TOOLS, WIND } from './config.js';
import { createPhysics } from './physics.js';

const CUP = { x1: 1120, x2: 1215, y: 600 };
const STAR_POINTS = 50;
const CUP_POINTS = 25;

export function createWorld(random) {
  const physics = createPhysics(random);
  const state = {
    score: 0, stars: 0, starsTotal: 3, cupHits: 0,
    tool: 'sand', gravity: 'normal', wind: 'off',
    elapsed: 0, bodiesBuilt: 0, toppled: 0,
    popups: [], flash: null, grabbed: -1, wasDown: false,
  };
  let bodies = [];
  let stars = [];

  function addBody(kind, pointIndices, extra = {}) {
    const body = { kind, points: pointIndices, group: extra.group ?? 0, ...extra };
    bodies.push(body);
    state.bodiesBuilt += 1;
    return body;
  }

  function beam(x, y, length, angle, color) {
    const g = physics.nextGroup();
    const dx = Math.cos(angle) * length / 2;
    const dy = Math.sin(angle) * length / 2;
    const nx = -Math.sin(angle) * 7;
    const ny = Math.cos(angle) * 7;
    const pts = [
      physics.addPoint({ x: x - dx - nx, y: y - dy - ny, r: 4, color, invMass: 0.7, hasEdges: true }),
      physics.addPoint({ x: x + dx - nx, y: y + dy - ny, r: 4, color, invMass: 0.7, hasEdges: true }),
      physics.addPoint({ x: x + dx + nx, y: y + dy + ny, r: 4, color, invMass: 0.7, hasEdges: true }),
      physics.addPoint({ x: x - dx + nx, y: y - dy + ny, r: 4, color, invMass: 0.7, hasEdges: true }),
    ];
    physics.addConstraint(pts[0], pts[1], 1);
    physics.addConstraint(pts[1], pts[2], 1);
    physics.addConstraint(pts[2], pts[3], 1);
    physics.addConstraint(pts[3], pts[0], 1);
    physics.addConstraint(pts[0], pts[2], 0.3);
    physics.addConstraint(pts[1], pts[3], 0.3);
    for (let i = 0; i < 4; i += 1) physics.addEdge(pts[i], pts[(i + 1) % 4], g);
    return addBody('plank', pts, { group: g, color, length });
  }

  function crate(x, y, size = 46) {
    const g = physics.nextGroup();
    const h = size / 2;
    const pts = [
      physics.addPoint({ x: x - h, y: y - h, r: 4, color: PALETTE.box, invMass: 0.8, hasEdges: true }),
      physics.addPoint({ x: x + h, y: y - h, r: 4, color: PALETTE.box, invMass: 0.8, hasEdges: true }),
      physics.addPoint({ x: x + h, y: y + h, r: 4, color: PALETTE.box, invMass: 0.8, hasEdges: true }),
      physics.addPoint({ x: x - h, y: y + h, r: 4, color: PALETTE.box, invMass: 0.8, hasEdges: true }),
    ];
    physics.addConstraint(pts[0], pts[1], 1);
    physics.addConstraint(pts[1], pts[2], 1);
    physics.addConstraint(pts[2], pts[3], 1);
    physics.addConstraint(pts[3], pts[0], 1);
    physics.addConstraint(pts[0], pts[2], 0.3);
    physics.addConstraint(pts[1], pts[3], 0.3);
    for (let i = 0; i < 4; i += 1) physics.addEdge(pts[i], pts[(i + 1) % 4], g);
    return addBody('box', pts, { group: g, color: PALETTE.box, size });
  }

  function wheel(x, y, radius = 26) {
    const g = physics.nextGroup();
    const centre = physics.addPoint({ x, y, r: 4, color: PALETTE.wheelHub, invMass: 0.6, hasEdges: true });
    const rim = [];
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      rim.push(physics.addPoint({
        x: x + Math.cos(a) * radius, y: y + Math.sin(a) * radius,
        r: 4, color: PALETTE.wheel, invMass: 0.6, hasEdges: true,
      }));
    }
    for (let i = 0; i < 8; i += 1) {
      physics.addConstraint(centre, rim[i], 1);
      physics.addConstraint(rim[i], rim[(i + 1) % 8], 1);
      physics.addConstraint(rim[i], rim[(i + 4) % 8], 0.5);
      physics.addEdge(rim[i], rim[(i + 1) % 8], g);
    }
    return addBody('wheel', [centre, ...rim], { group: g, color: PALETTE.wheel, radius });
  }

  function ball(x, y, radius = 18) {
    const g = physics.nextGroup();
    const idx = physics.addPoint({
      x, y, r: radius, kind: KIND_BALL, color: PALETTE.ball,
      invMass: 0.9, bounce: 0.72, friction: 0.12,
    });
    return addBody('ball', [idx], { group: g, color: PALETTE.ball, radius });
  }

  function star(x, y) {
    const g = physics.nextGroup();
    const idx = physics.addPoint({
      x, y, r: 13, kind: KIND_STAR, color: PALETTE.star,
      invMass: 0.7, bounce: 0.45, friction: 0.2,
    });
    const body = addBody('star', [idx], { group: g, color: PALETTE.star, homeX: x, homeY: y, collected: false });
    stars.push(body);
    return body;
  }

  function pour(kind, x, y, brush, count) {
    const color = kind === KIND_WATER ? PALETTE.water : PALETTE.sand;
    for (let i = 0; i < count; i += 1) {
      const a = random() * Math.PI * 2;
      const d = random() * brush * 0.7;
      physics.addPoint({
        x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.6, r: 3.4,
        kind, color: kind === KIND_WATER && random() < 0.4 ? PALETTE.waterDark : color,
        invMass: kind === KIND_WATER ? 0.55 : 1, bounce: 0.05,
        friction: kind === KIND_WATER ? 0.02 : 0.6,
      });
    }
  }

  function buildTower() {
    // One rigid brick wall, not a stack of loose crates: a tall stack of separate
    // bodies walks apart in this solver, while a single body stands on the floor
    // the way a lone crate does. Its constraints are breakable, so a blast still
    // shatters it and drops the star.
    const g = physics.nextGroup();
    const cols = 5;
    const rows = 6;
    const spacing = 26;
    const baseX = 227 - ((cols - 1) * spacing) / 2;
    const baseY = FIELD.floorY - 4;
    const grid = [];
    for (let r = 0; r < rows; r += 1) {
      grid.push([]);
      for (let c = 0; c < cols; c += 1) {
        grid[r].push(physics.addPoint({
          x: baseX + c * spacing, y: baseY - r * spacing, r: 4,
          color: r % 2 === 0 ? '#b0703a' : '#c98a4b', invMass: 0.7, hasEdges: true,
        }));
      }
    }
    const pts = grid.flat();
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        if (c + 1 < cols) physics.addConstraint(grid[r][c], grid[r][c + 1], 1, true);
        if (r + 1 < rows) physics.addConstraint(grid[r][c], grid[r + 1][c], 1, true);
        if (c + 1 < cols && r + 1 < rows) physics.addConstraint(grid[r][c], grid[r + 1][c + 1], 0.3, true);
        if (c + 1 < cols && r + 1 < rows) physics.addConstraint(grid[r][c + 1], grid[r + 1][c], 0.3, true);
      }
    }
    for (let c = 0; c < cols - 1; c += 1) {
      physics.addEdge(grid[0][c], grid[0][c + 1], g);
      physics.addEdge(grid[rows - 1][c], grid[rows - 1][c + 1], g);
    }
    for (let r = 0; r < rows - 1; r += 1) {
      physics.addEdge(grid[r][0], grid[r + 1][0], g);
      physics.addEdge(grid[r][cols - 1], grid[r + 1][cols - 1], g);
    }
    addBody('wall', pts, { group: g, color: PALETTE.box, cols, rows, spacing });
    star(227, baseY - (rows - 1) * spacing - 17);
  }

  function buildBridge() {
    // Two fixed pillars and a beam bridge between them, with a ball waiting on top.
    crate(470, FIELD.floorY - 30, 52);
    crate(720, FIELD.floorY - 30, 52);
    beam(595, 597, 210, 0, PALETTE.plank);
    beam(595, 575, 170, 0, PALETTE.plank);
    star(650, 551);
  }

  function buildDominoes() {
    for (let i = 0; i < 6; i += 1) beam(430 + i * 52, FIELD.floorY - 46, 84, Math.PI / 2, PALETTE.plank);
  }

  function buildCar() {
    // A little racer on the ramp: two wheels joined by a chassis beam.
    const w1 = wheel(920, 585, 24);
    const w2 = wheel(1010, 585, 24);
    const chassis = beam(965, 546, 130, 0, PALETTE.plank);
    const p = physics.points;
    physics.addConstraint(chassis.points[0], w1.points[0], 0.6);
    physics.addConstraint(chassis.points[1], w2.points[0], 0.6);
    void w1; void w2; void p;
    ball(880, 540, 14);
  }

  function buildSceneAll() {
    buildTower();
    buildBridge();
    buildDominoes();
    buildCar();
    pour(KIND_SAND, 385, 620, 55, 90);
    pour(KIND_WATER, 870, 630, 50, 70);
    ball(60, 180, 20);
  }

  function buildPreset(id) {
    if (id === 'tower') buildTower();
    else if (id === 'bridge') buildBridge();
    else if (id === 'dominoes') buildDominoes();
    else if (id === 'car') buildCar();
    else buildSceneAll();
  }

  function popup(x, y, text, color = PALETTE.accent) {
    state.popups.push({ x, y, text, color, life: 1.4 });
  }

  function reset() {
    physics.points.length = 0;
    physics.constraints.length = 0;
    physics.segments.length = 0;
    bodies = [];
    stars = [];
    state.score = 0; state.stars = 0; state.cupHits = 0;
    state.elapsed = 0; state.bodiesBuilt = 0; state.toppled = 0;
    state.popups = []; state.flash = null; state.grabbed = -1; state.wasDown = false;
    // Static scenery: the ramp on the right, the star shelf, and the golden cup's walls.
    physics.addSegment(860, FIELD.floorY, 1040, 545);
    physics.addSegment(1040, 545, 1040, FIELD.floorY);
    physics.addSegment(1120, FIELD.floorY, 1120, 596);
    physics.addSegment(1215, FIELD.floorY, 1215, 596);
    physics.addSegment(1060, 470, 1160, 470);
    star(1110, 456);
  }

  function applyPointer(action) {
    if (!action) return;
    const tool = state.tool;
    const down = !!action.down;
    // Prefer the latched press from input (a quick click between two frames);
    // fall back to the down-edge for callers that do not latch (staged shots).
    const pressed = action.pressed !== undefined ? action.pressed : (down && !state.wasDown);
    if (tool === 'sand' || tool === 'water') {
      if (down) pour(tool === 'sand' ? KIND_SAND : KIND_WATER, action.x, action.y, 30, 7);
    } else if (tool === 'ball' && pressed) ball(action.x, action.y, 15 + random() * 9);
    else if (tool === 'box' && pressed) crate(action.x, action.y, 40 + random() * 14);
    else if (tool === 'plank' && pressed) beam(action.x, action.y, 130 + random() * 50, (random() - 0.5) * 0.6, PALETTE.plank);
    else if (tool === 'wheel' && pressed) wheel(action.x, action.y, 22 + random() * 8);
    else if (tool === 'bomb' && pressed) {
      physics.explode(action.x, action.y, 190, 16);
      state.flash = { x: action.x, y: action.y, life: 0.35 };
      popup(action.x, action.y - 30, 'BOOM!', PALETTE.danger);
    } else if (tool === 'grab') {
      if (pressed) {
        let best = -1; let bestD = 48;
        physics.points.forEach((p, i) => {
          if (p.dead) return;
          const d = Math.hypot(p.x - action.x, p.y - action.y);
          if (d < bestD) { bestD = d; best = i; }
        });
        state.grabbed = best;
      }
      if (down && state.grabbed >= 0) {
        const p = physics.points[state.grabbed];
        if (p && !p.dead) {
          p.px = p.x; p.py = p.y;
          p.x += (action.x - p.x) * 0.55;
          p.y += (action.y - p.y) * 0.55;
        }
      }
      if (!down) state.grabbed = -1;
    } else if (tool === 'erase' && down) {
      const doomed = new Set();
      physics.points.forEach((p) => {
        if (!p.dead && Math.hypot(p.x - action.x, p.y - action.y) < 34) doomed.add(p.group);
      });
      for (const g of doomed) {
        if (g === 0) {
          physics.points.forEach((p) => {
            if (p.group === 0 && Math.hypot(p.x - action.x, p.y - action.y) < 34) p.dead = true;
          });
        } else physics.removeGroup(g);
      }
      bodies = bodies.filter((b) => !doomed.has(b.group));
      stars = stars.filter((s) => !doomed.has(s.group));
    }
    state.wasDown = down;
  }

  function checkTargets() {
    for (const s of stars) {
      if (s.collected) continue;
      const p = physics.points[s.points[0]];
      if (!p || p.dead) continue;
      const moved = Math.hypot(p.x - s.homeX, p.y - s.homeY);
      if (moved > 85 || (p.y > FIELD.floorY - 16 && moved > 30)) {
        s.collected = true;
        state.stars += 1;
        state.score += STAR_POINTS;
        popup(p.x, p.y - 24, `STAR +${STAR_POINTS}`, PALETTE.star);
      }
    }
    for (const b of [...bodies]) {
      if (b.kind !== 'ball') continue;
      const p = physics.points[b.points[0]];
      if (!p || p.dead) continue;
      if (p.x > CUP.x1 && p.x < CUP.x2 && p.y > CUP.y) {
        physics.removeGroup(b.group);
        bodies = bodies.filter((x) => x !== b);
        state.cupHits += 1;
        state.score += CUP_POINTS;
        popup((CUP.x1 + CUP.x2) / 2, CUP.y - 30, `IN THE CUP +${CUP_POINTS}`, PALETTE.accent);
      }
    }
  }

  function step(dt, action) {
    state.elapsed += dt;
    applyPointer(action);
    const impacts = physics.step(dt, GRAVITY[state.gravity], WIND[state.wind]);
    checkTargets();
    for (const pop of state.popups) pop.life -= dt;
    state.popups = state.popups.filter((pop) => pop.life > 0);
    if (state.flash) {
      state.flash.life -= dt;
      if (state.flash.life <= 0) state.flash = null;
    }
    if (state.elapsed % 1 < dt) {
      const remap = physics.sweepDead();
      if (remap) {
        for (const b of bodies) b.points = b.points.map((i) => remap.get(i)).filter((i) => i !== undefined);
        bodies = bodies.filter((b) => b.points.length > 0);
      }
    }
    return impacts;
  }

  function selectTool(id) {
    if (TOOLS.some((t) => t.id === id)) { state.tool = id; state.grabbed = -1; }
  }

  reset();
  return {
    state, physics,
    get bodies() { return bodies; },
    get stars() { return stars; },
    reset, step, selectTool, buildPreset, buildSceneAll, pour, ball, beam, crate, wheel, star,
    cup: CUP,
  };
}
