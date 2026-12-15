import React, { useState, useEffect, useRef, useCallback } from 'react';
import Icon from './Icon.jsx';
import ActionButton from './ActionButton.jsx';
import VoicePill from './react-bits/VoicePill.jsx';
import { apiFetch } from '../utils/api.js';
import { readAssistantStream } from '../utils/assistantStream.js';
import { sourceLabel } from '../utils/telemetry.js';
import './assistant.css';

const MAX_PROMPT = 8000;
const MAX_RESPONSE = 120_000;
const DISPLAY_LIMIT = 50;
const STICK_THRESHOLD = 96;

const SUGGESTED = [
  'Summarize current condition',
  'Recommend maintenance actions',
  'Explain the vibration reading',
  'What caused the latest alert?',
  'Explain the remaining-life index',
  'What should I do now?',
];

/* Authored instrument mark: twin lattice, signal trace and status beacon. */
function InstrumentMark({ state }) {
  return (
    <span className={`assistant-mark assistant-mark-${state}`} aria-hidden="true">
      <svg viewBox="0 0 48 48" fill="none" focusable="false">
        <path className="assistant-mark-frame" d="M24 4.2 42 14.1v19.8L24 43.8 6 33.9V14.1Z" />
        <path className="assistant-mark-wire" d="M6 14.1 24 24l18-9.9M24 24v19.8" />
        <path className="assistant-mark-tick" d="M11.4 31.4h3.4M33.2 31.4h3.4" />
        <path className="assistant-mark-wave" d="M12.6 29.4c2.4 0 2.3-5.2 4.7-5.2s2.3 8.4 4.7 8.4 2.3-8.4 4.7-8.4 2.3 5.2 4.7 5.2" />
        <circle className="assistant-mark-node" cx="24" cy="24" r="1.7" />
        <circle className="assistant-mark-beacon" cx="42" cy="14.1" r="2.1" />
      </svg>
    </span>
  );
}

/* Authored status target for the asset badge. */
function StatusBeacon({ tone }) {
  return (
    <svg className={`assistant-beacon assistant-beacon-${tone}`} viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false">
      <circle cx="8" cy="8" r="6.3" stroke="currentColor" strokeOpacity=".34" />
      <circle cx="8" cy="8" r="2.9" fill="currentColor" />
    </svg>
  );
}

function StatusGlyph({ state, size = 14 }) {
  if (state === 'online') return <Icon name="check" size={size} />;
  if (state === 'checking') return <Icon name="ellipsis" size={size} />;
  return <Icon name="alert" size={size} />;
}

/* Authored level meter used for the live/streaming status, not for telemetry. */
function SignalBars({ active = false }) {
  return (
    <span className={`assistant-signal${active ? ' is-active' : ''}`} aria-hidden="true">
      {[0, 1, 2, 3, 4].map((index) => <i key={index} style={{ '--bar-index': index }} />)}
    </span>
  );
}

const isoStamp = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
};

const formatTime = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

