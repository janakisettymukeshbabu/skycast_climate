/* CONFIG — Open-Meteo (free, no API key needed) */

const GEO_URL = 'https://geocoding-api.open-meteo.com/v1/search';

const WEATHER_URL = 'https://api.open-meteo.com/v1/forecast';

/* DOM */

const cityInput = document.getElementById('city-input');

const searchBtn = document.getElementById('search-btn');

const statePrompt = document.getElementById('state-prompt');

const stateLoading = document.getElementById('state-loading');

const stateError = document.getElementById('state-error');

const weatherOut = document.getElementById('weather-output');

const errorTitle = document.getElementById('error-title');

const errorMsg = document.getElementById('error-msg');

const forecastGrid = document.getElementById('forecast-grid');

/* State helpers */

function showState(state) {

  statePrompt.style.display = 'none';

  stateLoading.style.display = 'none';

  stateError.style.display = 'none';

  weatherOut.classList.remove('visible');

  if (state === 'prompt') {
    statePrompt.style.display = 'flex';
  }

  if (state === 'loading') {
    stateLoading.style.display = 'flex';
  }

  if (state === 'error') {
    stateError.style.display = 'flex';
  }

  if (state === 'weather') {
    weatherOut.classList.add('visible');
  }
}

function showError(title, msg) {

  errorTitle.textContent = title;

  errorMsg.textContent = msg;

  showState('error');
}

/* WMO code → emoji */

function getWeatherIcon(code, isDay = 1) {

  if (code === 0) return isDay ? '☀️' : '🌙';

  if (code <= 2) return isDay ? '⛅' : '🌤';

  if (code === 3) return '☁️';

  if (code <= 49) return '🌫';

  if (code <= 59) return '🌦';

  if (code <= 69) return '🌧';

  if (code <= 79) return '❄️';

  if (code <= 82) return '🌧';

  if (code <= 86) return '🌨';

  if (code <= 99) return '⛈';

  return '🌡';
}

function getWeatherLabel(code) {

  if (code === 0) return 'Clear sky';

  if (code === 1) return 'Mainly clear';

  if (code === 2) return 'Partly cloudy';

  if (code === 3) return 'Overcast';

  if (code <= 49) return 'Foggy';

  if (code <= 59) return 'Drizzle';

  if (code <= 69) return 'Rainy';

  if (code <= 79) return 'Snowy';

  if (code <= 82) return 'Rain showers';

  if (code <= 86) return 'Snow showers';

  if (code <= 99) return 'Thunderstorm';

  return 'Unknown';
}

function fmtTime(isoStr) {

  return new Date(isoStr).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
}

function fmtDay(dateStr, idx) {

  if (idx === 0) {
    return 'Today';
  }

  return new Date(dateStr + 'T12:00:00')
    .toLocaleDateString('en-US', { weekday: 'short' });
}

function dewPoint(temp, humidity) {

  const a = 17.27;

  const b = 237.7;

  const alpha =
    ((a * temp) / (b + temp)) +
    Math.log(humidity / 100);

  return Math.round((b * alpha) / (a - alpha));
}

/* STEP 1 — Geocode */

async function geocodeCity(city) {

  const params = new URLSearchParams({
    name: city,
    count: 1,
    language: 'en',
    format: 'json'
  });

  const res = await fetch(`${GEO_URL}?${params}`);

  if (!res.ok) {
    throw new Error(`Geocoding failed (${res.status})`);
  }

  const data = await res.json();

  if (!data.results || data.results.length === 0) {
    throw new Error('CITY_NOT_FOUND');
  }

  const {
    name,
    country,
    latitude,
    longitude,
    timezone,
    country_code
  } = data.results[0];

  return {
    name,
    country,
    country_code,
    latitude,
    longitude,
    timezone
  };
}

/* STEP 2 — Fetch weather */

async function fetchWeather(lat, lon, timezone) {

  const params = new URLSearchParams({

    latitude: lat,

    longitude: lon,

    timezone: timezone,

    current: [
      'temperature_2m',
      'relative_humidity_2m',
      'apparent_temperature',
      'weather_code',
      'wind_speed_10m',
      'visibility',
      'surface_pressure',
      'is_day'
    ].join(','),

    daily: [
      'weather_code',
      'temperature_2m_max',
      'temperature_2m_min',
      'sunrise',
      'sunset'
    ].join(','),

    forecast_days: 5,

    wind_speed_unit: 'kmh',

    temperature_unit: 'celsius'
  });

  const res = await fetch(`${WEATHER_URL}?${params}`);

  if (!res.ok) {
    throw new Error(`Weather API failed (${res.status})`);
  }

  return await res.json();
}

/* STEP 3 — Render */

