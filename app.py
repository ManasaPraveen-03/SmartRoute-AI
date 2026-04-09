"""
SmartRoute AI – Flask Backend
Serves the web UI and exposes /optimize API endpoint.
"""

from flask import Flask, render_template, request, jsonify
from utils.astar import optimize_ride, LOCATIONS, PLATFORM_CONFIG, WEATHER_CONFIG, TRAFFIC_CONFIG, TIME_CONFIG

app = Flask(__name__)


@app.route("/")
def index():
    locations = sorted(LOCATIONS.keys())
    platforms = list(PLATFORM_CONFIG.keys())
    weathers  = list(WEATHER_CONFIG.keys())
    traffics  = list(TRAFFIC_CONFIG.keys())
    times     = list(TIME_CONFIG.keys())
    return render_template(
        "index.html",
        locations=locations,
        platforms=platforms,
        weathers=weathers,
        traffics=traffics,
        times=times,
    )


@app.route("/optimize", methods=["POST"])
def optimize():
    data = request.get_json(force=True)
    pickup      = data.get("pickup", "").strip()
    destination = data.get("destination", "").strip()
    platform    = data.get("platform", "Ola").strip()
    weather     = data.get("weather", "Clear").strip()
    traffic     = data.get("traffic", "Medium").strip()
    ride_time   = data.get("ride_time", "Day (9-17)").strip()

    result = optimize_ride(pickup, destination, platform, weather, traffic, ride_time)
    if "error" in result:
        return jsonify(result), 400
    return jsonify(result)


if __name__ == "__main__":
    app.run(debug=True, port=5000)
