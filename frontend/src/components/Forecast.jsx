import { DEGREE, formatHour, formatTime } from '../lib/format';

export default function Forecast({ weather }) {
  if (!weather) return null;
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

  return (
    <>
      <section className="card">
        <h2>Detail saat ini</h2>
        <div className="metrics">
          <div><span>Kelembapan</span><strong>{weather.current.humidity}%</strong></div>
          <div><span>Angin</span><strong>{weather.current.wind_speed} km/j</strong></div>
          <div><span>Terasa seperti</span><strong>{Math.round(weather.current.apparent_temperature)}{DEGREE}C</strong></div>
          <div><span>Diamati</span><strong>{formatTime(weather.current.observed_at)}</strong></div>
        </div>
      </section>
      <section className="card">
        <h2>Prakiraan per jam</h2>
        <div className="hourly">
          {hourlyItems.map((item) => (
            <div key={item.time} className="hour">
              <span>{formatHour(item.time)}</span>
              <strong>{Math.round(item.temperature)}{DEGREE}</strong>
              <small>{item.rain ?? 0}% hujan</small>
            </div>
          ))}
        </div>
      </section>
      <section className="card">
        <h2>7 hari ke depan</h2>
        <ul className="daily">
          {dailyItems.map((item) => (
            <li key={item.time}>
              <span>{new Date(item.time).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short' })}</span>
              <span>{item.rain ?? 0}% hujan</span>
              <strong>{Math.round(item.min)}{DEGREE} â€“ {Math.round(item.max)}{DEGREE}</strong>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}