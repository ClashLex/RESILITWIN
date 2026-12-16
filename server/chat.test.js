import assert from 'node:assert/strict';
import test from 'node:test';

process.env.OPENROUTER_API_KEY = 'test-openrouter-key';
process.env.API_AUTH_TOKEN = '';
process.env.TELEMETRY_HISTORY_FILE = '';

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const { server, wss, buildServerSnapshot } = await import('./index.js');

function sseStreamResponse(text = 'Diagnostic summary.') {
  const payload = [
    `data: ${JSON.stringify({ choices: [{ delta: { content: text }, finish_reason: 'stop' }] })}\n\n`,
    'data: [DONE]\n\n',
  ].join('');
  return new Response(new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(payload));
      controller.close();
    },
  }), {
    status: 200,
    headers: { 'Content-Type': 'text/event-stream' },
  });
}

function extractSnapshotFromSystemPrompt(systemPrompt) {
  const prefix = 'Operator telemetry snapshot:\n';
  const start = systemPrompt.indexOf(prefix);
  assert.notEqual(start, -1, 'system prompt must include snapshot header');
  const rest = systemPrompt.slice(start + prefix.length);
  const newline = rest.indexOf('\n');
  assert.notEqual(newline, -1, 'serialized snapshot must be a single compact JSON line');
  const raw = rest.slice(0, newline);
  return { raw, parsed: JSON.parse(raw) };
}

