import { supabase } from './supabase';

export interface WhatsAppEntryPayload {
  to: string;
  type: 'entry' | 'exit';
  parkingName: string;
  licensePlate: string;
  time: string;
  amount?: number;
  currency?: string;
}

export async function sendWhatsApp(payload: WhatsAppEntryPayload) {
  const { data, error } = await supabase.functions.invoke('send-whatsapp', {
    body: payload,
  });
  if (error) {
    return { ok: false as const, error: error.message };
  }
  return data as { ok: boolean; messageId?: string; error?: string };
}
