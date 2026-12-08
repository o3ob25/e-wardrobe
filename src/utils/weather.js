export const CITIES = {
  hongkong: {
    id: 'hongkong',
    name: '香港',
    enName: 'Hong Kong',
    lat: 22.3193,
    lon: 114.1694,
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

export async function fetchCityWeather(cityId) {
  const city = CITIES[cityId] || CITIES.hongkong;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&current=temperature_2m,relative_humidity_2m,weather_code&timezone=auto`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const current = json?.current;
    if (!current || typeof current.temperature_2m !== 'number') {
      throw new Error('Invalid Open-Meteo response');
    }

    return {
      cityId: city.id,
      cityName: city.name,
      temp: Math.round(current.temperature_2m),
      humidity: Math.round(current.relative_humidity_2m ?? city.fallbackHumidity),
      condition: translateWmoCode(current.weather_code),
      isLive: true,
      fetchedAt: new Date().toLocaleTimeString('zh-HK', { hour: '2-digit', minute: '2-digit' }),
    };
  } catch (err) {
    console.warn(`[Weather] Open-Meteo fallback for ${city.name}:`, err?.message);
    return {
      cityId: city.id,
      cityName: city.name,
      temp: city.fallbackTemp,
      humidity: city.fallbackHumidity,
      condition: city.fallbackCondition,
      isLive: false,
      fetchedAt: '預設氣象',
    };
  }
}
