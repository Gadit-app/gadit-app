/**
 * "קופצים למילה" (Word Jump), the engine (2026-12-15, Hodaya's idea, "מריו").
 *
 * A side view runner on a canvas. The hero runs by itself; the only control
 * is the jump (a press anywhere, or Space / Up). Every stretch of road ends in
 * a row of word blocks under a question; the player jumps and hits the block
 * of the right word from below. Between the questions: bushes to jump over,
 * small gaps, a grumpy ink drop to stomp, stars to collect.
 *
 * What makes a platformer feel good, and is used here (the classic design
 * lessons, our own art and rules): a jump whose height follows how long the
 * press lasts; a fall faster than the rise; a little grace after leaving an
 * edge and before landing (coyote time, jump buffer); hitboxes kinder than
 * the pictures; a first stretch with nothing that can hurt, so the jump is
 * learned by playing; danger that grows one thing at a time; stars placed
 * over the danger (a reward for the risk); a squash on landing and a bump on
 * every hit block, with a sound for each.
 *
 * World units are CSS pixels at scale 1; the view scales to fit the screen.
 */

export type JumpRound = {
  /** The definition shown in the banner. */
  meaning: string;
  /** The words on the blocks. */
  options: string[];
  correct: number;
  /** The road before this row, in units (default: about four seconds of reading). */
  lead?: number;
  /** Things to jump over before this row (default: grows with `tier`). */
  hazards?: number;
  /** How far into the run this row counts, for danger and speed (default: its index). */
  tier?: number;
};

export type JumpWorld = {
  far: string;
  mid: string;
  gate: string;
  obstacles: string[];
  grass: string;
  soil: string;
  soilDark: string;
};

export type JumpEvents = {
  /** Round i is now the one on the road (show its question). */
  onQuestion(i: number): void;
  /** The player hit block `picked` of round i (null: ran past all of them). */
  onAnswer(i: number, right: boolean, picked: number | null): void;
  onHearts(n: number): void;
  onCoins(n: number): void;
  onFinish(reason: "done" | "hearts"): void;
  sound(kind: "jump" | "coin" | "right" | "wrong" | "hurt" | "stomp" | "gate"): void;
};

export type JumpOptions = {
  rounds: JumpRound[];
  world: JumpWorld;
  sprites: { run: string; jump: string; blob: string };
  font: string;
  /** Running speed in units a second (younger players run slower). */
  speed: number;
  /** Text as shown (niqqud on or off). */
  show: (s: string) => string;
  /** CSS pixels at the top that the header and the question cover. */
  topInset: () => number;
  /** The narrowest block, the text size on it and the space between blocks (the letters mode, 2026-12-27). */
  block?: { min: number; font: number; gap: number };
  ev: JumpEvents;
};

/** The sky the play needs above the road: the highest jump (about 210) with the
 *  runner on top (74), and a little air. The question may sit right above it. */
export const SKY_CLEAR = 300;

export type JumpHandle = {
  press(): void; release(): void; pause(p: boolean): void; stop(): void;
  /** The road, in CSS pixels from the top of the canvas. */
  road(): number;
  /** CSS pixels per world unit. */
  scale(): number;
};

type Block = { x: number; w: number; word: string; state: "idle" | "right" | "wrong" | "reveal"; bump: number };
type Group = { round: number; start: number; blocks: Block[]; end: number; done: boolean };
type Obstacle = { x: number; w: number; h: number; img: number };
type Blob = { x: number; alive: boolean; poof: number; min: number; max: number; dir: number };
type Coin = { x: number; y: number; taken: boolean };
type Spark = { x: number; y: number; vx: number; vy: number; life: number; color: string };

const PLAYER_H = 74;
const PLAYER_W = 58;
const BLOCK_H = 60;
/** The bottom of a word block, above the ground. */
const BLOCK_LIFT = 150;
const JUMP_V = 900;
const G_HOLD = 1700;
const G_CUT = 3600;
const G_FALL = 2900;
const HOLD_MAX = 0.28;
const COYOTE = 0.1;
const BUFFER = 0.13;

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const isRtlText = (s: string) => /[֐-׿؀-ۿ]/.test(s);

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = src;
  });
}

