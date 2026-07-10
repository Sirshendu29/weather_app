/* =========================================
   SKYPULSE — Weather App Script
   ========================================= */

const apiKey = "56a100731ec5b5f7baf2a6dfbd2adace";

// ---- DOM refs ----
const tempEl        = document.getElementById("temp");
const locationEl    = document.getElementById("location");
const countryEl     = document.getElementById("countryCode");
const conditionEl   = document.getElementById("condition");
const humidityEl    = document.getElementById("humidity");
const windEl        = document.getElementById("wind");
const windDirEl     = document.getElementById("windDir");
const feelsEl       = document.getElementById("feels");
const uvEl          = document.getElementById("uvIndex");
const uvLabelEl     = document.getElementById("uvLabel");
const visibilityEl  = document.getElementById("visibility");
const pressureEl    = document.getElementById("pressure");
const sunriseEl     = document.getElementById("sunrise");
const sunsetEl      = document.getElementById("sunset");
const sunProgress   = document.getElementById("sunProgress");
const sunDot        = document.getElementById("sunDot");
const tempRangeEl   = document.getElementById("tempRange");
const localTimeEl   = document.getElementById("localTime");
const weatherIconEl = document.getElementById("weatherIcon");
const forecastEl    = document.getElementById("forecast");
const animationDiv  = document.getElementById("animation");
const unitBtn       = document.getElementById("unitToggle");

// ---- State ----
let isCelsius   = true;
let currentData = null; // raw API data cache

// ---- Weather condition → emoji icon map ----
const weatherIcons = {
    "Clear":         "☀️",
    "Clouds":        "☁️",
    "Rain":          "🌧️",
    "Drizzle":       "🌦️",
    "Thunderstorm":  "⛈️",
    "Snow":          "❄️",
    "Mist":          "🌫️",
    "Fog":           "🌫️",
    "Haze":          "🌁",
    "Dust":          "🌪️",
    "Sand":          "🌪️",
    "Smoke":         "🌫️",
    "Tornado":       "🌪️",
    "Squall":        "💨",
};

// ---- Background gradient map ----
const weatherGradients = {
    "Clear":         { grad1:"#0c2340", grad2:"#1565c0", grad3:"#f59e0b", grad4:"#fbbf24" },
    "Clouds":        { grad1:"#2d3748", grad2:"#4a5568", grad3:"#718096", grad4:"#a0aec0" },
    "Rain":          { grad1:"#1a202c", grad2:"#2d3748", grad3:"#2b6cb0", grad4:"#4299e1" },
    "Drizzle":       { grad1:"#1a202c", grad2:"#2c5282", grad3:"#3182ce", grad4:"#63b3ed" },
    "Thunderstorm":  { grad1:"#0d0d1a", grad2:"#1a1a3e", grad3:"#2d3561", grad4:"#4a5568" },
    "Snow":          { grad1:"#2d3748", grad2:"#4a6fa5", grad3:"#8ab4f8", grad4:"#e8f4f8" },
    "Mist":          { grad1:"#2d3748", grad2:"#4a5568", grad3:"#718096", grad4:"#cbd5e0" },
    "Fog":           { grad1:"#2d3748", grad2:"#4a5568", grad3:"#718096", grad4:"#cbd5e0" },
    "Haze":          { grad1:"#744210", grad2:"#975a16", grad3:"#b7791f", grad4:"#d69e2e" },
    "default":       { grad1:"#0f2c5f", grad2:"#1565c0", grad3:"#1e88e5", grad4:"#42a5f5" },
};

// ---- Wind direction from degrees ----
function degToCompass(deg) {
    const dirs = ["N","NE","E","SE","S","SW","W","NW"];
    return dirs[Math.round(deg / 45) % 8];
}

// ---- UV Index label ----
function uvLabel(uv) {
    if (uv <= 2)  return { label: "Low",       color: "#4ade80" };
    if (uv <= 5)  return { label: "Moderate",  color: "#facc15" };
    if (uv <= 7)  return { label: "High",       color: "#fb923c" };
    if (uv <= 10) return { label: "Very High",  color: "#f87171" };
    return               { label: "Extreme",    color: "#c084fc" };
}

