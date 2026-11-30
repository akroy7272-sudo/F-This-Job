export type AttackName = "pen" | "laptop" | "coffee" | "slam" | "papers" | "deadline";
export type WeaponName = "pen" | "laptop" | "mug" | "keyboard" | "papers" | "chair";
export type FightSnapshot = {
  playerHp: number; bossHp: number; rage: number; score: number; combo: number;
  phase: number; warning: string; message: string; elapsed: number; paused: boolean;
  ended: "won" | "lost" | null; weapon: WeaponName | null;
};
export type FightCallbacks = {
  onChange: (snapshot: FightSnapshot) => void;
  onBossHit: (damage: number) => void;
  onPlayerHit: (damage: number) => void;
  onEnd: (result: "won" | "lost", score: number, combo: number, elapsed: number) => void;
  sound: (kind: "hit" | "success") => void;
};
type Projectile = { x: number; y: number; vx: number; vy: number; radius: number; damage: number; emoji: string; kind: string; from: "boss" | "player"; life: number };
type Pickup = { x: number; y: number; name: WeaponName; emoji: string; damage: number; speed: number; rare?: boolean };
type Particle = { x: number; y: number; vx: number; vy: number; life: number; text?: string; color: string };
type Controls = { left: boolean; right: boolean; crouch: boolean; block: boolean; dodge: boolean };
const W = 960, H = 480, FLOOR = 386;
const WEAPONS: Array<Omit<Pickup, "x" | "y">> = [
  { name: "pen", emoji: "🖊️", damage: 9, speed: 9 }, { name: "laptop", emoji: "💻", damage: 26, speed: 6 },
  { name: "mug", emoji: "☕", damage: 15, speed: 8 }, { name: "keyboard", emoji: "⌨️", damage: 20, speed: 7 },
  { name: "papers", emoji: "📚", damage: 11, speed: 10 }, { name: "chair", emoji: "🪑", damage: 35, speed: 5, rare: true }
];

export class OfficeFightEngine {
  private ctx: CanvasRenderingContext2D;
  private callbacks: FightCallbacks;
  private raf = 0;
  private lastTime = 0;
  private uiTime = 0;
  private running = false;
  private keys = new Set<string>();
  private controls: Controls = { left: false, right: false, crouch: false, block: false, dodge: false };
  private player = { x: 180, y: FLOOR, vx: 0, vy: 0, hp: 100, facing: 1, action: "idle", actionTime: 0, invuln: 0, slow: 0, dodge: 0, block: 0, attackCooldown: 0 };
  private boss = { x: 760, y: FLOOR, hp: 100, facing: -1, action: "idle", actionTime: 0, attackTimer: 2, telegraph: 0, attack: "pen" as AttackName, cooldown: 2.7 };
  private projectiles: Projectile[] = [];
  private pickups: Pickup[] = [];
  private particles: Particle[] = [];
  private weapon: WeaponName | null = null;
  private score = 0;
  private combo = 0;
  private comboClock = 0;
  private rage = 0;
  private elapsed = 0;
  private shake = 0;
  private flash = 0;
  private paused = false;
  private ended: "won" | "lost" | null = null;
  private message = "Move in, collect an office object, then throw it. The boss telegraphs attacks before they land.";
  private lastSnapshot = "";

