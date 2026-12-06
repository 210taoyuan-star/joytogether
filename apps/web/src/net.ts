import { useCallback, useEffect, useRef, useState } from 'react';
import type { Lang } from '../../../packages/game-rules/src/index.ts';
import type { Outgoing, RoomView } from '../../server/src/rooms.ts';

export type { RoomView };
export type Status = 'connecting' | 'open' | 'closed';
export type Notice = 'kicked' | null;

const SESSION_KEY = 'joy.session';

function loadSession(): { code: string; token: string } | null {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null');
    return s && typeof s.code === 'string' && typeof s.token === 'string' ? s : null;
  } catch {
    return null;
  }
}
function saveSession(code: string, token: string) {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ code, token }));
  } catch {
    /* ignore */
  }
}
function clearSession() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
}

function uid(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function useConnection(lang: Lang) {
  const [status, setStatus] = useState<Status>('connecting');
  const [room, setRoom] = useState<RoomView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const queue = useRef<string[]>([]);
  const langRef = useRef(lang);
  langRef.current = lang;

  useEffect(() => {
    let stopped = false;
    let retry = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let errTimer: ReturnType<typeof setTimeout> | undefined;

    const connect = () => {
      setStatus('connecting');
      const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
      wsRef.current = ws;
      ws.onopen = () => {
        retry = 0;
        setStatus('open');
        const s = loadSession();
        if (s) ws.send(JSON.stringify({ t: 'resume', code: s.code, token: s.token }));
        for (const m of queue.current.splice(0)) ws.send(m);
      };
      ws.onmessage = (e) => {
        let msg: Outgoing;
        try {
          msg = JSON.parse(e.data);
        } catch {
          return;
        }
        switch (msg.t) {
          case 'joined':
            saveSession(msg.code, msg.token);
            setNotice(null);
            return;
          case 'snapshot':
            setRoom(msg.room);
            return;
          case 'kicked':
            clearSession();
            setRoom(null);
            setNotice('kicked');
            return;
          case 'left':
            clearSession();
            setRoom(null);
            return;
          case 'error':
            if (msg.code === 'session_expired') {
              clearSession();
              setRoom(null);
            }
            setError(msg.code);
            clearTimeout(errTimer);
            errTimer = setTimeout(() => setError(null), 4000);
        }
      };
      ws.onclose = () => {
        if (wsRef.current === ws) wsRef.current = null;
        if (stopped) return;
        setStatus('closed');
        timer = setTimeout(connect, Math.min(8000, 1000 * 2 ** retry++));
      };
    };
    connect();
    return () => {
      stopped = true;
      clearTimeout(timer);
      clearTimeout(errTimer);
      wsRef.current?.close();
    };
  }, []);

  const send = useCallback((msg: Record<string, unknown>) => {
    const data = JSON.stringify({ ...msg, lang: langRef.current });
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(data);
    else queue.current.push(data);
  }, []);

  return {
    status,
    room,
    error,
    notice,
    clearError: () => setError(null),
    create: (name: string) => send({ t: 'create', name }),
    join: (code: string, name: string) => send({ t: 'join', code, name }),
    leave: () => send({ t: 'leave' }),
    host: (op: string, extra: Record<string, unknown> = {}) => send({ t: 'host', op, ...extra }),
    act: (action: Record<string, unknown>) => send({ t: 'action', id: uid(), action }),
  };
}

export type Conn = ReturnType<typeof useConnection>;
