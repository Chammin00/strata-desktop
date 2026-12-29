import {
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudRain,
  CloudSun,
  Droplets,
  Moon,
  Sun,
  Wind,
} from 'lucide-react';

export interface WeatherHeroData {
  tempF: number;
  feelsLikeF?: number;
  highF: number;
  lowF: number;
  humidity?: number;
  windMph?: number;
  isDay?: boolean;
  condition: string;
  code: number;
  hourly: Array<{ label: string; tempF: number; code: number }>;
}

interface RealisticWeatherHeroProps {
  timeLabel: string;
  dateLabel: string;
  hour24: number;
  weather: WeatherHeroData;
  isCover: boolean;
  onPrevWidget: () => void;
  onNextWidget: () => void;
  onOpenWeather: () => void;
}

type SkyMood = 'day-clear' | 'golden' | 'night' | 'cloudy' | 'rain' | 'storm' | 'snow';

function resolveSkyMood(code: number, hour24: number, isDay?: boolean): SkyMood {
  if (code >= 95) return 'storm';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  const night = typeof isDay === 'boolean' ? !isDay : hour24 < 6 || hour24 >= 20;
  if (night) return 'night';
  if (code >= 3 && code <= 48) return 'cloudy';
  if (hour24 === 6 || hour24 === 7 || hour24 === 17 || hour24 === 18 || hour24 === 19) {
    return 'golden';
  }
  return 'day-clear';
}

function renderMiniWxIcon(code: number, size: number) {
  if (code === 0) return <Sun size={size} color="#fde047" />;
  if (code <= 3) return <CloudSun size={size} color="#fef08a" />;
  if (code >= 51) return <CloudRain size={size} color="#93c5fd" />;
  return <Cloud size={size} color="#e2e8f0" />;
}

const RAIN_DROPS = [
  { left: '8%', delay: '0s', dur: '0.78s' },
  { left: '19%', delay: '-0.3s', dur: '0.68s' },
  { left: '31%', delay: '-0.5s', dur: '0.84s' },
  { left: '44%', delay: '-0.18s', dur: '0.72s' },
  { left: '57%', delay: '-0.62s', dur: '0.76s' },
  { left: '69%', delay: '-0.25s', dur: '0.82s' },
  { left: '81%', delay: '-0.42s', dur: '0.7s' },
  { left: '92%', delay: '-0.1s', dur: '0.8s' },
];

const STARS = [
  { left: '14%', top: '20%', delay: '0s' },
  { left: '29%', top: '14%', delay: '0.8s' },
  { left: '48%', top: '24%', delay: '1.5s' },
  { left: '64%', top: '16%', delay: '0.4s' },
  { left: '78%', top: '26%', delay: '1.9s' },
  { left: '88%', top: '14%', delay: '1.1s' },
];