function renderWeather(geo, weather) {

  const c = weather.current;

  const d = weather.daily;

  document.getElementById('w-city').textContent = geo.name;

  document.getElementById('w-country').textContent =
    `${geo.country_code} · ${geo.timezone}`;

  document.getElementById('w-desc').textContent =
    getWeatherLabel(c.weather_code);

  document.getElementById('w-feels').textContent =
    `Feels like ${Math.round(c.apparent_temperature)}°C`;

  document.getElementById('w-temp').textContent =
    Math.round(c.temperature_2m);

  document.getElementById('w-range').textContent =
    `H: ${Math.round(d.temperature_2m_max[0])}°  L: ${Math.round(d.temperature_2m_min[0])}°`;

  document.getElementById('w-icon').textContent =
    getWeatherIcon(c.weather_code, c.is_day);

  document.getElementById('w-icon-label').textContent =
    getWeatherLabel(c.weather_code);

  const humidity = c.relative_humidity_2m;

  const windKph = Math.round(c.wind_speed_10m);

  const visKm = (c.visibility / 1000).toFixed(1);

  document.getElementById('w-humidity').textContent =
    `${humidity}%`;

  document.getElementById('w-wind').textContent =
    `${windKph} km/h`;

  document.getElementById('w-visibility').textContent =
    `${visKm} km`;

  setTimeout(() => {

    document.getElementById('bar-humidity').style.width =
      `${humidity}%`;

    document.getElementById('bar-wind').style.width =
      `${Math.min((windKph / 120) * 100, 100)}%`;

    document.getElementById('bar-visibility').style.width =
      `${Math.min((parseFloat(visKm) / 20) * 100, 100)}%`;

  }, 100);

  document.getElementById('w-sunrise').textContent =
    fmtTime(d.sunrise[0]);

  document.getElementById('w-sunset').textContent =
    fmtTime(d.sunset[0]);

  document.getElementById('w-pressure').textContent =
    `${Math.round(c.surface_pressure)} hPa`;

  document.getElementById('w-dew').textContent =
    `${dewPoint(c.temperature_2m, humidity)}°C`;

  forecastGrid.innerHTML = '';

  for (let i = 0; i < 5; i++) {

    const card = document.createElement('div');

    card.className =
      'fc-card' + (i === 0 ? ' today' : '');

    card.setAttribute('role', 'group');

    card.setAttribute(
      'aria-label',

      `${fmtDay(d.time[i], i)}: ${getWeatherLabel(d.weather_code[i])}, high ${Math.round(d.temperature_2m_max[i])}°, low ${Math.round(d.temperature_2m_min[i])}°`
    );

    card.innerHTML = `
      <span class="fc-day">${fmtDay(d.time[i], i)}</span>

      <span class="fc-icon" aria-hidden="true">
        ${getWeatherIcon(d.weather_code[i])}
      </span>

      <span class="fc-temp-high">
        ${Math.round(d.temperature_2m_max[i])}°
      </span>

      <span class="fc-temp-low">
        ${Math.round(d.temperature_2m_min[i])}°
      </span>

      <span class="fc-desc">
        ${getWeatherLabel(d.weather_code[i])}
      </span>
    `;

    forecastGrid.appendChild(card);
  }

  document.getElementById('w-updated').textContent =
    `Last updated: ${new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    })}`;

  showState('weather');
}

/* Main flow */

async function searchCity(city) {

  const trimmed = city.trim();

  if (!trimmed) return;

  showState('loading');

  try {

    const geo = await geocodeCity(trimmed);

    const weather = await fetchWeather(
      geo.latitude,
      geo.longitude,
      geo.timezone
    );

    renderWeather(geo, weather);

  } catch (err) {

    console.error('Weather fetch error:', err);

    if (err.message === 'CITY_NOT_FOUND') {

      showError(
        'City not found',

        `We couldn't find "${trimmed}". Check the spelling or try another city.`
      );

    } else if (!navigator.onLine) {

      showError(
        'No internet connection',

        'Please check your network and try again.'
      );

    } else {

      showError(
        'Failed to load weather',

        'The weather service may be temporarily unavailable. Please try again in a moment.'
      );
    }
  }
}

/* Events */

searchBtn.addEventListener('click', () => {
  searchCity(cityInput.value);
});

cityInput.addEventListener('keydown', e => {

  if (e.key === 'Enter') {
    searchCity(cityInput.value);
  }
});

document.querySelector('.quick-cities')
  .addEventListener('click', e => {

    const chip = e.target.closest('.quick-chip');

    if (!chip) return;

    cityInput.value = chip.dataset.city;

    searchCity(chip.dataset.city);
  });

/* Init */

window.addEventListener('DOMContentLoaded', () => {

  cityInput.value = 'Mumbai';

  searchCity('Mumbai');
});