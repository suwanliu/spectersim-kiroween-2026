#!/usr/bin/env node
/**
 * scripts/record-demo.mjs
 * 
 * Records a ~75s 1280×720 MP4 demo video for SpecterSim (Kiroween 2026).
 * Showcases both Crypt Colony and Phantom Tycoon powered by @spectersim/sim-core.
 * 
 * Requirements:
 * - Node 22+
 * - playwright-core installed
 * - dist/ built (unified portal + both apps)
 * - ffmpeg installed
 */

import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';
import { existsSync, readdirSync } from 'node:fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const DIST = join(ROOT, 'dist');
const DEMO_DIR = join(ROOT, 'demo');
const RAW_DIR = join(DEMO_DIR, 'raw');

// ────────────────────────────────────────────────────────────────────────────
// Utilities
// ────────────────────────────────────────────────────────────────────────────

function findChromiumPath() {
  const playwrightCache = join(process.env.HOME || '/home/ubuntu', '.cache/ms-playwright');
  
  if (existsSync(playwrightCache)) {
    const entries = readdirSync(playwrightCache);
    
    // Try chromium-* first
    for (const entry of entries) {
      if (entry.startsWith('chromium-')) {
        const chromePath = join(playwrightCache, entry, 'chrome-linux', 'chrome');
        if (existsSync(chromePath)) {
          return chromePath;
        }
      }
    }
    
    // Try chromium_headless_shell-*
    for (const entry of entries) {
      if (entry.startsWith('chromium_headless_shell-')) {
        const shellPath = join(playwrightCache, entry, 'chrome-linux', 'headless_shell');
        if (existsSync(shellPath)) {
          return shellPath;
        }
      }
    }
  }
  
  // Fallback to playwright's built-in
  return chromium.executablePath();
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function showCaption(page, title, subtitle) {
  await page.evaluate(({ t, s }) => {
    // Remove existing caption
    const existing = document.getElementById('__demo_caption');
    if (existing) existing.remove();
    
    const banner = document.createElement('div');
    banner.id = '__demo_caption';
    banner.style.cssText = `
      position: fixed;
      bottom: 40px;
      left: 50%;
      transform: translateX(-50%);
      background: rgba(15, 20, 32, 0.92);
      backdrop-filter: blur(12px);
      border: 1px solid rgba(245, 166, 35, 0.25);
      border-radius: 8px;
      padding: 16px 32px;
      z-index: 9999;
      pointer-events: none;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.6);
      text-align: center;
      animation: fadeIn 0.4s ease-out;
    `;
    
    const titleEl = document.createElement('div');
    titleEl.textContent = t;
    titleEl.style.cssText = `
      font-family: Georgia, "Palatino Linotype", serif;
      font-size: 20px;
      font-weight: 600;
      color: #f5a623;
      letter-spacing: 0.5px;
      margin-bottom: 6px;
    `;
    
    const subtitleEl = document.createElement('div');
    subtitleEl.textContent = s;
    subtitleEl.style.cssText = `
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      font-size: 13px;
      color: rgba(255, 255, 255, 0.75);
      letter-spacing: 0.3px;
    `;
    
    banner.appendChild(titleEl);
    banner.appendChild(subtitleEl);
    document.body.appendChild(banner);
    
    // Add fadeIn keyframes
    if (!document.getElementById('__demo_styles')) {
      const style = document.createElement('style');
      style.id = '__demo_styles';
      style.textContent = `
        @keyframes fadeIn {
          from { opacity: 0; transform: translateX(-50%) translateY(10px); }
          to { opacity: 1; transform: translateX(-50%) translateY(0); }
        }
      `;
      document.head.appendChild(style);
    }
  }, { t: title, s: subtitle });
}

async function clearCaption(page) {
  await page.evaluate(() => {
    const caption = document.getElementById('__demo_caption');
    if (caption) caption.remove();
  });
}

function startServer(port) {
  const mimeTypes = {
    '.html': 'text/html',
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.woff2': 'font/woff2',
  };

  return new Promise((resolve) => {
    const server = createServer(async (req, res) => {
      // Strip query string
      let filePath = req.url.split('?')[0];
      
      // Index fallback
      if (filePath === '/' || filePath === '') {
        filePath = '/index.html';
      } else if (!filePath.includes('.')) {
        filePath = filePath + '/index.html';
      }
      
      const fullPath = join(DIST, filePath);
      
      try {
        const content = await readFile(fullPath);
        const ext = filePath.substring(filePath.lastIndexOf('.'));
        const contentType = mimeTypes[ext] || 'application/octet-stream';
        
        res.writeHead(200, { 'Content-Type': contentType });
        res.end(content);
      } catch (err) {
        res.writeHead(404);
        res.end('Not Found');
      }
    });

    server.listen(port, '127.0.0.1', () => {
      console.log(`✓ Server listening on http://127.0.0.1:${port}`);
      resolve(server);
    });
  });
}

// ────────────────────────────────────────────────────────────────────────────
// Main Recording Flow
// ────────────────────────────────────────────────────────────────────────────

async function recordDemo() {
  console.log('🎬 SpecterSim Demo Video Recorder\n');
  
  // Prepare directories
  await mkdir(RAW_DIR, { recursive: true });
  
  // Start server on random free port
  const port = 3000 + Math.floor(Math.random() * 1000);
  const server = await startServer(port);
  const baseUrl = `http://127.0.0.1:${port}`;
  
  // Find Chromium
  const executablePath = findChromiumPath();
  console.log(`✓ Chromium executable: ${executablePath}`);
  
  // Launch browser with video recording
  console.log('✓ Launching browser with video recording...');
  const browser = await chromium.launch({
    headless: true,
    executablePath,
  });
  
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    recordVideo: {
      dir: RAW_DIR,
      size: { width: 1280, height: 720 },
    },
  });
  
  const page = await context.newPage();
  
  try {
    // ────────────────────────────────────────────────────────────────────────
    // Chapter 1: Portal & Architecture (0–9s)
    // ────────────────────────────────────────────────────────────────────────
    console.log('\n📍 Chapter 1: Portal & Architecture');
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await sleep(500);
    
    await showCaption(
      page,
      'SpecterSim · Kiroween 2026 Skeleton Crew',
      'One zero-dependency @spectersim/sim-core kernel powering two distinct gothic games (64/64 PBT green)'
    );
    
    await sleep(3000);
    
    // Scroll down to show both game cards
    await page.evaluate(() => window.scrollTo({ top: 400, behavior: 'smooth' }));
    await sleep(2500);
    
    // Scroll back up
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
    await sleep(2000);
    
    await clearCaption(page);
    await sleep(1000);
    
    // ────────────────────────────────────────────────────────────────────────
    // Chapter 2: App 1 — Crypt Colony (9–36s)
    // ────────────────────────────────────────────────────────────────────────
    console.log('\n📍 Chapter 2: Crypt Colony');
    await page.goto(`${baseUrl}/crypt-colony/?demo=1`, { waitUntil: 'networkidle' });
    
    // Wait for capture hook to be ready
    await page.waitForFunction(() => window.__SPECTER_CAPTURE__?.ready);
    await page.evaluate(() => window.__SPECTER_CAPTURE__.ready);
    await sleep(500);
    
    await showCaption(
      page,
      'App 1: Crypt Colony — Top-Down Gothic Colony Survival',
      'Built on @spectersim/sim-core: A* pathfinding, 6 buildings, 5 named colonists, 4 seasons'
    );
    
    // Unpause and set speed 2x - click the 2× button
    await page.click('button:has-text("2×")').catch(() => {
      // Fallback: try to find speed button via aria-label or just press Space
      return page.keyboard.press('Space');
    });
    
    await sleep(6000); // Watch colonists walk
    
    await clearCaption(page);
    await sleep(500);
    
    // Build scene
    await page.evaluate(() => window.__SPECTER_CAPTURE__.setScene('build'));
    await sleep(500);
    
    await showCaption(
      page,
      'Interactive Build Menu · Hotkeys 1–6 · Live Ghost Placement',
      ''
    );
    await sleep(5000);
    
    await clearCaption(page);
    await sleep(500);
    
    // Night scene
    await page.evaluate(() => window.__SPECTER_CAPTURE__.setScene('night'));
    await sleep(500);
    
    await showCaption(
      page,
      'Blood Moon Night Lighting · Radial Torchlight Cutouts & Hearth Warmth',
      ''
    );
    await sleep(5000);
    
    await clearCaption(page);
    await sleep(500);
    
    // Inspector scene
    await page.evaluate(() => window.__SPECTER_CAPTURE__.setScene('inspector'));
    await sleep(500);
    
    await showCaption(
      page,
      'Live Colonist Inspector · Mara (Woodcutter) · Zero HUD Overlap',
      ''
    );
    await sleep(5000);
    
    await clearCaption(page);
    await sleep(500);
    
    // ────────────────────────────────────────────────────────────────────────
    // Chapter 3: App 2 — Phantom Tycoon (36–66s)
    // ────────────────────────────────────────────────────────────────────────
    console.log('\n📍 Chapter 3: Phantom Tycoon');
    await page.goto(`${baseUrl}/phantom-tycoon/?demo=1&scene=title`, { waitUntil: 'networkidle' });
    
    await page.waitForFunction(() => window.__SPECTER_CAPTURE__?.ready);
    await page.evaluate(() => window.__SPECTER_CAPTURE__.ready);
    await sleep(500);
    
    await showCaption(
      page,
      'App 2: Phantom Tycoon — Haunted Victorian Manor Tycoon',
      'Same @spectersim/sim-core kernel, completely different genre & visual identity'
    );
    await sleep(5000);
    
    await clearCaption(page);
    await sleep(500);
    
    // Click Quick Demo Showcase or navigate to grounds
    await page.click('button:has-text("Quick Demo Showcase")').catch(async () => {
      await page.evaluate(() => window.__SPECTER_CAPTURE__.setScene('grounds'));
    });
    await sleep(500);
    
    // Set speed 2×
    await page.click('button:has-text("2×")').catch(() => {
      return page.keyboard.press('Space');
    });
    
    await showCaption(
      page,
      '8 Gilded Build Plots · 4 Attractions · Named Staff & VIP Guests',
      ''
    );
    await sleep(7000); // Watch guests walk
    
    await clearCaption(page);
    await sleep(500);
    
    // Roster scene
    await page.evaluate(() => window.__SPECTER_CAPTURE__.setScene('roster'));
    await sleep(500);
    
    await showCaption(
      page,
      'Customer & Staff Roster · Live Stamina, Wages & Inspector',
      ''
    );
    await sleep(6000);
    
    await clearCaption(page);
    await sleep(500);
    
    // P&L scene
    await page.evaluate(() => window.__SPECTER_CAPTURE__.setScene('pnl'));
    await sleep(500);
    
    await showCaption(
      page,
      'Daily Profit & Loss Statement · Verified by sim-core Ledger P5 Invariant',
      ''
    );
    await sleep(7000);
    
    await clearCaption(page);
    await sleep(500);
    
    // ────────────────────────────────────────────────────────────────────────
    // Chapter 4: Back to Portal Outro (66–74s)
    // ────────────────────────────────────────────────────────────────────────
    console.log('\n📍 Chapter 4: Outro');
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await sleep(500);
    
    await showCaption(
      page,
      'Built with Kiro · Specs, Steering, Custom Agents & Hooks',
      '100% Offline · MIT Licensed · github.com/suwanliu/spectersim-kiroween-2026'
    );
    await sleep(6000);
    
    await clearCaption(page);
    await sleep(1000);
    
  } finally {
    console.log('\n✓ Recording complete, closing browser...');
    await context.close();
    await browser.close();
    server.close();
  }
  
  // ────────────────────────────────────────────────────────────────────────
  // Transcode with ffmpeg + procedural audio
  // ────────────────────────────────────────────────────────────────────────
  console.log('\n🎞️  Transcoding to MP4 with procedural audio...');
  
  // Find the recorded .webm file
  const files = readdirSync(RAW_DIR);
  const webmFile = files.find(f => f.endsWith('.webm'));
  
  if (!webmFile) {
    throw new Error('No .webm file found in demo/raw/');
  }
  
  const inputWebm = join(RAW_DIR, webmFile);
  const outputMp4 = join(DEMO_DIR, 'spectersim-demo.mp4');
  
  // Procedural gothic ambient audio:
  // Two sine waves (110 Hz and 164.81 Hz ~E3) mixed, lowpass filtered, faded
  const audioFilter = [
    'sine=frequency=110:sample_rate=44100',
    'sine=frequency=164.81:sample_rate=44100',
    '[0:a][1:a]amix=inputs=2:duration=shortest:weights=1 1[mixed]',
    '[mixed]lowpass=f=400,volume=0.04,afade=t=in:st=0:d=2,afade=t=out:st=73:d=2[audio]'
  ].join(';');
  
  const ffmpegArgs = [
    '-f', 'lavfi', '-i', 'sine=frequency=110:sample_rate=44100',
    '-f', 'lavfi', '-i', 'sine=frequency=164.81:sample_rate=44100',
    '-i', inputWebm,
    '-filter_complex', `${audioFilter};[2:a]anull[original]`,
    '-map', '2:v',
    '-map', '[audio]',
    '-c:v', 'libx264',
    '-pix_fmt', 'yuv420p',
    '-crf', '20',
    '-preset', 'medium',
    '-r', '30',
    '-shortest',
    '-y',
    outputMp4
  ];
  
  try {
    execFileSync('ffmpeg', ffmpegArgs, { stdio: 'inherit' });
    console.log(`\n✅ Demo video created: ${outputMp4}`);
    
    // Get file size and duration
    const stats = await import('node:fs/promises').then(m => m.stat(outputMp4));
    const sizeMB = (stats.size / 1024 / 1024).toFixed(2);
    
    const durationOutput = execFileSync('ffprobe', [
      '-v', 'error',
      '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1',
      outputMp4
    ], { encoding: 'utf8' });
    
    const duration = parseFloat(durationOutput.trim()).toFixed(1);
    
    console.log(`   Size: ${sizeMB} MB`);
    console.log(`   Duration: ${duration}s`);
    console.log('\n🎉 Done!');
    
  } catch (err) {
    console.error('❌ ffmpeg transcode failed:', err.message);
    process.exit(1);
  }
}

// ────────────────────────────────────────────────────────────────────────────
// Entry point
// ────────────────────────────────────────────────────────────────────────────

recordDemo().catch(err => {
  console.error('❌ Fatal error:', err);
  process.exit(1);
});
