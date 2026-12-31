export const CITIES = {
  hongkong: {
    id: 'hongkong',
    name: '屯門',
    enName: 'Tuen Mun, Hong Kong',
    lat: 22.3908,
    lon: 113.9725,
    fallbackTemp: 19,
    fallbackHumidity: 74,
    fallbackCondition: '多雲微涼',
  },
  fukuoka: {
    id: 'fukuoka',
    name: '福岡',
    enName: 'Fukuoka',
    lat: 33.5902,
    lon: 130.4017,
    fallbackTemp: 11,
    fallbackHumidity: 62,
    fallbackCondition: '清涼晴朗',
  },
};

export function translateHkoIcon(iconCode) {
  const code = Number(iconCode);
  if (code === 50) return '陽光普照';
  if (code === 51) return '陽光間中有雲';
  if (code === 52) return '短暫時間有陽光';
  if (code === 53 || code === 54) return '陽光間中有驟雨';
  if (code === 60) return '多雲';
  if (code === 61) return '密雲';
  if (code === 62) return '微雨';
  if (code === 63) return '有雨';
  if (code === 64) return '大雨';
  if (code === 65) return '雷暴';
  if (code >= 70 && code <= 77) return '天色良好';
  if (code === 80) return '大風';
  if (code === 81) return '乾燥';
  if (code === 82) return '潮濕';
  if (code >= 83 && code <= 85) return '有霧微潮';
  if (code === 90 || code === 91) return '酷熱晴朗';
  if (code === 92 || code === 93) return '天氣寒冷';
  return '多雲微涼';
}

export function translateWmoCode(code) {
  if (code === 0) return '晴朗無雲';
  if (code === 1 || code === 2) return '晴間多雲';
  if (code === 3) return '陰天多雲';
  if (code === 45 || code === 48) return '有霧微潮';
  if (code >= 51 && code <= 57) return '毛毛細雨';
  if (code >= 61 && code <= 67) return '有雨偏濕';
  if (code >= 71 && code <= 77) return '降雪寒冷';
  if (code >= 80 && code <= 82) return '陣雨';
  if (code >= 95) return '雷雨';
  return '多雲';
}

import {
  isManualOfflineActive,
  loadCachedWeatherSync,
  saveCachedWeather,
  WEAK_SIGNAL_TIMEOUT_MS,
} from './offlineStore';

async function fetchHkoTuenMunWeather(timeoutMs = WEAK_SIGNAL_TIMEOUT_MS) {
  const url = 'https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=rhrread&lang=tc';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) throw new Error(`HKO HTTP ${res.status}`);
    const json = await res.json();
    const tempList = Array.isArray(json?.temperature?.data) ? json.temperature.data : [];
    const tuenMunEntry =
      tempList.find((d) => d?.place === '屯門') ||
      tempList.find((d) => d?.place === '香港天文台') ||
      tempList[0];
    if (!tuenMunEntry || typeof tuenMunEntry.value !== 'number') {
      throw new Error('Invalid HKO temperature payload');
    }
    const humVal = json?.humidity?.data?.[0]?.value;
    const iconCode = Array.isArray(json?.icon) ? json.icon[0] : json?.icon;
    const now = new Date();
    return {
      cityId: 'hongkong',
      cityName: '屯門',
      temp: Math.round(tuenMunEntry.value),
      humidity:
        typeof humVal === 'number' ? Math.round(humVal) : CITIES.hongkong.fallbackHumidity,
      condition: translateHkoIcon(iconCode),
      source: 'hko',
      isLive: true,
      fetchedAt: now.toLocaleTimeString('zh-HK', { hour: '2-digit', minute: '2-digit' }),
      fetchedAtIso: now.toISOString(),
    };
  } catch (err) {
    clearTimeout(timeout);
    throw err;
  }
}

export async function fetchCityWeather(cityId, { timeoutMs = 4500 } = {}) {
  const city = CITIES[cityId] || CITIES.hongkong;
  const cached = loadCachedWeatherSync(city.id);

  // Strictly block outbound weather fetches when manual offline or browser offline
  if (
    isManualOfflineActive() ||
    (typeof navigator !== 'undefined' && navigator.onLine === false)
  ) {
    if (cached) {
      return { ...cached, isLive: false, isCached: true };
    }
    return {
      cityId: city.id,
      cityName: city.name,
      temp: city.fallbackTemp,
      humidity: city.fallbackHumidity,
      condition: city.fallbackCondition,
      source: 'fallback',
      isLive: false,
      isCached: true,
      fetchedAt: '預設氣象',
    };
  }

  if (city.id === 'hongkong') {
    try {
      const liveHko = await fetchHkoTuenMunWeather(timeoutMs);
      saveCachedWeather(city.id, liveHko).catch(() => {});
      return liveHko;
    } catch (hkoErr) {
      console.warn('[Weather] HKO API fallback to Open-Meteo:', hkoErr?.message);
    }
  }

  const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&current=temperature_2m,relative_humidity_2m,weather_code&timezone=auto`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const current = json?.current;
    if (!current || typeof current.temperature_2m !== 'number') {
      throw new Error('Invalid Open-Meteo response');
    }

    const now = new Date();
    const liveData = {
      cityId: city.id,
      cityName: city.name,
      temp: Math.round(current.temperature_2m),
      humidity: Math.round(current.relative_humidity_2m ?? city.fallbackHumidity),
      condition: translateWmoCode(current.weather_code),
      source: 'open-meteo',
      isLive: true,
      fetchedAt: now.toLocaleTimeString('zh-HK', { hour: '2-digit', minute: '2-digit' }),
      fetchedAtIso: now.toISOString(),
    };
    saveCachedWeather(city.id, liveData).catch(() => {});
    return liveData;
  } catch (err) {
    console.warn(`[Weather] Open-Meteo fallback for ${city.name}:`, err?.message);
    if (cached) {
      return { ...cached, isLive: false, isCached: true };
    }
    return {
      cityId: city.id,
      cityName: city.name,
      temp: city.fallbackTemp,
      humidity: city.fallbackHumidity,
      condition: city.fallbackCondition,
      source: 'fallback',
      isLive: false,
      fetchedAt: '預設氣象',
    };
  }
}
