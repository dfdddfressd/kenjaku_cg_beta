// ============================================================
//  game.js — Culling Game Core Logic
// ============================================================

import { savePlayer, addPoints, getTopPlayers, firebaseReady } from "./firebase.js";

// ─── AVATARS ─────────────────────────────────────────────────
const AVATARS = ["👺", "💀", "🔮", "⚡", "🌀", "👁️", "🩸", "🗡️", "🔥", "🌑", "🐉", "✨"];

// ─── ENEMY DEFINITIONS ───────────────────────────────────────
const ENEMIES = [
  {
    id: "curse_weak",
    name: "WEAK CURSE",
    tier: 1,
    points: 1,
    hp: 3,
    sprite: "👾",
    size: 80,
    color: "#6b3a8c"
  },
  {
    id: "curse_mid",
    name: "SPECIAL GRADE",
    tier: 2,
    points: 5,
    hp: 10,
    sprite: "👹",
    size: 110,
    color: "#c8385a"
  },
  {
    id: "curse_boss",
    name: "CURSED SPIRIT",
    tier: 3,
    points: 10,
    hp: 20,
    sprite: "🐲",
    size: 150,
    color: "#f0c040"
  }
];

// Spawn weights: tier1=60%, tier2=30%, tier3=10%
const SPAWN_WEIGHTS = [60, 30, 10];

// ─── UPGRADES ────────────────────────────────────────────────
// auto: points per second passively earned
// bonus: flat points bonus per click
const UPGRADES = [
  {
    id: "divergent_fist",
    name: "DIVERGENT FIST",
    source: "Itadori Yuji",
    desc: "Cursed energy unleashed on impact. +2 pts per click.",
    icon: "👊",
    cost: 30,
    effect: { bonus: 2 },
    requires: 0
  },
  {
    id: "black_flash",
    name: "BLACK FLASH",
    source: "Itadori Yuji",
    desc: "Spatial distortion within 0.000001s of impact. Auto +2 pts/sec.",
    icon: "⚡",
    cost: 80,
    effect: { auto: 2 },
    requires: 20
  },
  {
    id: "blue_technique",
    name: "BLUE",
    source: "Gojo Satoru",
    desc: "Lemniscate of Infinity — negative space attraction. +5 pts/click.",
    icon: "🔵",
    cost: 200,
    effect: { bonus: 5 },
    requires: 100
  },
  {
    id: "hollow_purple",
    name: "HOLLOW PURPLE",
    source: "Gojo Satoru",
    desc: "Imaginary mass obliterates all. Auto +8 pts/sec.",
    icon: "🟣",
    cost: 500,
    effect: { auto: 8 },
    requires: 300
  },
  {
    id: "blood_manipulation",
    name: "BLOOD MANIPULATION",
    source: "Choso",
    desc: "Piercing Blood — high-velocity projectile. +10 pts/click.",
    icon: "🩸",
    cost: 1000,
    effect: { bonus: 10 },
    requires: 600
  },
  {
    id: "ten_shadows",
    name: "TEN SHADOWS",
    source: "Megumi Fushiguro",
    desc: "Shikigami summoned: Divine Dogs. Auto +15 pts/sec.",
    icon: "🐕",
    cost: 2000,
    effect: { auto: 15 },
    requires: 1200
  },
  {
    id: "straw_doll",
    name: "STRAW DOLL TECH",
    source: "Nobara Kugisaki",
    desc: "Resonance — shared pain through the nail. +20 pts/click.",
    icon: "🔨",
    cost: 3500,
    effect: { bonus: 20 },
    requires: 2000
  },
  {
    id: "reverse_cursed",
    name: "REVERSE CURSED",
    source: "Geto Suguru",
    desc: "Positive energy from negative × negative. Auto +30 pts/sec.",
    icon: "✨",
    cost: 6000,
    effect: { auto: 30 },
    requires: 4000
  },
  {
    id: "domain_expansion",
    name: "DOMAIN EXPANSION",
    source: "All Sorcerers",
    desc: "Infinite strikes — sure-hit guaranteed. +50 pts/click + auto +20.",
    icon: "🌀",
    cost: 12000,
    effect: { bonus: 50, auto: 20 },
    requires: 8000
  }
];

// ─── STATE ───────────────────────────────────────────────────
const state = {
  username: "",
  avatar: AVATARS[0],
  points: 0,
  totalEarned: 0,
  killed: 0,
  bonusPerClick: 1,  // starts at 1
  autoPerSec: 0,
  combo: 0,
  bestCombo: 0,
  ownedUpgrades: new Set(),
  currentEnemy: null,
  enemyHp: 0,
  enemyMaxHp: 0,
  comboTimer: null,
  autoInterval: null,
  syncTimer: null,
  lastSyncPoints: 0
};