function getLocalResponse(msg, machine, latest, stale) {
  if (!latest) return 'The dashboard has no current telemetry for this asset. Check the data source and try again after a sample arrives.';
  if (stale) return `No current readings are available for **${machine}**. The last known vibration was \`${latest.vibration} mm/s\` at ${formatTime(latest.timestamp)}. Check the device connection before using that reading to assess the asset.`;
  const { status, vibration, temperature: temp, voltage, current, rul, dataSource } = latest;
  const source = sourceLabel(dataSource);
  const index = Number.isFinite(rul) ? `${rul} / 100` : 'unavailable';
  const note = `**Source:** ${source}.\n\n`;
  const m = msg.toLowerCase();
  const asset = machine || 'the selected asset';

  if (m.includes('status') || m.includes('current') || m.includes('condition')) {
    return `${note}**Current telemetry — ${asset}**\n\nOperating state: **${status}**\n\n**Latest readings**\n- Vibration: \`${vibration} mm/s\`\n- Temperature: \`${temp}°C\`\n- Voltage: \`${voltage} V\`\n- Current: \`${current} A\`\n- Remaining-life index: \`${index}\`\n\n${status === 'CRITICAL' ? 'Vibration exceeds the dashboard’s critical threshold.' : status === 'WARNING' ? 'Vibration exceeds the dashboard’s warning threshold.' : 'Vibration is below the dashboard’s warning threshold.'}`;
  }

  if (m.includes('maintenance') || m.includes('recommend') || m.includes('action') || m.includes('what should i do')) {
    const actions = status === 'CRITICAL'
      ? '- Follow site escalation and safe-shutdown procedures.\n- Arrange an urgent qualified inspection.\n- Check coupling alignment, mounting, and bearing lubrication when safe.'
      : status === 'WARNING'
        ? '- Schedule an inspection within the site maintenance window.\n- Review lubrication condition and bearing noise.\n- Compare vibration and temperature trends against baseline.'
        : '- Continue routine monitoring.\n- Keep the next planned inspection on schedule.\n- Reassess if readings trend outside normal limits.';
    if (dataSource !== 'device') return `${note}**Maintenance context**\n\nUse this demonstration data to practice reviewing logs and thresholds. Base maintenance decisions on verified equipment data and approved site procedures.`;
    return `${note}**Maintenance assessment**\n\nVibration status: \`${status}\`  ·  Life index: \`${index}\`\n\n**Suggested checks**\n${actions}\n\nUse approved site procedures and confirm conditions with a qualified technician.`;
  }

  if (m.includes('vibration') || m.includes('chart')) {
    return `${note}**Vibration analysis**\n\nThe available reading is \`${vibration} mm/s\`.\n\n**Dashboard thresholds**\n- Below 4 mm/s: normal band\n- 4–7 mm/s: warning band\n- Above 7 mm/s: critical band\n\nUse the approved limits for this asset to make operational decisions.`;
  }

  if (m.includes('failure') || m.includes('days') || m.includes('rul') || m.includes('life')) {
    return `${note}**Remaining-life index**\n\nThe current index is **${index}**. It is an unvalidated score based on vibration. It cannot predict how much operating time remains.`;
  }

  if (m.includes('alert') || m.includes('cause')) {
    return `${note}**Alert context**\n\nThe current snapshot reports **${status}** status, vibration at \`${vibration} mm/s\`, and temperature at \`${temp}°C\`. Review the event history and trend before attempting to determine root cause.`;
  }

  return `${note}**ResiliTwin local diagnostics**\n\nSnapshot for **${asset}**: \`${status}\`; vibration: \`${vibration} mm/s\`; temperature: \`${temp}°C\`; life index: \`${index}\`.\n\nAsk about the current condition, vibration, maintenance, or recent events.`;
}

/* Inline markdown -> React nodes. Text is never interpreted as HTML. */
function inlineNodes(text, prefix) {
  const pattern = /(\*\*[^*\n]+\*\*|`[^`\n]+`|_[^_\n]+_)/g;
  const nodes = [];
  let cursor = 0;
  let match;
  let index = 0;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > cursor) nodes.push(text.slice(cursor, match.index));
    const token = match[0];
    const key = `${prefix}-${index++}`;
    if (token.startsWith('**')) nodes.push(<strong key={key}>{token.slice(2, -2)}</strong>);
    else if (token.startsWith('`')) nodes.push(<code key={key}>{token.slice(1, -1)}</code>);
    else nodes.push(<em key={key}>{token.slice(1, -1)}</em>);
    cursor = pattern.lastIndex;
  }
  if (cursor < text.length) nodes.push(text.slice(cursor));
  return nodes;
}