export function startJump(canvas: HTMLCanvasElement, o: JumpOptions): JumpHandle {
  const ctx = canvas.getContext("2d")!;
  let stopped = false;
  let paused = false;

  // ─── images ───
  const img: Record<string, HTMLImageElement | null> = {};
  const obstacleImgs: Array<HTMLImageElement | null> = [];
  void Promise.all([
    ...(["far", "mid", "gate"] as const).map((k) => loadImage(o.world[k]).then((im) => { img[k] = im; })),
    ...o.world.obstacles.map((src, i) => loadImage(src).then((im) => { obstacleImgs[i] = im; })),
    ...(["run", "jump", "blob"] as const).map((k) => loadImage(o.sprites[k]).then((im) => { img[k] = im; })),
  ]);

  // ─── the level ───
  const BLOCK_MIN = o.block?.min ?? 124;
  const BLOCK_FONT = o.block?.font ?? 26;
  const BLOCK_GAP = o.block?.gap ?? 78;
  ctx.font = `800 ${BLOCK_FONT}px ${o.font}`;
  const groups: Group[] = [];
  const pits: Array<[number, number]> = [];
  const obstacles: Obstacle[] = [];
  const blobs: Blob[] = [];
  const coins: Coin[] = [];
  const arc = (cx: number, n: number, top: number) => {
    for (let k = 0; k < n; k++) {
      const f = n === 1 ? 0.5 : k / (n - 1);
      coins.push({ x: cx + (f - 0.5) * 34 * (n - 1), y: top + Math.pow((f - 0.5) * 2, 2) * 46, taken: false });
    }
  };
  let x = 0;
  o.rounds.forEach((r, i) => {
    const start = x;
    const tier = r.tier ?? i;
    // Time to read the definition before the blocks come (about four seconds).
    const len = r.lead ?? (i === 0 ? 1000 : rand(860, 1040));
    // Danger grows one thing at a time: none on the first stretch, one bush on the second.
    const hazards = r.hazards ?? (tier === 0 ? 0 : tier === 1 ? 1 : tier < 4 ? 1 + (Math.random() < 0.4 ? 1 : 0) : 2);
    const slots = hazards === 2 ? [0.34, 0.68] : [0.5];
    for (let h = 0; h < hazards; h++) {
      const hx = start + 180 + slots[h] * (len - 420);
      const kinds = tier === 1 ? ["bush"] : tier === 2 ? ["bush", "pit"] : ["bush", "pit", "blob"];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      if (kind === "pit") {
        const w = rand(96, 140);
        pits.push([hx, hx + w]);
        arc(hx + w / 2, 3, -150);
      } else if (kind === "bush") {
        const h2 = rand(48, 62);
        obstacles.push({ x: hx, w: h2 * 1.15, h: h2, img: Math.floor(Math.random() * Math.max(1, o.world.obstacles.length)) });
        arc(hx + h2 * 0.57, 3, -150 - h2 * 0.3);
      } else {
        blobs.push({ x: hx + 60, alive: true, poof: 0, min: hx - 40, max: hx + 160, dir: -1 });
        arc(hx + 60, 2, -170);
      }
    }
    if (i === 0) arc(start + 420, 5, -140); // the first stars teach the jump
    else if (hazards === 0) arc(start + len * 0.42, 3, -140); // a short stretch between two rows of letters
    // The row of word blocks.
    let bx = start + len;
    const blocks: Block[] = r.options.map((word) => {
      const w = Math.max(BLOCK_MIN, Math.min(300, ctx.measureText(o.show(word)).width + 44));
      const b: Block = { x: bx, w, word, state: "idle", bump: 0 };
      bx += w + BLOCK_GAP;
      return b;
    });
    const end = bx - BLOCK_GAP;
    groups.push({ round: i, start, blocks, end, done: false });
    x = end + 120;
  });
  const gateX = x + 360;
  const levelEnd = gateX + 700;

  // ─── the player ───
  const p = { x: 140, y: 0, vy: 0, ground: true, coyote: 0, buffer: 0, holding: false, hold: 0, invuln: 0, squash: 0 };
  let hearts = 3;
  let coinCount = 0;
  let active = -1;
  let finished = 0; // seconds since the gate, 0 = still running
  let pressed = false;
  const sparks: Spark[] = [];
  const burst = (bx: number, by: number, colors: string[], n = 14) => {
    for (let k = 0; k < n; k++) sparks.push({ x: bx, y: by, vx: rand(-220, 220), vy: rand(-420, -80), life: rand(0.5, 0.9), color: colors[k % colors.length] });
  };

  // ─── view ───
  let W = 0, H = 0, dpr = 1, s = 1, viewW = 0, viewH = 0, G = 0;
  const fit = () => {
    const r = canvas.getBoundingClientRect();
    W = r.width; H = r.height;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    // A phone held upright still shows the next blocks, and their words stay readable.
    s = Math.max(0.6, Math.min(1.35, Math.min(W / 620, H / 540)));
    viewW = W / s; viewH = H / s;
    const top = o.topInset() / s;
    // The road near the bottom (the far hills fill the sky above it), never so
    // high that the word blocks slip under the question.
    G = viewH - Math.max(64, viewH * 0.16);
    G = Math.min(viewH - 40, Math.max(G, top + 236));
  };
  fit();
  p.y = G;
  const ro = new ResizeObserver(() => { const old = G; fit(); p.y += G - old; });
  ro.observe(canvas);

  const inPit = (px: number) => pits.some(([a, b]) => px > a + 10 && px < b - 10);
  const hurt = () => {
    if (p.invuln > 0 || finished) return;
    hearts -= 1;
    o.ev.onHearts(hearts);
    o.ev.sound("hurt");
    p.invuln = 1.5;
    if (hearts <= 0) { finished = 0.001; o.ev.onFinish("hearts"); }
  };
  const answer = (g: Group, picked: number | null) => {
    if (g.done) return;
    g.done = true;
    const r = o.rounds[g.round];
    const right = picked === r.correct;
    g.blocks.forEach((b, k) => {
      if (k === picked) b.state = right ? "right" : "wrong";
      else if (k === r.correct) b.state = "reveal";
    });
    const cb = g.blocks[r.correct];
    if (right) burst(cb.x + cb.w / 2, G - BLOCK_LIFT - BLOCK_H, ["#FDE047", "#4ADE80", "#FFFFFF", "#F472B6"], 22);
    o.ev.sound(right ? "right" : "wrong");
    o.ev.onAnswer(g.round, right, picked);
  };

  // ─── the loop ───
  let last = performance.now();
  let t = 0;
  let raf = 0;
  const step = (now: number) => {
    if (stopped) return;
    raf = requestAnimationFrame(step);
    let dt = Math.min(1 / 30, (now - last) / 1000);
    last = now;
    if (paused) dt = 0;
    t += dt;
    update(dt);
    draw();
  };

  function update(dt: number) {
    if (dt === 0) return;
    // Which question is on the road.
    const gi = groups.findIndex((g) => !g.done);
    if (gi !== active && gi >= 0 && p.x >= groups[gi].start - 40) { active = gi; o.ev.onQuestion(gi); }
    if (finished) {
      finished += dt;
      p.x += o.speed * 0.6 * dt;
    } else {
      const speed = o.speed * (1 + Math.min(0.25, 0.03 * Math.max(0, active >= 0 ? (o.rounds[active].tier ?? active) : 0)));
      p.x += speed * dt;
    }
    // Jump: a buffered press, some grace after leaving an edge.
    p.coyote = p.ground ? COYOTE : Math.max(0, p.coyote - dt);
    p.buffer = Math.max(0, p.buffer - dt);
    if (p.buffer > 0 && p.coyote > 0 && !finished) {
      p.vy = -JUMP_V; p.ground = false; p.coyote = 0; p.buffer = 0; p.holding = pressed; p.hold = 0;
      o.ev.sound("jump");
    }
    if (p.holding) { p.hold += dt; if (!pressed || p.hold > HOLD_MAX) p.holding = false; }
    const g = p.vy < 0 ? (p.holding ? G_HOLD : G_CUT) : G_FALL;
    const prevY = p.y;
    p.vy = Math.min(1400, p.vy + g * dt);
    p.y += p.vy * dt;
    p.invuln = Math.max(0, p.invuln - dt);
    p.squash = Math.max(0, p.squash - dt);

    const left = p.x - PLAYER_W / 2 + 10, right = p.x + PLAYER_W / 2 - 10;
    // Word blocks: hit from below, stand on from above.
    let landed = false;
    for (const grp of groups) {
      if (grp.end < p.x - 400 || grp.start > p.x + 900) continue;
      for (let k = 0; k < grp.blocks.length; k++) {
        const b = grp.blocks[k];
        const bottom = G - BLOCK_LIFT, top = bottom - BLOCK_H;
        const overlap = p.x + 14 > b.x && p.x - 14 < b.x + b.w;
        if (!overlap) continue;
        const head = p.y - PLAYER_H, prevHead = prevY - PLAYER_H;
        if (p.vy < 0 && prevHead >= bottom - 2 && head < bottom) {
          p.y = bottom + PLAYER_H; p.vy = 160; p.holding = false;
          b.bump = 0.22;
          if (!grp.done && grp.round === active) answer(grp, k);
        } else if (p.vy > 0 && prevY <= top + 2 && p.y >= top) {
          p.y = top; p.vy = 0; landed = true;
        }
      }
      if (!grp.done && grp.round === active && p.x > grp.end + 30) answer(grp, null);
    }
    // Obstacles: stand on top, a knock from the side.
    for (const ob of obstacles) {
      if (ob.x > p.x + 200 || ob.x + ob.w < p.x - 200) continue;
      const top = G - ob.h;
      const ol = ob.x + 8, or = ob.x + ob.w - 8;
      if (right > ol && left < or) {
        if (p.vy >= 0 && prevY <= top + 6 && p.y >= top) { p.y = top; p.vy = 0; landed = true; }
        else if (p.y > top + 10) hurt();
      }
    }
    // The ink drops: a stomp from above, a knock from the side.
    for (const bl of blobs) {
      if (!bl.alive) { bl.poof = Math.max(0, bl.poof - dt); continue; }
      bl.x += bl.dir * 42 * dt;
      if (bl.x < bl.min) bl.dir = 1; else if (bl.x > bl.max) bl.dir = -1;
      const bw = 46, bh = 50;
      if (right > bl.x - bw / 2 + 6 && left < bl.x + bw / 2 - 6 && p.y > G - bh + 4) {
        if (p.vy > 0 && prevY <= G - bh + 14) {
          bl.alive = false; bl.poof = 0.45; p.vy = -620; p.holding = false;
          burst(bl.x, G - 30, ["#A855F7", "#E9D5FF", "#FFFFFF"], 12);
          coinCount += 1; o.ev.onCoins(coinCount); o.ev.sound("stomp");
        } else hurt();
      }
    }
    // The ground, with its gaps.
    if (!landed && p.vy >= 0 && p.y >= G && prevY <= G + 4 && !inPit(p.x)) { p.y = G; p.vy = 0; landed = true; }
    if (landed && !p.ground) p.squash = 0.1;
    p.ground = landed;
    if (p.y > G + 420 && !finished) {
      // Fell in a gap: a heart, and back on the road after it.
      const pit = pits.find(([a, b]) => p.x > a - 60 && p.x < b + 60);
      hurt();
      if (!finished) { p.x = (pit ? pit[1] : p.x) + 40; p.y = G; p.vy = 0; p.ground = true; }
    }
    // Stars.
    for (const c of coins) {
      if (c.taken) continue;
      const cy = G + c.y;
      if (Math.abs(c.x - p.x) < 30 && cy > p.y - PLAYER_H - 10 && cy < p.y + 6) {
        c.taken = true; coinCount += 1; o.ev.onCoins(coinCount); o.ev.sound("coin");
        burst(c.x, cy, ["#FDE047", "#FFFFFF"], 6);
      }
    }
    // The gate at the end.
    if (!finished && p.x >= gateX + 70) { finished = 0.001; o.ev.sound("gate"); burst(gateX + 90, G - 150, ["#FDE047", "#4ADE80", "#60A5FA", "#F472B6"], 30); o.ev.onFinish("done"); }
    for (const grp of groups) for (const b of grp.blocks) b.bump = Math.max(0, b.bump - dt);
    for (const sp of sparks) { sp.life -= dt; sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 900 * dt; }
    for (let k = sparks.length - 1; k >= 0; k--) if (sparks[k].life <= 0) sparks.splice(k, 1);
    if (p.x > levelEnd) p.x = levelEnd;
  }

  // ─── drawing ───
  const round = (x0: number, y0: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.moveTo(x0 + r, y0);
    ctx.arcTo(x0 + w, y0, x0 + w, y0 + h, r);
    ctx.arcTo(x0 + w, y0 + h, x0, y0 + h, r);
    ctx.arcTo(x0, y0 + h, x0, y0, r);
    ctx.arcTo(x0, y0, x0 + w, y0, r);
    ctx.closePath();
  };
  const star = (cx: number, cy: number, r: number, spin: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(Math.max(0.18, Math.abs(Math.cos(spin))), 1);
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      const rr = k % 2 === 0 ? r : r * 0.48;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = "#FACC15";
    ctx.shadowColor = "rgba(250,204,21,.8)";
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#CA8A04";
    ctx.stroke();
    ctx.restore();
  };
  const tile = (im: HTMLImageElement | null, factor: number, y0: number, h: number) => {
    if (!im) return;
    const w = (im.width / im.height) * h;
    const off = ((camX * factor) % w + w) % w;
    for (let xx = -off; xx < viewW; xx += w) ctx.drawImage(im, xx, y0, w, h);
  };
  let camX = 0;

  function draw() {
    ctx.setTransform(dpr * s, 0, 0, dpr * s, 0, 0);
    camX = p.x - viewW * 0.26;
    // Sky and far hills.
    const sky = ctx.createLinearGradient(0, 0, 0, G);
    sky.addColorStop(0, "#BFE6FF"); sky.addColorStop(1, "#EAF7FF");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, viewW, viewH);
    tile(img.far ?? null, 0.12, G - Math.max(G, 420) - 10, Math.max(G, 420) + 30);
    tile(img.mid ?? null, 0.4, G - 230, 250);

    ctx.save();
    ctx.translate(-camX, 0);
    // The road.
    const from = camX - 20, to = camX + viewW + 20;
    const spans: Array<[number, number]> = [];
    let cur = from;
    for (const [a, b] of [...pits].sort((u, v) => u[0] - v[0])) {
      if (b < from || a > to) continue;
      if (a > cur) spans.push([cur, a]);
      cur = Math.max(cur, b);
    }
    if (cur < to) spans.push([cur, to]);
    for (const [a, b] of spans) {
      const soil = ctx.createLinearGradient(0, G, 0, viewH);
      soil.addColorStop(0, o.world.soil); soil.addColorStop(1, o.world.soilDark);
      ctx.fillStyle = soil;
      round(a, G, b - a, viewH - G + 40, 10);
      ctx.fill();
      ctx.fillStyle = o.world.grass;
      round(a - 2, G - 6, b - a + 4, 22, 10);
      ctx.fill();
    }
    // The gate.
    if (img.gate) { const gh = 230, gw = (img.gate.width / img.gate.height) * gh; ctx.drawImage(img.gate, gateX, G - gh + 8, gw, gh); }
    // Obstacles.
    for (const ob of obstacles) {
      if (ob.x > to || ob.x + ob.w < from) continue;
      const im = obstacleImgs[ob.img];
      if (im) { const h = ob.h * 1.25, w = (im.width / im.height) * h; ctx.drawImage(im, ob.x + ob.w / 2 - w / 2, G - h + 6, w, h); }
      else { ctx.fillStyle = "#4D7C0F"; round(ob.x, G - ob.h, ob.w, ob.h, 14); ctx.fill(); }
    }
    // Stars.
    for (const c of coins) if (!c.taken && c.x > from && c.x < to) star(c.x, G + c.y, 13, t * 4 + c.x);
    // Ink drops.
    for (const bl of blobs) {
      if (bl.x < from - 60 || bl.x > to + 60) continue;
      if (bl.alive && img.blob) {
        const h = 56 + Math.sin(t * 9 + bl.x) * 2, w = (img.blob.width / img.blob.height) * h;
        ctx.save(); ctx.translate(bl.x, G + 4); if (bl.dir > 0) ctx.scale(-1, 1);
        ctx.drawImage(img.blob, -w / 2, -h, w, h); ctx.restore();
      } else if (!bl.alive && bl.poof > 0 && img.blob) {
        const h = 56 * bl.poof * 2, w = (img.blob.width / img.blob.height) * 56;
        ctx.globalAlpha = bl.poof * 2; ctx.drawImage(img.blob, bl.x - w / 2, G - h + 4, w, h); ctx.globalAlpha = 1;
      }
    }
    // Word blocks.
    ctx.font = `800 ${BLOCK_FONT}px ${o.font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const grp of groups) {
      if (grp.end < from || grp.start + 200 > to + 400) continue;
      const isActive = grp.round === active;
      for (const b of grp.blocks) {
        const lift = Math.sin((b.bump / 0.22) * Math.PI) * 14;
        const bob = b.state === "idle" ? Math.sin(t * 2.4 + b.x) * 3 : 0;
        const y0 = G - BLOCK_LIFT - BLOCK_H - lift + bob;
        const fill = b.state === "right" || b.state === "reveal" ? ["#4ADE80", "#16A34A"] : b.state === "wrong" ? ["#FCA5A5", "#DC2626"] : isActive ? ["#FFF7D6", "#FBBF24"] : ["#FFFBEB", "#FCD34D"];
        const gr = ctx.createLinearGradient(0, y0, 0, y0 + BLOCK_H);
        gr.addColorStop(0, fill[0]); gr.addColorStop(1, fill[1]);
        ctx.shadowColor = b.state === "reveal" ? "rgba(74,222,128,.9)" : "rgba(0,0,0,.18)";
        ctx.shadowBlur = b.state === "reveal" ? 18 + Math.sin(t * 8) * 6 : 8;
        ctx.shadowOffsetY = b.state === "reveal" ? 0 : 4;
        ctx.fillStyle = gr;
        round(b.x, y0, b.w, BLOCK_H, 16);
        ctx.fill();
        ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
        ctx.lineWidth = 3;
        ctx.strokeStyle = "rgba(255,255,255,.85)";
        ctx.stroke();
        const word = o.show(b.word);
        ctx.direction = isRtlText(word) ? "rtl" : "ltr";
        ctx.fillStyle = b.state === "idle" ? "#422006" : "#FFFFFF";
        ctx.fillText(word, b.x + b.w / 2, y0 + BLOCK_H / 2 + 1);
      }
    }
    // The hero.
    const im = p.ground ? img.run : img.jump;
    if (im && !(p.invuln > 0 && Math.floor(t * 12) % 2 === 0)) {
      const run = p.ground && !finished ? Math.abs(Math.sin(t * 13)) * 5 : 0;
      const sq = p.squash > 0 ? 0.86 : p.vy < -200 ? 1.06 : 1;
      const h = PLAYER_H * sq, w = (im.width / im.height) * PLAYER_H * (2 - sq);
      ctx.save();
      ctx.translate(p.x, p.y - run + 2);
      ctx.rotate(p.ground ? Math.sin(t * 13) * 0.05 : Math.max(-0.2, Math.min(0.2, p.vy / 4000)));
      ctx.drawImage(im, -w / 2, -h, w, h);
      ctx.restore();
    }
    // Sparkles.
    for (const sp of sparks) { ctx.globalAlpha = Math.max(0, Math.min(1, sp.life * 2)); ctx.fillStyle = sp.color; ctx.beginPath(); ctx.arc(sp.x, sp.y, 5, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  raf = requestAnimationFrame(step);

  return {
    press() { pressed = true; p.buffer = BUFFER; },
    release() { pressed = false; },
    pause(v) { paused = v; last = performance.now(); },
    stop() { stopped = true; cancelAnimationFrame(raf); ro.disconnect(); },
    road: () => G * s,
    scale: () => s,
  };
}
