#!/usr/bin/env node
/**
 * Screenshot Capture Script
 * Traces to design.md §8 and design-system.md §4
 * 
 * Uses playwright-core + local Chromium at 1280×720 to capture deterministic
 * screenshots of all 8 required scenes via the __SPECTER_CAPTURE__ API.
 */

import { createServer } from 'node:http';
import { readFile, stat, mkdir } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const ROOT = join(__dirname, '..');
const SCREENSHOTS_DIR = join(ROOT, 'screenshots');

// MIME type map
const MIME_TYPES = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

// ─── Static Server ───────────────────────────────────────────────────────────

function createStaticServer(distPath) {
  return createServer(async (req, res) => {
    try {
      const urlPath = (req.url || '/').split('?')[0];
      let filePath = join(distPath, urlPath === '/' ? 'index.html' : urlPath);
      
      // Security: prevent directory traversal
      if (!filePath.startsWith(distPath)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      
      try {
        const stats = await stat(filePath);
        if (stats.isDirectory()) {
          filePath = join(filePath, 'index.html');
        }
      } catch {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      
      const content = await readFile(filePath);
      const ext = extname(filePath);
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content);
    } catch (err) {
      res.writeHead(500);
      res.end('Internal Server Error');
    }
  });
}

// ─── Capture Scene ───────────────────────────────────────────────────────────

async function captureScene(page, sceneId, outputPath) {
  const externalRequests = [];
  const consoleErrors = [];
  const textClippingWarnings = [];
  
  // Track external requests
  const requestHandler = (request) => {
    const url = request.url();
    const urlObj = new URL(url);
    
    if (urlObj.protocol === 'data:' || urlObj.protocol === 'blob:') {
      return;
    }
    
    if (urlObj.hostname !== '127.0.0.1' && urlObj.hostname !== 'localhost') {
      externalRequests.push(url);
    }
  };
  
  // Track console errors
  const consoleHandler = (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  };
  
  const errorHandler = (err) => {
    consoleErrors.push(err.message);
  };
  
  page.on('request', requestHandler);
  page.on('console', consoleHandler);
  page.on('pageerror', errorHandler);
  
  try {
    // Set scene
    await page.evaluate((id) => {
      return window.__SPECTER_CAPTURE__.setScene(id);
    }, sceneId);
    
    // Advance simulation
    await page.evaluate(() => {
      window.__SPECTER_CAPTURE__.advance(10);
    });
    
    // Freeze FX
    await page.evaluate(() => {
      window.__SPECTER_CAPTURE__.freezeFx(0.5);
    });
    
    // Wait 2 RAF
    await page.evaluate(() => {
      return new Promise((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(resolve);
        });
      });
    });
    
    // Check for text clipping
    const clippingIssues = await page.evaluate(() => {
      const issues = [];
      const selectors = [
        'button',
        '[class*="pill"]',
        'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
        '[role="button"]',
        'td', 'th',
      ];
      
      for (const selector of selectors) {
        const elements = document.querySelectorAll(selector);
        elements.forEach((el) => {
          if (el.scrollWidth > el.clientWidth + 2) {
            const text = el.textContent?.trim().slice(0, 50) || '';
            issues.push({
              selector,
              text,
              scrollWidth: el.scrollWidth,
              clientWidth: el.clientWidth,
            });
          }
        });
      }
      
      return issues;
    });
    
    textClippingWarnings.push(...clippingIssues);
    
    // Take screenshot
    await page.screenshot({
      path: outputPath,
      type: 'png',
    });
    
  } finally {
    page.off('request', requestHandler);
    page.off('console', consoleHandler);
    page.off('pageerror', errorHandler);
  }
  
  return {
    externalRequests,
    consoleErrors,
    textClippingWarnings,
  };
}

// ─── Main Capture ────────────────────────────────────────────────────────────

