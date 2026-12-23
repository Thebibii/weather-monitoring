import {
  Sun,
  CloudSun,
  Cloud,
  CloudFog,
  CloudDrizzle,
  CloudRain,
  CloudLightning,
  CloudSnow,
} from 'lucide-react';

// Ikon kondisi cuaca sebagai SVG, bukan emoji.
const CONDITION_ICONS = {
  Cerah: Sun,
  'Cerah berawan': CloudSun,
  'Berawan sebagian': CloudSun,
  Mendung: Cloud,
  Kabut: CloudFog,
  Gerimis: CloudDrizzle,
  Hujan: CloudRain,
  'Hujan deras': CloudRain,
  'Badai petir': CloudLightning,
  Salju: CloudSnow,
};

const CODE_ICONS = [
  [[0], Sun],
  [[1, 2], CloudSun],
  [[3], Cloud],
  [[45, 48], CloudFog],
  [[51, 53, 55, 56, 57], CloudDrizzle],
  [[61, 63, 65, 66, 67, 80, 81, 82], CloudRain],
  [[71, 73, 75, 77, 85, 86], CloudSnow],
  [[95, 96, 99], CloudLightning],
];

export function ConditionIcon({ condition, code, size = 22, strokeWidth = 1.8 }) {
  const byCode = CODE_ICONS.find(([codes]) => codes.includes(code))?.[1];
  const Icon = byCode || CONDITION_ICONS[condition] || CloudSun;
  return <Icon size={size} strokeWidth={strokeWidth} aria-hidden="true" />;
}

// Tema langit mengikuti kode cuaca WMO dan waktu observasi.
export function skyTheme(weather) {
  if (!weather) return 'theme-cloudy';
  const code = weather.current.weather_code;
  const hour = weather.current.observed_at
    ? new Date(weather.current.observed_at).getHours()
    : new Date().getHours();
  const night = hour < 6 || hour >= 18;
  if (code >= 95) return 'theme-storm';
  if ((code >= 51 && code <= 82) || code === 80 || code === 81) return 'theme-rain';
  if (night) return 'theme-night';
  if (code === 0 || code === 1) return 'theme-clear';
  if (code === 45 || code === 48) return 'theme-fog';
  return 'theme-cloudy';
}