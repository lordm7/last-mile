'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { API_URL } from './api';
import { adminFetch, clearToken, UNAUTHORIZED_EVENT } from './session';

export interface AdminOrder {
  id: string;
  code: string;
  customerName: string;
  customerPhone: string;
  address: string;
  lat: number | null;
  lng: number | null;
  status: string;
  failureReason: string | null;
  driverId: string | null;
  driver?: { id: string; name: string } | null;
  trackingToken: string;
  scheduledFor: string | null;
  parentOrderId: string | null;
  addressDeadline: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Apply one pushed update to the list: replace by id (unless stale), or add new orders on top. */
export function mergeOrder(list: AdminOrder[], incoming: AdminOrder): AdminOrder[] {
  const i = list.findIndex((o) => o.id === incoming.id);
  if (i === -1) return [incoming, ...list];
  const current = list[i];
  if (new Date(incoming.updatedAt) < new Date(current.updatedAt)) return list;
  const driver = incoming.driver ?? (incoming.driverId === current.driverId ? current.driver : null);
  const next = list.slice();
  next[i] = { ...incoming, driver };
  return next;
}

/** Orders list kept fresh over the /live socket; refetches whenever the socket (re)connects. */
export function useLiveOrders(token: string | null) {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [online, setOnline] = useState(false);
  const [error, setError] = useState('');
  const socketRef = useRef<Socket | null>(null);

  const refresh = useCallback(async () => {
    try {
      setOrders(await adminFetch<AdminOrder[]>('/orders'));
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load orders');
    }
  }, []);

  useEffect(() => {
    if (!token) return;
    void refresh();
    const socket = io(`${API_URL}/live`, { auth: { token }, transports: ['websocket'] });
    socketRef.current = socket;
    socket.on('ready', () => {
      setOnline(true);
      void refresh();
    });
    socket.on('disconnect', (reason: string) => {
      setOnline(false);
      // The gateway only drops a client itself when its token is rejected; socket.io won't retry that.
      if (reason === 'io server disconnect') {
        clearToken();
        window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
      }
    });
    socket.on('order.updated', (order: AdminOrder) => setOrders((list) => mergeOrder(list, order)));
    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [token, refresh]);

  return { orders, online, error, refresh };
}
