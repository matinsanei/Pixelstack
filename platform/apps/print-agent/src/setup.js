'use strict';

const readline = require('readline');
const { loadConfig, saveConfig, resolvePrinters } = require('./config');
const { verifyToken } = require('./api');
const { scanPrinters, getDefault } = require('./printers');
const { printTestPage, IS_WINDOWS } = require('./printer');

function ask(rl, question, def = '') {
  return new Promise((resolve) => {
    const suffix = def ? ` [${def}]` : '';
    rl.question(`${question}${suffix}: `, (answer) => {
      resolve(answer.trim() || def);
    });
  });
}

/**
 * Interactive setup: endpoint + token → verify → scan printers → pick one.
 */
async function setupWizard() {
  const cfg = loadConfig();
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  console.log('┌─────────────────────────────────────────────┐');
  console.log('│  PixelStack Local Print Agent — Setup        │');
  console.log('└─────────────────────────────────────────────┘');
  console.log('');

  try {
    const endpoint = await ask(
      rl,
      'API endpoint (e.g. https://api.pixelstack.cloud)',
      cfg.endpoint,
    );
    const token = await ask(rl, 'Printer agent token (from admin panel)', cfg.token);

    if (!endpoint || !token) {
      console.error('\n✖ Endpoint and token are both required.');
      process.exit(1);
    }

    console.log('\n› Verifying token against server...');
    try {
      const v = await verifyToken(endpoint, token);
      console.log(`✓ Token valid. Server time: ${v.serverTime}${v.agentName ? ` (agent: ${v.agentName})` : ''}`);
    } catch (err) {
      console.error(`✖ Verification failed: ${err.message}`);
      console.error('  Check the endpoint and token, then re-run: print-agent setup');
      process.exit(1);
    }

    console.log('\n› Scanning available printers...');
    let printers = [];
    try {
      printers = await scanPrinters();
    } catch (err) {
      console.error(`  (scan failed: ${err.message})`);
    }

    const defPrinter = await getDefault();

    if (printers.length === 0) {
      console.warn('  No printers found. Will use the system default printer.');
    } else {
      console.log('  Available printers:');
      printers.forEach((p, i) => {
        const marker = defPrinter && p.name === defPrinter.name ? '  ← default' : '';
        console.log(`  ${i + 1}. ${p.name}${marker}`);
      });
      const choice = await ask(
        rl,
        'Select printers (comma-separated numbers, e.g. 1,3) or press Enter for default',
        '',
      );

      if (choice) {
        const indices = choice
          .split(/[,،\s]+/)
          .map((s) => parseInt(s, 10))
          .filter((n) => Number.isInteger(n) && n >= 1 && n <= printers.length);
        if (indices.length === 0) {
          console.error(`✖ Invalid selection: ${choice}`);
          process.exit(1);
        }
        const selected = [...new Set(indices)].map((idx) => printers[idx - 1].name);
        cfg.printers = selected;
        cfg.printerName = selected[0];
        console.log(`✓ Selected ${selected.length} printer(s): ${selected.join(' + ')}`);
        if (selected.length > 1) {
          console.log('  Invoices will be spread across them automatically (round-robin).');
        }
      } else if (defPrinter) {
        cfg.printerName = defPrinter.name;
        cfg.printers = [defPrinter.name];
        console.log(`✓ Using default printer: ${defPrinter.name}`);
      } else {
        cfg.printerName = null;
        cfg.printers = [];
        console.log('✓ Using default printer (none selected)');
      }
    }

    cfg.endpoint = endpoint;
    cfg.token = token;
    saveConfig(cfg);
    console.log(`\n✓ Configuration saved to ${require('./config').CONFIG_FILE}`);
    console.log('\n  Next steps:');
    console.log('  1. Run  print-agent run   to start the headless agent');
    console.log('  2. Run  print-agent test   to print a test invoice');
    console.log('  3. Or ask an admin to click "Test Print" in the panel');
    console.log('');
  } finally {
    rl.close();
  }
}

/**
 * Non-interactive printer listing.
 */
async function scanCommand() {
  console.log('Scanning printers...');
  try {
    const printers = await scanPrinters();
    const def = await getDefault();
    if (printers.length === 0) {
      console.log('No printers found on this machine.');
      return;
    }
    printers.forEach((p, i) => {
      const marker = def && p.name === def.name ? '  ← default' : '';
      console.log(`${i + 1}. ${p.name}${marker}`);
    });
  } catch (err) {
    console.error(`Scan failed: ${err.message}`);
    process.exit(1);
  }
}

/**
 * Print a test page to verify the printer works end-to-end.
 */
async function testPrintCommand() {
  const cfg = loadConfig();
  if (!cfg.endpoint || !cfg.token) {
    console.error('Not configured. Run: print-agent setup');
    process.exit(1);
  }
  const printers = resolvePrinters(cfg);
  const target = printers.length > 0 ? printers.join(' + ') : 'default printer';
  console.log(`Generating test page for ${target}...`);
  try {
    await printTestPage(cfg, printers[0] || null);
    console.log(`✓ Test page sent${IS_WINDOWS ? '' : ' (PDF saved, printing needs Windows)'}.`);
  } catch (err) {
    console.error(`✖ Test print failed: ${err.message}`);
    process.exit(1);
  }
}

/**
 * Show current configuration + last health.
 */
async function statusCommand() {
  const cfg = loadConfig();
  const { configDir, CONFIG_FILE } = require('./config');
  console.log('Configuration:');
  console.log(`  file        : ${CONFIG_FILE}`);
  console.log(`  endpoint    : ${cfg.endpoint || '(not set)'}`);
  console.log(`  token       : ${cfg.token ? cfg.token.slice(0, 12) + '…' : '(not set)'}`);
  const printers = resolvePrinters(cfg);
  console.log(`  printers    : ${printers.length > 0 ? printers.join(', ') : '(system default)'}`);
  console.log(`  poll every  : ${cfg.pollIntervalMs / 1000}s`);
  console.log(`  health every: ${cfg.healthIntervalMs / 1000}s`);
  if (!cfg.endpoint || !cfg.token) console.log('\n  Run  print-agent setup  to configure.');
}

module.exports = {
  setupWizard,
  scanCommand,
  testPrintCommand,
  statusCommand,
};