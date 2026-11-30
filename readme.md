# Прогноз погоди (Weather App)

Мобільний застосунок для перегляду поточної погоди, основних метеопоказників і прогнозу на 5 днів для вибраного міста або поточної GPS-локації.

**Репозиторій:** https://github.com/yaroslavbuzovskyi/weather-app

---

## 1. Функціонал

- **Погода при старті:** автоматичне завантаження поточної погоди та прогнозу на 5 днів для Києва (`Kyiv`) під час відкриття застосунку.
- **Пошук міста:** введення назви міста кнопкою пошуку або натисканням `Enter` (зайві пробіли обрізаються, порожній ввід блокується підказкою).
- **Погода за GPS:** визначення координат користувача через `@capacitor/geolocation` із перевіркою та запитом дозволу на геолокацію.
- **Оновлення даних:** повторне завантаження погоди для поточного міста або збережених координат.
- **Метеопоказники:** температура (`°C`), стан погоди з іконкою, вологість (`%` із текстовою оцінкою), швидкість (`м/с`) і напрямок вітру, атмосферний тиск (`мм рт. ст.` і `гПа`), час сходу й заходу сонця та тривалість дня.
- **Прогноз на 5 днів:** групування 3-годинних записів API по днях із визначенням мінімальної та максимальної температури доби.
- **Індикація та сповіщення:** спінер `ion-loading` під час запитів, повідомлення про помилки мережі, GPS чи порожнього пошуку через `ion-toast` та легкий вібровідгук (`@capacitor/haptics`) після оновлення даних.
- **Адаптивна верстка:** темний картковий інтерфейс, який підлаштовується під портретну та альбомну орієнтацію (від `360 px`).

### Скріншоти

| Головний екран | Пошук міста та прогноз | Альбомний режим |
| :---: | :---: | :---: |
| ![Головний екран](docs/screenshots/main-screen.png) | ![Пошук міста](docs/screenshots/city-search.png) | ![Альбомний режим](docs/screenshots/landscape.png) |

---

## 2. Стек технологій

- **Інтерфейс:** Ionic Core (`@ionic/core`), Web Components (`customElements.define`), HTML5, CSS3 (Flexbox, Grid), Ionicons.
- **Мобільна оболонка:** Capacitor (`@capacitor/core`, `@capacitor/android`).
- **Плагіни Capacitor:**
  - `CapacitorHttp` (`@capacitor/core`) — HTTP GET-запити до API в обхід CORS у WebView.
  - `@capacitor/geolocation` — перевірка прав і отримання GPS-координат.
  - `@capacitor/haptics` — тактильний відгук після оновлення прогнозу.
- **API:** OpenWeatherMap API v2.5 (`/data/2.5/weather`, `/data/2.5/forecast`).
- **Інструменти:** Node.js, NPM, Vite, Ionic CLI, Android Studio.

---

## 3. Встановлення та налаштування

1. Клонувати репозиторій і перейти в папку проєкту:
   ```bash
   git clone https://github.com/yaroslavbuzovskyi/weather-app.git
   cd weather-app
   ```

2. Встановити залежності:
   ```bash
   npm install
   ```

3. Створити файл `.env` у корені проєкту (він доданий до `.gitignore`) та вказати свій ключ OpenWeatherMap API:
   ```env
   VITE_OPENWEATHER_API_KEY=your_openweathermap_api_key
   VITE_DEFAULT_CITY=Kyiv
   VITE_WEATHER_URL=https://api.openweathermap.org/data/2.5/weather
   VITE_FORECAST_URL=https://api.openweathermap.org/data/2.5/forecast
   ```

---

## 4. Запуск у браузері

Для локального запуску вебверсії в режимі розробки:

```bash
npm run dev
```

---

## 5. Збірка під Android

1. Зібрати вебчастину проєкту:
   ```bash
   npm run build
   ```

2. Синхронізувати зібрані файли та плагіни з Android-проєктом:
   ```bash
   npx cap sync android
   ```

3. Відкрити проєкт в Android Studio:
   ```bash
   npx cap open android
   ```

4. В Android Studio дочекатися синхронізації Gradle і зібрати пакет через **Build → Build Bundle(s) / APK(s) → Build APK(s)** (або **Generate Signed App Bundle / APK** для підписаної версії).

---

## 6. Структура проєкту

```text
weather-app/
├── android/                # Нативний Android-проєкт
├── docs/
│   └── screenshots/        # Скріншоти застосунку для README
├── src/
│   ├── index.html          # Точка входу з <page-weather>, ion-loading та ion-toast
│   ├── main.js             # Компонент WeatherPage, запити до API, GPS, Haptics і прогноз
│   └── style.css           # Темна тема, картки, сітка метрик та адаптивність
├── .env                    # Змінні середовища з API-ключем (у .gitignore)
├── .gitignore              # Виключення node_modules, dist та .env
├── capacitor.config.json   # Конфігурація Capacitor
├── package.json            # Залежності та скрипти проєкту
├── package-lock.json       # Фіксовані версії пакетів
├── README.md               # Опис проєкту
└── vite.config.js          # Конфігурація збирача Vite
```

---

## 7. Автор

Навчальний проєкт, виконаний у межах курсової роботи.