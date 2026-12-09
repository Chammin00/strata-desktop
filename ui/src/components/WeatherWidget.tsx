import { useCallback, useEffect, useState } from 'react';
import {
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Droplets,
  MapPin,
  RefreshCw,
  Sun,
  Wind,
  X,
} from 'lucide-react';

interface WeatherForecastSlot {
  label: string;
  temp: number;
  code: number;
}

interface WeatherData {
  city: string;
  temp: number;
  feelsLike: number;
  high: number;
  low: number;
  humidity: number;
  windSpeed: number;
  code: number;
  forecast: WeatherForecastSlot[];
  updatedAt: string;
}

interface WeatherWidgetProps {
  onClose: () => void;
  onSummaryChange?: (summary: string) => void;
}

const CITY_STORAGE_KEY = 'cham.weather.city.v1';
const UNIT_STORAGE_KEY = 'cham.weather.unit.v1';

function describeWeatherCode(code: number): string {
  if (code === 0) return 'Clear Sky';
  if (code <= 2) return 'Partly Cloudy';
  if (code === 3) return 'Overcast';
  if (code === 45 || code === 48) return 'Fog';
  if (code >= 51 && code <= 67) return 'Rain';
  if (code >= 71 && code <= 77) return 'Snow';
  if (code >= 80 && code <= 82) return 'Showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Fair';
}

function WeatherGlyph({ code, size = 24 }: { code: number; size?: number }) {
  if (code === 0) return <Sun size={size} strokeWidth={1.75} className="weather-glyph sun" />;
  if (code <= 2) return <CloudSun size={size} strokeWidth={1.75} className="weather-glyph sun" />;
  if (code === 3) return <Cloud size={size} strokeWidth={1.75} className="weather-glyph cloud" />;
  if (code === 45 || code === 48) return <CloudFog size={size} strokeWidth={1.75} className="weather-glyph cloud" />;
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return <CloudRain size={size} strokeWidth={1.75} className="weather-glyph rain" />;
  }
  if (code >= 71 && code <= 77) return <CloudSnow size={size} strokeWidth={1.75} className="weather-glyph snow" />;
  if (code >= 95) return <CloudLightning size={size} strokeWidth={1.75} className="weather-glyph storm" />;
  return <CloudSun size={size} strokeWidth={1.75} className="weather-glyph sun" />;
}

