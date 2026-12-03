#!/usr/bin/env node
/**
 * Offline Verification Script
 * Traces to design.md §8 and architecture.md REQ-NF-01
 * 
 * Serves both apps statically via node:http and uses playwright-core + local Chromium
 * to verify zero external network requests and zero console errors.
 */

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const ROOT = join(__dirname, '..');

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

// ─── Main Verification ───────────────────────────────────────────────────────

async function verifyOffline() {
  const cryptColonyDist = join(ROOT, 'apps/crypt-colony/dist');
  const phantomTycoonDist = join(ROOT, 'apps/phantom-tycoon/dist');
  
  // Start static servers
  const cryptServer = createStaticServer(cryptColonyDist);
  const tycoonServer = createStaticServer(phantomTycoonDist);
  
  await new Promise((resolve) => cryptServer.listen(0, '127.0.0.1', resolve));
  await new Promise((resolve) => tycoonServer.listen(0, '127.0.0.1', resolve));
  
  const cryptPort = cryptServer.address().port;
  const tycoonPort = tycoonServer.address().port;
  
  console.log(`✓ Static servers started:`);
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
    process.exit(1);
  }
  
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  });
  
  const results = [];
  
  // Test both apps
  for (const { name, port } of [
    { name: 'Crypt Colony', port: cryptPort },
    { name: 'Phantom Tycoon', port: tycoonPort },
  ]) {
    const page = await context.newPage();
    
    const externalRequests = [];
    const consoleErrors = [];
    
    page.on('request', (request) => {
      const url = request.url();
      const urlObj = new URL(url);
      
      // Skip data: and blob: URLs
      if (urlObj.protocol === 'data:' || urlObj.protocol === 'blob:') {
        return;
      }
      
      // Check if host is external
      if (urlObj.hostname !== '127.0.0.1' && urlObj.hostname !== 'localhost') {
        externalRequests.push(url);
      }
    });
    
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    
    page.on('pageerror', (err) => {
      consoleErrors.push(err.message);
    });
    
    try {
      await page.goto(`http://127.0.0.1:${port}/?demo=1`, {
        waitUntil: 'networkidle',
        timeout: 10000,
      });
      
      // Wait for capture API to be ready
      await page.waitForFunction(
        () => window.__SPECTER_CAPTURE__?.ready,
        { timeout: 5000 }
      );
      
      await page.evaluate(() => window.__SPECTER_CAPTURE__.ready);
      
      // Advance simulation a bit to trigger any lazy-loaded resources
      await page.evaluate(() => {
        window.__SPECTER_CAPTURE__.advance(10);
      });
      
      await page.waitForTimeout(500);
      
    } catch (err) {
      consoleErrors.push(`Navigation error: ${err.message}`);
    }
    
    results.push({
      name,
      externalRequests,
      consoleErrors,
    });
    
    await page.close();
  }
  
  await browser.close();
  cryptServer.close();
  tycoonServer.close();
  
  // ─── Report ────────────────────────────────────────────────────────────────
  
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('  OFFLINE VERIFICATION RESULTS');
  console.log('═══════════════════════════════════════════════════════════════');
  console.log();
  
  let allPassed = true;
  
  for (const result of results) {
    const hasExternalRequests = result.externalRequests.length > 0;
    const hasConsoleErrors = result.consoleErrors.length > 0;
    const passed = !hasExternalRequests && !hasConsoleErrors;
    
    allPassed = allPassed && passed;
    
    console.log(`${passed ? '✓' : '✗'} ${result.name}`);
    console.log(`  External Requests: ${result.externalRequests.length}`);
    console.log(`  Console Errors:    ${result.consoleErrors.length}`);
    
    if (hasExternalRequests) {
      console.log();
      console.log('  External requests detected:');
      result.externalRequests.forEach((url) => {
        console.log(`    - ${url}`);
      });
    }
    
    if (hasConsoleErrors) {
      console.log();
      console.log('  Console errors:');
      result.consoleErrors.slice(0, 5).forEach((err) => {
        console.log(`    - ${err}`);
      });
      if (result.consoleErrors.length > 5) {
        console.log(`    ... and ${result.consoleErrors.length - 5} more`);
      }
    }
    
    console.log();
  }
  
  console.log('═══════════════════════════════════════════════════════════════');
  
  if (allPassed) {
    console.log('✓ All checks passed: 100% offline, zero console errors');
    process.exit(0);
  } else {
    console.log('✗ Verification failed');
    process.exit(1);
  }
}

verifyOffline().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
