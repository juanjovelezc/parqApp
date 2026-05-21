import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';

export type Role = 'admin' | 'operator';

export interface Membership {
  parkingLot: { id: string; name: string; currency: string };
  role: Role;
}

interface State {
  loading: boolean;
  membership: Membership | null;
  refresh: () => Promise<void>;
}

const Ctx = createContext<State | undefined>(undefined);

export function MembershipProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [membership, setMembership] = useState<Membership | null>(null);

  const refresh = useCallback(async () => {
    if (!user) {
      setMembership(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data } = await supabase
      .from('parking_lot_members')
      .select('role, parking_lots ( id, name, currency )')
      .eq('user_id', user.id)
      .order('created_at')
      .limit(1)
      .maybeSingle();
    if (data && data.parking_lots) {
      const lot: any = Array.isArray(data.parking_lots) ? data.parking_lots[0] : data.parking_lots;
      setMembership({
        role: data.role as Role,
        parkingLot: { id: lot.id, name: lot.name, currency: lot.currency },
      });
    } else {
      setMembership(null);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return <Ctx.Provider value={{ loading, membership, refresh }}>{children}</Ctx.Provider>;
}

export function useMembership() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useMembership must be used within MembershipProvider');
  return ctx;
}
