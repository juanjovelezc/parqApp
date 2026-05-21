import { createClient } from './supabase-server';

export type Role = 'admin' | 'operator';

export interface CurrentMembership {
  parkingLot: {
    id: string;
    name: string;
    currency: string;
  };
  role: Role;
  userId: string;
}

/**
 * Devuelve el parqueadero "actual" del usuario (el primero al que pertenece)
 * y su rol en él. Soporta tanto admins como operadores.
 *
 * En el futuro, si un usuario pertenece a varios parqueaderos, se puede
 * persistir el "current_parking_lot_id" en una cookie o en profiles.
 */
export async function getCurrentMembership(): Promise<CurrentMembership | null> {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: member } = await supabase
    .from('parking_lot_members')
    .select('role, parking_lot_id, parking_lots ( id, name, currency )')
    .eq('user_id', user.id)
    .order('created_at')
    .limit(1)
    .maybeSingle();

  if (!member || !member.parking_lots) return null;
  const lot = Array.isArray(member.parking_lots) ? member.parking_lots[0] : member.parking_lots;
  return {
    parkingLot: { id: lot.id, name: lot.name, currency: lot.currency },
    role: member.role as Role,
    userId: user.id,
  };
}
