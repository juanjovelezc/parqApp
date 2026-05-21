export function formatMoney(amount: number, currency = 'COP') {
  return amount.toLocaleString('es-CO', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  });
}

export function formatPlate(plate: string) {
  return plate.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7);
}

export function formatPhone(raw: string) {
  // colombiano por defecto +57
  const digits = raw.replace(/[^\d]/g, '');
  if (digits.length === 10) return `+57${digits}`;
  if (raw.startsWith('+')) return `+${digits}`;
  return digits.startsWith('57') ? `+${digits}` : `+57${digits}`;
}

export function formatDuration(minutes: number) {
  const m = Math.max(0, Math.floor(minutes));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  if (h < 24) return `${h}h ${rest}m`;
  const d = Math.floor(h / 24);
  return `${d}d ${h % 24}h`;
}

export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('es-CO', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}