async function captureScreenshots() {
  // Ensure screenshots directory exists
  await mkdir(SCREENSHOTS_DIR, { recursive: true });
  
  const cryptColonyDist = join(ROOT, 'apps/crypt-colony/dist');
  const phantomTycoonDist = join(ROOT, 'apps/phantom-tycoon/dist');
  
  // Start static servers
  const cryptServer = createStaticServer(cryptColonyDist);
  const tycoonServer = createStaticServer(phantomTycoonDist);
  
  await new Promise((resolve) => cryptServer.listen(0, '127.0.0.1', resolve));
  await new Promise((resolve) => tycoonServer.listen(0, '127.0.0.1', resolve));
  
  const cryptPort = cryptServer.address().port;
  const tycoonPort = tycoonServer.address().port;
  
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('  SCREENSHOT CAPTURE');
  console.log('═══════════════════════════════════════════════════════════════');
  console.log();
  console.log(`Static servers started:`);
  console.log(`  Crypt Colony:    http://127.0.0.1:${cryptPort}`);
  console.log(`  Phantom Tycoon:  http://127.0.0.1:${tycoonPort}`);
  console.log();
  
  // Launch Chromium
  let browser;
  try {
    browser = await chromium.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });
  } catch (err) {
    console.error('✗ Failed to launch Chromium:', err.message);
    console.error('  Ensure playwright-core browsers are installed: npx playwright install chromium');
    cryptServer.close();
    tycoonServer.close();
    process.exit(1);
  }
  
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  });
  
  const captures = [
    // Crypt Colony
    {
      app: 'Crypt Colony',
      port: cryptPort,
      scenes: [
        { id: 'map', file: 'crypt-colony-map.png' },
        { id: 'build', file: 'crypt-colony-build.png' },
        { id: 'night', file: 'crypt-colony-night.png' },
        { id: 'inspector', file: 'crypt-colony-inspector.png' },
      ],
    },
    // Phantom Tycoon
    {
      app: 'Phantom Tycoon',
      port: tycoonPort,
      scenes: [
        { id: 'title', file: 'phantom-tycoon-title.png' },
        { id: 'grounds', file: 'phantom-tycoon-grounds.png' },
        { id: 'roster', file: 'phantom-tycoon-roster.png' },
        { id: 'pnl', file: 'phantom-tycoon-pnl.png' },
      ],
    },
  ];
  
  const results = [];
  
  for (const capture of captures) {
    console.log(`Capturing ${capture.app} scenes...`);
    
    const page = await context.newPage();
    
    try {
      // Navigate to demo
      await page.goto(`http://127.0.0.1:${capture.port}/?demo=1`, {
        waitUntil: 'networkidle',
        timeout: 10000,
      });
      
      // Wait for capture API
      await page.waitForFunction(
        () => window.__SPECTER_CAPTURE__?.ready,
        { timeout: 5000 }
      );
      
      await page.evaluate(() => window.__SPECTER_CAPTURE__.ready);
      
      // Capture each scene
      for (const scene of capture.scenes) {
        const outputPath = join(SCREENSHOTS_DIR, scene.file);
        
        const result = await captureScene(page, scene.id, outputPath);
        
        results.push({
          app: capture.app,
          scene: scene.id,
          file: scene.file,
          path: outputPath,
          ...result,
        });
        
        const status = 
          result.externalRequests.length === 0 && 
          result.consoleErrors.length === 0 &&
          result.textClippingWarnings.length === 0
            ? '✓'
            : '⚠';
        
        console.log(`  ${status} ${scene.file}`);
      }
      
    } catch (err) {
      console.error(`  ✗ Error capturing ${capture.app}: ${err.message}`);
      results.push({
        app: capture.app,
        error: err.message,
      });
    }
    
    await page.close();
  }
  
  await browser.close();
  cryptServer.close();
  tycoonServer.close();
  
  // ─── Report ────────────────────────────────────────────────────────────────
  
  console.log();
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('  CAPTURE RESULTS');
  console.log('═══════════════════════════════════════════════════════════════');
  console.log();
  
  let hasWarnings = false;
  
  for (const result of results) {
    if (result.error) {
      console.log(`✗ ${result.app}: ${result.error}`);
      hasWarnings = true;
      continue;
    }
    
    const hasIssues = 
      result.externalRequests.length > 0 ||
      result.consoleErrors.length > 0 ||
      result.textClippingWarnings.length > 0;
    
    if (hasIssues) {
      hasWarnings = true;
      console.log(`⚠ ${result.app} / ${result.scene}`);
      
      if (result.externalRequests.length > 0) {
        console.log(`  External requests: ${result.externalRequests.length}`);
        result.externalRequests.forEach((url) => {
          console.log(`    - ${url}`);
        });
      }
      
      if (result.consoleErrors.length > 0) {
        console.log(`  Console errors: ${result.consoleErrors.length}`);
        result.consoleErrors.slice(0, 3).forEach((err) => {
          console.log(`    - ${err}`);
        });
        if (result.consoleErrors.length > 3) {
          console.log(`    ... and ${result.consoleErrors.length - 3} more`);
        }
      }
      
      if (result.textClippingWarnings.length > 0) {
        console.log(`  Text clipping warnings: ${result.textClippingWarnings.length}`);
        result.textClippingWarnings.slice(0, 3).forEach((w) => {
          console.log(`    - ${w.selector}: "${w.text}" (${w.scrollWidth}px > ${w.clientWidth}px)`);
        });
        if (result.textClippingWarnings.length > 3) {
          console.log(`    ... and ${result.textClippingWarnings.length - 3} more`);
        }
      }
      
      console.log();
    }
  }
  
  console.log('Screenshots saved:');
  for (const result of results) {
    if (result.path) {
      console.log(`  ${result.path}`);
    }
  }
  
  console.log();
  console.log('═══════════════════════════════════════════════════════════════');
  
  if (hasWarnings) {
    console.log('⚠ Capture completed with warnings (see above)');
  } else {
    console.log('✓ All screenshots captured successfully, zero issues');
  }
  
  process.exit(0);
}

captureScreenshots().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