function Markdown({ text }) {
  const lines = String(text ?? '').split('\n');
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (/^\s*[-*•]\s+/.test(line)) {
      const start = i;
      const items = [];
      while (i < lines.length) {
        const match = lines[i].match(/^\s*[-*•]\s+(.+)$/);
        if (!match) break;
        items.push(<li key={`li-${i}`}>{inlineNodes(match[1], `li-${i}`)}</li>);
        i += 1;
      }
      blocks.push(<ul className="assistant-md-list" key={`ul-${start}`}>{items}</ul>);
      continue;
    }
    if (/^#{1,6}\s+/.test(line)) {
      blocks.push(<h4 className="assistant-md-heading" key={`h-${i}`}>{inlineNodes(line.replace(/^#{1,6}\s+/, ''), `h-${i}`)}</h4>);
      i += 1;
      continue;
    }
    if (line.trim()) blocks.push(<p key={`p-${i}`}>{inlineNodes(line.trim(), `p-${i}`)}</p>);
    i += 1;
  }
  return blocks.length ? blocks : null;
}

function TypingIndicator() {
  return (
    <span className="assistant-typing" role="status">
      <SignalBars active />
      <span>Composing response</span>
    </span>
  );
}

function Message({ msg, copied, onCopy }) {
  const isUser = msg.role === 'user';
  return (
    <article
      className={`assistant-message ${isUser ? 'assistant-message-user' : 'assistant-message-ai'}${msg.error ? ' assistant-message-error' : ''}`}
      aria-label={isUser ? 'Your message' : 'Assistant response'}
    >
      <div className="assistant-message-meta">
        <span className="assistant-message-role">{isUser ? 'OPERATOR' : 'COPILOT'}</span>
        <time dateTime={isoStamp(msg.ts)}>{formatTime(msg.ts)}</time>
        {msg.offline && (
          <span className="assistant-msg-tag assistant-tag-local"><Icon name="note" size={13} />Local guidance</span>
        )}
        {msg.stopped && <span className="assistant-msg-tag">STOPPED</span>}
        {msg.error && (
          <span className="assistant-msg-tag assistant-tag-error"><Icon name="alert" size={11} />INCOMPLETE</span>
        )}
        {msg.streaming && (
          <span className="assistant-msg-tag assistant-tag-live"><SignalBars active />LIVE</span>
        )}
      </div>
      <div className="assistant-message-body">
        {msg.streaming && !msg.content ? <TypingIndicator /> : isUser
          ? <p>{msg.content}</p>
          : <Markdown text={msg.content} />}
        {msg.streaming && msg.content ? <span className="assistant-stream-caret" aria-hidden="true" /> : null}
      </div>
      {!isUser && msg.content && !msg.streaming && (
        <div className="assistant-message-actions">
          <button
            type="button"
            className="assistant-copy"
            onClick={() => onCopy(msg.id, msg.content)}
            aria-label={copied ? 'Response copied to clipboard' : 'Copy response'}
          >
            <Icon name={copied ? 'check' : 'copy'} size={15} />
            <span aria-hidden="true">{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      )}
    </article>
  );
}

function AlertCard({ alert, onAck }) {
  return (
    <section className="assistant-alert" aria-label="Active system alert">
      <div className="assistant-alert-header">
        <span className="assistant-alert-icon"><Icon name="alert" size={15} /></span>
        <div className="assistant-alert-meta">
          <span className="assistant-alert-label">Active alert</span>
          <time dateTime={isoStamp(alert.ts)}>{formatTime(alert.ts)}</time>
        </div>
        <button type="button" className="assistant-ack" onClick={onAck} aria-label="Acknowledge alert">
          <Icon name="check" size={15} />
          <span>Acknowledge</span>
        </button>
      </div>
      <div className="assistant-alert-body"><Markdown text={alert.content} /></div>
    </section>
  );
}

const safeFilename = (value) =>
  String(value || 'asset').replace(/[^a-z0-9_-]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'asset';

const CONNECTION_COPY = {
  checking: 'Checking live link',
  online: 'Model configured',
  offline: 'Offline · local guidance',
  limited: 'Rate limited · local guidance',
  locked: 'Operator token required',
};

export default function ChatPanel({ isOpen, onClose, snapshot, latest, aiAlerts = [], onAckAlert, status, machine }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [showSuggested, setShowSuggested] = useState(true);
  const [showMenu, setShowMenu] = useState(false);
  const [listening, setListening] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [aiStatus, setAiStatus] = useState({ state: 'checking', model: '', provider: '' });
  const [notice, setNotice] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const threadRef = useRef(null);
  const inputRef = useRef(null);
  const voiceRef = useRef(null);
  const panelRef = useRef(null);
  const menuRef = useRef(null);
  const menuButtonRef = useRef(null);
  const aliveRef = useRef(true);
  const requestRef = useRef(null);
  const stoppedRef = useRef(false);
  const stickRef = useRef(true);
  const copyTimer = useRef(0);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      requestRef.current?.abort();
      window.clearTimeout(copyTimer.current);
      try { voiceRef.current?.abort?.(); } catch { /* recognition already stopped */ }
    };
  }, []);

  useEffect(() => {
    const dialog = panelRef.current;
    if (!dialog) return;
    const docking = window.matchMedia('(min-width: 1200px)');
    function syncDialog() {
      if (dialog.open) dialog.close();
      if (isOpen) {
        if (docking.matches) dialog.show();
        else dialog.showModal();
      }
    }
    syncDialog();
    docking.addEventListener('change', syncDialog);
    return () => docking.removeEventListener('change', syncDialog);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) return;
    setShowMenu(false);
    try { voiceRef.current?.abort?.(); } catch { /* recognition already stopped */ }
    setListening(false);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const frame = window.requestAnimationFrame(() => {
      const coarse = window.matchMedia?.('(pointer: coarse)').matches;
      if (coarse) panelRef.current?.querySelector('.assistant-close')?.focus();
      else inputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    stickRef.current = true;
    const frame = window.requestAnimationFrame(() => {
      const thread = threadRef.current;
      if (thread) thread.scrollTop = thread.scrollHeight;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !stickRef.current) return;
    const thread = threadRef.current;
    if (thread) thread.scrollTop = thread.scrollHeight;
  }, [isOpen, messages]);

  useEffect(() => {
    if (!isOpen) return undefined;
    setAiStatus((current) => ({ ...current, state: 'checking' }));
    const controller = new AbortController();
    apiFetch('/api/ai-status', { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Status request failed (${response.status})`);
        const data = await response.json();
        if (aliveRef.current) setAiStatus({ state: data.online ? 'online' : 'offline', model: data.model || '', provider: data.provider || '' });
      })
      .catch(() => {
        if (aliveRef.current && !controller.signal.aborted) setAiStatus({ state: 'offline', model: '', provider: '' });
      });
    return () => controller.abort();
  }, [isOpen]);

  useEffect(() => {
    if (!showMenu) return undefined;
    const first = menuRef.current?.querySelector('button:not(:disabled)');
    first?.focus();
    const handleKey = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setShowMenu(false);
        menuButtonRef.current?.focus();
        return;
      }
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
      const items = [...(menuRef.current?.querySelectorAll('button:not(:disabled)') ?? [])];
      if (!items.length) return;
      event.preventDefault();
      if (event.key === 'Home') return items[0].focus();
      if (event.key === 'End') return items[items.length - 1].focus();
      const current = items.indexOf(document.activeElement);
      const step = event.key === 'ArrowDown' ? 1 : -1;
      items[(current + step + items.length) % items.length]?.focus();
    };
    const handlePointer = (event) => {
      if (!menuRef.current?.contains(event.target) && !menuButtonRef.current?.contains(event.target)) setShowMenu(false);
    };
    document.addEventListener('keydown', handleKey, true);
    document.addEventListener('pointerdown', handlePointer);
    return () => {
      document.removeEventListener('keydown', handleKey, true);
      document.removeEventListener('pointerdown', handlePointer);
    };
  }, [showMenu]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [input, isOpen]);

  const getModelName = () => {
    const slug = aiStatus.model || '';
    if (slug.includes('demo-local-ai')) return 'Demo local model';
    if (slug.includes('deepseek')) return 'DeepSeek';
    if (slug.includes('qwen')) return 'Qwen';
    if (slug.includes('gemini')) return 'Gemini';
    if (slug.includes('kimi')) return 'Kimi';
    if (slug.includes('glm')) return 'GLM';
    const parts = slug.split('/');
    return (parts[parts.length - 1] || '').split(':')[0].replace(/-/g, ' ') || 'AI service';
  };

  const connectionText = aiStatus.state === 'online' && aiStatus.model
    ? `${CONNECTION_COPY.online} · ${getModelName()}`
    : CONNECTION_COPY[aiStatus.state] || CONNECTION_COPY.offline;

  const sendMessage = useCallback(async (text) => {
    const prompt = String(text ?? input).trim().slice(0, MAX_PROMPT);
    if (!prompt || requestRef.current) return;
    const now = Date.now();
    const userMessage = { id: now, role: 'user', content: prompt, ts: now };
    const assistantId = now + 1;
    stoppedRef.current = false;
    stickRef.current = true;
    setMessages((current) => [...current, userMessage, { id: assistantId, role: 'ai', content: '', ts: Date.now(), streaming: true }]);
    setInput('');
    setNotice('');
    setCopiedId(null);
    setShowSuggested(false);
    setIsStreaming(true);

    const controller = new AbortController();
    requestRef.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 32000);
    let received = '';
    let truncated = false;
    let failureKind = 'offline';
    let failureNotice = '';
    let frameId = 0;

    const displayContent = () => truncated ? `${received}\n\n_Response truncated for display._` : received;
    const paint = () => {
      frameId = 0;
      if (aliveRef.current && requestRef.current === controller) {
        const content = displayContent();
        setMessages(current => current.map(item => item.id === assistantId ? { ...item, content } : item));
      }
    };

    try {
      const response = await apiFetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: prompt, systemSnapshot: snapshot }),
        signal: controller.signal,
      });
      if (response.status === 401) {
        failureKind = 'locked';
        failureNotice = 'The live assistant requires an operator token. Add it in Settings.';
        setNotice(failureNotice);
      } else if (response.status === 429) {
        failureKind = 'limited';
        failureNotice = 'The live assistant is rate limited. Local guidance is available.';
        setNotice(failureNotice);
      } else if (response.status === 503) {
        failureNotice = 'The live assistant is not configured. Local guidance is available.';
        setNotice(failureNotice);
      }
      if (!response.ok) {
        throw new Error(`Assistant request failed (${response.status})`);
      }

      await readAssistantStream(response, part => {
        const next = received + part;
        truncated ||= next.length > MAX_RESPONSE;
        received = next.slice(0, MAX_RESPONSE);
        if (!frameId && aliveRef.current) frameId = window.requestAnimationFrame(paint);
      });
      if (!received) throw new Error('The assistant returned no text.');
      if (!aliveRef.current || requestRef.current !== controller) return;
      const finalContent = displayContent();
      setMessages((current) => current.map((item) => item.id === assistantId ? { ...item, content: finalContent, streaming: false } : item));
      setAiStatus((current) => ({ ...current, state: 'online' }));
    } catch (error) {
      if (!aliveRef.current || requestRef.current !== controller) return;
      if (stoppedRef.current) {
        setNotice(received ? 'Response stopped. The partial answer is kept above.' : 'Response stopped before any text arrived.');
        setMessages((current) => current.flatMap((item) => {
          if (item.id !== assistantId) return [item];
          return received ? [{ ...item, content: displayContent(), streaming: false, stopped: true }] : [];
        }));
        return;
      }
      setAiStatus((current) => ({ ...current, state: failureKind }));
      if (received) {
        const detail = error?.name === 'AbortError' ? 'Connection timed out before the response finished.' : 'The connection ended before the response finished.';
        const partial = `${displayContent()}\n\n_${detail}_`;
        setMessages((current) => current.map((item) => item.id === assistantId ? { ...item, streaming: false, error: true, content: partial } : item));
        setNotice('The live response was interrupted. You can try again or use the local guidance.');
      } else {
        const content = getLocalResponse(prompt, machine, latest, snapshot.freshness === 'last known');
        setMessages((current) => current.map((item) => item.id === assistantId ? { ...item, content, offline: true, streaming: false } : item));
        if (!failureNotice) setNotice('Live service unavailable. Showing local guidance from current telemetry.');
      }
    } finally {
      window.clearTimeout(timeout);
      window.cancelAnimationFrame(frameId);
      controller.abort();
      if (requestRef.current === controller) {
        requestRef.current = null;
        if (aliveRef.current) setIsStreaming(false);
      }
    }
  }, [input, latest, machine, snapshot]);

  const stopResponse = useCallback(() => {
    const controller = requestRef.current;
    if (!controller) return;
    stoppedRef.current = true;
    controller.abort();
  }, []);

  const stopVoice = useCallback(() => {
    try { voiceRef.current?.stop?.(); } catch { /* already stopped */ }
    setListening(false);
  }, []);

  const startVoice = () => {
    if (listening) {
      stopVoice();
      return;
    }
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      setNotice('Voice input is not supported by this browser. You can type your question instead.');
      return;
    }
    try {
      const recognition = new Recognition();
      voiceRef.current = recognition;
      recognition.lang = 'en-US';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        setListening(false);
        if (transcript) sendMessage(transcript);
      };
      recognition.onerror = (event) => {
        setListening(false);
        setNotice(event.error === 'not-allowed' ? 'Microphone access was denied. Check browser permissions or type your question.' : 'Voice capture ended unexpectedly. Please try again or type your question.');
      };
      recognition.onend = () => setListening(false);
      setNotice('');
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
      setNotice('Unable to start voice input. Check microphone permissions or type your question.');
    }
  };

  const clearChat = () => {
    requestRef.current?.abort();
    requestRef.current = null;
    stoppedRef.current = false;
    setIsStreaming(false);
    setMessages([]);
    setShowSuggested(true);
    setShowMenu(false);
    setShowAll(false);
    setNotice('');
    setCopiedId(null);
    window.setTimeout(() => inputRef.current?.focus(), 0);
  };

  const writeClipboard = async (value) => {
    if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
    await navigator.clipboard.writeText(value);
  };

  const copyMessage = async (id, content) => {
    try {
      await writeClipboard(content);
      setCopiedId(id);
      window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopiedId(null), 2200);
      setNotice('Response copied to clipboard.');
    } catch {
      setNotice('Could not access the clipboard. Select and copy the response manually.');
    }
  };

  const copyLast = async () => {
    setShowMenu(false);
    menuButtonRef.current?.focus();
    const last = [...messages].reverse().find((message) => message.role === 'ai' && message.content);
    if (!last) return;
    await copyMessage(last.id, last.content);
  };

  const exportChat = () => {
    setShowMenu(false);
    menuButtonRef.current?.focus();
    try {
      const sensors = latest ?? {};
      const report = [
        'RESILITWIN DIAGNOSTICS SESSION',
        `Asset: ${machine ?? 'Unspecified'} | ${new Date().toLocaleString()}`,
        `Source: ${sourceLabel(sensors.dataSource)} | Status: ${sensors.status ?? status ?? '—'} | Vibration: ${sensors.vibration ?? '—'} mm/s | Temperature: ${sensors.temperature ?? '—'}°C | Life index: ${sensors.rul ?? '—'} / 100`,
        '-'.repeat(60),
        ...messages.map((message) => `[${formatTime(message.ts)}] ${message.role === 'user' ? 'OPERATOR' : 'COPILOT'}${message.offline ? ' (LOCAL)' : ''}${message.stopped ? ' (STOPPED)' : ''}:\n${message.content}`),
      ].join('\n\n');
      const url = URL.createObjectURL(new Blob([report], { type: 'text/plain;charset=utf-8' }));
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `resilitwin-diagnostics-${safeFilename(machine)}-${Date.now()}.txt`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice('Session report exported.');
    } catch {
      setNotice('Could not export the session report. Please try again.');
    }
  };

  const handleThreadScroll = () => {
    const thread = threadRef.current;
    if (!thread) return;
    stickRef.current = thread.scrollHeight - thread.scrollTop - thread.clientHeight < STICK_THRESHOLD;
  };

  const closePanel = () => {
    setShowMenu(false);
    onClose();
  };

  const sensors = latest ?? {};
  const currentStatus = status ?? sensors.status ?? 'Awaiting data';
  const statusTone = currentStatus === 'CRITICAL' ? 'critical' : currentStatus === 'WARNING' ? 'warning' : currentStatus === 'NORMAL' ? 'normal' : 'idle';
  const messageCount = messages.length;
  const displayMessages = !showAll && messageCount > DISPLAY_LIMIT ? messages.slice(-DISPLAY_LIMIT) : messages;
  const hiddenCount = messageCount > DISPLAY_LIMIT && !showAll ? messageCount - DISPLAY_LIMIT : 0;
  const hasAssistantContent = messages.some((message) => message.role === 'ai' && message.content);
  return (
    <dialog
      ref={panelRef}
      className={`assistant-panel assistant-panel-${statusTone}`}
      aria-labelledby="assistant-title"
      onCancel={(event) => { event.preventDefault(); closePanel(); }}
      onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); closePanel(); } }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const box = event.currentTarget.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right) closePanel();
      }}
    >
      <header className="assistant-header">
        <InstrumentMark state={aiStatus.state} />
        <div className="assistant-heading">
          <h2 id="assistant-title">Diagnostics copilot</h2>
          <p className={`assistant-connection assistant-connection-${aiStatus.state}`} role="status" aria-live="polite">
            <StatusGlyph state={aiStatus.state} size={13} />
            <span>{connectionText}</span>
          </p>
        </div>
        <div className="assistant-header-actions">
          <div className="assistant-menu-wrap">
            <button
              ref={menuButtonRef}
              type="button"
              className="assistant-icon-button"
              aria-label="Session actions"
              aria-haspopup="menu"
              aria-expanded={showMenu}
              aria-controls="assistant-session-menu"
              onClick={() => setShowMenu((open) => !open)}
            >
              <Icon name="ellipsis" size={18} />
            </button>
            {showMenu && (
              <div ref={menuRef} id="assistant-session-menu" className="assistant-menu" role="menu" aria-label="Session actions">
                <button type="button" role="menuitem" onClick={copyLast} disabled={!hasAssistantContent}>
                  <Icon name="copy" size={15} />
                  <span>Copy latest response</span>
                </button>
                <button type="button" role="menuitem" onClick={exportChat} disabled={!messageCount}>
                  <Icon name="download" size={15} />
                  <span>Export session report</span>
                </button>
                <button type="button" role="menuitem" className="assistant-menu-danger" onClick={clearChat} disabled={!messageCount}>
                  <Icon name="trash" size={15} />
                  <span>Clear conversation</span>
                </button>
              </div>
            )}
          </div>
          <button type="button" className="assistant-icon-button assistant-close" aria-label="Close diagnostics copilot" onClick={closePanel}>
            <Icon name="close" size={18} />
          </button>
        </div>
      </header>

      <section className="assistant-asset-strip" aria-label="Selected asset and current condition">
        <div className="assistant-asset-info">
          <span className="assistant-section-kicker">{snapshot.freshness === 'last known' ? 'Last known readings' : latest ? sourceLabel(sensors.dataSource) : 'No readings'}</span>
          <strong className="assistant-asset-name" title={machine || 'Motor MK7'}>{machine || 'Motor MK7'}</strong>
        </div>
        <span className={`assistant-status assistant-status-${statusTone}`}>
          <StatusBeacon tone={statusTone} />
          {currentStatus}
        </span>
      </section>

      <div
        className="assistant-thread"
        ref={threadRef}
        onScroll={handleThreadScroll}
        aria-label="Conversation"
        role="region"
        tabIndex={0}
      >
        {aiAlerts.map((alert) => <AlertCard key={alert.id} alert={alert} onAck={() => onAckAlert?.(alert.id)} />)}
        {hiddenCount > 0 && (
          <button type="button" className="assistant-load-earlier" onClick={() => setShowAll(true)}>
            Load {hiddenCount} earlier messages
          </button>
        )}
        {messageCount === 0 && !aiAlerts.length && (
          <div className="assistant-welcome">
            <h3>Review a reading</h3>
            <p>Ask about a vibration event, a threshold, or the available data for this asset.</p>
          </div>
        )}
        {displayMessages.map((message) => (
          <Message key={message.id} msg={message} copied={copiedId === message.id} onCopy={copyMessage} />
        ))}
      </div>

      {showSuggested && !messageCount && (
        <section className="assistant-prompts" aria-label="Suggested questions">
          <div className="assistant-prompt-grid">
            {SUGGESTED.map(suggestion => (
              <button type="button" key={suggestion} className="assistant-prompt" onClick={() => sendMessage(suggestion)}>
                <span className="assistant-prompt-label">{suggestion}</span>
                <Icon name="arrow" size={13} className="assistant-prompt-icon" />
              </button>
            ))}
          </div>
        </section>
      )}

      <footer className="assistant-composer-wrap">
        {notice && (
          <div className="assistant-notice" role="status">
            <Icon name="note" size={15} className="assistant-notice-icon" />
            <span>{notice}</span>
            <button type="button" aria-label="Dismiss message" onClick={() => setNotice('')}>
              <Icon name="close" size={13} />
            </button>
          </div>
        )}
        <form className="assistant-composer" onSubmit={(event) => { event.preventDefault(); if (isStreaming) stopResponse(); else sendMessage(); }}>
          <textarea
            ref={inputRef}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                if (!isStreaming) sendMessage();
              }
            }}
            placeholder="Ask about this asset…"
            aria-label="Ask the diagnostics copilot"
            aria-describedby="assistant-composer-hint"
            rows={1}
            maxLength={MAX_PROMPT}
          />
          <div className="assistant-composer-foot">
            <VoicePill
              controlled
              listening={listening}
              disabled={isStreaming}
              size={30}
              reach={8}
              accentColor="var(--accent)"
              iconColor="var(--muted)"
              background="var(--surface-raised)"
              ariaLabel={listening ? 'Stop voice input' : 'Start voice input'}
              title={listening ? 'Stop voice input' : 'Voice input'}
              className="assistant-voice"
              onStart={startVoice}
              onStop={stopVoice}
            />
            <span className={`assistant-count${input.length ? ' is-visible' : ''}`} aria-hidden="true">
              {input.length} / {MAX_PROMPT}
            </span>
            {isStreaming ? (
              <ActionButton type="button" className="assistant-send assistant-send-stop" onClick={stopResponse} aria-label="Stop generating response">
                <Icon name="stop" size={13} />
                <span>Stop</span>
              </ActionButton>
            ) : (
              <ActionButton type="submit" className="assistant-send" disabled={!input.trim()} aria-label="Send message">
                <Icon name="send" size={16} />
                <span>Send</span>
              </ActionButton>
            )}
          </div>
        </form>
        <p id="assistant-composer-hint" className="assistant-composer-hint">
          <span><kbd>Enter</kbd> to send</span>
          <span><kbd>Shift</kbd><b>+</b><kbd>Enter</kbd> for a new line</span>
        </p>
      </footer>
    </dialog>
  );
}
