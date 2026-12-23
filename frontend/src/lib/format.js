// Pemformatan tampilan terpusat.
export function formatTime(iso) {
  if (!iso) return '-';
  return new Date(iso).toLocaleString('id-ID', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  });
}

export function formatHour(iso) {
  return new Date(iso).toLocaleTimeString('id-ID', {
    hour: '2-digit', minute: '2-digit',
  });
}

export function formatDecimal(value, digits = 1) {
  if (value === null || value === undefined) return '-';
  return Number(value).toLocaleString('id-ID', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

const TZ_LABEL = {
  'Asia/Jakarta': 'WIB',
  'Asia/Pontianak': 'WIB',
  'Asia/Makassar': 'WITA',
  'Asia/Jayapura': 'WIT',
};

export function formatUpdated(iso, timezone) {
  if (!iso) return '-';
  const date = new Date(iso);
  const clock = date.toLocaleTimeString('id-ID', {
    hour: '2-digit', minute: '2-digit', timeZone: timezone || undefined,
  });
  const label = TZ_LABEL[timezone] || '';
  const minutes = Math.max(0, Math.round((Date.now() - date.getTime()) / 60000));
  const relative = minutes < 1
    ? 'baru saja'
    : minutes < 60
      ? `${minutes} menit lalu`
      : `${Math.round(minutes / 60)} jam lalu`;
  return `${clock}${label ? ` ${label}` : ''} \u00B7 ${relative}`;
}

export const DEGREE = '\u00B0';