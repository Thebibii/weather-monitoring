import { useRef } from 'react';
import {
  Droplets, Wind, Thermometer, Gauge, Umbrella, ChevronLeft, ChevronRight,
} from 'lucide-react';
import { DEGREE, formatHour, formatDecimal } from '../lib/format';
import { ConditionIcon } from './icons';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

export default function Forecast({ weather, loading }) {
  const hourlyRef = useRef(null);
  if (!weather) {
    return loading ? (
      <Card className="glass-card glass" aria-hidden="true">
        <Skeleton className="skeleton-title" />
        <Skeleton className="skeleton-block" />
      </Card>
    ) : null;
  }

  const hourly = weather.forecast?.hourly;
  let hourlyItems = [];
  if (hourly?.time) {
    const observed = weather.current.observed_at
      ? new Date(weather.current.observed_at).getTime()
      : Date.now();
    let start = hourly.time.findIndex((time) => new Date(time).getTime() > observed);
    start = start === -1 ? Math.max(hourly.time.length - 24, 0) : Math.max(start - 1, 0);
    hourlyItems = hourly.time.slice(start, start + 24).map((time, offset) => {
      const i = start + offset;
      return {
        time,
        temperature: offset === 0
          ? weather.current.temperature
          : hourly.temperature_2m?.[i],
        rain: hourly.precipitation_probability?.[i],
        code: hourly.weather_code?.[i],
      };
    });
  }

  const daily = weather.forecast?.daily;
  const dailyItems = daily?.time
    ? daily.time.map((time, i) => ({
      time,
      max: daily.temperature_2m_max?.[i],
      min: daily.temperature_2m_min?.[i],
      rain: daily.precipitation_probability_max?.[i],
      code: daily.weather_code?.[i],
    }))
    : [];
  const weekMin = Math.min(...dailyItems.map((d) => d.min));
  const weekMax = Math.max(...dailyItems.map((d) => d.max));
  const span = Math.max(weekMax - weekMin, 1);
  const pressure = weather.current.pressure;
  const pressureLabel = !pressure
    ? '-'
    : `${Math.round(pressure)} hPa \u00B7 ${pressure < 1000 ? 'rendah' : pressure > 1020 ? 'tinggi' : 'normal'}`;

  const metrics = [
    { icon: Droplets, label: 'Kelembapan', value: `${weather.current.humidity}%` },
    { icon: Wind, label: 'Angin', value: `${formatDecimal(weather.current.wind_speed)} km/jam` },
    {
      icon: Thermometer,
      label: 'Terasa seperti',
      value: `${Math.round(weather.current.apparent_temperature)}${DEGREE}C`,
    },
    { icon: Gauge, label: 'Tekanan', value: pressureLabel },
  ];

  function scrollHourly(direction) {
    hourlyRef.current?.scrollBy({ left: direction * 320, behavior: 'smooth' });
  }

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
        <div className="card-head">
          <h2>Prakiraan per jam</h2>
          <span className="hourly-nav">
            <Button type="button" variant="ghost" size="icon" className="icon-button" onClick={() => scrollHourly(-1)} aria-label="Geser prakiraan ke kiri">
              <ChevronLeft size={17} strokeWidth={2.2} aria-hidden="true" />
            </Button>
            <Button type="button" variant="ghost" size="icon" className="icon-button" onClick={() => scrollHourly(1)} aria-label="Geser prakiraan ke kanan">
              <ChevronRight size={17} strokeWidth={2.2} aria-hidden="true" />
            </Button>
          </span>
        </div>
        <div className="hourly" ref={hourlyRef}>
          {hourlyItems.map((item, index) => {
            const date = new Date(item.time);
            const dayLabel = date.toLocaleDateString('id-ID', { weekday: 'short' });
            return (
              <div key={item.time} className={`hour ${index === 0 ? 'is-now' : ''}`}>
                <span>{index === 0 ? 'Kini' : formatHour(item.time)}</span>
                {index > 0 && date.getHours() === 0 && <small className="hour-day">{dayLabel}</small>}
                <ConditionIcon code={item.code} condition={weather.current.condition} size={20} />
                <strong>{Math.round(item.temperature)}{DEGREE}</strong>
                <small title="Peluang hujan" aria-label={`Peluang hujan ${item.rain ?? 0} persen`}>
                  <Umbrella size={11} strokeWidth={2.2} aria-hidden="true" />
                  {item.rain ?? 0}%
                </small>
              </div>
            );
          })}
        </div>
        <p className="forecast-note">Persen di bawah suhu adalah peluang hujan.</p>
      </Card>

      <Card className="glass-card glass">
        <h2>7 hari ke depan</h2>
        <ul className="daily">
          {dailyItems.map((item, index) => {
            const left = ((item.min - weekMin) / span) * 100;
            const width = Math.max(((item.max - item.min) / span) * 100, 8);
            const date = new Date(`${item.time}T00:00:00`);
            return (
              <li key={item.time}>
                <span className="daily-day">
                  {index === 0
                    ? 'Hari ini'
                    : date.toLocaleDateString('id-ID', { weekday: 'short' })}
                  <small>{date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}</small>
                </span>
                <span className="daily-icon">
                  <ConditionIcon code={item.code} size={18} />
                </span>
                <span className="daily-rain" title="Peluang hujan">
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