// ---- Format unix timestamp → local HH:MM ----
function formatTime(unix, timezone) {
    const d = new Date((unix + timezone) * 1000);
    const h = String(d.getUTCHours()).padStart(2, "0");
    const m = String(d.getUTCMinutes()).padStart(2, "0");
    return `${h}:${m}`;
}

// ---- Toast Notification ----
function showToast(message, type = "info", duration = 3500) {
    const toast = document.getElementById("toast");
    toast.textContent = message;
    toast.className   = `toast ${type} show`;
    setTimeout(() => { toast.className = "toast"; }, duration);
}

// ---- Dark mode toggle ----
document.getElementById("darkModeToggle").onclick = () => {
    document.body.classList.toggle("dark");
    const isDark = document.body.classList.contains("dark");
    document.getElementById("darkModeToggle").textContent = isDark ? "☀️" : "🌙";
};

// ---- Unit toggle (°C / °F) ----
unitBtn.onclick = () => {
    isCelsius = !isCelsius;
    unitBtn.textContent = isCelsius ? "°C" : "°F";
    if (currentData) renderWeather(currentData);
};

function toF(c) { return Math.round(c * 9/5 + 32); }
function formatTemp(c) {
    const val = isCelsius ? Math.round(c) : toF(c);
    return `${val}°${isCelsius ? "C" : "F"}`;
}

// ---- Search on Enter key ----
document.getElementById("cityInput").addEventListener("keydown", e => {
    if (e.key === "Enter") searchCity();
});

// ---- Auto geolocation on load ----
if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
        pos => loadWeather(pos.coords.latitude, pos.coords.longitude),
        ()  => {
            showToast("📍 Location access denied — try searching a city", "error");
            // Fallback to London
            loadWeather(51.5074, -0.1278);
        }
    );
} else {
    showToast("Geolocation not supported by your browser", "error");
    loadWeather(51.5074, -0.1278);
}

// ---- Search city ----
function searchCity() {
    const city = document.getElementById("cityInput").value.trim();
    if (!city) {
        showToast("Please enter a city name 🔍", "info");
        return;
    }

    fetch(`https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${apiKey}&units=metric`)
        .then(res => res.json())
        .then(data => {
            if (data.cod !== 200) {
                showToast(`City not found: "${city}" ❌`, "error");
                return;
            }
            loadWeather(data.coord.lat, data.coord.lon);
            document.getElementById("cityInput").value = "";
        })
        .catch(() => showToast("Network error. Check your connection 🌐", "error"));
}

// ---- Load all weather data ----
function loadWeather(lat, lon) {
    showToast("Fetching weather data... 🌍", "info", 2000);
    Promise.all([
        fetch(`https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${apiKey}&units=metric`).then(r => r.json()),
        fetch(`https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&appid=${apiKey}&units=metric`).then(r => r.json()),
        fetch(`https://api.openweathermap.org/data/2.5/uvi?lat=${lat}&lon=${lon}&appid=${apiKey}`).then(r => r.json()),
    ]).then(([weather, forecast, uvi]) => {
        currentData = { weather, forecast, uvi };
        renderWeather(currentData);
        renderForecast(forecast);
        renderChart(forecast);
        showToast(`✅ Weather loaded for ${weather.name}`, "success", 2500);
    }).catch(() => {
        showToast("Failed to load weather data ❌", "error");
    });
}

