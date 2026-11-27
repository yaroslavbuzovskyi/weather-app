import { CapacitorHttp } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

const API_KEY = 'a4b5a6ff15168cf2e453a3dfd74e2d55';
const CITY = 'Kyiv';
const API_BASE_URL = 'https://api.openweathermap.org/data/2.5/weather';

function formatCountryName(code) {
    if (code === 'UA') return 'Ukraine';
    return code || '';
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
                country: formatCountryName(data.sys?.country),
                temp: Math.round(data.main?.temp),
                icon: data.weather?.[0]?.icon || '',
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
        const cityDisplay = this.weather?.city || CITY;
        const countryDisplay = this.weather?.country || '';
        const locationDisplay = countryDisplay ? `${cityDisplay}, ${countryDisplay}` : cityDisplay;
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
              <ion-card class="weather-card ion-text-center">
                <ion-card-header>
                  <ion-card-subtitle>${locationDisplay}</ion-card-subtitle>
                  <ion-card-title>${cityDisplay}</ion-card-title>
                </ion-card-header>
                <ion-card-content>
                  ${iconUrl ? `<img class="weather-icon" src="${iconUrl}" alt="${cityDisplay}">` : ''}
                  <div class="temp-value">${tempDisplay}</div>
                </ion-card-content>
              </ion-card>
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