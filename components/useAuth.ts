'use client';
import { useCallback, useEffect, useState } from 'react';
import { useAdminToken } from './AdminToken';

export interface Me { user: string | null; role: 'viewer' | 'operator' | 'admin' | null; authRequired: boolean; sessionsEnabled: boolean; usersExist: boolean }
/** สถานะผู้ใช้ปัจจุบัน + ส่วนหัวสำหรับเรียก API ที่ต้องมีสิทธิ์ (session cookie หรือรหัสผู้ดูแล) */
export function useAuth() {
  const [me, setMe] = useState<Me | null>(null); const [token, setToken] = useAdminToken();
  const reload = useCallback(() => { void fetch('/api/auth/me', { cache: 'no-store' }).then((r) => r.json()).then(setMe).catch(() => undefined); }, []);
  useEffect(reload, [reload]);
  const headers = () => (token ? { 'x-admin-token': token } : {}) as Record<string, string>;
  const can = (role: 'operator' | 'admin') => !!token || (me?.role != null && (me.role === 'admin' || (role === 'operator' && me.role === 'operator')));
  return { me, token, setToken, headers, can, reload };
}
