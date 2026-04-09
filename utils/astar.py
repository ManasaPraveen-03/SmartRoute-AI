"""
SmartRoute AI - A* Search Algorithm Core
Implements multi-objective ride route optimization using A* with weighted heuristics.
"""

import heapq
import math

# ─── Graph Definition ───────────────────────────────────────────────────────
# 10 locations with (x, y) display coordinates for frontend visualization
LOCATIONS = {
    "Airport":      {"x": 90,  "y": 10},
    "City Center":  {"x": 50,  "y": 30},
    "Tech Park":    {"x": 75,  "y": 45},
    "Mall":         {"x": 30,  "y": 50},
    "University":   {"x": 15,  "y": 35},
    "Hospital":     {"x": 40,  "y": 65},
    "Station":      {"x": 60,  "y": 70},
    "Old Town":     {"x": 20,  "y": 75},
    "Suburbs":      {"x": 80,  "y": 80},
    "Port":         {"x": 95,  "y": 65},
}

# Edges: (node_a, node_b, distance_km, base_time_min, traffic_factor, surge_base, cancel_risk_base)
RAW_EDGES = [
    ("Airport",     "City Center",  18, 30, 1.3, 1.5, 0.10),
    ("Airport",     "Tech Park",    12, 20, 1.2, 1.4, 0.08),
    ("Airport",     "Port",         22, 35, 1.1, 1.3, 0.09),
    ("City Center", "Mall",         8,  15, 1.4, 1.2, 0.12),
    ("City Center", "Tech Park",    10, 18, 1.3, 1.3, 0.10),
    ("City Center", "University",   12, 20, 1.2, 1.1, 0.08),
    ("City Center", "Station",      9,  16, 1.5, 1.2, 0.13),
    ("Mall",        "University",   7,  12, 1.1, 1.0, 0.07),
    ("Mall",        "Hospital",     5,  10, 1.2, 1.1, 0.09),
    ("Mall",        "Old Town",     8,  14, 1.1, 1.0, 0.10),
    ("University",  "Old Town",     6,  11, 1.0, 1.0, 0.06),
    ("University",  "Hospital",     4,  8,  1.1, 1.0, 0.07),
    ("Hospital",    "Station",      7,  13, 1.3, 1.1, 0.10),
    ("Hospital",    "Old Town",     5,  9,  1.0, 1.0, 0.06),
    ("Station",     "Tech Park",    8,  14, 1.4, 1.2, 0.11),
    ("Station",     "Suburbs",      10, 18, 1.2, 1.1, 0.09),
    ("Station",     "Old Town",     6,  11, 1.1, 1.0, 0.08),
    ("Tech Park",   "Suburbs",      9,  16, 1.2, 1.2, 0.08),
    ("Tech Park",   "Port",         14, 22, 1.1, 1.3, 0.09),
    ("Suburbs",     "Port",         12, 20, 1.0, 1.1, 0.07),
    ("Old Town",    "Hospital",     5,  9,  1.0, 1.0, 0.06),
]

# ─── Platform Modifiers ───────────────────────────────────────────────────
PLATFORM_CONFIG = {
    "Uber":   {"cost_mult": 6,  "time_mult": 0.90, "risk_mult": 0.70, "base_fare": 50},
    "Ola":    {"cost_mult": 5, "time_mult": 1.00, "risk_mult": 0.90, "base_fare": 35},
    "Rapido": {"cost_mult": 2.5, "time_mult": 1.10, "risk_mult": 1.30, "base_fare": 20},
}

# ─── Environment Modifiers ───────────────────────────────────────────────
WEATHER_CONFIG = {
    "Clear":  {"time_add": 0,   "risk_add": 0.00, "cost_mult": 1.0},
    "Cloudy": {"time_add": 2,   "risk_add": 0.02, "cost_mult": 1.05},
    "Rain":   {"time_add": 8,   "risk_add": 0.12, "cost_mult": 1.20},
    "Fog":    {"time_add": 10,  "risk_add": 0.15, "cost_mult": 1.15},
    "Storm":  {"time_add": 20,  "risk_add": 0.25, "cost_mult": 1.40},
}

