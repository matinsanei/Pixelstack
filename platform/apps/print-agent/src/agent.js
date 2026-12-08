'use strict';

const { loadConfig, resolvePrinters, buildQueueUrl } = require('./config');
const { verifyToken, fetchPrintQueue, sendHealth } = require('./api');
const {
  processInvoice,
  printTestPage,
  cleanupOldInvoices,
  IS_WINDOWS,
} = require('./printer');

let lastHealthAt = 0;
let rrIndex = 0;

function logAgent(cfg) {
  const printers = resolvePrinters(cfg);
  const target = printers.length > 0 ? printers.join(' + ') : 'default printer';
  return `print-agent → ${buildQueueUrl(cfg.endpoint)} → ${target}`;
}

/** Round-robin pick the next printer from the configured list (null → default). */
function nextPrinter(cfg) {
  const printers = resolvePrinters(cfg);
  if (printers.length === 0) return null;
  const name = printers[rrIndex % printers.length];
  rrIndex += 1;
  return name;
}

/**
 * Poll once: fetch pending invoices (or a test job) and print them.
 */
async function pollOnce(cfg) {
  const { invoices, testPrint } = await fetchPrintQueue(
    cfg.endpoint,
    cfg.token,
    cfg.maxBatch || 10,
  );

  if (testPrint) {
    console.log('[poll] test print requested by the admin panel');
    const printer = nextPrinter(cfg);
    try {
      await printTestPage(cfg, printer);
      await sendHealth(cfg.endpoint, cfg.token, {
        printerName: printer || cfg.printerName || null,
        printerNames: resolvePrinters(cfg),
        printerStatus: 'ready',
        testAck: true,
      });
      console.log(`[test] \x07 test page printed → ${printer || 'default printer'}`);
    } catch (err) {
      console.error(`[test] FAILED: ${err.message}`);
    }
    return 0;
  }

  if (invoices.length === 0) {
    return 0;
  }
  console.log(`[poll] received ${invoices.length} invoice(s) for printing`);
  for (const inv of invoices) {
    try {
      const printer = nextPrinter(cfg);
      await processInvoice(inv, cfg, printer);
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
      printerName: cfg.printerName || resolvePrinters(cfg)[0] || null,
      printerNames: resolvePrinters(cfg),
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