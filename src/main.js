import { CapacitorHttp } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

const API_KEY = 'a4b5a6ff15168cf2e453a3dfd74e2d55';
const DEFAULT_CITY = 'Kyiv';
const WEATHER_URL = 'https://api.openweathermap.org/data/2.5/weather';
const FORECAST_URL = 'https://api.openweathermap.org/data/2.5/forecast';

function formatDateTime() {
    const now = new Date();
    const datePart = now.toLocaleDateString('uk-UA', {
        weekday: 'short',
        day: 'numeric',
        month: 'long',
    });
    const timePart = now.toLocaleTimeString('uk-UA', {
        hour: '2-digit',
        minute: '2-digit',
    });

    return `${datePart}, ${timePart}`;
}

function getHumidityLabel(humidity) {
    if (typeof humidity !== 'number') return '';
    if (humidity < 30) return 'Сухе повітря';
    if (humidity <= 60) return 'Комфортний рівень';
    return 'Підвищена вологість';
}

function getWindDirection(deg) {
    if (typeof deg !== 'number') return '';
    const dirs = ['Пн', 'Пн-Сх', 'Сх', 'Пд-Сх', 'Пд', 'Пд-Зх', 'Зх', 'Пн-Зх'];
    const index = Math.round(deg / 45) % 8;
    return `${dirs[index]} (${Math.round(deg)}°)`;
}

function formatPressureMmHg(hpa) {
    if (typeof hpa !== 'number') return '--';
    return `${Math.round(hpa * 0.750062)} мм рт.ст.`;
}

function formatSunTime(unixSeconds) {
    if (typeof unixSeconds !== 'number') return '--:--';
    return new Date(unixSeconds * 1000).toLocaleTimeString('uk-UA', {
        hour: '2-digit',
        minute: '2-digit',
    });
}

