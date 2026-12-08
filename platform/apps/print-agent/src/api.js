'use strict';

const { buildQueueUrl, buildHealthUrl, buildVerifyUrl } = require('./config');

const REQUEST_TIMEOUT_MS = 15000;

function headers(token) {
  return {
    'Content-Type': 'application/json',
    'x-print-token': token,
    'user-agent': 'print-agent/1.0',
  };
}

async function request(url, { method = 'GET', body, token, timeoutMs = REQUEST_TIMEOUT_MS } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method,
      headers: headers(token),
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    let data = null;
    try {
      data = await res.json();
    } catch (_) {
      data = null;
    }
    if (!res.ok) {
      const msg = data?.error || data?.message || `HTTP ${res.status}`;
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Validate token + endpoint on the server.
 * Returns { valid, serverTime, agentName } or throws.
 */
async function verifyToken(endpoint, token) {
  const url = buildVerifyUrl(endpoint);
  const data = await request(url, { token });
  return data?.data || {};
}

/**
 * Poll the print queue. Server marks returned invoices as PRINTED atomically.
 * Returns { invoices, testPrint } — when testPrint is true the server is asking
 * the agent to print a test page instead of real invoices.
 */
async function fetchPrintQueue(endpoint, token, limit = 10) {
  const url = `${buildQueueUrl(endpoint)}?limit=${limit}`;
  const data = await request(url, { token });
  return {
    invoices: data?.data || [],
    testPrint: data?.testPrint === true,
  };
}

/**
 * Send heartbeat with printer state. Returns nothing on success.
 */
async function sendHealth(endpoint, token, { printerName = null, printerNames = null, printerStatus = 'ready', message = null, testAck = false } = {}) {
  const url = buildHealthUrl(endpoint);
  await request(url, {
    method: 'POST',
    token,
    body: {
      printerName,
      printerNames,
      printerStatus,
      message,
      testAck,
    },
  });
}

module.exports = {
  verifyToken,
  fetchPrintQueue,
  sendHealth,
  REQUEST_TIMEOUT_MS,
};