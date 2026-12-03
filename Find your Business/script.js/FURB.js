
let businessMap;
let userLocationMarker;
const competitorLayer = L.layerGroup();

function showMap() {
    const status = document.getElementById("location-status");
    const defaultLocation = [20.5937, 78.9629];

    if (!businessMap) {
        businessMap = L.map("map").setView(defaultLocation, 5);
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
            maxZoom: 19
        }).addTo(businessMap);
    }
    businessMap.invalidateSize();
    status.textContent = "Loading your location...";

    if (!navigator.geolocation) {
        status.textContent = "Location is not supported by this browser. Showing India.";
        return;
    }

    navigator.geolocation.getCurrentPosition(
        position => {
            const location = [position.coords.latitude, position.coords.longitude];
            businessMap.setView(location, 15);

            if (userLocationMarker) {
                userLocationMarker.setLatLng(location);
            } else {
                userLocationMarker = L.marker(location).addTo(businessMap);
            }

            userLocationMarker.bindPopup("You are here").openPopup();
            status.textContent = "Your location is shown on the map.";
        },
        error => {
            const messages = {
                1: "Location permission was denied. Showing India instead.",
                2: "Your location could not be determined. Showing India instead.",
                3: "Location request timed out. Showing India instead."
            };
            status.textContent = messages[error.code] || "Unable to get your location. Showing India instead.";
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
}

async function loadNearbyShops() {
    const status = document.getElementById("location-status");

    if (!businessMap) {
        showMap();
    }

    let location;
    if (userLocationMarker) {
        location = userLocationMarker.getLatLng();
    } else if (navigator.geolocation) {
        status.textContent = "Getting your location before searching nearby shops...";
        try {
            const position = await new Promise((resolve, reject) => {
                navigator.geolocation.getCurrentPosition(resolve, reject, {
                    enableHighAccuracy: true,
                    timeout: 10000,
                    maximumAge: 60000
                });
            });
            location = L.latLng(position.coords.latitude, position.coords.longitude);
            businessMap.setView(location, 15);
            userLocationMarker = L.marker(location).addTo(businessMap).bindPopup("You are here");
        } catch (error) {
            status.textContent = "Allow location access to find shops near you.";
            return;
        }
    } else {
        status.textContent = "Location is not supported by this browser.";
        return;
    }

    status.textContent = "Searching for shops within 5 km...";
    competitorLayer.addTo(businessMap);

    try {
        const parameters = new URLSearchParams({
            latitude: String(location.lat),
            longitude: String(location.lng),
            radius: "5000"
        });
        const response = await fetch(`http://127.0.0.1:8000/nearby-shops?${parameters}`);

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.detail || `Shop search failed (${response.status})`);
        }

        const data = await response.json();
        competitorLayer.clearLayers();

        const shops = data.elements.filter(shop => shop.lat != null || shop.center?.lat != null);
        shops.forEach(shop => {
            const latitude = shop.lat ?? shop.center.lat;
            const longitude = shop.lon ?? shop.center.lon;
            const name = shop.tags?.name || "Unnamed shop";
            const type = shop.tags?.shop || "Retail shop";

            L.marker([latitude, longitude])
                .addTo(competitorLayer)
                .bindPopup(`<strong>${name}</strong><br>Type: ${type}`);
        });

        status.textContent = shops.length
            ? `Found ${shops.length} nearby shops. Select a marker for details.`
            : "No shops were found within 5 km.";
    } catch (error) {
        console.error(error);
        status.textContent = error.message.includes("Failed to fetch")
            ? "Cannot connect to the app server. Start FastAPI and try again."
            : error.message;
    }
}

async function findBusinesses() {
    const budget = Number(document.getElementById("budget").value);
    const category = document.getElementById("category").value;
    const results = document.getElementById("results");

    results.innerHTML = "";

    if (!budget || budget <= 0) {
        results.innerHTML = "<p>Please enter a valid budget.</p>";
        return;
    }

    results.innerHTML = "<p>Finding businesses...</p>";

    try {
        const response = await fetch(
            `http://127.0.0.1:8000/businesses?budget=${budget}&category=${encodeURIComponent(category)}`
        );

        if (!response.ok) {
            throw new Error("Could not get business data");
        }

        const data = await response.json();

        results.innerHTML = "";

        if (data.businesses.length === 0) {
            results.innerHTML = "<p>No businesses found for this budget.</p>";
            return;
        }

        data.businesses.forEach(business => {
            results.innerHTML += `
                <div class="business-card">
                    <h3>${business.business_name}</h3>
                    <p>Category: ${business.category}</p>
                    <p>Description: ${business.description}</p>
                    <p>Minimum budget: ₹${business.minimum_budget.toLocaleString("en-IN")}</p>
                    <p>Maximum budget: ₹${business.maximum_budget.toLocaleString("en-IN")}</p>
                    <a class="business-adviser-link" href="retail-adviser.html?business=${encodeURIComponent(business.business_name)}">Ask the AI about this idea <span aria-hidden="true">&#8594;</span></a>
                </div>
            `;
        });

    } catch (error) {
        results.innerHTML =
            "<p>Unable to connect to the server. Please check FastAPI.</p>";

        console.error(error);
    }
}
