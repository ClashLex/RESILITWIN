import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch, postJson } from '../utils/api.js';

const INITIAL_MODE = { liveMode: false, deviceStatus: 'simulation', reachable: false };

/** Owns the server mode status and its mode/anomaly actions for one asset. */
export function useWorkspaceMode({ machine, enabled = true, isDemoMode, triggerLocalAnomaly, onNotice }) {
  const [modeState, setModeState] = useState({ machine, value: INITIAL_MODE });
  const [modeBusy, setModeBusy] = useState(false);
  const operation = useRef(null);
  const requests = useRef(new Set());
  const version = useRef(0);
  const currentMachine = useRef(machine);
  const callbacks = useRef({ isDemoMode, triggerLocalAnomaly, onNotice });
  callbacks.current = { isDemoMode, triggerLocalAnomaly, onNotice };
  currentMachine.current = machine;

  const mode = modeState.machine === machine ? modeState.value : INITIAL_MODE;

  const issue = useCallback(async (path, data, signal) => {
    const response = await postJson(path, data, { signal: AbortSignal.any([signal, AbortSignal.timeout(7000)]) });
    if (response.status === 401 || response.status === 403) throw new Error('Operator access is required. Add your token in Settings.');
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      throw new Error(body?.error || 'The server did not accept this change.');
    }
    return response.json();
  }, []);

  useEffect(() => {
    const owner = machine;
    const controller = new AbortController();
    let timer;
    version.current += 1;
    for (const request of requests.current) request.abort();
    requests.current.clear();
    operation.current = null;
    setModeBusy(false);

    if (!enabled) return () => controller.abort();

    async function refresh() {
      const requestVersion = version.current;
      try {
        const response = await apiFetch(`/api/mode?${new URLSearchParams({ machine: owner })}`, {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(6000)]),
        });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (typeof data.liveMode !== 'boolean') throw new Error();
        if (!controller.signal.aborted && currentMachine.current === owner && !operation.current && version.current === requestVersion) {
          setModeState({ machine: owner, value: { ...data, reachable: true } });
        }
      } catch {
        if (!controller.signal.aborted && currentMachine.current === owner && !operation.current && version.current === requestVersion) {
          setModeState(previous => {
            const value = previous.machine === owner ? previous.value : INITIAL_MODE;
            return { machine: owner, value: value.reachable ? { ...value, reachable: false } : value };
          });
        }
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(refresh, 3000);
      }
    }
    refresh();
    return () => {
      controller.abort();
      clearTimeout(timer);
      for (const request of requests.current) request.abort();
      requests.current.clear();
      operation.current = null;
    };
  }, [machine, enabled]);

  const toggleMode = useCallback(async () => {
    if (operation.current) return;
    if (!mode.reachable) {
      callbacks.current.onNotice?.('Device mode requires a connection to the telemetry server.');
      return;
    }
    const owner = machine;
    const controller = new AbortController();
    const task = { controller };
    requests.current.add(controller);
    operation.current = task;
    version.current += 1;
    setModeBusy(true);
    callbacks.current.onNotice?.('');
    try {
      const confirmed = await issue('/api/mode', { live: !mode.liveMode, machineId: owner }, controller.signal);
      if (!controller.signal.aborted && operation.current === task && currentMachine.current === owner) {
        setModeState({ machine: owner, value: { ...confirmed, reachable: true } });
      }
    } catch (error) {
      if (!controller.signal.aborted && operation.current === task && currentMachine.current === owner) callbacks.current.onNotice?.(error.message);
    } finally {
      if (operation.current === task) {
        operation.current = null;
        if (currentMachine.current === owner) setModeBusy(false);
      }
      requests.current.delete(controller);
    }
  }, [issue, machine, mode.liveMode, mode.reachable]);

  const triggerAnomaly = useCallback(async () => {
    callbacks.current.onNotice?.('');
    if (callbacks.current.isDemoMode && callbacks.current.triggerLocalAnomaly?.()) return;
    const owner = machine;
    const controller = new AbortController();
    requests.current.add(controller);
    try {
      await issue('/api/trigger-anomaly', { machine: owner }, controller.signal);
    } catch (error) {
      if (!controller.signal.aborted && currentMachine.current === owner) callbacks.current.onNotice?.(error.message);
    } finally {
      requests.current.delete(controller);
    }
  }, [issue, machine]);

  return { mode, modeBusy, toggleMode, triggerAnomaly };
}

export default useWorkspaceMode;
