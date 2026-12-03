#!/usr/bin/env node
/**
 * Build Portal for SpecterSim (Kiroween 2026 — Skeleton Crew)
 * Generates a 100% self-contained GitHub Pages landing portal.
 */

import { cpSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const DIST = 'dist';
const SCREENSHOTS = 'screenshots';

console.log('🎃 Building SpecterSim Portal...\n');

// 1. Ensure dist/ exists
mkdirSync(DIST, { recursive: true });

// 2. Copy app distributions
const apps = ['crypt-colony', 'phantom-tycoon'];
for (const app of apps) {
  const src = join('apps', app, 'dist');
  const dest = join(DIST, app);
  
  if (!existsSync(src)) {
    console.error(`❌ Missing ${src} — run 'npm run build' first`);
    process.exit(1);
  }
  
  cpSync(src, dest, { recursive: true, force: true });
  console.log(`✓ Copied ${app}`);
}

// 3. Copy screenshots
if (existsSync(SCREENSHOTS)) {
  cpSync(SCREENSHOTS, join(DIST, SCREENSHOTS), { recursive: true, force: true });
  console.log(`✓ Copied screenshots`);
} else {
  console.warn(`⚠ No screenshots/ folder — preview images will be missing`);
}

// 4. Generate portal index.html
const portalHTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="description" content="SpecterSim — Two gothic games powered by one lean TypeScript simulation kernel. 100% offline, PBT-verified.">
  <title>SpecterSim · Kiroween 2026</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background: #0a0d14;
      color: #e8e8e8;
      line-height: 1.6;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
    }
    
    .container {
      max-width: 1280px;
      margin: 0 auto;
      padding: 0 2rem;
      width: 100%;
    }
    
    /* Header */
    header {
      padding: 3rem 0 2rem;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }
    
    .title {
      font-family: Georgia, "Palatino Linotype", serif;
      font-size: 3rem;
      font-weight: 400;
      letter-spacing: 0.15em;
      text-align: center;
      margin-bottom: 0.5rem;
      background: linear-gradient(135deg, #f5a623, #38f2d8);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      background-clip: text;
    }
    
    .subtitle {
      text-align: center;
      font-size: 1rem;
      color: rgba(255, 255, 255, 0.7);
      max-width: 800px;
      margin: 0 auto 1rem;
    }
    
    .badge {
      display: inline-block;
      padding: 0.25rem 0.75rem;
      background: rgba(15, 20, 32, 0.85);
      border: 1px solid rgba(245, 166, 35, 0.3);
      border-radius: 999px;
      font-family: "Courier New", monospace;
      font-size: 0.75rem;
      font-variant-numeric: tabular-nums;
      letter-spacing: 0.05em;
      margin: 0 0.25rem;
    }
    
    .badge-row {
      text-align: center;
      margin-top: 1rem;
    }
    
    /* Games Grid */
    .games {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(500px, 1fr));
      gap: 2rem;
      padding: 3rem 0;
    }
    
    .game-card {
      background: rgba(15, 20, 32, 0.85);
      backdrop-filter: blur(12px);
      border: 1px solid rgba(245, 166, 35, 0.15);
      border-radius: 8px;
      overflow: hidden;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
      transition: transform 0.2s, border-color 0.2s;
    }
    
    .game-card:hover {
      transform: translateY(-4px);
      border-color: rgba(245, 166, 35, 0.4);
    }
    
    .game-preview {
      width: 100%;
      aspect-ratio: 16 / 9;
      background: #0a0d14;
      object-fit: cover;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }
    
    .game-preview-placeholder {
      width: 100%;
      aspect-ratio: 16 / 9;
      background: #0a0d14;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: Georgia, serif;
      font-size: 1.5rem;
      color: rgba(255, 255, 255, 0.3);
    }
    
    .game-body {
      padding: 1.5rem;
    }
    
    .game-title {
      font-family: Georgia, "Palatino Linotype", serif;
      font-size: 1.75rem;
      margin-bottom: 0.5rem;
      letter-spacing: 0.05em;
    }
    
    .game-title.colony { color: #38f2d8; }
    .game-title.tycoon { color: #fbbf24; }
    
    .game-tags {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin: 1rem 0;
    }
    
    .tag {
      padding: 0.25rem 0.625rem;
      background: rgba(24, 32, 51, 0.9);
      border: 1px solid rgba(245, 166, 35, 0.4);
      border-radius: 4px;
      font-size: 0.75rem;
      font-family: "Courier New", monospace;
      font-variant-numeric: tabular-nums;
    }
    
    .game-actions {
      display: flex;
      gap: 1rem;
      margin-top: 1.5rem;
    }
    
    .btn {
      flex: 1;
      padding: 0.75rem 1.5rem;
      text-align: center;
      text-decoration: none;
      border-radius: 4px;
      font-weight: 500;
      transition: all 0.2s;
      border: 1px solid;
    }
    
    .btn-primary {
      background: rgba(245, 166, 35, 0.15);
      border-color: rgba(245, 166, 35, 0.6);
      color: #f5a623;
    }
    
    .btn-primary:hover {
      background: rgba(245, 166, 35, 0.25);
      border-color: #f5a623;
    }
    
    .btn-secondary {
      background: transparent;
      border-color: rgba(255, 255, 255, 0.2);
      color: rgba(255, 255, 255, 0.7);
    }
    
    .btn-secondary:hover {
      border-color: rgba(255, 255, 255, 0.4);
      color: #fff;
    }
    
    /* Architecture Section */
    .architecture {
      padding: 3rem 0;
      border-top: 1px solid rgba(255, 255, 255, 0.1);
    }
    
    .section-title {
      font-family: Georgia, "Palatino Linotype", serif;
      font-size: 1.5rem;
      text-align: center;
      margin-bottom: 2rem;
      letter-spacing: 0.1em;
    }
    
    .arch-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 1rem;
      margin-bottom: 2rem;
    }
    
    .arch-module {
      padding: 1rem;
      background: rgba(15, 20, 32, 0.6);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 4px;
      text-align: center;
      font-family: "Courier New", monospace;
      font-size: 0.875rem;
      color: rgba(255, 255, 255, 0.8);
    }
    
    .kiro-badge {
      text-align: center;
      padding: 2rem 0;
      background: rgba(15, 20, 32, 0.4);
      border-radius: 8px;
      margin-top: 2rem;
    }
    
    .kiro-badge h3 {
      font-family: Georgia, serif;
      font-size: 1.25rem;
      margin-bottom: 1rem;
      color: #38f2d8;
    }
    
    .kiro-features {
      display: flex;
      justify-content: center;
      gap: 2rem;
      flex-wrap: wrap;
      font-family: "Courier New", monospace;
      font-size: 0.875rem;
      color: rgba(255, 255, 255, 0.7);
    }
    
    /* Footer */
    footer {
      margin-top: auto;
      padding: 2rem 0;
      border-top: 1px solid rgba(255, 255, 255, 0.1);
      text-align: center;
      color: rgba(255, 255, 255, 0.5);
      font-size: 0.875rem;
    }
    
    footer a {
      color: #38f2d8;
      text-decoration: none;
    }
    
    footer a:hover {
      text-decoration: underline;
    }
  </style>
</head>
<body>
  <header>
    <div class="container">
      <h1 class="title">SPECTERSIM</h1>
      <p class="subtitle">
        Kiroween 2026 — <strong>Skeleton Crew</strong>
        <br>
        One lean, zero-dependency TypeScript simulation kernel (<code>@spectersim/sim-core</code>) 
        powering two distinct gothic games — 100% offline, 64/64 Vitest + fast-check PBT verified.
      </p>
      <div class="badge-row">
        <span class="badge">🎮 100% Client-Side</span>
        <span class="badge">🔒 Zero Network Requests</span>
        <span class="badge">✅ 64/64 Tests Pass</span>
        <span class="badge">🎲 Deterministic PRNG</span>
      </div>
    </div>
  </header>

  <main class="container">
    <section class="games">
      <!-- Crypt Colony -->
      <article class="game-card">
        <img 
          src="./screenshots/crypt-colony-map.png" 
          alt="Crypt Colony gameplay" 
          class="game-preview"
          onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';"
        >
        <div class="game-preview-placeholder" style="display:none;">🏚️ Crypt Colony</div>
        <div class="game-body">
          <h2 class="game-title colony">Crypt Colony</h2>
          <div class="game-tags">
            <span class="tag">Colony Survival</span>
            <span class="tag">6 Buildings</span>
            <span class="tag">5 Named Colonists</span>
            <span class="tag">4 Seasons</span>
          </div>
          <p style="color: rgba(255,255,255,0.7); font-size: 0.875rem;">
            Guide spectral colonists through Autumn, Blood Moon, Frost, and Thaw. 
            Manage timber, warmth, ectoplasm, and rations. Keep hearths lit or face the cold.
          </p>
          <div class="game-actions">
            <a href="./crypt-colony/" class="btn btn-primary">Play Crypt Colony →</a>
            <a href="./crypt-colony/?demo=1" class="btn btn-secondary">Demo Showcase</a>
          </div>
        </div>
      </article>

      <!-- Phantom Tycoon -->
      <article class="game-card">
        <img 
          src="./screenshots/phantom-tycoon-grounds.png" 
          alt="Phantom Tycoon gameplay" 
          class="game-preview"
          onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';"
        >
        <div class="game-preview-placeholder" style="display:none;">👻 Phantom Tycoon</div>
        <div class="game-body">
          <h2 class="game-title tycoon">Phantom Tycoon</h2>
          <div class="game-tags">
            <span class="tag">Haunted Manor Tycoon</span>
            <span class="tag">8 Build Plots</span>
            <span class="tag">VIP Guests</span>
            <span class="tag">Daily P&L</span>
          </div>
          <p style="color: rgba(255,255,255,0.7); font-size: 0.875rem;">
            Build a profitable haunted attraction empire. Manage staff stamina, guest satisfaction, 
            and attraction upkeep. Watch your daily profit & loss sparkline grow.
          </p>
          <div class="game-actions">
            <a href="./phantom-tycoon/" class="btn btn-primary">Play Phantom Tycoon →</a>
            <a href="./phantom-tycoon/?demo=1" class="btn btn-secondary">Demo Showcase</a>
          </div>
        </div>
      </article>
    </section>

    <!-- Architecture -->
    <section class="architecture">
      <h2 class="section-title">@spectersim/sim-core Architecture</h2>
      <div class="arch-grid">
        <div class="arch-module">🎲 Mulberry32 PRNG</div>
        <div class="arch-module">🗺️ 2D Grid + Placement</div>
        <div class="arch-module">🧭 Deterministic A*</div>
        <div class="arch-module">💰 Non-Negative Ledger</div>
        <div class="arch-module">🤖 Entity FSM</div>
        <div class="arch-module">📡 Event Bus</div>
        <div class="arch-module">⏱️ 10 Hz Tick Loop</div>
        <div class="arch-module">💾 JSON Save/Load</div>
      </div>
      
      <div class="kiro-badge">
        <h3>Built with Kiro Spec-Driven Development</h3>
        <div class="kiro-features">
          <span>📋 .kiro/specs/</span>
          <span>🎯 .kiro/steering/</span>
          <span>🤖 .kiro/agents/</span>
          <span>🔗 .kiro/hooks/</span>
        </div>
      </div>
    </section>
  </main>

  <footer>
    <div class="container">
      <p>
        MIT License · 
        <a href="https://github.com/suwanliu/spectersim-kiroween-2026" target="_blank">GitHub</a> · 
        Kiroween 2026 Submission
      </p>
    </div>
  </footer>
</body>
</html>
`;

writeFileSync(join(DIST, 'index.html'), portalHTML, 'utf8');
console.log(`✓ Generated portal index.html`);

console.log('\n✨ Portal build complete!');
console.log(`   ${DIST}/index.html`);
console.log(`   ${DIST}/crypt-colony/`);
console.log(`   ${DIST}/phantom-tycoon/`);
console.log(`   ${DIST}/screenshots/\n`);
