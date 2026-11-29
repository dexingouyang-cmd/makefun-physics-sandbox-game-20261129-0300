// The physics engine: Verlet points, distance constraints, and collisions. No drawing and
// no browser in it — bodies are just points joined by constraints, so a plank, a crate, a wheel
// and a pile of sand are all the same machinery, and everything can tumble, bend and break.
//
// A point carries its current and previous position; velocity is implied by the difference.
// A constraint keeps two points at a fixed distance. Collisions run on a spatial hash grid so
// a thousand grains of sand still step in time.

import { FIELD, MAX_POINTS } from './config.js';

const CELL = 28;

export function createPhysics(random = Math.random) {
  const points = [];
  const constraints = [];
  const segments = [];
  /** Dynamic edges: body faces, rebuilt from live point positions each step. A point
   *  resting on one is pushed out to the edge's thickness, so a crate sits on a face
   *  instead of balancing on two corner points. */
  const edges = [];
  const impacts = [];
  let nextGroup = 1;

  function addPoint(spec) {
    if (points.length >= MAX_POINTS) return -1;
    const p = {
      x: spec.x, y: spec.y, px: spec.x, py: spec.y,
      r: spec.r ?? 4, invMass: spec.fixed ? 0 : (spec.invMass ?? 1),
      kind: spec.kind ?? 'sand', color: spec.color ?? '#e8c37a',
      group: spec.group ?? 0, fixed: !!spec.fixed,
      bounce: spec.bounce ?? 0.2, friction: spec.friction ?? 0.35,
      life: spec.life ?? Infinity, dead: false,
      hasEdges: !!spec.hasEdges,
    };
    points.push(p);
    return points.length - 1;
  }

  function addConstraint(a, b, stiff = 1, breakable = false) {
    if (a < 0 || b < 0) return;
    const dx = points[b].x - points[a].x;
    const dy = points[b].y - points[a].y;
    constraints.push({ a, b, rest: Math.hypot(dx, dy) || 1, stiff, breakable });
  }

  /** A static edge the points collide with: a ramp, a shelf, a wall of the cup. */
  function addSegment(x1, y1, x2, y2) {
    segments.push({ x1, y1, x2, y2 });
  }

  /** A face of a body, between two of its points; points of other bodies rest on it. */
  function addEdge(a, b, group) {
    edges.push({ a, b, group });
  }

  function removeGroup(group) {
    for (const p of points) if (p.group === group) p.dead = true;
    for (let i = constraints.length - 1; i >= 0; i -= 1) {
      const c = constraints[i];
      if (points[c.a].dead || points[c.b].dead) constraints.splice(i, 1);
    }
  }

  function explode(x, y, radius, power) {
    for (const p of points) {
      if (p.dead || p.invMass === 0) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.hypot(dx, dy);
      if (d < radius && d > 0.01) {
        const push = (1 - d / radius) * power;
        p.px -= (dx / d) * push;
        p.py -= (dy / d) * push - push * 0.35;
      }
    }
    for (let i = 0; i < 26; i += 1) {
      const a = random() * Math.PI * 2;
      const r = 4 + random() * 10;
      const idx = addPoint({
        x: x + Math.cos(a) * 8, y: y + Math.sin(a) * 8, r: 2.5,
        kind: 'spark', color: i % 3 === 0 ? '#ffd166' : '#ff8a3d',
        invMass: 0.4, bounce: 0.4, life: 0.5 + random() * 0.4,
      });
      if (idx >= 0) {
        points[idx].px = points[idx].x - Math.cos(a) * r;
        points[idx].py = points[idx].y - Math.sin(a) * r - 3;
      }
    }
  }

  function integrate(dt, gravity, wind) {
    const dt2 = dt * dt;
    for (const p of points) {
      if (p.dead || p.invMass === 0) continue;
      const vx = (p.x - p.px) * 0.995;
      const vy = (p.y - p.py) * 0.995;
      p.px = p.x;
      p.py = p.y;
      const g = p.kind === 'spark' ? gravity * 0.4 : gravity;
      p.x += vx + wind * dt2 * (p.kind === 'water' ? 1.6 : 1);
      p.y += vy + g * dt2;
      if (p.life !== Infinity) {
        p.life -= dt;
        if (p.life <= 0) p.dead = true;
      }
    }
  }

  function solveConstraints() {
    for (let iter = 0; iter < 3; iter += 1) {
      for (let i = constraints.length - 1; i >= 0; i -= 1) {
        const c = constraints[i];
        const a = points[c.a];
        const b = points[c.b];
        if (a.dead || b.dead) { constraints.splice(i, 1); continue; }
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.0001;
        const diff = ((d - c.rest) / d) * c.stiff;
        const w = a.invMass + b.invMass;
        if (w === 0) continue;
        if (c.breakable && Math.abs(d - c.rest) > c.rest * 0.35) { constraints.splice(i, 1); continue; }
        const fa = (a.invMass / w) * diff;
        const fb = (b.invMass / w) * diff;
        a.x += dx * fa;
        a.y += dy * fa;
        b.x -= dx * fb;
        b.y -= dy * fb;
      }
    }
  }

  function collideBounds(p) {
    if (p.x < p.r) { const vx = p.x - p.px; p.x = p.r; p.px = p.x + vx * p.bounce; }
    if (p.x > FIELD.width - p.r) { const vx = p.x - p.px; p.x = FIELD.width - p.r; p.px = p.x + vx * p.bounce; }
    if (p.y < p.r) { const vy = p.y - p.py; p.y = p.r; p.py = p.y + vy * p.bounce; }
    if (p.y > FIELD.floorY - p.r) {
      const vy = p.y - p.py;
      if (vy > 7 && impacts.length < 24) impacts.push({ x: p.x, y: FIELD.floorY, speed: vy });
      p.y = FIELD.floorY - p.r;
      // Velocity after the bounce is -vy * bounce: set the previous position from the
      // velocity measured before clamping, not from the clamped position.
      p.py = p.y + vy * p.bounce;
      p.px += (p.x - p.px) * p.friction * 0.4;
    }
  }

  function collideSegment(p, s) {
    const dx = s.x2 - s.x1;
    const dy = s.y2 - s.y1;
    const len2 = dx * dx + dy * dy || 1;
    let t = ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = s.x1 + dx * t;
    const cy = s.y1 + dy * t;
    const ox = p.x - cx;
    const oy = p.y - cy;
    const d = Math.hypot(ox, oy);
    if (d < p.r && d > 0.001) {
      const push = (p.r - d) / d;
      const nx = ox / d;
      const ny = oy / d;
      p.x += ox * push;
      p.y += oy * push;
      p.px += ox * push * p.friction * 0.3;
      const vn = (p.x - p.px) * nx + (p.y - p.py) * ny;
      if (vn < 0) {
        p.px += nx * vn;
        p.py += ny * vn;
      }
    }
  }

  function collideDynamicEdge(p, e) {
    const a = points[e.a];
    const b = points[e.b];
    if (!a || !b || a.dead || b.dead || p.group === e.group) return;
    const reach = p.r + a.r;
    // Cheap box test first: most points are nowhere near most edges.
    const minX = Math.min(a.x, b.x) - reach;
    const maxX = Math.max(a.x, b.x) + reach;
    if (p.x < minX || p.x > maxX) return;
    const minY = Math.min(a.y, b.y) - reach;
    const maxY = Math.max(a.y, b.y) + reach;
    if (p.y < minY || p.y > maxY) return;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy || 1;
    let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = a.x + dx * t;
    const cy = a.y + dy * t;
    const ox = p.x - cx;
    const oy = p.y - cy;
    const d = Math.hypot(ox, oy);
    if (d < reach && d > 0.001) {
      const nx = ox / d;
      const ny = oy / d;
      // Two-sided: the point moves out by its share of the penetration and the edge's
      // endpoints take the rest, so the contact transfers weight instead of squeezing
      // both bodies at once (each side counted the full push before).
      const wP = p.invMass;
      const wE = (a.invMass + b.invMass) / 2;
      const w = wP + wE;
      if (w === 0) return;
      const pushP = (reach - d) * (wE / w);
      const pushE = (reach - d) * (wP / w);
      p.x += nx * pushP;
      p.y += ny * pushP;
      const wSum = a.invMass + b.invMass;
      if (wSum > 0) {
        a.x -= nx * pushE * (a.invMass / wSum);
        a.y -= ny * pushE * (a.invMass / wSum);
        b.x -= nx * pushE * (b.invMass / wSum);
        b.y -= ny * pushE * (b.invMass / wSum);
      }
      // Kill the velocity into the face, or the point re-penetrates every step and
      // the corrections stack into a trampoline that launches it.
      const vn = (p.x - p.px) * nx + (p.y - p.py) * ny;
      if (vn < 0) {
        p.px += nx * vn;
        p.py += ny * vn;
      }
      // Friction along the face: a point resting near an edge's end gets a diagonal
      // push, and with nothing to damp its slide it walks off the edge a hair at a
      // time. Bleed off the sliding speed relative to the edge.
      const tx = -ny;
      const ty = nx;
      const evx = ((a.x - a.px) + (b.x - b.px)) / 2;
      const evy = ((a.y - a.py) + (b.y - b.py)) / 2;
      const vt = ((p.x - p.px) - evx) * tx + ((p.y - p.py) - evy) * ty;
      p.px += tx * 0.4 * vt;
      p.py += ty * 0.4 * vt;
    }
  }

  function collideParticles() {
    const grid = new Map();
    for (let i = 0; i < points.length; i += 1) {
      const p = points[i];
      if (p.dead) continue;
      const key = Math.floor(p.x / CELL) * 4096 + Math.floor(p.y / CELL);
      let cell = grid.get(key);
      if (!cell) { cell = []; grid.set(key, cell); }
      cell.push(i);
    }
    for (let i = 0; i < points.length; i += 1) {
      const a = points[i];
      if (a.dead) continue;
      const cx = Math.floor(a.x / CELL);
      const cy = Math.floor(a.y / CELL);
      for (let gx = cx - 1; gx <= cx + 1; gx += 1) {
        for (let gy = cy - 1; gy <= cy + 1; gy += 1) {
          const cell = grid.get(gx * 4096 + gy);
          if (!cell) continue;
          for (const j of cell) {
            if (j <= i) continue;
            const b = points[j];
            if (b.dead) continue;
            // Body faces own body-to-body contact: two edged bodies meet through their
            // edges, not through their corner points — corner-to-corner pushes are a
            // knife-edge that tips a resting stack. Loose grains and balls still use
            // this path (a ball has no edges; sand has no body at all).
            if (a.group > 0 && b.group > 0 && (a.hasEdges || b.hasEdges)) continue;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const rr = a.r + b.r;
            const d2 = dx * dx + dy * dy;
            if (d2 >= rr * rr || d2 < 0.0001) continue;
            const d = Math.sqrt(d2);
            const overlap = (rr - d) / d;
            const w = a.invMass + b.invMass;
            if (w === 0) continue;
            const fa = (a.invMass / w) * overlap;
            const fb = (b.invMass / w) * overlap;
            // Rigid bodies need a full-strength push or the constraint solver sinks them
            // through each other; sand packs and water slides with a softer one.
            const slide = (a.group > 0 && b.group > 0) ? 1
              : (a.kind === 'water' || b.kind === 'water') ? 0.92 : 0.5;
            a.x -= dx * fa * slide;
            a.y -= dy * fa * slide;
            b.x += dx * fb * slide;
            b.y += dy * fb * slide;
            // Tangential friction: without it a hair of asymmetry in the push turns
            // into a sideways slide that nothing ever damps, and stacked crates walk
            // off each other. Bleed off part of the pair's relative sliding speed.
            const tx = -dy / d;
            const ty = dx / d;
            const rvx = (a.x - a.px) - (b.x - b.px);
            const rvy = (a.y - a.py) - (b.y - b.py);
            const vt = rvx * tx + rvy * ty;
            const mu = 0.3 * Math.min(a.friction, b.friction) * 2;
            a.px += tx * mu * vt * (a.invMass / w);
            a.py += ty * mu * vt * (a.invMass / w);
            b.px -= tx * mu * vt * (b.invMass / w);
            b.py -= ty * mu * vt * (b.invMass / w);
          }
        }
      }
    }
  }

  /** Compact the point list, remapping constraint indices; returns the old->new index map. */
  function sweepDead() {
    let dead = 0;
    for (const p of points) if (p.dead) dead += 1;
    if (dead < 200) return null;
    const remap = new Map();
    const kept = [];
    for (let i = 0; i < points.length; i += 1) {
      if (!points[i].dead) { remap.set(i, kept.length); kept.push(points[i]); }
    }
    for (let i = constraints.length - 1; i >= 0; i -= 1) {
      const c = constraints[i];
      if (!remap.has(c.a) || !remap.has(c.b)) { constraints.splice(i, 1); continue; }
      c.a = remap.get(c.a);
      c.b = remap.get(c.b);
    }
    for (let i = edges.length - 1; i >= 0; i -= 1) {
      const e = edges[i];
      if (!remap.has(e.a) || !remap.has(e.b)) { edges.splice(i, 1); continue; }
      e.a = remap.get(e.a);
      e.b = remap.get(e.b);
    }
    points.length = 0;
    points.push(...kept);
    return remap;
  }

  /** One fixed step. Returns the hard impacts this step, for sparks and sound. */
  function step(dt, gravity, wind) {
    impacts.length = 0;
    integrate(dt, gravity, wind);
    // Alternate constraints and collisions: one collision pass loses to the rigid
    // constraints, and a stacked crate sinks straight through the one below it.
    for (let round = 0; round < 3; round += 1) {
      solveConstraints();
      collideParticles();
      for (const p of points) {
        if (p.dead) continue;
        collideBounds(p);
        for (const s of segments) collideSegment(p, s);
      }
    }
    solveConstraints();
    collideParticles();
    // End the step on collisions, never on constraints: a constraint solve after the
    // last floor check leaves points below the floor with downward velocity, and the
    // next step's gravity ratchets it up until the stack explodes. Faces are checked
    // once here, in the final pass — once a step is enough for resting support.
    for (const p of points) {
      if (p.dead) continue;
      collideBounds(p);
      for (const s of segments) collideSegment(p, s);
      for (const e of edges) collideDynamicEdge(p, e);
    }
    return impacts;
  }

  function centreOf(group) {
    let x = 0; let y = 0; let n = 0;
    for (const p of points) {
      if (!p.dead && p.group === group) { x += p.x; y += p.y; n += 1; }
    }
    return n === 0 ? null : { x: x / n, y: y / n, n };
  }

  function countKind(kind) {
    let n = 0;
    for (const p of points) if (!p.dead && p.kind === kind) n += 1;
    return n;
  }

  return {
    points, constraints, segments, edges, nextGroup: () => nextGroup++,
    addPoint, addConstraint, addSegment, addEdge, removeGroup, explode, step,
    centreOf, countKind, sweepDead,
  };
}