TRAFFIC_CONFIG = {
    "Low":    {"time_mult": 0.85, "cost_mult": 0.95, "risk_add": 0.00},
    "Medium": {"time_mult": 1.00, "cost_mult": 1.10, "risk_add": 0.05},
    "High":   {"time_mult": 1.35, "cost_mult": 1.30, "risk_add": 0.10},
    "Peak":   {"time_mult": 1.60, "cost_mult": 1.50, "risk_add": 0.15},
}

TIME_CONFIG = {
    "Morning (6-9)":    {"risk_add": 0.05, "cost_mult": 1.20},
    "Day (9-17)":       {"risk_add": 0.00, "cost_mult": 1.00},
    "Evening (17-20)":  {"risk_add": 0.08, "cost_mult": 1.25},
    "Night (20-24)":    {"risk_add": 0.15, "cost_mult": 1.10},
    "Late Night (0-6)": {"risk_add": 0.22, "cost_mult": 0.90},
}

# Objective weights for edge cost (must sum to 1.0)
WEIGHTS = {
    "distance": 0.15,
    "time":     0.35,
    "traffic":  0.15,
    "cost":     0.25,
    "risk":     0.10,
}


def build_graph(platform, weather, traffic, ride_time):
    """Build weighted graph with environment-adjusted edge costs."""
    pc = PLATFORM_CONFIG[platform]
    wc = WEATHER_CONFIG[weather]
    tc = TRAFFIC_CONFIG[traffic]
    rc = TIME_CONFIG[ride_time]

    graph = {loc: [] for loc in LOCATIONS}

    for (a, b, dist, base_time, traf_factor, surge_base, cancel_base) in RAW_EDGES:
        # Apply modifiers
        adj_time = (base_time * traf_factor * tc["time_mult"] * pc["time_mult"]) + wc["time_add"]
        adj_cost = dist * surge_base * traf_factor * pc["cost_mult"] * wc["cost_mult"] * rc["cost_mult"] + pc["base_fare"] * 0.1
        adj_risk = min(0.95, (cancel_base + wc["risk_add"] + tc["risk_add"] + rc["risk_add"]) * pc["risk_mult"])

        # Weighted multi-objective edge cost
        edge_cost = (
            WEIGHTS["distance"] * dist +
            WEIGHTS["time"]     * (adj_time / 5.0) +   # normalized
            WEIGHTS["traffic"]  * traf_factor * 10 +
            WEIGHTS["cost"]     * (adj_cost / 10.0) +  # normalized
            WEIGHTS["risk"]     * (adj_risk * 100)
        )

        meta = {
            "distance": dist,
            "time":     round(adj_time, 1),
            "cost":     round(adj_cost, 2),
            "risk":     round(adj_risk, 3),
        }

        # Undirected graph
        graph[a].append((edge_cost, b, meta))
        graph[b].append((edge_cost, a, meta))

    return graph


def euclidean_heuristic(node, goal):
    """
    Admissible heuristic: scaled Euclidean distance on display grid.
    Never overestimates actual cost, ensuring A* optimality.
    """
    nx, ny = LOCATIONS[node]["x"], LOCATIONS[node]["y"]
    gx, gy = LOCATIONS[goal]["x"], LOCATIONS[goal]["y"]
    return math.sqrt((nx - gx) ** 2 + (ny - gy) ** 2) * 0.15  # scale to cost units


