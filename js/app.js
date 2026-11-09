document.getElementById("txtCity").addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
        getWeather();
    }
});

function getWeather() {
    let cityName = document.getElementById("txtCity").value;
    let apiKey = "beda582711a044f9946105611261210"; // Replace with your WeatherAPI.com key

    if (cityName === "") {
        alert("Please enter a city name!");
        return;
    }

    let url = `https://api.weatherapi.com/v1/current.json?key=${apiKey}&q=${cityName}&aqi=no`;

    fetch(url)
        .then(res => res.json())
        .then(data => {
            console.log(data);

            let weatherContainer = document.getElementById("weatherContainer");

            // If the city is not found or API returns an error
            if (data.error) {
                weatherContainer.innerHTML = `
                    <div class="col-md-6 text-center">
                        <div class="alert alert-danger" role="alert">
                            ${data.error.message}
                        </div>
                    </div>`;
                return;
            }

            // writing html code to display the weather data in a card format
            let weatherBody = `
                <div class="col-md-6">
                    <div class="card shadow-sm text-center">
                        <div class="card-body">
                            <h3 class="card-title">${data.location.name}, ${data.location.country}</h3>
                            <p class="text-secondary">${data.location.localtime}</p>
                            
                            <img src="https:${data.current.condition.icon}" alt="Weather Icon" style="width: 80px;">
                            <h2 class="display-4 fw-bold">${data.current.temp_c}°C</h2>
                            <p class="fs-5 text-capitalize">${data.current.condition.text}</p>
                            
                            <hr>
                            
                            <div class="row text-center">
                                <div class="col-4">
                                    <small class="text-body-secondary">Feels Like</small>
                                    <h5>${data.current.feelslike_c}°C</h5>
                                </div>
                                <div class="col-4">
                                    <small class="text-body-secondary">Humidity</small>
                                    <h5>${data.current.humidity}%</h5>
                                </div>
                                <div class="col-4">
                                    <small class="text-body-secondary">Wind</small>
                                    <h5>${data.current.wind_kph} km/h</h5>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>`;

            weatherContainer.innerHTML = weatherBody;
        })
        .catch(error => {
            console.error("Error fetching data:", error);
        });
}