// ─── DOM REFS ────────────────────────────────────────────────
const loginScreen   = document.getElementById("login-screen");
const gameWrapper   = document.getElementById("game-wrapper");
const avatarGrid    = document.getElementById("avatar-grid");
const usernameInput = document.getElementById("username-input");
const startBtn      = document.getElementById("start-btn");
const loginError    = document.getElementById("login-error");

const hudPoints     = document.getElementById("hud-points");
const hudAuto       = document.getElementById("hud-auto");
const hudAvatar     = document.getElementById("hud-avatar");
const hudUsername   = document.getElementById("hud-username");

const enemyContainer = document.getElementById("enemy-container");
const comboDisplay   = document.getElementById("combo-display");
const statKilled     = document.getElementById("stat-killed");
const statTotal      = document.getElementById("stat-total");
const statCombo      = document.getElementById("stat-combo");
const activeTechs    = document.getElementById("active-techniques");
const upgradesGrid   = document.getElementById("upgrades-grid");
const lbRows         = document.getElementById("lb-rows");
const myRankNum      = document.getElementById("my-rank-num");
const myRankAvatar   = document.getElementById("my-rank-avatar");
const myRankName     = document.getElementById("my-rank-name");
const myRankPts      = document.getElementById("my-rank-pts");
const queuePreview   = document.getElementById("enemy-queue-preview");

// ─── INIT ────────────────────────────────────────────────────
function init() {
  buildAvatarGrid();
  buildUpgradesGrid();

  startBtn.addEventListener("click", startGame);
  document.querySelectorAll(".nav-btn").forEach(btn => {
    btn.addEventListener("click", () => switchScreen(btn.dataset.screen));
  });
  document.getElementById("lb-refresh").addEventListener("click", loadLeaderboard);
}

// ─── AVATAR GRID ─────────────────────────────────────────────
function buildAvatarGrid() {
  AVATARS.forEach((av, i) => {
    const el = document.createElement("div");
    el.className = "avatar-option" + (i === 0 ? " selected" : "");
    el.textContent = av;
    el.addEventListener("click", () => {
      document.querySelectorAll(".avatar-option").forEach(a => a.classList.remove("selected"));
      el.classList.add("selected");
      state.avatar = av;
    });
    avatarGrid.appendChild(el);
  });
}

// ─── START GAME ──────────────────────────────────────────────
async function startGame() {
  const name = usernameInput.value.trim().toUpperCase();
  if (!name) { loginError.textContent = "ENTER A USERNAME!"; return; }
  if (name.length < 2) { loginError.textContent = "NAME TOO SHORT (MIN 2)"; return; }
  if (!/^[A-Z0-9_]+$/.test(name)) { loginError.textContent = "LETTERS, NUMBERS, UNDERSCORE ONLY"; return; }

  state.username = name;
  hudUsername.textContent = name;
  hudAvatar.textContent = state.avatar;
  myRankAvatar.textContent = state.avatar;
  myRankName.textContent = name;

  loginScreen.classList.remove("active");
  loginScreen.classList.add("hidden");
  gameWrapper.classList.remove("hidden");

  spawnEnemy();
  startAutoPoints();
  startSyncLoop();
}

// ─── SCREEN SWITCHING ─────────────────────────────────────────
function switchScreen(name) {
  document.querySelectorAll(".main-screen").forEach(s => s.classList.remove("active"));
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
  document.getElementById("screen-" + name).classList.add("active");
  document.querySelector(`.nav-btn[data-screen="${name}"]`).classList.add("active");
  if (name === "leaderboard") loadLeaderboard();
}

// ─── ENEMY SYSTEM ────────────────────────────────────────────
function weightedRandom() {
  const total = SPAWN_WEIGHTS.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < SPAWN_WEIGHTS.length; i++) {
    r -= SPAWN_WEIGHTS[i];
    if (r <= 0) return ENEMIES[i];
  }
  return ENEMIES[0];
}

function nextEnemyForPreview() {
  const e = weightedRandom();
  queuePreview.textContent = `${e.sprite} ${e.name} [${e.points}PTS]`;
}

