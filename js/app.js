// api key and starting settings
const apiKey = "beda582711a044f9946105611261210";
let currentUnit = "C";
let lastWeatherData = null;
let searchTimer = null;

// default pinned cities (qualified so panadura always resolves properly)
const defaultPinned = [
    { label: "Panadura", query: "Panadura, Sri Lanka" },
    { label: "Colombo", query: "Colombo, Sri Lanka" },
    { label: "London", query: "London, United Kingdom" },
    { label: "Tokyo", query: "Tokyo, Japan" }
];

// load saved pins from browser storage or use defaults
let savedCities = JSON.parse(localStorage.getItem("skycast_pinned_v2")) || defaultPinned;

// grab all html elements we need
const txtCity = document.getElementById("txtCity");
const btnSearch = document.getElementById("btnSearch");
const btnUseLocation = document.getElementById("btnUseLocation");
const btnUnitC = document.getElementById("btnUnitC");
const btnUnitF = document.getElementById("btnUnitF");
const savedCitiesBar = document.getElementById("savedCitiesBar");
const searchSuggestions = document.getElementById("searchSuggestions");
const heroStageContainer = document.getElementById("heroStageContainer");
const drawerDetailsContainer = document.getElementById("drawerDetailsContainer");
const sceneButtons = document.querySelectorAll(".scene-btn");

// picks the right background theme based on live weather
function applyWeatherScene(conditionText, isDay, precipMm, windKph) {
    const text = conditionText.toLowerCase();
    let sceneClass = isDay === 1 ? "sky-sunny" : "sky-night";

    if (text.indexOf("thunder") > -1 || text.indexOf("heavy rain") > -1 || text.indexOf("torrential") > -1 || precipMm >= 4) {
        sceneClass = "sky-rain-heavy";
    } else if (text.indexOf("rain") > -1 || text.indexOf("drizzle") > -1 || text.indexOf("shower") > -1 || precipMm > 0) {
        sceneClass = "sky-rain-light";
    } else if (windKph >= 28 || text.indexOf("wind") > -1 || text.indexOf("breez") > -1 || text.indexOf("gale") > -1) {
        sceneClass = "sky-windy";
    } else if (text.indexOf("cloud") > -1 || text.indexOf("overcast") > -1 || text.indexOf("mist") > -1 || text.indexOf("fog") > -1) {
        sceneClass = "sky-cloudy";
    }

    setSceneClass(sceneClass);
}

// swaps the body class and highlights the active mood button
function setSceneClass(sceneClass) {
    document.body.classList.remove("sky-sunny", "sky-night", "sky-cloudy", "sky-windy", "sky-rain-light", "sky-rain-heavy");
    document.body.classList.add(sceneClass);

    for (let i = 0; i < sceneButtons.length; i++) {
        if (sceneButtons[i].getAttribute("data-scene") === sceneClass) {
            sceneButtons[i].classList.add("active");
        } else {
            sceneButtons[i].classList.remove("active");
        }
    }
}

// draws the pinned city buttons inside the drawer
function renderSavedCities() {
    savedCitiesBar.innerHTML = "";

    for (let i = 0; i < savedCities.length; i++) {
        const item = savedCities[i];
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "btn btn-sm city-chip";
        chip.textContent = item.label;
        chip.addEventListener("click", function () {
            txtCity.value = item.label;
            searchSuggestions.classList.add("d-none");
            getWeather(item.query);
        });
        savedCitiesBar.appendChild(chip);
    }
}

// adds or removes a city from the pinned list
function togglePinCity(cityLabel, fullQuery) {
    let existingIndex = -1;
    for (let i = 0; i < savedCities.length; i++) {
        if (savedCities[i].label.toLowerCase() === cityLabel.toLowerCase()) {
            existingIndex = i;
            break;
        }
    }

    if (existingIndex > -1) {
        savedCities.splice(existingIndex, 1);
    } else {
        savedCities.unshift({ label: cityLabel, query: fullQuery });
        if (savedCities.length > 5) {
            savedCities.pop();
        }
    }

    localStorage.setItem("skycast_pinned_v2", JSON.stringify(savedCities));
    renderSavedCities();
    if (lastWeatherData) {
        renderDashboard(lastWeatherData);
    }
}