// ---- Render current weather ----
function renderWeather({ weather, uvi }) {
    const w   = weather;
    const tz  = w.timezone;
    const main = w.weather[0].main;

    // Location
    locationEl.textContent  = w.name;
    countryEl.textContent   = w.sys.country;

    // Temperature
    tempEl.textContent      = formatTemp(w.main.temp);
    feelsEl.textContent     = formatTemp(w.main.feels_like);
    tempRangeEl.textContent = `H: ${formatTemp(w.main.temp_max)}  /  L: ${formatTemp(w.main.temp_min)}`;

    // Condition
    conditionEl.textContent = w.weather[0].description;
    weatherIconEl.textContent = weatherIcons[main] || "🌡️";

    // Stats
    humidityEl.textContent  = `${w.main.humidity}%`;
    windEl.textContent      = `${Math.round(w.wind.speed * 3.6)} km/h`;
    windDirEl.textContent   = degToCompass(w.wind.deg);
    visibilityEl.textContent = `${(w.visibility / 1000).toFixed(1)} km`;
    pressureEl.textContent  = `${w.main.pressure} hPa`;

    // UV Index
    const uvVal = uvi?.value ?? 0;
    uvEl.textContent        = uvVal.toFixed(1);
    const uvInfo            = uvLabel(uvVal);
    uvLabelEl.textContent   = uvInfo.label;
    uvLabelEl.style.color   = uvInfo.color;
    document.getElementById("stat-uv").style.boxShadow = `0 0 14px ${uvInfo.color}44`;

    // Sunrise / Sunset
    const riseTime = formatTime(w.sys.sunrise, tz);
    const setTime  = formatTime(w.sys.sunset, tz);
    sunriseEl.textContent = riseTime;
    sunsetEl.textContent  = setTime;
    updateSunProgress(w.sys.sunrise, w.sys.sunset, tz);

    // Local time clock
    updateLocalTime(tz);
    clearInterval(window._clockInterval);
    window._clockInterval = setInterval(() => updateLocalTime(tz), 30000);

    // Background + animation
    setDynamicBackground(main);
    animateWeather(main);
}

// ---- Local time ----
function updateLocalTime(tz) {
    const nowUTC = Math.floor(Date.now() / 1000);
    const local  = new Date((nowUTC + tz) * 1000);
    const h = String(local.getUTCHours()).padStart(2, "0");
    const m = String(local.getUTCMinutes()).padStart(2, "0");
    localTimeEl.textContent = `${h}:${m}`;
}

// ---- Sun progress bar ----
function updateSunProgress(sunriseUnix, sunsetUnix, tz) {
    const nowUTC = Math.floor(Date.now() / 1000) + tz;
    const total  = sunsetUnix - sunriseUnix;
    const elapsed = nowUTC - sunriseUnix;
    let pct = Math.max(0, Math.min(100, (elapsed / total) * 100));

    sunProgress.style.width = `${pct}%`;
    sunDot.style.left       = `${pct}%`;
}

// ---- Dynamic background gradient ----
function setDynamicBackground(condition) {
    const g = weatherGradients[condition] || weatherGradients["default"];
    document.documentElement.style.setProperty("--grad-1", g.grad1);
    document.documentElement.style.setProperty("--grad-2", g.grad2);
    document.documentElement.style.setProperty("--grad-3", g.grad3);
    document.documentElement.style.setProperty("--grad-4", g.grad4);
}