function spawnEnemy() {
  enemyContainer.innerHTML = "";
  const def = weightedRandom();
  state.currentEnemy = def;
  state.enemyMaxHp = def.hp;
  state.enemyHp = def.hp;

  const wrapper = document.createElement("div");
  wrapper.className = "enemy";
  wrapper.innerHTML = `
    <div class="enemy-sprite" style="font-size:${def.size}px; line-height:1;">${def.sprite}</div>
    <div class="enemy-hp-bar">
      <div class="enemy-hp-fill" id="enemy-hp-fill" style="width:100%"></div>
    </div>
    <div class="enemy-label">${def.name}</div>
    <div class="enemy-pts">+${def.points} PTS</div>
  `;

  wrapper.addEventListener("click", handleEnemyClick);
  enemyContainer.appendChild(wrapper);
  nextEnemyForPreview();
}

function handleEnemyClick(e) {
  if (!state.currentEnemy) return;

  const damage = 1;
  state.enemyHp -= damage;

  // Shake
  const wrapper = e.currentTarget;
  wrapper.classList.remove("enemy-hit");
  void wrapper.offsetWidth;
  wrapper.classList.add("enemy-hit");

  // HP bar
  const fill = document.getElementById("enemy-hp-fill");
  if (fill) fill.style.width = Math.max(0, (state.enemyHp / state.enemyMaxHp) * 100) + "%";

  // Spawn score popup at click position
  spawnPopup(e.clientX, e.clientY, state.bonusPerClick);

  if (state.enemyHp <= 0) {
    killEnemy(wrapper);
  }
}

function killEnemy(wrapper) {
  const def = state.currentEnemy;
  const earned = def.points * state.bonusPerClick;

  state.points += earned;
  state.totalEarned += earned;
  state.killed += 1;
  state.combo += 1;
  if (state.combo > state.bestCombo) state.bestCombo = state.combo;

  // Combo display
  if (state.combo > 1) {
    comboDisplay.textContent = `${state.combo}× COMBO!`;
    comboDisplay.classList.remove("hidden");
  }
  if (state.comboTimer) clearTimeout(state.comboTimer);
  state.comboTimer = setTimeout(() => {
    state.combo = 0;
    comboDisplay.classList.add("hidden");
  }, 2500);

  updateHUD();
  updateStats();

  wrapper.classList.add("enemy-die");
  state.currentEnemy = null;

  setTimeout(spawnEnemy, 500);
}

// ─── SCORE POPUP ─────────────────────────────────────────────
function spawnPopup(x, y, pts) {
  const el = document.createElement("div");
  el.className = "score-popup";
  el.textContent = "+" + pts;
  el.style.left = (x - 20) + "px";
  el.style.top  = (y - 20) + "px";
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 900);
}

// ─── AUTO POINTS ─────────────────────────────────────────────
function startAutoPoints() {
  if (state.autoInterval) clearInterval(state.autoInterval);
  state.autoInterval = setInterval(() => {
    if (state.autoPerSec <= 0) return;
    state.points += state.autoPerSec;
    state.totalEarned += state.autoPerSec;
    updateHUD();
    updateStats();
  }, 1000);
}

// ─── FIREBASE SYNC ───────────────────────────────────────────
function startSyncLoop() {
  // Sync every 10 seconds if points changed
  state.syncTimer = setInterval(async () => {
    if (state.totalEarned > state.lastSyncPoints) {
      state.lastSyncPoints = state.totalEarned;
      await savePlayer(state.username, state.avatar, state.totalEarned);
    }
  }, 10000);
  // Also sync on page unload
  window.addEventListener("beforeunload", () => {
    savePlayer(state.username, state.avatar, state.totalEarned);
  });
}

// ─── UPGRADES ────────────────────────────────────────────────
function buildUpgradesGrid() {
  upgradesGrid.innerHTML = "";
  UPGRADES.forEach(upg => {
    const card = document.createElement("div");
    card.className = "upgrade-card" + (state.ownedUpgrades.has(upg.id) ? " owned" : "");
    card.id = "upg-" + upg.id;

    const canAfford = state.points >= upg.cost;
    const owned     = state.ownedUpgrades.has(upg.id);
    const unlocked  = state.totalEarned >= upg.requires;

    card.innerHTML = `
      <div class="upgrade-icon">${upg.icon}</div>
      <div class="upgrade-name">${upg.name}</div>
      <div class="upgrade-source">${upg.source}</div>
      <div class="upgrade-desc">${upg.desc}</div>
      <div class="upgrade-cost">${owned ? "✓ ACQUIRED" : upg.cost + " PTS REQUIRED"}</div>
      ${owned ? '<div class="upgrade-badge">OWNED</div>' : ""}
      ${!owned ? `<button class="pixel-btn ${canAfford && unlocked ? "btn-green" : "btn-green"} upgrade-btn" data-id="${upg.id}" ${owned || !canAfford || !unlocked ? "disabled" : ""}>
        ${!unlocked ? "LOCKED" : !canAfford ? "NEED " + upg.cost : "BUY"}
      </button>` : ""}
    `;
    upgradesGrid.appendChild(card);
  });

  // Event delegation
  upgradesGrid.addEventListener("click", e => {
    const btn = e.target.closest(".upgrade-btn");
    if (!btn) return;
    buyUpgrade(btn.dataset.id);
  });
}