  constructor(canvas: HTMLCanvasElement, callbacks: FightCallbacks) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is not available in this browser.");
    this.ctx = ctx; this.callbacks = callbacks;
    canvas.width = W; canvas.height = H;
    this.placePickups();
  }
  start() { if (this.running) return; this.running = true; this.lastTime = performance.now(); this.raf = requestAnimationFrame(this.frame); }
  destroy() { this.running = false; cancelAnimationFrame(this.raf); this.keys.clear(); }
  setKey(key: string, down: boolean) { if (down) this.keys.add(key.toLowerCase()); else this.keys.delete(key.toLowerCase()); }
  setControl(name: keyof Controls, value: boolean) { this.controls[name] = value; }
  setPaused(value: boolean) { this.paused = value; this.emit(true); }
  getSnapshot(): FightSnapshot { return { playerHp: this.player.hp, bossHp: this.boss.hp, rage: this.rage, score: this.score, combo: this.combo, phase: this.phase, warning: this.boss.telegraph > 0 ? this.boss.attack : "", message: this.message, elapsed: this.elapsed, paused: this.paused, ended: this.ended, weapon: this.weapon }; }
  restart() {
    this.destroy(); this.keys.clear(); this.player = { x: 180, y: FLOOR, vx: 0, vy: 0, hp: 100, facing: 1, action: "idle", actionTime: 0, invuln: 0, slow: 0, dodge: 0, block: 0, attackCooldown: 0 };
    this.boss = { x: 760, y: FLOOR, hp: 100, facing: -1, action: "idle", actionTime: 0, attackTimer: 2, telegraph: 0, attack: "pen", cooldown: 2.7 };
    this.projectiles = []; this.particles = []; this.weapon = null; this.score = 0; this.combo = 0; this.rage = 0; this.elapsed = 0; this.ended = null; this.paused = false; this.message = "ROUND RESET. The boss has reloaded the PowerPoint."; this.placePickups(); this.start();
  }
  attack(name: "light" | "heavy" | "jump" | "throw" | "pickup" | "special", special?: string) {
    if (!this.running || this.paused || this.ended) return;
    if (name === "pickup") { this.collect(); return; }
    if (name === "throw") { this.throwWeapon(); return; }
    if (name === "special") { this.useSpecial(special || "keyboard"); return; }
    if (name === "jump") { if (this.player.y >= FLOOR - 1) { this.player.vy = -11; this.player.action = "jump"; this.player.actionTime = .35; } return; }
    if (this.player.attackCooldown > 0) return;
    this.player.attackCooldown = name === "heavy" ? .72 : .38;
    this.player.action = name; this.player.actionTime = .22;
    const range = name === "heavy" ? 100 : 75;
    if (Math.abs(this.boss.x - this.player.x) <= range && this.player.y > FLOOR - 120) this.hitBoss(name === "heavy" ? 12 : 7, name === "heavy" ? "HEAVY PUNCH" : "LIGHT PUNCH");
    else this.message = "WHIFF! Step closer to land that punch.";
  }
  private get phase() { return this.boss.hp > 65 ? 1 : this.boss.hp > 30 ? 2 : 3; }
  private placePickups() {
    this.pickups = [100, 250, 400, 560, 710, 875].map((x) => {
      const spec = WEAPONS[Math.floor(Math.random() * WEAPONS.length)];
      return { x, y: FLOOR - 9, ...spec, rare: spec.rare || Math.random() < .08 };
    });
  }
  private frame = (now: number) => {
    if (!this.running) return;
    const dt = Math.min((now - this.lastTime) / 1000, .04); this.lastTime = now;
    if (!this.paused && !this.ended) this.update(dt);
    this.draw(); this.uiTime += dt;
    if (this.uiTime > .1) { this.emit(); this.uiTime = 0; }
    this.raf = requestAnimationFrame(this.frame);
  };
  private update(dt: number) {
    this.elapsed += dt;
    const p = this.player, b = this.boss;
    const left = this.keys.has("arrowleft") || this.keys.has("a") || this.controls.left;
    const right = this.keys.has("arrowright") || this.keys.has("d") || this.controls.right;
    const crouch = this.keys.has("arrowdown") || this.keys.has("s") || this.controls.crouch;
    const block = this.keys.has("k") || this.keys.has("shift") || this.controls.block;
    const dodge = this.keys.has(" ") || this.keys.has("j") || this.controls.dodge;
    p.slow = Math.max(0, p.slow - dt); p.invuln = Math.max(0, p.invuln - dt); p.dodge = Math.max(0, p.dodge - dt); p.block = Math.max(0, p.block - dt); p.attackCooldown = Math.max(0, p.attackCooldown - dt); p.actionTime = Math.max(0, p.actionTime - dt);
    this.comboClock = Math.max(0, this.comboClock - dt); if (!this.comboClock) this.combo = 0;
    const acceleration = p.slow ? 20 : 40, maxSpeed = p.slow ? 2.2 : 5;
    if (left !== right) { p.vx += (left ? -1 : 1) * acceleration * dt; p.facing = left ? -1 : 1; if (p.y >= FLOOR - 1 && p.action === "idle") p.action = "walk"; }
    else { p.vx *= Math.pow(.001, dt); if (Math.abs(p.vx) < .15) p.vx = 0; if (p.y >= FLOOR - 1 && p.action === "walk") p.action = "idle"; }
    p.vx = Math.max(-maxSpeed, Math.min(maxSpeed, p.vx));
    if (dodge && p.dodge <= 0) { p.dodge = .38; p.invuln = .48; p.vx += p.facing * 10; p.action = "dodge"; p.actionTime = .38; }
    if (block) { p.block = .15; p.action = "block"; }
    p.x = Math.max(38, Math.min(W - 38, p.x + p.vx));
    p.vy += 30 * dt; p.y = Math.min(FLOOR, p.y + p.vy); if (p.y >= FLOOR) p.vy = 0;
    if (p.y < FLOOR && p.action !== "jump") p.action = "jump";
    if (p.actionTime <= 0 && ["light", "heavy", "hit", "dodge"].includes(p.action)) p.action = "idle";
    b.facing = p.x < b.x ? -1 : 1; b.actionTime = Math.max(0, b.actionTime - dt); if (b.actionTime <= 0 && ["attack", "hit"].includes(b.action)) b.action = "idle";
    if (b.telegraph > 0) { b.telegraph -= dt; if (b.telegraph <= 0) this.executeBossAttack(); }
    else { b.attackTimer -= dt; if (b.attackTimer <= 0) this.beginBossAttack(); }
    this.updateProjectiles(dt); this.updateParticles(dt);
    this.shake = Math.max(0, this.shake - dt * 18); this.flash = Math.max(0, this.flash - dt * 2.5);
  }
  private beginBossAttack() {
    const patterns: AttackName[] = ["pen", "laptop", "coffee", "slam", "papers", "deadline"];
    this.boss.attack = patterns[Math.floor(Math.random() * patterns.length)];
    this.boss.telegraph = this.boss.attack === "deadline" ? 1.15 : .82;
    this.boss.action = "windup"; this.boss.actionTime = this.boss.telegraph;
    const labels: Record<AttackName, string> = { pen: "PEN VOLLEY — BLOCK OR DODGE", laptop: "LAPTOP INCOMING — DODGE!", coffee: "HOT COFFEE SPLASH — JUMP!", slam: "DESK SLAM — JUMP THE SHOCKWAVE!", papers: "PAPER STORM — GET LOW OR BLOCK!", deadline: "DEADLINE WAVE — JUMP NOW!" };
    this.message = labels[this.boss.attack]; this.boss.attackTimer = this.boss.cooldown / (this.phase === 3 ? 1.35 : this.phase === 2 ? 1.12 : 1);
  }
  private executeBossAttack() {
    const b = this.boss, p = this.player, phase = this.phase, type = b.attack;
    b.action = "attack"; b.actionTime = .45; this.callbacks.sound("hit");
    if (type === "slam" || type === "deadline") {
      const direction = p.x < b.x ? -1 : 1;
      this.projectiles.push({ x: b.x, y: FLOOR - 8, vx: direction * (type === "deadline" ? 8 : 6), vy: 0, radius: type === "deadline" ? 32 : 20, damage: type === "deadline" ? 23 : 17, emoji: type === "deadline" ? "⏰" : "💥", kind: type, from: "boss", life: 3 });
      this.burst(b.x, FLOOR - 20, "#ffca4b", 14);
    } else {
      const n = type === "pen" ? (phase > 1 ? 3 : 2) : type === "papers" ? 5 : 1;
      for (let i = 0; i < n; i++) {
        const spread = (i - (n - 1) / 2) * (type === "papers" ? .11 : .04);
        const speed = type === "pen" ? 7 + phase * .8 : type === "laptop" ? 4.7 + phase * .4 : type === "coffee" ? 6 : 5.2;
        const emoji = type === "pen" ? "🖊️" : type === "laptop" ? "💻" : type === "coffee" ? "☕" : "📄";
        this.projectiles.push({ x: b.x - b.facing * 30, y: FLOOR - (type === "papers" ? 88 : 67) + (type === "papers" ? i * 12 : 0), vx: -b.facing * speed, vy: spread * 10, radius: type === "laptop" ? 23 : 14, damage: type === "pen" ? 7 : type === "laptop" ? 19 : type === "coffee" ? 12 : 6, emoji, kind: type, from: "boss", life: 3 });
      }
    }
    this.message = `${type.toUpperCase()} ATTACK! Counter while the boss recovers.`;
  }
  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const shot = this.projectiles[i]; shot.x += shot.vx; shot.y += shot.vy; shot.life -= dt;
      if (shot.kind === "slam" || shot.kind === "deadline") shot.radius += 1.7;
      const target = shot.from === "boss" ? this.player : this.boss;
      const hit = Math.abs(shot.x - target.x) < shot.radius + (shot.from === "boss" ? 20 : 28) && Math.abs(shot.y - (target.y - 47)) < shot.radius + 32;
      if (hit) {
        if (shot.from === "boss") this.hitPlayer(shot.damage, shot.kind);
        else this.hitBoss(shot.damage, `THROWN ${shot.emoji}`);
        this.burst(shot.x, shot.y, shot.from === "boss" ? "#f14c42" : "#d0fa54", 11); this.projectiles.splice(i, 1);
      } else if (shot.life <= 0 || shot.x < -40 || shot.x > W + 40) this.projectiles.splice(i, 1);
    }
    for (const pickup of this.pickups) pickup.y = FLOOR - 12 + Math.sin(this.elapsed * 3 + pickup.x) * 5;
  }
  private collect() {
    const item = this.pickups.find((pickup) => Math.abs(pickup.x - this.player.x) < 70);
    if (!item) { this.message = "NO OBJECT IN REACH. Move beside a glowing office supply and press E."; return; }
    this.weapon = item.name; this.message = `${item.rare ? "RARE! " : ""}${item.name.toUpperCase()} COLLECTED. Press F / THROW to launch it.`;
    this.pickups = this.pickups.filter((pickup) => pickup !== item); this.callbacks.sound("success");
  }
  private throwWeapon() {
    if (!this.weapon) { this.message = "NO THROWABLE. Collect a nearby office object with E."; return; }
    const spec = WEAPONS.find((item) => item.name === this.weapon) || WEAPONS[0];
    this.projectiles.push({ x: this.player.x + this.player.facing * 25, y: this.player.y - 58, vx: this.player.facing * spec.speed, vy: this.weapon === "papers" ? -1.2 : 0, radius: spec.name === "laptop" || spec.name === "chair" ? 23 : 15, damage: spec.damage, emoji: spec.emoji, kind: spec.name, from: "player", life: 3 });
    this.message = `${spec.name.toUpperCase()} THROWN! ${spec.damage} DAMAGE ON HIT.`; this.weapon = null; this.player.action = "heavy"; this.player.actionTime = .2; this.callbacks.sound("hit");
  }
  private useSpecial(name: string) {
    const moves: Record<string, { cost: number; damage: number; text: string; emoji: string }> = {
      keyboard: { cost: 20, damage: 25, text: "KEYBOARD FURY", emoji: "⌨️" }, laptop: { cost: 30, damage: 35, text: "LAPTOP LAUNCHER", emoji: "💻" },
      coffee: { cost: 15, damage: 18, text: "COFFEE CATASTROPHE", emoji: "☕" }, chair: { cost: 35, damage: 42, text: "OFFICE CHAIR TORNADO", emoji: "🪑" }, meltdown: { cost: 50, damage: 65, text: "TOTAL CORPORATE MELTDOWN", emoji: "💥" }
    };
    const move = moves[name]; if (!move) return;
    if (this.rage < move.cost) { this.message = `${move.text} NEEDS ${move.cost} RP. You have ${this.rage} RP.`; return; }
    this.rage -= move.cost; this.score += move.damage * 10; this.hitBoss(move.damage, move.text); this.burst(this.boss.x, this.boss.y - 60, "#ffca4b", 22); this.flash = .55; this.shake = 15; this.callbacks.sound("success");
    if (name === "coffee") { this.boss.action = "hit"; this.boss.actionTime = 1.2; }
  }
  private hitBoss(damage: number, label: string) {
    if (this.ended) return;
    this.boss.hp = Math.max(0, this.boss.hp - damage); this.combo += 1; this.comboClock = 2.2; this.score += damage * 10 + this.combo * 5;
    this.message = `${label}! −${damage} BOSS HP · COMBO ×${this.combo}`; this.boss.action = "hit"; this.boss.actionTime = .24;
    this.burst(this.boss.x, this.boss.y - 55, "#d0fa54", 9); this.shake = Math.max(this.shake, 5); this.callbacks.onBossHit(damage); this.callbacks.sound("hit");
    if (this.boss.hp <= 0) { this.ended = "won"; this.boss.action = "ko"; this.flash = .9; this.shake = 18; this.message = "CRITICAL HIT! BOSS DEFEATED!"; this.burst(this.boss.x, this.boss.y - 55, "#ffca4b", 40); this.callbacks.sound("success"); this.callbacks.onEnd("won", this.score, this.combo, this.elapsed); }
  }
  private hitPlayer(damage: number, kind: string) {
    const p = this.player; if (this.ended || p.invuln > 0 || p.dodge > 0) { this.message = "CLEAN DODGE! You avoided the boss attack."; return; }
    const amount = p.block > 0 ? Math.ceil(damage * .25) : damage;
    if ((kind === "slam" || kind === "deadline") && p.y < FLOOR - 35) { this.message = "NICE JUMP! The ground attack missed."; return; }
    if (kind === "papers" && (this.keys.has("arrowdown") || this.controls.crouch)) { this.message = "CROUCH COUNTER! The paper storm sails overhead."; return; }
    p.hp = Math.max(0, p.hp - amount); p.invuln = .42; p.action = "hit"; p.actionTime = .3; p.vx += p.x < this.boss.x ? -5 : 5;
    if (kind === "coffee") p.slow = 2.4;
    this.message = p.block > 0 ? `BLOCKED! Only ${amount} damage.` : `${kind.toUpperCase()} HIT! −${amount} HP${kind === "coffee" ? " · SLOWED" : ""}`;
    this.shake = 8; this.burst(p.x, p.y - 45, "#f14c42", 10); this.callbacks.onPlayerHit(amount); this.callbacks.sound("hit");
    if (p.hp <= 0) { this.ended = "lost"; this.message = "GAME OVER. The manager has scheduled a follow-up meeting."; this.callbacks.onEnd("lost", this.score, this.combo, this.elapsed); }
  }
  private burst(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) this.particles.push({ x, y, vx: (Math.random() - .5) * 9, vy: (Math.random() - .7) * 9, life: .45 + Math.random() * .55, color });
    if (this.particles.length > 150) this.particles.splice(0, this.particles.length - 150);
  }
  private updateParticles(dt: number) { for (let i = this.particles.length - 1; i >= 0; i--) { const p = this.particles[i]; p.life -= dt; p.x += p.vx; p.y += p.vy; p.vy += 16 * dt; if (p.life <= 0) this.particles.splice(i, 1); } }
  private emit(force = false) { const state = this.getSnapshot(); const serialized = JSON.stringify(state); if (force || serialized !== this.lastSnapshot) { this.lastSnapshot = serialized; this.callbacks.onChange(state); } }

  private draw() {
    const c = this.ctx, p = this.player, b = this.boss;
    c.save(); c.clearRect(0, 0, W, H);
    if (this.shake) c.translate((Math.random() - .5) * this.shake, (Math.random() - .5) * this.shake);
    const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, "#292b26"); sky.addColorStop(.68, "#454438"); sky.addColorStop(.69, "#81704d"); sky.addColorStop(1, "#302d25"); c.fillStyle = sky; c.fillRect(-20, -20, W + 40, H + 40);
    // animated office windows, filing cabinets and desk silhouettes
    c.fillStyle = "#171915"; c.fillRect(38, 55, 190, 118); c.strokeStyle = "#8d8a72"; c.lineWidth = 5; c.strokeRect(38, 55, 190, 118); c.beginPath(); c.moveTo(132, 57); c.lineTo(132, 171); c.moveTo(40, 113); c.lineTo(226, 113); c.stroke();
    for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? "#d0fa54" : "#f14c42"; c.globalAlpha = .15 + (Math.sin(this.elapsed * 2 + i) + 1) * .08; c.fillRect(50 + (i % 4) * 42, 67 + Math.floor(i / 4) * 31, 18, 12); } c.globalAlpha = 1;
    c.fillStyle = "#20201c"; c.fillRect(738, 104, 170, 90); c.fillStyle = "#a69b7c"; c.fillRect(730, 190, 190, 9); c.fillRect(755, 199, 13, 105); c.fillRect(881, 199, 13, 105); c.fillStyle = "#33332c"; c.fillRect(54, 247, 95, 98); for (let i = 0; i < 3; i++) { c.fillStyle = "#736d5b"; c.fillRect(61, 263 + i * 25, 80, 3); }
    c.fillStyle = "rgba(8,8,7,.28)"; c.fillRect(0, FLOOR + 4, W, H - FLOOR);
    for (let x = 0; x < W; x += 48) { c.fillStyle = x % 96 ? "#514b3c" : "#5c5442"; c.fillRect(x, FLOOR + 12, 45, 4); }
    for (const item of this.pickups) { c.font = "23px serif"; c.textAlign = "center"; c.fillText(item.emoji, item.x, item.y); if (item.rare) { c.fillStyle = "#ffcf45"; c.font = "9px monospace"; c.fillText("RARE", item.x, item.y - 20); } }
    for (const shot of this.projectiles) { c.font = `${shot.radius + 12}px serif`; c.textAlign = "center"; c.fillText(shot.emoji, shot.x, shot.y + 8); }
    this.drawFighter(p.x, p.y, true, p.facing, p.action, p.invuln > 0, p.block > 0);
    this.drawFighter(b.x, b.y, false, b.facing, b.action, false, false);
    for (const particle of this.particles) { c.globalAlpha = Math.min(1, particle.life * 1.5); c.fillStyle = particle.color; c.fillRect(particle.x, particle.y, 5, 5); } c.globalAlpha = 1;
    if (this.boss.telegraph > 0) { c.fillStyle = "rgba(241,76,66,.85)"; c.font = "bold 18px monospace"; c.textAlign = "center"; c.fillText(this.boss.attack === "slam" ? "JUMP! SHOCKWAVE!" : this.boss.attack === "deadline" ? "DEADLINE WAVE! JUMP!" : `${this.boss.attack.toUpperCase()} INCOMING!`, W / 2, 36); c.fillStyle = "#141410"; c.fillRect(350, 47, 260, 8); c.fillStyle = "#ffca4b"; c.fillRect(350, 47, 260 * Math.max(0, this.boss.telegraph / 1.2), 8); }
    if (this.flash) { c.fillStyle = `rgba(255,255,255,${this.flash * .45})`; c.fillRect(-20, -20, W + 40, H + 40); }
    if (this.ended === "won") { c.fillStyle = "rgba(8,8,7,.66)"; c.fillRect(0, 0, W, H); c.fillStyle = "#d0fa54"; c.font = "bold 58px Impact, sans-serif"; c.textAlign = "center"; c.fillText("K.O.!", W / 2, 196); c.fillStyle = "#f14c42"; c.font = "bold 27px monospace"; c.fillText("CRITICAL HIT · BOSS DEFEATED!", W / 2, 239); }
    if (this.ended === "lost") { c.fillStyle = "rgba(8,8,7,.68)"; c.fillRect(0, 0, W, H); c.fillStyle = "#f14c42"; c.font = "bold 54px Impact, sans-serif"; c.textAlign = "center"; c.fillText("GAME OVER", W / 2, 210); }
    if (this.paused) { c.fillStyle = "rgba(8,8,7,.65)"; c.fillRect(0, 0, W, H); c.fillStyle = "#d0fa54"; c.font = "bold 48px Impact, sans-serif"; c.textAlign = "center"; c.fillText("PAUSED", W / 2, 220); }
    c.restore();
  }
  private drawFighter(x: number, ground: number, player: boolean, facing: number, action: string, blinking: boolean, blocking: boolean) {
    const c = this.ctx; c.save(); c.translate(x, ground); c.scale(facing, 1); if (blinking && Math.floor(this.elapsed * 18) % 2) c.globalAlpha = .35;
    const moving = action === "walk" ? Math.sin(this.elapsed * 18) * 5 : 0;
    if (action === "hit") c.rotate(-.16 * facing); if (action === "dodge") c.rotate(-.35);
    // intentionally exaggerated original pixel-cartoon office fighters
    c.fillStyle = "rgba(0,0,0,.4)"; c.beginPath(); c.ellipse(0, 0, 26, 6, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = player ? "#4b8fa0" : "#a92c27"; c.fillRect(-17, -55, 34, 30);
    c.fillStyle = player ? "#263b45" : "#34251f"; c.fillRect(-14 + moving, -27, 11, 25); c.fillRect(3 - moving, -27, 11, 25);
    c.fillStyle = "#171715"; c.fillRect(-17 + moving, -4, 17, 5); c.fillRect(1 - moving, -4, 17, 5);
    c.fillStyle = player ? "#d8a979" : "#d4a17a"; c.fillRect(-14, -83, 28, 27); c.fillRect(-10, -89, 20, 7);
    c.fillStyle = player ? "#30241d" : "#31201a"; c.fillRect(-15, -87, 30, 8); c.fillRect(-16, -82, 5, 10);
    c.fillStyle = "#171715"; c.fillRect(4, -75, 4, 4); c.fillRect(-7, -75, 4, 4);
    c.fillStyle = player ? "#f0e5c7" : "#eee1c5"; c.fillRect(-13, -51, 26, 4);
    c.fillStyle = player ? "#e4b934" : "#28231e";
    if (blocking || action === "block") { c.fillRect(10, -64, 13, 26); c.fillRect(-22, -58, 12, 19); }
    else { const reach = action === "light" || action === "heavy" || action === "attack" ? 24 : 0; c.fillRect(15, -53, 12 + reach, 9); c.fillRect(-26, -51, 12, 8); }
    if (action === "ko") { c.rotate(-1.2); c.fillStyle = "#ffcf45"; c.fillRect(-30, -85, 60, 6); }
    c.restore();
    c.fillStyle = player ? "#d0fa54" : "#f8e9ca"; c.font = "bold 10px monospace"; c.textAlign = "center"; c.fillText(player ? "EMPLOYEE" : "THE BOSS", x, ground + 18);
  }
}
