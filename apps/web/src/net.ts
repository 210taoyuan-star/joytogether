import { useCallback, useEffect, useRef, useState } from 'react';
import type { Lang } from '../../../packages/game-rules/src/client.ts';
import type { Outgoing, RoomView } from '../../server/src/rooms.ts';

export type { RoomView };
export type Status = 'connecting' | 'open' | 'closed';
export type Notice = 'kicked' | null;

export interface Me {
  name: string;
  email: string | null;
  guest: boolean;
  quota: { used: number; free: number; left: number };
}

async function api(path: string, body?: Record<string, unknown>): Promise<Me> {
  const r = await fetch(path, {
    method: body ? 'POST' : 'GET',
    credentials: 'same-origin',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json().catch(() => ({ code: 'server_error' }));
  if (!r.ok) throw new Error(typeof data.code === 'string' ? data.code : 'server_error');
  return data as Me;
}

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
  const [me, setMe] = useState<Me | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const queue = useRef<string[]>([]);
  const langRef = useRef(lang);
  langRef.current = lang;

  useEffect(() => {
    let stopped = false;
    let retry = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let errTimer: ReturnType<typeof setTimeout> | undefined;

    const connect = async () => {
      setStatus('connecting');
      // 先拿到身分 cookie（沒有就建立訪客），WebSocket 連線才會帶著它
      try {
        const m = await api('/api/v1/me');
        if (!stopped) setMe(m);
      } catch {
        /* 離線時照樣連線，只是不計額度 */
      }
      if (stopped) return;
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
        timer = setTimeout(() => void connect(), Math.min(8000, 1000 * 2 ** retry++));
      };
    };
    void connect();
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

  /** 登入、註冊、登出後重連 WebSocket，讓伺服器用新的身分建房或加入。 */
  const account = useCallback(async (path: string, body: Record<string, unknown>) => {
    const m = await api(path, body);
    setMe(m);
    wsRef.current?.close();
    return m;
  }, []);

  const refreshMe = useCallback(async () => {
    try {
      setMe(await api('/api/v1/me'));
    } catch {
      /* ignore */
    }
  }, []);

  return {
    status,
    me,
    refreshMe,
    register: (email: string, password: string, name: string) => account('/api/v1/auth/register', { email, password, name }),
    login: (email: string, password: string) => account('/api/v1/auth/login', { email, password }),
    logout: () => account('/api/v1/auth/logout', {}),
    adDone: () => send({ t: 'adDone' }),
    room,
    error,
    notice,
    clearError: () => setError(null),
    create: (name: string) => send({ t: 'create', name }),
    join: (code: string, name: string) => send({ t: 'join', code, name }),
    leave: () => send({ t: 'leave' }),
    sitOut: () => send({ t: 'sitOut' }),
    host: (op: string, extra: Record<string, unknown> = {}) => send({ t: 'host', op, ...extra }),
    act: (action: Record<string, unknown>) => send({ t: 'action', id: uid(), action }),
    photoConsent: (ok: boolean) => send({ t: 'photoConsent', ok }),
    verifyCode: (code: string) => send({ t: 'verifyCode', code }),
  };
}

export type Conn = ReturnType<typeof useConnection>;
