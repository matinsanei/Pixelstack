#!/usr/bin/env node
'use strict';

const { loadConfig } = require('../src/config');
const { runAgent } = require('../src/agent');
const { setupWizard, scanCommand, testPrintCommand, statusCommand } = require('../src/setup');

const cmd = process.argv[2] || 'run';

async function main() {
  switch (cmd) {
    case 'setup':
      await setupWizard();
      break;
    case 'scan':
      await scanCommand();
      break;
    case 'status':
      await statusCommand();
      break;
    case 'test':
      await testPrintCommand();
      break;
    case 'run': {
      const cfg = loadConfig();
      await runAgent(cfg);
      break;
    }
    case 'help':
    case '--help':
    case '-h':
      console.log(`
PixelStack Local Print Agent

Usage:
  print-agent setup    One-time configuration (endpoint + token + printer)
  print-agent run      Start the headless polling agent (default)
  print-agent scan     List printers on this machine
  print-agent test     Generate a sample invoice PDF (verify layout)
  print-agent status   Show current configuration
`);
      break;
    default:
      console.error(`Unknown command: ${cmd}`);
      console.error('Try: print-agent help');
      process.exit(1);
  }
}

main().catch((err) => {
  console.error('Fatal:', err.message);
  process.exit(1);
});