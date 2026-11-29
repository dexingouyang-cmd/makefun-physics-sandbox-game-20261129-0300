// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. The toolbar is drawn on the canvas itself, so screenshots show the build and spawn
// tools, the score and the scene presets — the whole game, not just the yard.

import { FIELD, FONT, PALETTE, PRESETS, TOOLS } from './config.js';
import { PRESET_BUTTONS, TOOL_BUTTONS } from './input.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';

const CLOUDS = [
  { x: 120, y: 110, s: 1.1, v: 4 }, { x: 480, y: 84, s: 0.8, v: 6 },
  { x: 820, y: 130, s: 1.3, v: 3 }, { x: 1120, y: 92, s: 0.9, v: 5 },
];

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align = 'left', baseline = 'alphabetic') {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline;
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function drawSky(elapsed) {
    const g = context.createLinearGradient(0, 0, 0, FIELD.floorY);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.55, PALETTE.skyMid);
    g.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = g;
    context.fillRect(0, 0, FIELD.width, FIELD.floorY);
    // Sun with a soft halo.
    context.fillStyle = 'rgba(255, 214, 110, 0.35)';
    context.beginPath(); context.arc(1150, 110, 58, 0, Math.PI * 2); context.fill();
    context.fillStyle = '#ffdf8a';
    context.beginPath(); context.arc(1150, 110, 38, 0, Math.PI * 2); context.fill();
    // Drifting clouds.
    context.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (const c of CLOUDS) {
      const cx = ((c.x + elapsed * c.v) % 1400) - 60;
      context.beginPath();
      context.arc(cx, c.y, 22 * c.s, 0, Math.PI * 2);
      context.arc(cx + 26 * c.s, c.y + 4, 17 * c.s, 0, Math.PI * 2);
      context.arc(cx - 26 * c.s, c.y + 5, 15 * c.s, 0, Math.PI * 2);
      context.fill();
    }
    // Rolling hills behind the yard.
    context.fillStyle = PALETTE.hillFar;
    context.beginPath();
    context.moveTo(0, FIELD.floorY);
    context.quadraticCurveTo(320, 520, 640, FIELD.floorY);
    context.quadraticCurveTo(980, 540, 1280, FIELD.floorY);
    context.closePath(); context.fill();
    context.fillStyle = PALETTE.hillNear;
    context.beginPath();
    context.moveTo(0, FIELD.floorY);
    context.quadraticCurveTo(420, 590, 860, FIELD.floorY);
    context.quadraticCurveTo(1120, 610, 1280, FIELD.floorY);
    context.closePath(); context.fill();
  }

  function drawFloor() {
    context.fillStyle = PALETTE.floor;
    context.fillRect(0, FIELD.floorY, FIELD.width, FIELD.height - FIELD.floorY);
    context.fillStyle = PALETTE.floorTop;
    context.fillRect(0, FIELD.floorY, FIELD.width, 6);
    context.strokeStyle = PALETTE.floorDark;
    context.lineWidth = 2;
    for (let x = 40; x < FIELD.width; x += 80) {
      context.beginPath(); context.moveTo(x, FIELD.floorY + 6); context.lineTo(x, FIELD.height); context.stroke();
    }
    context.fillStyle = 'rgba(0,0,0,0.18)';
    context.fillRect(0, FIELD.floorY + 34, FIELD.width, 3);
  }

  function drawSegments(segments) {
    for (const s of segments) {
      context.strokeStyle = PALETTE.plankDark;
      context.lineWidth = 10;
      context.lineCap = 'round';
      context.beginPath(); context.moveTo(s.x1, s.y1); context.lineTo(s.x2, s.y2); context.stroke();
      context.strokeStyle = PALETTE.plank;
      context.lineWidth = 6;
      context.beginPath(); context.moveTo(s.x1, s.y1); context.lineTo(s.x2, s.y2); context.stroke();
    }
  }

  function polygon(points) {
    context.beginPath();
    context.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) context.lineTo(points[i].x, points[i].y);
    context.closePath();
  }

  function drawStarShape(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 === 0 ? r : r * 0.45;
      const px = x + Math.cos(a) * rr;
      const py = y + Math.sin(a) * rr;
      if (i === 0) context.moveTo(px, py); else context.lineTo(px, py);
    }
    context.closePath(); context.fill();
  }

  function drawBodies(world) {
    const pts = world.physics.points;
    for (const b of world.bodies) {
      const ps = b.points.map((i) => pts[i]).filter(Boolean);
      if (ps.length === 0) continue;
      if (b.kind === 'ball') {
        const p = ps[0];
        context.fillStyle = 'rgba(0,0,0,0.22)';
        context.beginPath(); context.ellipse(p.x, FIELD.floorY, p.r * 0.9, 5, 0, 0, Math.PI * 2); context.fill();
        context.fillStyle = b.color;
        context.beginPath(); context.arc(p.x, p.y, p.r, 0, Math.PI * 2); context.fill();
        context.fillStyle = 'rgba(255,255,255,0.45)';
        context.beginPath(); context.arc(p.x - p.r * 0.35, p.y - p.r * 0.4, p.r * 0.32, 0, Math.PI * 2); context.fill();
      } else if (b.kind === 'star') {
        const p = ps[0];
        context.fillStyle = 'rgba(255, 209, 102, 0.35)';
        context.beginPath(); context.arc(p.x, p.y, 22, 0, Math.PI * 2); context.fill();
        drawStarShape(p.x, p.y, 14, b.collected ? '#8b93a3' : PALETTE.star);
        context.fillStyle = PALETTE.starDark;
        drawStarShape(p.x, p.y, 6, b.collected ? '#6b7280' : PALETTE.starDark);
      } else if (b.kind === 'wall') {
        // A brick wall: one filled course per cell of the point grid, alternating
        // shades, with a dark outline so the courses read at a glance.
        const { cols, rows } = b;
        for (let r = 0; r < rows - 1; r += 1) {
          for (let c = 0; c < cols - 1; c += 1) {
            const a = pts[b.points[r * cols + c]];
            const bb = pts[b.points[r * cols + c + 1]];
            const cc = pts[b.points[(r + 1) * cols + c + 1]];
            const dd = pts[b.points[(r + 1) * cols + c]];
            if (!a || !bb || !cc || !dd) continue;
            context.fillStyle = (r + c) % 2 === 0 ? '#b0703a' : '#c98a4b';
            context.beginPath();
            context.moveTo(a.x, a.y); context.lineTo(bb.x, bb.y);
            context.lineTo(cc.x, cc.y); context.lineTo(dd.x, dd.y);
            context.closePath(); context.fill();
            context.strokeStyle = 'rgba(0,0,0,0.3)';
            context.lineWidth = 1.5;
            context.stroke();
          }
        }
      } else if (b.kind === 'wheel') {
        const c = ps[0];
        context.fillStyle = 'rgba(0,0,0,0.22)';
        context.beginPath(); context.ellipse(c.x, FIELD.floorY, b.radius, 5, 0, 0, Math.PI * 2); context.fill();
        context.fillStyle = b.color;
        context.beginPath(); context.arc(c.x, c.y, b.radius, 0, Math.PI * 2); context.fill();
        context.strokeStyle = 'rgba(255,255,255,0.35)';
        context.lineWidth = 3;
        for (let i = 1; i < ps.length; i += 1) {
          context.beginPath(); context.moveTo(c.x, c.y); context.lineTo(ps[i].x, ps[i].y); context.stroke();
        }
        context.fillStyle = PALETTE.wheelHub;
        context.beginPath(); context.arc(c.x, c.y, 7, 0, Math.PI * 2); context.fill();
      } else {
        // Plank or crate: a filled polygon with a darker edge and a grain line.
        polygon(ps);
        context.fillStyle = b.color;
        context.fill();
        context.strokeStyle = 'rgba(0,0,0,0.35)';
        context.lineWidth = 2;
        context.stroke();
        if (b.kind === 'plank' && ps.length >= 4) {
          context.strokeStyle = 'rgba(0,0,0,0.25)';
          context.lineWidth = 1.5;
          context.beginPath();
          context.moveTo((ps[0].x + ps[3].x) / 2, (ps[0].y + ps[3].y) / 2);
          context.lineTo((ps[1].x + ps[2].x) / 2, (ps[1].y + ps[2].y) / 2);
          context.stroke();
        }
        if (b.kind === 'box' && ps.length >= 4) {
          const cx = ps.reduce((s, p) => s + p.x, 0) / 4;
          const cy = ps.reduce((s, p) => s + p.y, 0) / 4;
          context.fillStyle = 'rgba(0,0,0,0.3)';
          context.beginPath(); context.arc(cx, cy, 3, 0, Math.PI * 2); context.fill();
        }
      }
    }
  }

  function drawParticles(world) {
    const pts = world.physics.points;
    for (const p of pts) {
      if (p.dead || p.group !== 0) continue;
      context.fillStyle = p.color;
      context.beginPath(); context.arc(p.x, p.y, p.r, 0, Math.PI * 2); context.fill();
      if (p.kind === 'water') {
        context.fillStyle = 'rgba(255,255,255,0.35)';
        context.beginPath(); context.arc(p.x - 1, p.y - 1.2, p.r * 0.4, 0, Math.PI * 2); context.fill();
      } else if (p.kind === 'sand') {
        context.fillStyle = 'rgba(0,0,0,0.18)';
        context.beginPath(); context.arc(p.x + 0.8, p.y + 0.8, p.r * 0.55, 0, Math.PI * 2); context.fill();
      }
    }
  }

  function toolIcon(tool, x, y) {
    context.save();
    context.translate(x, y);
    if (tool.id === 'sand') {
      context.fillStyle = PALETTE.sand;
      for (const [dx, dy] of [[0, 0], [7, 5], [-6, 6], [3, 10], [-3, -4]]) {
        context.beginPath(); context.arc(dx, dy, 3, 0, Math.PI * 2); context.fill();
      }
    } else if (tool.id === 'water') {
      context.fillStyle = PALETTE.water;
      context.beginPath(); context.arc(0, 2, 7, 0, Math.PI * 2); context.fill();
      context.fillStyle = 'rgba(255,255,255,0.5)';
      context.beginPath(); context.arc(-2, 0, 2.5, 0, Math.PI * 2); context.fill();
    } else if (tool.id === 'ball') {
      context.fillStyle = PALETTE.ball;
      context.beginPath(); context.arc(0, 0, 8, 0, Math.PI * 2); context.fill();
      context.fillStyle = 'rgba(255,255,255,0.5)';
      context.beginPath(); context.arc(-3, -3, 3, 0, Math.PI * 2); context.fill();
    } else if (tool.id === 'box') {
      context.fillStyle = PALETTE.box;
      context.fillRect(-8, -8, 16, 16);
      context.strokeStyle = 'rgba(0,0,0,0.4)'; context.lineWidth = 1.5;
      context.strokeRect(-8, -8, 16, 16);
    } else if (tool.id === 'plank') {
      context.fillStyle = PALETTE.plank;
      context.save(); context.rotate(-0.5); context.fillRect(-11, -3.5, 22, 7); context.restore();
    } else if (tool.id === 'wheel') {
      context.strokeStyle = PALETTE.wheel; context.lineWidth = 4;
      context.beginPath(); context.arc(0, 0, 8, 0, Math.PI * 2); context.stroke();
      context.fillStyle = PALETTE.wheelHub;
      context.beginPath(); context.arc(0, 0, 3, 0, Math.PI * 2); context.fill();
    } else if (tool.id === 'bomb') {
      context.fillStyle = '#3a3f4a';
      context.beginPath(); context.arc(0, 2, 8, 0, Math.PI * 2); context.fill();
      context.strokeStyle = '#ffd166'; context.lineWidth = 2;
      context.beginPath(); context.moveTo(4, -5); context.lineTo(9, -11); context.stroke();
      context.fillStyle = '#ffd166';
      context.beginPath(); context.arc(10, -12, 2.5, 0, Math.PI * 2); context.fill();
    } else if (tool.id === 'grab') {
      context.strokeStyle = PALETTE.text; context.lineWidth = 2;
      context.beginPath(); context.arc(0, 0, 8, 0, Math.PI * 2); context.stroke();
      context.beginPath(); context.moveTo(0, -12); context.lineTo(0, -4); context.stroke();
    } else {
      context.strokeStyle = '#ff6b5e'; context.lineWidth = 2.5;
      context.beginPath(); context.moveTo(-7, -7); context.lineTo(7, 7); context.moveTo(7, -7); context.lineTo(-7, 7); context.stroke();
    }
    context.restore();
  }

  function drawToolbar(world, muted) {
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, 0, FIELD.width, FIELD.toolbarH);
    context.fillStyle = PALETTE.accent;
    context.fillRect(0, FIELD.toolbarH - 3, FIELD.width, 3);
    text('TUMBLE', 14, 24, 22, PALETTE.accent);
    text('YARD', 14, 46, 22, PALETTE.text);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(164, 10, 1, 40);
    TOOLS.forEach((tool, i) => {
      const b = TOOL_BUTTONS[i];
      const active = world.state.tool === tool.id;
      context.fillStyle = active ? 'rgba(255, 209, 102, 0.28)' : 'rgba(255,255,255,0.07)';
      roundRect(b.x, b.y, b.w, b.h, 8); context.fill();
      if (active) {
        context.strokeStyle = PALETTE.accent; context.lineWidth = 2;
        roundRect(b.x, b.y, b.w, b.h, 8); context.stroke();
      }
      toolIcon(tool, b.x + 16, b.y + 17);
      text(tool.label, b.x + 30, b.y + 21, 13, active ? PALETTE.accent : PALETTE.text);
      text(tool.key, b.x + b.w - 10, b.y + 14, 10, PALETTE.muted, 'right');
    });
    const cluster = [
      { label: world.state.gravity === 'low' ? 'G·Low' : world.state.gravity === 'high' ? 'G·High' : 'G·Norm', x: 1000, w: 62 },
      { label: world.state.wind === 'off' ? 'Wind·–' : world.state.wind === 'left' ? 'Wind·←' : 'Wind·→', x: 1066, w: 62 },
      { label: muted ? '✕' : '♪', x: 1132, w: 38 },
      { label: '❚❚', x: 1174, w: 38 },
      { label: 'Clear', x: 1216, w: 52 },
    ];
    for (const c of cluster) {
      context.fillStyle = 'rgba(255,255,255,0.07)';
      roundRect(c.x, 8, c.w, 44, 8); context.fill();
      text(c.label, c.x + c.w / 2, 34, 12, PALETTE.text, 'center');
    }
  }

  function drawBottomBar(world, best) {
    context.fillStyle = 'rgba(14, 18, 32, 0.55)';
    context.fillRect(0, 678, FIELD.width, 42);
    PRESETS.forEach((p, i) => {
      const b = PRESET_BUTTONS[i];
      context.fillStyle = 'rgba(255,255,255,0.10)';
      roundRect(b.x, b.y, b.w, b.h, 6); context.fill();
      text(p.label, b.x + b.w / 2, b.y + 18, 12, PALETTE.text, 'center');
    });
    text('Scenes', 8, 678, 10, PALETTE.muted);
    const hint = world.state.tool === 'grab'
      ? 'Drag a part to move it — fling it to throw'
      : world.state.tool === 'bomb'
        ? 'Click to blast — chain blasts to topple the tower'
        : 'Drag to pour or place — knock all 3 stars loose, land a ball in the golden cup';
    text(hint, 360, 702, 13, PALETTE.muted);
    text(`★ ${world.state.stars}/${world.state.starsTotal}`, 1010, 702, 15, PALETTE.star, 'right');
    text(`Score ${world.state.score}`, 1110, 702, 15, PALETTE.text, 'right');
    text(`Best ${best}`, 1220, 702, 15, PALETTE.muted, 'right');
  }

  function drawPopups(world) {
    for (const pop of world.state.popups) {
      context.globalAlpha = Math.min(1, pop.life);
      text(pop.text, pop.x, pop.y - (1.4 - pop.life) * 26, 20, pop.color, 'center');
      context.globalAlpha = 1;
    }
    if (world.state.flash) {
      context.globalAlpha = world.state.flash.life * 1.6;
      context.fillStyle = '#fff3c4';
      context.beginPath(); context.arc(world.state.flash.x, world.state.flash.y, 90, 0, Math.PI * 2); context.fill();
      context.globalAlpha = 1;
    }
  }

  function drawPanel(title, lines, prompt) {
    context.fillStyle = 'rgba(10, 14, 26, 0.55)';
    context.fillRect(0, FIELD.toolbarH, FIELD.width, FIELD.height - FIELD.toolbarH);
    const w = 620;
    const h = 300;
    const x = (FIELD.width - w) / 2;
    const y = 190;
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, w, h, 16); context.fill();
    context.strokeStyle = PALETTE.panelEdge; context.lineWidth = 1.5;
    roundRect(x, y, w, h, 16); context.stroke();
    text(title, FIELD.width / 2, y + 74, 46, PALETTE.accent, 'center');
    lines.forEach((line, i) => text(line, FIELD.width / 2, y + 138 + i * 32, 20, PALETTE.muted, 'center'));
    text(prompt, FIELD.width / 2, y + h - 36, 20, PALETTE.star, 'center');
  }

  /** Paint one frame: sky, yard, bodies, toolbar, then a panel for the screen the game is on. */
  function draw(world, screen, best, pointer, muted) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(world.state.elapsed);
    drawFloor();
    drawSegments(world.physics.segments);
    // The golden cup, drawn over the floor.
    context.fillStyle = PALETTE.star;
    context.fillRect(world.cup.x1 - 4, 596, 8, FIELD.floorY - 596);
    context.fillRect(world.cup.x2 - 4, 596, 8, FIELD.floorY - 596);
    text('CUP', (world.cup.x1 + world.cup.x2) / 2, FIELD.floorY - 78, 13, PALETTE.starDark, 'center');
    drawParticles(world);
    drawBodies(world);
    drawPopups(world);
    drawToolbar(world, muted);
    drawBottomBar(world, best);
    // Brush preview while the pointer is over the yard.
    if (pointer && pointer.down === false && pointer.y > FIELD.toolbarH && pointer.y < FIELD.floorY) {
      const tool = TOOLS.find((t) => t.id === world.state.tool);
      if (tool && tool.brush > 0) {
        context.strokeStyle = 'rgba(255,255,255,0.6)';
        context.lineWidth = 2;
        context.beginPath(); context.arc(pointer.x, pointer.y, tool.brush, 0, Math.PI * 2); context.stroke();
      }
    }
    if (screen === SCREEN_TITLE) {
      drawPanel('TUMBLE YARD', [
        'A physics sandbox: pour sand and water, stack planks,',
        'roll wheels, blast towers — and knock all 3 stars loose.',
        'Pick a tool above, drag in the yard, build something,',
        'then break it better.',
      ], 'Click or press Space to play');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The yard is holding its breath.'], 'Press P or click ❚❚ to resume');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
