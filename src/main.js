import { CapacitorHttp } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

const API_KEY = 'a4b5a6ff15168cf2e453a3dfd74e2d55';
const CITY = 'Kyiv';
const API_BASE_URL = 'https://api.openweathermap.org/data/2.5/weather';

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
    }

    async fetchWeatherData() {
        const loader = document.querySelector('ion-loading');
        if (loader) await loader.present();

        try {
            const response = await CapacitorHttp.get({
                url: API_BASE_URL,
                params: {
                    q: CITY,
                    units: 'metric',
                    lang: 'uk',
                    appid: API_KEY,
                },
            });

            if (response.status < 200 || response.status >= 300) {
                throw new Error(`HTTP помилка! Статус: ${response.status}`);
            }

            const data = response.data;
            this.weather = {
                city: data.name,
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

    async connectedCallback() {
        this.render();
        await this.fetchWeatherData();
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

        const cityDisplay = this.weather?.city || CITY;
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
                <ion-button id="refreshWeatherBtn">
                  <ion-icon slot="icon-only" name="refresh-outline"></ion-icon>
                </ion-button>
              </ion-buttons>
            </ion-toolbar>
          </ion-header>
          <ion-content class="ion-padding">
            <div class="weather-wrapper">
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
                      <ion-icon name="leaf-outline"></ion-icon>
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
            </div>
          </ion-content>
        `;

        const refreshBtn = this.querySelector('#refreshWeatherBtn');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', async () => {
                await this.fetchWeatherData();
            });
        }
    }
}

customElements.define('page-weather', WeatherPage);