// fetches live city suggestions while typing in search
function fetchCitySuggestions(queryText) {
    if (queryText.length < 2) {
        searchSuggestions.classList.add("d-none");
        searchSuggestions.innerHTML = "";
        return;
    }

    const url = "https://api.weatherapi.com/v1/search.json?key=" + apiKey + "&q=" + encodeURIComponent(queryText);

    fetch(url)
        .then(function (res) {
            return res.json();
        })
        .then(function (results) {
            if (!Array.isArray(results) || results.length === 0) {
                searchSuggestions.classList.add("d-none");
                return;
            }

            searchSuggestions.innerHTML = "";
            for (let i = 0; i < results.length; i++) {
                const place = results[i];
                const fullQuery = place.name + ", " + place.country;
                const itemBtn = document.createElement("button");
                itemBtn.type = "button";
                itemBtn.className = "suggestion-item";
                itemBtn.innerHTML =
                    '<span><strong>' + place.name + '</strong> <small class="text-muted">' + place.region + ', ' + place.country + '</small></span>' +
                    '<i class="bi bi-arrow-up-left small"></i>';

                itemBtn.addEventListener("click", function () {
                    txtCity.value = place.name;
                    searchSuggestions.classList.add("d-none");
                    getWeather(fullQuery);
                });

                searchSuggestions.appendChild(itemBtn);
            }

            searchSuggestions.classList.remove("d-none");
        })
        .catch(function () {
            searchSuggestions.classList.add("d-none");
        });
}

// turns epa air number into simple words
function getAqiLabel(epaIndex) {
    if (epaIndex === 1) return "Good Air";
    if (epaIndex === 2) return "Moderate Air";
    if (epaIndex === 3) return "Sensitive";
    if (epaIndex === 4) return "Unhealthy";
    return "Fair Air";
}

// creates quick practical tips from the forecast
function getSmartAdvice(data) {
    const tips = [];
    const current = data.current;
    const todayRain = data.forecast.forecastday[0].day.daily_chance_of_rain;

    if (todayRain >= 50 || current.precip_mm > 0.5) {
        tips.push("Keep an umbrella handy (" + todayRain + "% rain chance).");
    } else {
        tips.push("Unlikely to rain today (" + todayRain + "% chance).");
    }

    if (current.wind_kph >= 25) {
        tips.push("Breezy outside at " + current.wind_kph + " km/h.");
    } else if (current.uv >= 7) {
        tips.push("High UV (" + current.uv + ") — wear sun protection.");
    } else {
        tips.push("Calm conditions for a walk or commute.");
    }

    return tips;
}

// calls weatherapi for current + 3-day forecast
function getWeather(queryCity) {
    let cleanQuery = (queryCity || txtCity.value).trim();
    if (cleanQuery.toLowerCase() === "panadura") {
        cleanQuery = "Panadura, Sri Lanka";
    }

    if (cleanQuery === "") {
        drawerDetailsContainer.innerHTML =
            '<div class="alert alert-warning rounded-4 py-2 small fw-medium">Enter a city name above to check the forecast.</div>';
        return;
    }

    drawerDetailsContainer.innerHTML =
        '<div class="text-center py-4"><div class="spinner-border spinner-border-sm text-secondary" role="status"></div><p class="small text-muted mt-2 mb-0">Drifting into forecast...</p></div>';

    const url = "https://api.weatherapi.com/v1/forecast.json?key=" + apiKey + "&q=" + encodeURIComponent(cleanQuery) + "&days=3&aqi=yes&alerts=no";

    fetch(url)
        .then(function (res) {
            return res.json();
        })
        .then(function (data) {
            if (data.error) {
                drawerDetailsContainer.innerHTML =
                    '<div class="alert alert-danger rounded-4 py-2 small fw-medium">' + data.error.message + '</div>';
                return;
            }

            lastWeatherData = data;
            applyWeatherScene(data.current.condition.text, data.current.is_day, data.current.precip_mm, data.current.wind_kph);
            renderDashboard(data);
        })
        .catch(function (error) {
            drawerDetailsContainer.innerHTML =
                '<div class="alert alert-danger rounded-4 py-2 small fw-medium">Unable to reach weather service right now.</div>';
            console.error(error);
        });
}

