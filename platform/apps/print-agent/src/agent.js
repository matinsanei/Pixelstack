'use strict';

const { loadConfig, buildQueueUrl } = require('./config');
const { verifyToken, fetchPrintQueue, sendHealth } = require('./api');
const { processInvoice, cleanupOldInvoices, IS_WINDOWS } = require('./printer');

let lastHealthAt = 0;

function logAgent(cfg) {
  const target = cfg.printerName || 'default printer';
  return `print-agent → ${buildQueueUrl(cfg.endpoint)} → ${target}`;
}

/**
 * Poll once: fetch pending invoices and print them.
 */
async function pollOnce(cfg) {
  const invoices = await fetchPrintQueue(cfg.endpoint, cfg.token, cfg.maxBatch || 10);
  if (invoices.length === 0) {
    return 0;
  }
  console.log(`[poll] received ${invoices.length} invoice(s) for printing`);
  for (const inv of invoices) {
    try {
      await processInvoice(inv, cfg);
    } catch (err) {
      console.error(`[poll] FAILED invoice ${inv?.orderNumber || inv?.id}: ${err.message}`);
    }
  }
  return invoices.length;
}

/**
 * Report heartbeat to the server every healthIntervalMs.
 */
async function healthTick(cfg, printerStatus = 'ready', message = null) {
  try {
    await sendHealth(cfg.endpoint, cfg.token, {
      printerName: cfg.printerName,
      printerStatus,
      message,
    });
    lastHealthAt = Date.now();
  } catch (err) {
    console.error(`[health] heartbeat failed: ${err.message}`);
  }
}

/**
 * Main headless loop. Runs forever until interrupted.
 */
async function runAgent(cfg) {
  if (!cfg.endpoint || !cfg.token) {
    throw new Error('Missing configuration. Run: print-agent setup');
  }

  // Validate credentials once before entering the loop.
  try {
    const v = await verifyToken(cfg.endpoint, cfg.token);
    console.log(`[setup] token valid (server time: ${v.serverTime})`);
  } catch (err) {
    console.error(`[setup] token verification FAILED: ${err.message}`);
    console.error('        Check endpoint + token, then run: print-agent setup');
    process.exit(1);
  }

  console.log(`[run] started ${logAgent(cfg)}`);
  console.log(`[run] polling every ${cfg.pollIntervalMs / 1000}s, health every ${cfg.healthIntervalMs / 1000}s`);
  if (!IS_WINDOWS) {
    console.warn('[run] WARNING: this platform is not Windows — printing is disabled, PDFs are saved to the temp dir.');
  }

  // immediate first health tick so the panel marks the agent online right away
  await healthTick(cfg);

  setInterval(async () => {
    try {
      await pollOnce(cfg);
    } catch (err) {
      console.error(`[poll] error: ${err.message}`);
    }
  }, cfg.pollIntervalMs || 10000);

  setInterval(() => {
    cleanupOldInvoices(cfg);
  }, 60 * 60 * 1000);

  setInterval(async () => {
    await healthTick(cfg);
  }, cfg.healthIntervalMs || 60000);

  process.on('SIGINT', () => {
    console.log('\n[run] shutting down');
    process.exit(0);
  });
}

module.exports = { runAgent, pollOnce, healthTick, logAgent };