// ---- Weather particle animation ----
function animateWeather(condition) {
    animationDiv.innerHTML = "";

    if (condition === "Rain" || condition === "Drizzle") {
        for (let i = 0; i < 60; i++) {
            const drop = document.createElement("div");
            drop.className = "rain-drop";
            const size = Math.random() * 1.5 + 0.5;
            const height = Math.random() * 50 + 30;
            drop.style.cssText = `
                left: ${Math.random() * 100}vw;
                top: ${Math.random() * -200}px;
                width: ${size}px;
                height: ${height}px;
                animation-duration: ${Math.random() * 0.6 + 0.5}s;
                animation-delay: ${Math.random() * 2}s;
                opacity: ${Math.random() * 0.5 + 0.3};
            `;
            animationDiv.appendChild(drop);
        }
    }

    if (condition === "Thunderstorm") {
        for (let i = 0; i < 80; i++) {
            const drop = document.createElement("div");
            drop.className = "rain-drop";
            drop.style.cssText = `
                left: ${Math.random() * 100}vw;
                top: ${Math.random() * -200}px;
                width: ${Math.random() * 2 + 1}px;
                height: ${Math.random() * 60 + 40}px;
                animation-duration: ${Math.random() * 0.4 + 0.3}s;
                animation-delay: ${Math.random() * 1.5}s;
                opacity: ${Math.random() * 0.6 + 0.4};
                background: linear-gradient(to bottom, transparent, rgba(200, 220, 255, 0.9));
            `;
            animationDiv.appendChild(drop);
        }
        // Lightning flash
        scheduleLightning();
    }

    if (condition === "Snow") {
        for (let i = 0; i < 50; i++) {
            const flake = document.createElement("div");
            flake.className = "snow-flake";
            const size = Math.random() * 6 + 3;
            flake.style.cssText = `
                left: ${Math.random() * 100}vw;
                top: ${Math.random() * -100}px;
                width: ${size}px;
                height: ${size}px;
                animation-duration: ${Math.random() * 4 + 3}s;
                animation-delay: ${Math.random() * 4}s;
                opacity: ${Math.random() * 0.5 + 0.4};
            `;
            animationDiv.appendChild(flake);
        }
    }

    if (condition === "Clouds" || condition === "Mist" || condition === "Fog" || condition === "Haze") {
        for (let i = 0; i < 6; i++) {
            const cloud = document.createElement("div");
            cloud.className = "cloud-particle";
            const size = Math.random() * 200 + 150;
            cloud.style.cssText = `
                top: ${Math.random() * 50}vh;
                left: -200px;
                width: ${size}px;
                height: ${size * 0.5}px;
                animation-duration: ${Math.random() * 40 + 30}s;
                animation-delay: ${Math.random() * -30}s;
                filter: blur(${Math.random() * 30 + 20}px);
            `;
            animationDiv.appendChild(cloud);
        }
    }
}

// ---- Lightning flash for thunderstorm ----
function scheduleLightning() {
    if (!animationDiv.innerHTML) return;
    const delay = Math.random() * 5000 + 2000;
    setTimeout(() => {
        const flash = document.createElement("div");
        flash.style.cssText = `
            position:fixed; inset:0; background:rgba(255,255,255,0.12);
            pointer-events:none; z-index:3; animation:none;
        `;
        document.body.appendChild(flash);
        setTimeout(() => {
            flash.style.background = "rgba(255,255,255,0)";
            setTimeout(() => flash.remove(), 100);
        }, 80);
        if (animationDiv.children.length > 0) scheduleLightning();
    }, delay);
}

// ---- Render 7-day forecast ----
function renderForecast(forecast) {
    forecastEl.innerHTML = "";
    const seen = new Set();

    forecast.list.forEach((item, i) => {
        const date = new Date(item.dt_txt);
        const day  = date.toLocaleDateString(undefined, { weekday: "short" });
        if (seen.has(day) || seen.size >= 7) return;
        seen.add(day);

        // Find min/max for this day's data
        const dayItems = forecast.list.filter(d => {
            const dd = new Date(d.dt_txt);
            return dd.toLocaleDateString(undefined, { weekday: "short" }) === day;
        });
        const highs = dayItems.map(d => d.main.temp_max);
        const lows  = dayItems.map(d => d.main.temp_min);
        const high  = formatTemp(Math.max(...highs));
        const low   = formatTemp(Math.min(...lows));
        const main  = item.weather[0].main;
        const icon  = weatherIcons[main] || "🌡️";

        const div = document.createElement("div");
        div.className = "forecast-item";
        div.style.animationDelay = `${seen.size * 0.07}s`;
        div.innerHTML = `
            <div class="forecast-day">${day}</div>
            <div class="forecast-icon">${icon}</div>
            <div class="forecast-temp">${formatTemp(item.main.temp)}</div>
            <div class="forecast-desc">${item.weather[0].description}</div>
            <div class="forecast-range">${high} / ${low}</div>
        `;
        forecastEl.appendChild(div);
    });
}

