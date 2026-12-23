import { Droplets, Wind, Thermometer, Gauge, Umbrella, Sunrise, Sunset, Sun } from 'lucide-react';
import { DEGREE, formatHour, formatTime } from '../lib/format';
import { ConditionIcon } from './icons';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export default function Forecast({ weather, loading }) {
  if (!weather) {
    return loading ? (
      <Card className="glass-card glass" aria-hidden="true">
        <Skeleton className="skeleton-title" />
        <Skeleton className="skeleton-block" />
      </Card>
    ) : null;
  }
  const hourly = weather.forecast?.hourly;
  const hourlyItems = hourly?.time
    ? hourly.time.slice(0, 24).map((time, i) => ({
      time,
      temperature: hourly.temperature_2m?.[i],
      rain: hourly.precipitation_probability?.[i],
    }))
    : [];
  const daily = weather.forecast?.daily;
  const dailyItems = daily?.time
    ? daily.time.map((time, i) => ({
      time,
      max: daily.temperature_2m_max?.[i],
      min: daily.temperature_2m_min?.[i],
      rain: daily.precipitation_probability_max?.[i],
    }))
    : [];
  const weekMin = Math.min(...dailyItems.map((d) => d.min));
  const weekMax = Math.max(...dailyItems.map((d) => d.max));
  const span = Math.max(weekMax - weekMin, 1);

  const metrics = [
    { icon: Droplets, label: 'Kelembapan', value: `${weather.current.humidity}%` },
    { icon: Wind, label: 'Angin', value: `${weather.current.wind_speed} km/j` },
    {
      icon: Thermometer,
      label: 'Terasa seperti',
      value: `${Math.round(weather.current.apparent_temperature)}${DEGREE}C`,
    },
    {
      icon: Gauge,
      label: 'Tekanan',
      value: weather.current.pressure ? `${Math.round(weather.current.pressure)} hPa` : '-',
    },
  ];

  return (
    <>
      <section className="metrics">
        {metrics.map(({ icon: Icon, label, value }) => (
          <Card key={label} className="metric glass">
            <span className="metric-label">
              <Icon size={14} strokeWidth={2.1} aria-hidden="true" />
              {label}
            </span>
            <strong>{value}</strong>
          </Card>
        ))}
      </section>

      <Card className="glass-card glass">
        <h2>Prakiraan per jam</h2>
        <div className="hourly">
          {hourlyItems.map((item, index) => (
            <div key={item.time} className={`hour ${index === 0 ? 'is-now' : ''}`}>
              <span>{index === 0 ? 'Kini' : formatHour(item.time)}</span>
              <ConditionIcon code={item.code} condition={weather.current.condition} size={20} />
              <strong>{Math.round(item.temperature)}{DEGREE}</strong>
              <small>
                <Umbrella size={11} strokeWidth={2.2} aria-hidden="true" />
                {item.rain ?? 0}%
              </small>
            </div>
          ))}
        </div>
      </Card>

      <Card className="glass-card glass">
        <h2>7 hari ke depan</h2>
        <ul className="daily">
          {dailyItems.map((item, index) => {
            const left = ((item.min - weekMin) / span) * 100;
            const width = Math.max(((item.max - item.min) / span) * 100, 8);
            return (
              <li key={item.time}>
                <span className="daily-day">
                  {index === 0
                    ? 'Hari ini'
                    : new Date(item.time).toLocaleDateString('id-ID', { weekday: 'short' })}
                </span>
                <span className="daily-rain">
                  <Umbrella size={12} strokeWidth={2.2} aria-hidden="true" />
                  {item.rain ?? 0}%
                </span>
                <span className="daily-min">{Math.round(item.min)}{DEGREE}</span>
                <span className="range" aria-hidden="true">
                  <span className="range-fill" style={{ left: `${left}%`, width: `${width}%` }} />
                </span>
                <span className="daily-max">{Math.round(item.max)}{DEGREE}</span>
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}
