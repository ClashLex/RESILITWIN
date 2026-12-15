import assert from 'node:assert/strict';
import test from 'node:test';
import { readAssistantStream } from './assistantStream.js';

function mockEventStream(parts) {
  const stream = new ReadableStream({
    start(controller) {
      parts.forEach(part => controller.enqueue(part));
      controller.close();
    },
  });
  return new Response(stream, { headers: { 'Content-Type': 'text/event-stream' } });
}

const encoder = new TextEncoder();

test('assistant stream handles packet splits and delivers the completed text', async () => {
  const packet = encoder.encode('data: {"text":"Pump 72 °C"}\r\n\r\ndata: {"done":true}\n\n');
  let text = '';
  await readAssistantStream(mockEventStream(Array.from(packet, byte => Uint8Array.of(byte))), part => { text += part; });
  assert.equal(text, 'Pump 72 °C');
});

test('assistant stream keeps emitted text and reports interruption', async () => {
  for (const terminal of ['', 'data: {"error":"Service stopped"}\n\n']) {
    const packet = encoder.encode(`data: {"text":"Partial telemetry summary"}\n\n${terminal}`);
    let text = '';
    await assert.rejects(readAssistantStream(mockEventStream([packet]), part => { text += part; }),
      terminal ? /Service stopped/ : /ended before completion/);
    assert.equal(text, 'Partial telemetry summary');
  }
});