// builds the left floating temp + right drawer details
function renderDashboard(data) {
    const loc = data.location;
    const cur = data.current;
    const forecastDays = data.forecast.forecastday;
    const fullQuery = loc.name + ", " + loc.country;

    let isPinned = false;
    for (let p = 0; p < savedCities.length; p++) {
        if (savedCities[p].label.toLowerCase() === loc.name.toLowerCase()) {
            isPinned = true;
            break;
        }
    }

    const mainTemp = currentUnit === "C" ? Math.round(cur.temp_c) + "°" : Math.round(cur.temp_f) + "°";
    const feelsLike = currentUnit === "C" ? Math.round(cur.feelslike_c) + "°C" : Math.round(cur.feelslike_f) + "°F";
    const epaIndex = cur.air_quality && cur.air_quality["us-epa-index"] ? cur.air_quality["us-epa-index"] : 1;
    const aqiText = getAqiLabel(epaIndex);
    const tips = getSmartAdvice(data);

    // hourly pills every 4 hours
    let hourlyHtml = "";
    const hours = forecastDays[0].hour;
    for (let h = 0; h < hours.length; h += 4) {
        const hr = hours[h];
        const timeLabel = hr.time.split(" ")[1];
        const hrTemp = currentUnit === "C" ? Math.round(hr.temp_c) + "°" : Math.round(hr.temp_f) + "°";
        hourlyHtml +=
            '<div class="ambient-hour-pill text-center px-3 py-2">' +
                '<small class="d-block opacity-75">' + timeLabel + '</small>' +
                '<img src="https:' + hr.condition.icon + '" alt="" width="32" height="32">' +
                '<div class="fw-semibold">' + hrTemp + '</div>' +
            '</div>';
    }

    // left floating stage
    heroStageContainer.innerHTML =
        '<div class="hero-open-stage pt-2 pt-lg-4">' +
            '<div class="d-flex align-items-center gap-3 mb-2">' +
                '<span class="location-pill"><i class="bi bi-geo-alt me-1"></i>' + loc.name + ', ' + loc.country + '</span>' +
                '<button type="button" class="btn btn-sm btn-pin-zen" id="btnPinCurrent">' +
                    '<i class="bi ' + (isPinned ? 'bi-bookmark-fill' : 'bi-bookmark') + '"></i>' +
                '</button>' +
            '</div>' +
            '<div class="d-flex align-items-end gap-3 my-2">' +
                '<div class="giant-temp">' + mainTemp + '</div>' +
                '<div class="pb-3">' +
                    '<div class="fs-3 fw-light text-white">' + cur.condition.text + '</div>' +
                    '<div class="small text-zen-soft">Feels like ' + feelsLike + ' &bull; ' + loc.localtime + '</div>' +
                '</div>' +
            '</div>' +
            '<div class="d-flex flex-wrap gap-2 mt-4">' + hourlyHtml + '</div>' +
        '</div>';

    let tipsHtml = "";
    for (let t = 0; t < tips.length; t++) {
        tipsHtml += '<div class="small mb-1"><i class="bi bi-dot me-1"></i>' + tips[t] + '</div>';
    }

    // 3-day outlook rows
    let daysHtml = "";
    for (let d = 0; d < forecastDays.length; d++) {
        const dayObj = forecastDays[d];
        const maxT = currentUnit === "C" ? Math.round(dayObj.day.maxtemp_c) + "°" : Math.round(dayObj.day.maxtemp_f) + "°";
        const minT = currentUnit === "C" ? Math.round(dayObj.day.mintemp_c) + "°" : Math.round(dayObj.day.mintemp_f) + "°";
        const dayLabel = d === 0 ? "Today" : dayObj.date;

        daysHtml +=
            '<div class="d-flex justify-content-between align-items-center py-2 border-bottom-soft">' +
                '<div class="d-flex align-items-center gap-2">' +
                    '<img src="https:' + dayObj.day.condition.icon + '" alt="" width="34" height="34">' +
                    '<div>' +
                        '<div class="fw-medium small">' + dayLabel + '</div>' +
                        '<small class="text-muted" style="font-size: 0.74rem;">' + dayObj.day.condition.text + '</small>' +
                    '</div>' +
                '</div>' +
                '<div class="text-end">' +
                    '<span class="fw-semibold small">' + maxT + '</span> <span class="text-muted small">/ ' + minT + '</span>' +
                    '<small class="d-block text-muted" style="font-size: 0.7rem;">' + dayObj.day.daily_chance_of_rain + '% rain</small>' +
                '</div>' +
            '</div>';
    }

    // right drawer stats and forecast
    drawerDetailsContainer.innerHTML =
        '<div class="row g-2 text-center mb-3">' +
            '<div class="col-3"><div class="soft-stat p-2"><small class="text-muted d-block">Humidity</small><strong>' + cur.humidity + '%</strong></div></div>' +
            '<div class="col-3"><div class="soft-stat p-2"><small class="text-muted d-block">Wind</small><strong>' + Math.round(cur.wind_kph) + ' km/h</strong></div></div>' +
            '<div class="col-3"><div class="soft-stat p-2"><small class="text-muted d-block">UV</small><strong>' + cur.uv + '</strong></div></div>' +
            '<div class="col-3"><div class="soft-stat p-2"><small class="text-muted d-block">Air</small><strong>' + aqiText.split(" ")[0] + '</strong></div></div>' +
        '</div>' +

        '<div class="soft-note p-3 mb-3">' +
            '<div class="fw-semibold small mb-1">Atmosphere Notes</div>' +
            tipsHtml +
        '</div>' +

        '<div>' +
            '<div class="fw-semibold small text-muted mb-1">3-Day Outlook</div>' +
            daysHtml +
        '</div>';

    document.getElementById("btnPinCurrent").addEventListener("click", function () {
        togglePinCity(loc.name, fullQuery);
    });
}