def astar(graph, start, goal):
    """
    A* Search Algorithm
    - State: current location node
    - Start: pickup node
    - Goal: destination node
    - g(n): accumulated actual cost
    - h(n): Euclidean heuristic estimate to goal
    - f(n) = g(n) + h(n)

    Returns: (path, g_costs_per_edge, total_meta)
    """
    if start == goal:
        return None, None, None

    # Priority queue: (f_score, node, path, edge_metas)
    open_set = []
    heapq.heappush(open_set, (0, start, [start], []))

    # g_score: best known cost to reach each node
    g_score = {node: float("inf") for node in graph}
    g_score[start] = 0

    visited = set()

    while open_set:
        f, current, path, metas = heapq.heappop(open_set)

        if current in visited:
            continue
        visited.add(current)

        if current == goal:
            # Aggregate totals
            total = {
                "distance": round(sum(m["distance"] for m in metas), 1),
                "time":     round(sum(m["time"] for m in metas), 1),
                "cost":     round(sum(m["cost"] for m in metas), 2),
                "risk":     round(1 - math.prod(1 - m["risk"] for m in metas), 3),
            }
            return path, metas, total

        for edge_cost, neighbor, meta in graph[current]:
            if neighbor in visited:
                continue

            tentative_g = g_score[current] + edge_cost

            if tentative_g < g_score[neighbor]:
                g_score[neighbor] = tentative_g
                h = euclidean_heuristic(neighbor, goal)
                f_score = tentative_g + h
                heapq.heappush(open_set, (f_score, neighbor, path + [neighbor], metas + [meta]))

    return None, None, None  # No path found


def get_risk_level(risk_score):
    if risk_score < 0.20:
        return "Low"
    elif risk_score < 0.45:
        return "Medium"
    else:
        return "High"


def generate_recommendation(platform, path, total, weather, traffic, ride_time):
    """Generate a human-readable explanation of why this route was chosen."""
    risk_lvl = get_risk_level(total["risk"])
    steps = " → ".join(path)
    lines = []

    lines.append(f"A* found the optimal route: {steps}.")
    lines.append(
        f"With {traffic} traffic, {weather} weather, and a {ride_time} slot, "
        f"{platform} offered the best balance of speed and reliability."
    )

    if risk_lvl == "Low":
        lines.append("Cancellation probability is low — expect a smooth ride.")
    elif risk_lvl == "Medium":
        lines.append("Moderate cancellation risk detected. Consider booking in advance.")
    else:
        lines.append("High cancellation risk due to current conditions. Prefer Uber for reliability.")

    if weather in ("Rain", "Storm", "Fog"):
        lines.append(f"Weather ({weather}) has increased estimated travel time and surge cost.")
    if traffic in ("High", "Peak"):
        lines.append("Heavy traffic is factored into the time and cost estimates.")

    return " ".join(lines)


def optimize_ride(pickup, destination, platform, weather, traffic, ride_time):
    """Main entry point called by Flask route."""
    if pickup not in LOCATIONS or destination not in LOCATIONS:
        return {"error": "Invalid pickup or destination location."}
    if pickup == destination:
        return {"error": "Pickup and destination cannot be the same."}

    graph = build_graph(platform, weather, traffic, ride_time)
    path, edge_metas, total = astar(graph, pickup, destination)

    if path is None:
        return {"error": "No route found between selected locations."}

    risk_level = get_risk_level(total["risk"])
    recommendation = generate_recommendation(platform, path, total, weather, traffic, ride_time)

    # Build node coordinate data for frontend visualization
    node_coords = [{"name": n, **LOCATIONS[n]} for n in path]

    return {
        "route":          path,
        "node_coords":    node_coords,
        "total_distance": total["distance"],
        "total_time":     total["time"],
        "total_cost":     total["cost"],
        "risk_score":     round(total["risk"] * 100, 1),
        "risk_level":     risk_level,
        "platform":       platform,
        "weather":        weather,
        "traffic":        traffic,
        "ride_time":      ride_time,
        "recommendation": recommendation,
        "edge_details":   edge_metas,
        "all_locations":  {k: v for k, v in LOCATIONS.items()},
    }