function formatDaylightDuration(sunriseSec, sunsetSec) {
    if (typeof sunriseSec !== 'number' || typeof sunsetSec !== 'number' || sunsetSec <= sunriseSec) {
        return '';
    }
    const totalMinutes = Math.round((sunsetSec - sunriseSec) / 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${hours} год ${minutes} хв`;
}

function getLocalDayKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function buildDailyForecast(forecastData) {
    const list = Array.isArray(forecastData?.list) ? forecastData.list : [];
    if (!list.length) return [];

    const todayKey = getLocalDayKey(new Date());
    const groups = new Map();

    for (const item of list) {
        if (typeof item.dt !== 'number') continue;
        const itemDate = new Date(item.dt * 1000);
        const dayKey = getLocalDayKey(itemDate);

        if (!groups.has(dayKey)) {
            groups.set(dayKey, {
                dayKey,
                date: itemDate,
                items: [],
            });
        }
        groups.get(dayKey).items.push(item);
    }

    const upcomingDays = Array.from(groups.values())
        .filter((group) => group.dayKey >= todayKey)
        .slice(0, 5);

    return upcomingDays.map((group, idx) => {
        let minTemp = Infinity;
        let maxTemp = -Infinity;
        let representative = group.items[0];
        let bestDiffToNoon = Infinity;

        for (const item of group.items) {
            if (typeof item.main?.temp_min === 'number' && item.main.temp_min < minTemp) {
                minTemp = item.main.temp_min;
            }
            if (typeof item.main?.temp_max === 'number' && item.main.temp_max > maxTemp) {
                maxTemp = item.main.temp_max;
            }
            if (typeof item.main?.temp === 'number') {
                if (item.main.temp < minTemp) minTemp = item.main.temp;
                if (item.main.temp > maxTemp) maxTemp = item.main.temp;
            }

            const hour = new Date(item.dt * 1000).getHours();
            const diffToNoon = Math.abs(hour - 12);
            if (diffToNoon < bestDiffToNoon) {
                bestDiffToNoon = diffToNoon;
                representative = item;
            }
        }

        const weekdayLabel = idx === 0
            ? 'Сьогодні'
            : group.date.toLocaleDateString('uk-UA', { weekday: 'short' });

        const dateLabel = group.date.toLocaleDateString('uk-UA', {
            day: 'numeric',
            month: 'short',
        });

        return {
            dayKey: group.dayKey,
            weekday: weekdayLabel,
            date: dateLabel,
            tempMin: Number.isFinite(minTemp) ? Math.round(minTemp) : '--',
            tempMax: Number.isFinite(maxTemp) ? Math.round(maxTemp) : '--',
            description: representative?.weather?.[0]?.description || '',
            icon: representative?.weather?.[0]?.icon || '',
        };
    });
}

async function showErrorToast(message) {
    const toast = document.querySelector('#errorToast');
    if (toast) {
        toast.message = message;
        await toast.present();
    }
}

class WeatherPage extends HTMLElement {
    constructor() {
        super();
        this.weather = null;
        this.dailyForecast = [];
        this.queryMode = 'city';
        this.cityQuery = DEFAULT_CITY;
        this.coords = null;
    }

    buildQueryParams() {
        const base = {
            units: 'metric',
            lang: 'uk',
            appid: API_KEY,
        };

        if (this.queryMode === 'coords' && this.coords) {
            return {
                ...base,
                lat: this.coords.lat,
                lon: this.coords.lon,
            };
        }

        return {
            ...base,
            q: this.cityQuery || DEFAULT_CITY,
        };
    }

    async fetchWeatherData() {
        const loader = document.querySelector('ion-loading');
        if (loader) await loader.present();

        try {
            const params = this.buildQueryParams();

            const [weatherRes, forecastRes] = await Promise.all([
                CapacitorHttp.get({ url: WEATHER_URL, params }),
                CapacitorHttp.get({ url: FORECAST_URL, params }),
            ]);

            if (weatherRes.status < 200 || weatherRes.status >= 300) {
                throw new Error(`HTTP помилка! Статус: ${weatherRes.status}`);
            }

            const data = weatherRes.data;
            this.weather = {
                city: data.name || this.cityQuery || DEFAULT_CITY,
                country: data.sys?.country || '',
                temp: Math.round(data.main?.temp),
                humidity: typeof data.main?.humidity === 'number' ? data.main.humidity : null,
                windSpeed: typeof data.wind?.speed === 'number' ? Number(data.wind.speed.toFixed(1)) : null,
                windDeg: typeof data.wind?.deg === 'number' ? data.wind.deg : null,
                pressure: typeof data.main?.pressure === 'number' ? data.main.pressure : null,
                sunrise: typeof data.sys?.sunrise === 'number' ? data.sys.sunrise : null,
                sunset: typeof data.sys?.sunset === 'number' ? data.sys.sunset : null,
                description: data.weather?.[0]?.description || '',
                icon: data.weather?.[0]?.icon || '',
                dateTime: formatDateTime(),
            };

            if (this.queryMode === 'city' && data.name) {
                this.cityQuery = data.name;
            }

            this.dailyForecast =
                forecastRes.status >= 200 && forecastRes.status < 300
                    ? buildDailyForecast(forecastRes.data)
                    : [];

            this.render();
            await Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
        } catch (error) {
            console.error('Помилка при отриманні погоди:', error);
            this.render();
            await showErrorToast('Не вдалося завантажити дані про погоду');
        } finally {
            if (loader) await loader.dismiss();
        }
    }

    async fetchByGps() {
        const loader = document.querySelector('ion-loading');
        if (loader) await loader.present();

        try {
            const perm = await Geolocation.checkPermissions().catch(() => null);
            if (perm && perm.location !== 'granted') {
                const req = await Geolocation.requestPermissions().catch(() => null);
                if (req && req.location !== 'granted') {
                    throw new Error('Доступ до геолокації не надано');
                }
            }

            const position = await Geolocation.getCurrentPosition({
                enableHighAccuracy: true,
                timeout: 10000,
            });

            this.coords = {
                lat: position.coords.latitude,
                lon: position.coords.longitude,
            };
            this.queryMode = 'coords';

            if (loader) await loader.dismiss();
            await this.fetchWeatherData();
        } catch (error) {
            console.error('Помилка GPS:', error);
            if (loader) await loader.dismiss();
            await showErrorToast('Не вдалося визначити локацію через GPS');
        }
    }

    async searchCity(rawCity) {
        const trimmed = (rawCity || '').trim();
        if (!trimmed) {
            await showErrorToast('Введіть назву міста');
            return;
        }

        this.cityQuery = trimmed;
        this.queryMode = 'city';
        this.coords = null;
        await this.fetchWeatherData();
    }

    async connectedCallback() {
        this.render();
        await this.fetchWeatherData();
    }

    renderForecastItems() {
        if (!this.dailyForecast.length) {
            return `<div class="forecast-empty">Прогноз на кілька днів недоступний</div>`;
        }

        return this.dailyForecast
            .map((day) => {
                const iconUrl = day.icon
                    ? `https://openweathermap.org/img/wn/${day.icon}@2x.png`
                    : '';

                return `
                  <div class="forecast-row">
                    <div class="forecast-day">
                      <strong class="forecast-weekday">${day.weekday}</strong>
                      <span class="forecast-date">${day.date}</span>
                    </div>
                    <div class="forecast-condition">
                      ${iconUrl ? `<img class="forecast-icon" src="${iconUrl}" alt="${day.description}">` : ''}
                      <span class="forecast-desc">${day.description}</span>
                    </div>
                    <div class="forecast-temps">
                      <span class="forecast-min">Мін ${day.tempMin}°</span>
                      <strong class="forecast-max">Макс ${day.tempMax}°</strong>
                    </div>
                  </div>
                `;
            })
            .join('');
    }

    render() {
        const tempDisplay = this.weather ? `${this.weather.temp}°C` : '--°C';
        const humidityDisplay = this.weather?.humidity !== null && this.weather?.humidity !== undefined
            ? `${this.weather.humidity}%`
            : '--%';
        const humidityNote = getHumidityLabel(this.weather?.humidity);

        const windDisplay = this.weather?.windSpeed !== null && this.weather?.windSpeed !== undefined
            ? `${this.weather.windSpeed} м/с`
            : '-- м/с';
        const windNote = getWindDirection(this.weather?.windDeg);

        const pressureMmHg = this.weather?.pressure !== null && this.weather?.pressure !== undefined
            ? formatPressureMmHg(this.weather.pressure)
            : '-- мм рт.ст.';
        const pressureHpa = this.weather?.pressure !== null && this.weather?.pressure !== undefined
            ? `${this.weather.pressure} гПа`
            : '';

        const sunriseDisplay = formatSunTime(this.weather?.sunrise);
        const sunsetDisplay = formatSunTime(this.weather?.sunset);
        const daylightDuration = formatDaylightDuration(this.weather?.sunrise, this.weather?.sunset);

        const cityDisplay = this.weather?.city || this.cityQuery || DEFAULT_CITY;
        const countryDisplay = this.weather?.country || '';
        const locationDisplay = countryDisplay ? `${cityDisplay}, ${countryDisplay}` : cityDisplay;
        const descriptionDisplay = this.weather?.description || '';
        const dateTimeDisplay = this.weather?.dateTime || formatDateTime();
        const iconUrl = this.weather?.icon
            ? `https://openweathermap.org/img/wn/${this.weather.icon}@4x.png`
            : '';

        this.innerHTML = `
          <ion-header>
            <ion-toolbar>
              <ion-title>Прогноз погоди</ion-title>
              <ion-buttons slot="end">
                <ion-button id="gpsWeatherBtn" title="Моя локація (GPS)">
                  <ion-icon slot="icon-only" name="locate-outline"></ion-icon>
                </ion-button>
                <ion-button id="refreshWeatherBtn" title="Оновити">
                  <ion-icon slot="icon-only" name="refresh-outline"></ion-icon>
                </ion-button>
              </ion-buttons>
            </ion-toolbar>
          </ion-header>
          <ion-content class="ion-padding">
            <div class="weather-wrapper">
              <div class="weather-stack">
                <div class="search-bar-box">
                  <ion-searchbar
                    id="citySearchInput"
                    placeholder="Пошук міста..."
                    debounce="0"
                    show-clear-button="focus"
                  ></ion-searchbar>
                  <ion-button id="searchCityBtn" class="search-submit-btn">
                    <ion-icon slot="icon-only" name="search-outline"></ion-icon>
                  </ion-button>
                </div>

                <div class="weather-layout">
                  <ion-card class="weather-card ion-text-center">
                    <ion-card-header>
                      <ion-card-subtitle>${locationDisplay}</ion-card-subtitle>
                      <ion-card-title>${cityDisplay}</ion-card-title>
                      <p class="weather-datetime">${dateTimeDisplay}</p>
                    </ion-card-header>
                    <ion-card-content>
                      ${iconUrl ? `<img class="weather-icon" src="${iconUrl}" alt="${descriptionDisplay || cityDisplay}">` : ''}
                      <div class="temp-value">${tempDisplay}</div>
                      ${descriptionDisplay ? `<p class="weather-desc">${descriptionDisplay}</p>` : ''}
                    </ion-card-content>
                  </ion-card>

                  <div class="side-cards">
                    <ion-card class="metric-card">
                      <div class="metric-card-top">
                        <ion-icon name="water-outline"></ion-icon>
                        <span>Вологість</span>
                      </div>
                      <div class="metric-card-value">${humidityDisplay}</div>
                      ${humidityNote ? `<div class="metric-card-sub">${humidityNote}</div>` : ''}
                    </ion-card>

                    <ion-card class="metric-card">
                      <div class="metric-card-top">
                        <svg class="wind-svg-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                          <path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2" />
                          <path d="M9.6 4.6A2 2 0 1 1 11 8H2" />
                          <path d="M12.6 19.4A2 2 0 1 0 14 16H2" />
                        </svg>
                        <span>Вітер</span>
                      </div>
                      <div class="metric-card-value">${windDisplay}</div>
                      ${windNote ? `<div class="metric-card-sub">Напрямок: ${windNote}</div>` : ''}
                    </ion-card>

                    <ion-card class="metric-card">
                      <div class="metric-card-top">
                        <ion-icon name="speedometer-outline"></ion-icon>
                        <span>Тиск</span>
                      </div>
                      <div class="metric-card-value metric-card-value--sm">${pressureMmHg}</div>
                      ${pressureHpa ? `<div class="metric-card-sub">${pressureHpa}</div>` : ''}
                    </ion-card>

                    <ion-card class="metric-card">
                      <div class="metric-card-top">
                        <ion-icon name="sunny-outline"></ion-icon>
                        <span>Сонце</span>
                      </div>
                      <div class="sun-times">
                        <div class="sun-row">
                          <span>Схід</span>
                          <strong>${sunriseDisplay}</strong>
                        </div>
                        <div class="sun-row">
                          <span>Захід</span>
                          <strong>${sunsetDisplay}</strong>
                        </div>
                      </div>
                      ${daylightDuration ? `<div class="metric-card-sub">Тривалість дня: ${daylightDuration}</div>` : ''}
                    </ion-card>
                  </div>
                </div>

                <ion-card class="forecast-card">
                  <div class="forecast-title">Прогноз на кілька днів</div>
                  <div class="forecast-list">
                    ${this.renderForecastItems()}
                  </div>
                </ion-card>
              </div>
            </div>
          </ion-content>
        `;

        const refreshBtn = this.querySelector('#refreshWeatherBtn');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', async () => {
                await this.fetchWeatherData();
            });
        }

        const gpsBtn = this.querySelector('#gpsWeatherBtn');
        if (gpsBtn) {
            gpsBtn.addEventListener('click', async () => {
                await this.fetchByGps();
            });
        }

        const searchInput = this.querySelector('#citySearchInput');
        const searchBtn = this.querySelector('#searchCityBtn');

        if (searchInput) {
            searchInput.addEventListener('keydown', async (event) => {
                if (event.key === 'Enter') {
                    await this.searchCity(searchInput.value);
                }
            });
        }

        if (searchBtn && searchInput) {
            searchBtn.addEventListener('click', async () => {
                await this.searchCity(searchInput.value);
            });
        }
    }
}

customElements.define('page-weather', WeatherPage);