// ---- Render hourly chart (gradient area) ----
function renderChart(forecast) {
    const canvas = document.getElementById("hourlyChart");
    const ctx    = canvas.getContext("2d");

    // Responsive canvas size
    const W = canvas.parentElement.clientWidth - 32 || 400;
    const H = 160;
    canvas.width  = W;
    canvas.height = H;

    const items  = forecast.list.slice(0, 9);
    const temps  = items.map(d => d.main.temp);
    const labels = items.map(d => {
        const date = new Date(d.dt_txt);
        return String(date.getHours()).padStart(2, "0") + ":00";
    });

    if (temps.length === 0) return;

    const max = Math.max(...temps) + 2;
    const min = Math.min(...temps) - 2;
    const range = max - min || 1;

    const padL = 36, padR = 16, padT = 30, padB = 36;
    const chartW = W - padL - padR;
    const chartH = H - padT - padB;

    ctx.clearRect(0, 0, W, H);

    // X/Y coordinate helpers
    const xPos = i  => padL + (i / (temps.length - 1)) * chartW;
    const yPos = t  => padT + ((max - t) / range) * chartH;

    // Draw grid lines
    ctx.strokeStyle = "rgba(255,255,255,0.1)";
    ctx.lineWidth = 1;
    [0, 0.25, 0.5, 0.75, 1].forEach(pct => {
        const y = padT + pct * chartH;
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(padL + chartW, y);
        ctx.stroke();
    });

    // Build smooth curve path (bezier)
    const buildPath = () => {
        ctx.beginPath();
        ctx.moveTo(xPos(0), yPos(temps[0]));
        for (let i = 1; i < temps.length; i++) {
            const x0 = xPos(i - 1), y0 = yPos(temps[i - 1]);
            const x1 = xPos(i),     y1 = yPos(temps[i]);
            const cx  = (x0 + x1) / 2;
            ctx.bezierCurveTo(cx, y0, cx, y1, x1, y1);
        }
    };

    // Gradient area fill
    buildPath();
    ctx.lineTo(xPos(temps.length - 1), H - padB);
    ctx.lineTo(xPos(0), H - padB);
    ctx.closePath();

    const areaGrad = ctx.createLinearGradient(0, padT, 0, H - padB);
    areaGrad.addColorStop(0,   "rgba(125, 211, 252, 0.55)");
    areaGrad.addColorStop(0.6, "rgba(59,  130, 246, 0.2)");
    areaGrad.addColorStop(1,   "rgba(59,  130, 246, 0.0)");
    ctx.fillStyle = areaGrad;
    ctx.fill();

    // Draw smooth line
    buildPath();
    const lineGrad = ctx.createLinearGradient(padL, 0, padL + chartW, 0);
    lineGrad.addColorStop(0,   "#7dd3fc");
    lineGrad.addColorStop(0.5, "#60a5fa");
    lineGrad.addColorStop(1,   "#a78bfa");
    ctx.strokeStyle = lineGrad;
    ctx.lineWidth = 2.5;
    ctx.lineJoin  = "round";
    ctx.lineCap   = "round";
    ctx.stroke();

    // Dots + labels
    temps.forEach((t, i) => {
        const x = xPos(i);
        const y = yPos(t);

        // Glow dot
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fillStyle = "#7dd3fc";
        ctx.shadowColor = "#7dd3fc";
        ctx.shadowBlur  = 10;
        ctx.fill();
        ctx.shadowBlur  = 0;

        // Inner white dot
        ctx.beginPath();
        ctx.arc(x, y, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = "#fff";
        ctx.fill();

        // Temperature label above dot
        ctx.fillStyle   = "rgba(255,255,255,0.9)";
        ctx.font        = "bold 11px Inter, sans-serif";
        ctx.textAlign   = "center";
        ctx.fillText(`${isCelsius ? Math.round(t) : toF(t)}°`, x, y - 12);

        // Time label below
        ctx.fillStyle = "rgba(255,255,255,0.5)";
        ctx.font      = "10px Inter, sans-serif";
        ctx.fillText(labels[i], x, H - padB + 14);
    });
}

// ---- Re-render chart on window resize ----
window.addEventListener("resize", () => {
    if (currentData) renderChart(currentData.forecast);
});