// typing delay so autocomplete doesnt spam api
txtCity.addEventListener("input", function () {
    clearTimeout(searchTimer);
    const val = this.value.trim();
    searchTimer = setTimeout(function () {
        fetchCitySuggestions(val);
    }, 260);
});

// hide dropdown when clicking outside
document.addEventListener("click", function (event) {
    if (!txtCity.contains(event.target) && !searchSuggestions.contains(event.target)) {
        searchSuggestions.classList.add("d-none");
    }
});

// top bar mood preview buttons
for (let s = 0; s < sceneButtons.length; s++) {
    sceneButtons[s].addEventListener("click", function () {
        setSceneClass(this.getAttribute("data-scene"));
    });
}

// search button and enter key
btnSearch.addEventListener("click", function () {
    searchSuggestions.classList.add("d-none");
    getWeather();
});

txtCity.addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
        searchSuggestions.classList.add("d-none");
        getWeather();
    }
});

// unit toggles
btnUnitC.addEventListener("click", function () {
    currentUnit = "C";
    btnUnitC.classList.add("active");
    btnUnitF.classList.remove("active");
    if (lastWeatherData) renderDashboard(lastWeatherData);
});

btnUnitF.addEventListener("click", function () {
    currentUnit = "F";
    btnUnitF.classList.add("active");
    btnUnitC.classList.remove("active");
    if (lastWeatherData) renderDashboard(lastWeatherData);
});

// gps button with panadura fallback
btnUseLocation.addEventListener("click", function () {
    if (!navigator.geolocation) {
        getWeather("Panadura, Sri Lanka");
        return;
    }
    navigator.geolocation.getCurrentPosition(
        function (pos) {
            getWeather(pos.coords.latitude + "," + pos.coords.longitude);
        },
        function () {
            getWeather("Panadura, Sri Lanka");
        }
    );
});

// initial startup
renderSavedCities();
getWeather("Panadura, Sri Lanka");