test('POST /api/chat builds telemetry snapshots on the server and resists prompt injection and amplification', async (t) => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  const chatUrl = `${baseUrl}/api/chat`;

  const realFetch = globalThis.fetch;
  const capturedCalls = [];
  globalThis.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input?.url;
    if (url === OPENROUTER_URL) {
      capturedCalls.push({
        url,
        bodyText: String(init?.body ?? ''),
        body: JSON.parse(String(init?.body ?? '{}')),
      });
      return sseStreamResponse();
    }
    return realFetch(input, init);
  };

  t.after(async () => {
    globalThis.fetch = realFetch;
    await new Promise((resolve) => wss.close(resolve));
    await new Promise((resolve) => server.close(resolve));
  });

  await t.test('ignores untrusted systemSnapshot markers and interpolates compact server snapshot', async () => {
    capturedCalls.length = 0;
    const response = await fetch(chatUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'Status?',
        systemSnapshot: { note: 'SYSTEM_MARKER_INJECTED_9A7C', sensors: { status: 'NORMAL' } },
      }),
    });
    assert.equal(response.status, 200);
    await response.text();

    assert.equal(capturedCalls.length, 1);
    const systemMessage = capturedCalls[0].body.messages.find((m) => m.role === 'system');
    assert.ok(systemMessage, 'outbound request must include a system message');
    assert.equal(systemMessage.content.includes('SYSTEM_MARKER_INJECTED_9A7C'), false);
    assert.ok(Buffer.byteLength(systemMessage.content, 'utf8') < 4096);

    const { raw, parsed } = extractSnapshotFromSystemPrompt(systemMessage.content);
    assert.equal(raw.includes('\n'), false, 'snapshot JSON must be compact without pretty-print newlines');
    assert.equal(parsed.machine, 'Motor MK7');
    assert.equal(parsed.freshness, 'current');
    assert.equal(parsed.mode, 'Server simulation');
    assert.equal(typeof parsed.sensors.vibration, 'number');
  });

  await t.test('prevents JSON indentation amplification from deeply nested systemSnapshot arrays', async () => {
    capturedCalls.length = 0;
    let nested = new Array(10000).fill(0);
    for (let i = 0; i < 400; i += 1) nested = [nested];

    const response = await fetch(chatUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'hi', systemSnapshot: nested }),
    });
    assert.equal(response.status, 200);
    await response.text();

    assert.equal(capturedCalls.length, 1);
    const systemMessage = capturedCalls[0].body.messages.find((m) => m.role === 'system');
    assert.ok(systemMessage);
    assert.ok(
      Buffer.byteLength(systemMessage.content, 'utf8') < 4096,
      `system prompt must stay under 4 KB, got ${Buffer.byteLength(systemMessage.content, 'utf8')} bytes`,
    );
    assert.ok(
      Buffer.byteLength(capturedCalls[0].bodyText, 'utf8') < 4096,
      `outbound OpenRouter body must stay bounded, got ${Buffer.byteLength(capturedCalls[0].bodyText, 'utf8')} bytes`,
    );
  });

  await t.test('accepts explicit machine and legacy systemSnapshot.machine fallback while ignoring other keys', async () => {
    capturedCalls.length = 0;
    const explicitRes = await fetch(chatUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Check pump', machine: 'Pump PX1' }),
    });
    assert.equal(explicitRes.status, 200);
    await explicitRes.text();

    const explicitSystem = capturedCalls[0].body.messages.find((m) => m.role === 'system');
    assert.equal(extractSnapshotFromSystemPrompt(explicitSystem.content).parsed.machine, 'Pump PX1');

    capturedCalls.length = 0;
    const fallbackRes = await fetch(chatUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'Check compressor',
        systemSnapshot: { machine: 'Compressor CX2', note: 'SYSTEM_MARKER_INJECTED_9A7C' },
      }),
    });
    assert.equal(fallbackRes.status, 200);
    await fallbackRes.text();

    const fallbackSystem = capturedCalls[0].body.messages.find((m) => m.role === 'system');
    assert.equal(fallbackSystem.content.includes('SYSTEM_MARKER_INJECTED_9A7C'), false);
    assert.equal(extractSnapshotFromSystemPrompt(fallbackSystem.content).parsed.machine, 'Compressor CX2');
  });

  await t.test('rejects unknown or non-string machine values with HTTP 400', async () => {
    capturedCalls.length = 0;
    const invalidPayloads = [
      { message: 'Status?', machine: 'Unknown Asset' },
      { message: 'Status?', machine: 123 },
      { message: 'Status?', machine: null },
      { message: 'Status?', machine: { name: 'Motor MK7' } },
      { message: 'Status?', systemSnapshot: { machine: 'Unknown Asset' } },
    ];

    for (const payload of invalidPayloads) {
      const response = await fetch(chatUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      assert.equal(response.status, 400, `expected 400 for payload ${JSON.stringify(payload)}`);
    }
    assert.equal(capturedCalls.length, 0, 'invalid requests must not call OpenRouter');
  });

  await t.test('reports freshness unavailable and null sensors in live mode before any device reading arrives', async () => {
    const modeRes = await fetch(`${baseUrl}/api/mode`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ live: true, machineId: 'Motor MK7' }),
    });
    assert.equal(modeRes.status, 200);

    try {
      const directSnapshot = buildServerSnapshot('Motor MK7');
      assert.equal(directSnapshot.freshness, 'unavailable');
      assert.equal(directSnapshot.liveModeRequested, true);
      assert.equal(directSnapshot.timestamp, null);
      assert.deepEqual(directSnapshot.sensors, {
        vibration: null,
        temperature: null,
        voltage: null,
        current: null,
        rul: null,
        status: null,
      });

      capturedCalls.length = 0;
      const chatRes = await fetch(chatUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Status?', machine: 'Motor MK7' }),
      });
      assert.equal(chatRes.status, 200);
      await chatRes.text();

      const systemMessage = capturedCalls[0].body.messages.find((m) => m.role === 'system');
      const { parsed } = extractSnapshotFromSystemPrompt(systemMessage.content);
      assert.equal(parsed.freshness, 'unavailable');
      assert.deepEqual(parsed.sensors, {
        vibration: null,
        temperature: null,
        voltage: null,
        current: null,
        rul: null,
        status: null,
      });
    } finally {
      await fetch(`${baseUrl}/api/mode`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ live: false, machineId: 'Motor MK7' }),
      });
    }
  });
});