export function WeatherWidget({ onClose, onSummaryChange }: WeatherWidgetProps) {
  const [city, setCity] = useState<string>(() => {
    try {
      return window.localStorage.getItem(CITY_STORAGE_KEY) || 'Wylie, TX';
    } catch {
      return 'Wylie, TX';
    }
  });
  const [unit, setUnit] = useState<'F' | 'C'>(() => {
    try {
      return (window.localStorage.getItem(UNIT_STORAGE_KEY) as 'F' | 'C') || 'F';
    } catch {
      return 'F';
    }
  });
  const [editingCity, setEditingCity] = useState(false);
  const [cityDraft, setCityDraft] = useState(city);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchWeather = useCallback(async (targetCity: string, tempUnit: 'F' | 'C') => {
    setLoading(true);
    setError(null);
    try {
      let lat = 33.0151;
      let lon = -96.5389;
      let resolvedName = targetCity;

      const geoRes = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
          targetCity.split(',')[0].trim()
        )}&count=1&language=en&format=json`
      );
      if (geoRes.ok) {
        const geoJson = (await geoRes.json()) as {
          results?: Array<{ latitude: number; longitude: number; name: string; admin1?: string }>;
        };
        const hit = geoJson.results?.[0];
        if (hit) {
          lat = hit.latitude;
          lon = hit.longitude;
          resolvedName = hit.admin1 ? `${hit.name}, ${hit.admin1}` : hit.name;
        }
      }

      const unitParam = tempUnit === 'F' ? 'fahrenheit' : 'celsius';
      const windParam = tempUnit === 'F' ? 'mph' : 'kmh';
      const wxRes = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&hourly=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&temperature_unit=${unitParam}&wind_speed_unit=${windParam}&forecast_days=2&timezone=auto`
      );
      if (!wxRes.ok) throw new Error('Weather feed unavailable');

      const wx = (await wxRes.json()) as {
        current: {
          temperature_2m: number;
          relative_humidity_2m: number;
          apparent_temperature: number;
          weather_code: number;
          wind_speed_10m: number;
        };
        daily: {
          temperature_2m_max: number[];
          temperature_2m_min: number[];
        };
        hourly: {
          time: string[];
          temperature_2m: number[];
          weather_code: number[];
        };
      };

      const nowHour = new Date().getHours();
      const slots: WeatherForecastSlot[] = [];
      for (let step = 3; step <= 12; step += 3) {
        const idx = Math.min(nowHour + step, wx.hourly.time.length - 1);
        const dt = new Date(wx.hourly.time[idx]);
        const label = dt.toLocaleTimeString([], { hour: 'numeric' });
        slots.push({
          label,
          temp: Math.round(wx.hourly.temperature_2m[idx] ?? wx.current.temperature_2m),
          code: wx.hourly.weather_code[idx] ?? wx.current.weather_code,
        });
      }

      const nextData: WeatherData = {
        city: resolvedName,
        temp: Math.round(wx.current.temperature_2m),
        feelsLike: Math.round(wx.current.apparent_temperature),
        high: Math.round(wx.daily.temperature_2m_max[0] ?? wx.current.temperature_2m),
        low: Math.round(wx.daily.temperature_2m_min[0] ?? wx.current.temperature_2m),
        humidity: Math.round(wx.current.relative_humidity_2m),
        windSpeed: Math.round(wx.current.wind_speed_10m),
        code: wx.current.weather_code,
        forecast: slots,
        updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setWeather(nextData);
      onSummaryChange?.(`${nextData.temp}°${tempUnit}`);
    } catch {
      setError('Offline — tap refresh');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWeather(city, unit);
    const interval = window.setInterval(() => fetchWeather(city, unit), 15 * 60 * 1000);
    return () => window.clearInterval(interval);
  }, [city, unit, fetchWeather]);

  const toggleUnit = () => {
    const next = unit === 'F' ? 'C' : 'F';
    setUnit(next);
    try {
      window.localStorage.setItem(UNIT_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  const commitCity = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = cityDraft.trim();
    if (!cleaned) return;
    setCity(cleaned);
    setEditingCity(false);
    try {
      window.localStorage.setItem(CITY_STORAGE_KEY, cleaned);
    } catch {
      // ignore
    }
  };

  return (
    <aside className="weather-widget" aria-label="Cham GUI Weather Station">
      <div className="weather-head">
        {editingCity ? (
          <form className="weather-city-form" onSubmit={commitCity}>
            <input
              type="text"
              value={cityDraft}
              onChange={(e) => setCityDraft(e.target.value)}
              placeholder="City name..."
              autoFocus
              onBlur={() => setEditingCity(false)}
            />
          </form>
        ) : (
          <button
            type="button"
            className="weather-city-btn"
            onClick={() => {
              setCityDraft(city);
              setEditingCity(true);
            }}
            title="Click to change city"
          >
            <MapPin size={12} strokeWidth={2} />
            <span>{weather?.city ?? city}</span>
          </button>
        )}

        <div className="weather-head-actions">
          <button
            type="button"
            className="weather-mini-btn tabular"
            onClick={toggleUnit}
            title="Switch °F / °C"
          >
            °{unit}
          </button>
          <button
            type="button"
            className="weather-mini-btn"
            onClick={() => fetchWeather(city, unit)}
            title="Refresh weather"
            aria-label="Refresh weather"
          >
            <RefreshCw size={11} strokeWidth={2} className={loading ? 'spin' : ''} />
          </button>
          <button
            type="button"
            className="weather-mini-btn"
            onClick={onClose}
            title="Hide weather widget"
            aria-label="Hide weather widget"
          >
            <X size={11} strokeWidth={2} />
          </button>
        </div>
      </div>

      {error && !weather ? (
        <div className="weather-status">{error}</div>
      ) : (
        <>
          <div className="weather-hero">
            <div className="weather-hero-left">
              <WeatherGlyph code={weather?.code ?? 0} size={30} />
              <div className="weather-temp-stack">
                <span className="weather-temp tabular">
                  {weather ? `${weather.temp}°` : '--°'}
                </span>
                <span className="weather-cond">
                  {weather ? describeWeatherCode(weather.code) : 'Syncing...'}
                </span>
              </div>
            </div>
            <div className="weather-hi-lo tabular">
              <span>H {weather?.high ?? '--'}°</span>
              <span>L {weather?.low ?? '--'}°</span>
            </div>
          </div>

          <div className="weather-metrics tabular">
            <span>Feels {weather?.feelsLike ?? '--'}°</span>
            <span>
              <Droplets size={11} strokeWidth={2} />
              {weather?.humidity ?? '--'}%
            </span>
            <span>
              <Wind size={11} strokeWidth={2} />
              {weather?.windSpeed ?? '--'} {unit === 'F' ? 'mph' : 'km/h'}
            </span>
          </div>

          {weather && weather.forecast.length > 0 && (
            <div className="weather-forecast-strip">
              {weather.forecast.map((slot) => (
                <div key={slot.label} className="weather-slot">
                  <span className="weather-slot-time">{slot.label}</span>
                  <WeatherGlyph code={slot.code} size={14} />
                  <span className="weather-slot-temp tabular">{slot.temp}°</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </aside>
  );
}