export function RealisticWeatherHero({
  timeLabel,
  dateLabel,
  hour24,
  weather,
  isCover,
  onPrevWidget,
  onNextWidget,
  onOpenWeather,
}: RealisticWeatherHeroProps) {
  const mood = resolveSkyMood(weather.code, hour24, weather.isDay);
  const tempSpan = Math.max(1, weather.highF - weather.lowF);
  const tempPct = Math.max(8, Math.min(92, Math.round(((weather.tempF - weather.lowF) / tempSpan) * 100)));
  const showSun = mood === 'day-clear' || mood === 'golden';
  const showMoon = mood === 'night';
  const showClouds = mood === 'cloudy' || mood === 'rain' || mood === 'storm' || weather.code >= 2;
  const showRain = mood === 'rain' || mood === 'storm';
  const showSnow = mood === 'snow';

  return (
    <div className={`wx-hero-card is-mood-${mood}`}>
      {/* Living Realistic Atmospheric Sky Backdrop */}
      <div className="wx-sky-stage" aria-hidden="true">
        {showSun && (
          <div className="wx-sun-wrap">
            <div className="wx-sun-halo" />
            <div className="wx-sun-core" />
          </div>
        )}
        {showMoon && (
          <>
            <div className="wx-moon-wrap">
              <div className="wx-moon-glow" />
              <Moon size={22} color="#fef3c7" fill="#fef3c7" className="wx-moon-icon" />
            </div>
            {STARS.map((s, idx) => (
              <span
                key={idx}
                className="wx-star"
                style={{ left: s.left, top: s.top, animationDelay: s.delay }}
              />
            ))}
          </>
        )}
        {showClouds && (
          <>
            <div className="wx-cloud wx-cloud-1" />
            <div className="wx-cloud wx-cloud-2" />
          </>
        )}
        {showRain && (
          <div className="wx-rain-layer">
            {RAIN_DROPS.map((drop, idx) => (
              <span
                key={idx}
                className="wx-raindrop"
                style={{ left: drop.left, animationDelay: drop.delay, animationDuration: drop.dur }}
              />
            ))}
          </div>
        )}
        {mood === 'storm' && <div className="wx-lightning-flash" />}
        {showSnow && (
          <div className="wx-snow-layer">
            {RAIN_DROPS.map((flake, idx) => (
              <span
                key={idx}
                className="wx-snowflake"
                style={{ left: flake.left, animationDelay: flake.delay }}
              />
            ))}
          </div>
        )}
        <div className="wx-horizon-ridge" />
        <div className="wx-readability-scrim" />
      </div>

      {/* Foreground Crisp Editorial Content */}
      <div className="wx-hero-content">
        <div className="wx-hero-top-row">
          <button
            type="button"
            className="wx-hero-cond-btn"
            onClick={onOpenWeather}
            aria-label="Open full weather forecast"
          >
            {renderMiniWxIcon(weather.code, 13)}
            <span>
              {dateLabel} · {weather.condition}
            </span>
          </button>
          <div className="wx-hero-arrows">
            <button
              type="button"
              className="wx-arrow-btn"
              onClick={onPrevWidget}
              aria-label="Previous widget"
            >
              <ChevronLeft size={13} />
            </button>
            <button
              type="button"
              className="wx-arrow-btn"
              onClick={onNextWidget}
              aria-label="Next widget"
            >
              <ChevronRight size={13} />
            </button>
          </div>
        </div>

        <div className="wx-hero-main">
          <div className="wx-hero-left">
            <h1 className="wx-hero-clock oneui-tabular">{timeLabel}</h1>
            <div className="wx-hero-metrics oneui-tabular">
              <span>Feels {weather.feelsLikeF ?? weather.tempF}°</span>
              {typeof weather.windMph === 'number' && (
                <span className="wx-metric-chip">
                  <Wind size={10} /> {weather.windMph} mph
                </span>
              )}
              {typeof weather.humidity === 'number' && (
                <span className="wx-metric-chip">
                  <Droplets size={10} /> {weather.humidity}%
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            className="wx-hero-right"
            onClick={onOpenWeather}
            aria-label={`Current temperature ${weather.tempF} degrees`}
          >
            <span className="wx-hero-temp oneui-tabular">{weather.tempF}°</span>
            <span className="wx-hero-range oneui-tabular">
              <span>{weather.lowF}°</span>
              <span className="oneui-temp-bar" style={{ width: isCover ? 34 : 44 }} aria-hidden="true">
                <span className="oneui-temp-bar-dot" style={{ left: `${tempPct}%` }} />
              </span>
              <span>{weather.highF}°</span>
            </span>
          </button>
        </div>

        {!isCover && weather.hourly.length > 0 && (
          <div className="wx-hourly-strip" aria-label="Hourly forecast">
            {weather.hourly.slice(0, 4).map((slot) => (
              <div key={slot.label} className="wx-hour-slot oneui-tabular">
                <span className="wx-hour-label">{slot.label}</span>
                {renderMiniWxIcon(slot.code, 12)}
                <span className="wx-hour-temp">{slot.tempF}°</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