function buyUpgrade(id) {
  const upg = UPGRADES.find(u => u.id === id);
  if (!upg || state.ownedUpgrades.has(id)) return;
  if (state.points < upg.cost) return;
  if (state.totalEarned < upg.requires) return;

  state.points -= upg.cost;
  state.ownedUpgrades.add(id);

  if (upg.effect.bonus) state.bonusPerClick += upg.effect.bonus;
  if (upg.effect.auto)  {
    state.autoPerSec += upg.effect.auto;
    startAutoPoints();
  }

  updateHUD();
  updateStats();
  buildUpgradesGrid();       // Rebuild to update states
  updateActiveTechniques();
}

function refreshUpgradeButtons() {
  UPGRADES.forEach(upg => {
    const btn = document.querySelector(`.upgrade-btn[data-id="${upg.id}"]`);
    if (!btn) return;
    const owned    = state.ownedUpgrades.has(upg.id);
    const unlocked = state.totalEarned >= upg.requires;
    const afford   = state.points >= upg.cost;
    if (!owned) {
      btn.disabled = !afford || !unlocked;
      btn.textContent = !unlocked ? "LOCKED" : !afford ? "NEED " + upg.cost : "BUY";
    }
  });
}

function updateActiveTechniques() {
  if (state.ownedUpgrades.size === 0) {
    activeTechs.innerHTML = '<div class="technique-empty">None yet — buy upgrades!</div>';
    return;
  }
  activeTechs.innerHTML = "";
  UPGRADES.filter(u => state.ownedUpgrades.has(u.id)).forEach(u => {
    const el = document.createElement("div");
    el.className = "technique-badge";
    el.innerHTML = `<span>${u.icon}</span><span>${u.name}</span>`;
    activeTechs.appendChild(el);
  });
}

// ─── HUD ─────────────────────────────────────────────────────
function updateHUD() {
  hudPoints.textContent = formatNum(state.points);
  hudAuto.textContent   = "+" + state.autoPerSec + "/s";
  refreshUpgradeButtons();
}

function updateStats() {
  statKilled.textContent = state.killed;
  statTotal.textContent  = formatNum(state.totalEarned);
  statCombo.textContent  = state.bestCombo;
  myRankPts.textContent  = formatNum(state.totalEarned) + " pts";
}

function formatNum(n) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000)     return (n / 1_000).toFixed(1) + "K";
  return String(Math.floor(n));
}

// ─── LEADERBOARD ─────────────────────────────────────────────
async function loadLeaderboard() {
  lbRows.innerHTML = '<div class="lb-loading">LOADING...</div>';

  // Push current score first
  if (state.username) {
    await savePlayer(state.username, state.avatar, state.totalEarned);
  }

  const players = await getTopPlayers(20);

  if (!players.length) {
    lbRows.innerHTML = '<div class="lb-loading">NO DATA — FIREBASE NOT CONFIGURED</div>';
    return;
  }

  lbRows.innerHTML = "";
  let myRank = "—";

  players.forEach((p, i) => {
    const rank  = i + 1;
    const isMe  = p.username === state.username;
    if (isMe) myRank = "#" + rank;

    const rankClass = rank <= 3 ? `rank-${rank}` : "";
    const medals    = ["🥇", "🥈", "🥉"];
    const rankIcon  = rank <= 3 ? medals[rank - 1] : rank;

    const row = document.createElement("div");
    row.className = "lb-row" + (isMe ? " lb-row-me" : "");
    row.innerHTML = `
      <div class="lb-rank ${rankClass}">${rankIcon}</div>
      <div class="lb-user">
        <span class="lb-avatar">${p.avatar || "👺"}</span>
        <span class="lb-username">${p.username}</span>
      </div>
      <div class="lb-pts-val">${formatNum(p.points)}</div>
    `;
    lbRows.appendChild(row);
  });

  myRankNum.textContent = myRank;
}

// ─── BOOT ────────────────────────────────────────────────────
init();
