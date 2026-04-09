# SmartRoute AI 🚗⚡
### Multi-Objective Ride Optimization using A* Search + Weighted Heuristics

---

## Overview

SmartRoute AI is a futuristic, AI-powered web application that finds the **optimal ride route** across Uber, Ola, and Rapido by simultaneously minimizing:
- 🕐 **Travel time**
- 💰 **Ride cost**
- ⚠️ **Cancellation risk**

The core AI engine uses the **A\* Search Algorithm** with a multi-objective weighted heuristic to traverse a city ride-network graph and return the globally optimal path given real-world inputs (platform, weather, traffic, time of day).

---

## Features

- 🧠 **Real A\* pathfinding** — not fake if-else logic
- 🌦 **Environment-aware** — rain, fog, storm, peak traffic all affect routes
- 🚖 **Platform comparison** — Uber (reliable), Ola (balanced), Rapido (budget)
- 📊 **Chart.js segment breakdown** — time, cost, risk per hop
- 🗺 **Canvas route map** — visual node-by-node path display
- ⚡ **Animated UI** — counters, glow effects, shimmer, fade-up reveals
- 📱 **Responsive** — desktop and mobile

---

## Tech Stack

| Layer    | Technology                        |
|----------|-----------------------------------|
| Backend  | Python 3.x, Flask                 |
| Frontend | HTML5, CSS3, Vanilla JS           |
| Charts   | Chart.js 4                        |
| Icons    | Font Awesome 6                    |
| Fonts    | Google Fonts (Orbitron + Syne)    |
| AI Logic | A\* Search, Weighted Scalarization |

---

## A\* Algorithm Explained

```
f(n) = g(n) + h(n)

g(n) = accumulated multi-objective edge cost from start
       = Σ [ 0.15·distance + 0.35·time + 0.15·traffic + 0.25·cost + 0.10·risk ]

h(n) = scaled Euclidean distance to goal on display grid
       (admissible — never overestimates)
```

A\* expands nodes in order of lowest f-score, guaranteeing the globally optimal path when h(n) is admissible.

---

## Folder Structure

```
smartroute/
├── app.py                  # Flask server + API routes
├── requirements.txt
├── README.md
├── utils/
│   ├── __init__.py
│   └── astar.py            # A* engine, graph, heuristic, modifiers
├── templates/
│   └── index.html          # Full single-page UI
└── static/
    ├── style.css           # Dark futuristic theme
    └── script.js           # UI logic, canvas, chart
```

---

## Installation & Run

```bash
# 1. Clone / copy files
cd smartroute

# 2. Install dependencies (only Flask needed)
pip install -r requirements.txt

# 3. Run the server
python app.py

# 4. Open browser
http://localhost:5000
```

---

## Sample Use Case

> **Input:** Airport → Station | Platform: Rapido | Weather: Rain | Traffic: Peak | Time: Evening (17-20)

> **Output:** Airport → Tech Park → Station  
> Time: ~52 min | Cost: ₹~148 | Risk: 38% (Medium)  
> *"Heavy rain and peak traffic routed through Tech Park to avoid the congested City Center corridor."*

---

## Future Enhancements

- Real-time traffic API integration (Google Maps / HERE)
- Live cab availability feed
- Multi-stop routing (TSP extension)
- Reinforcement learning for dynamic weight tuning
- Driver rating as additional graph edge weight

---

## Screenshots

> *(Add screenshots of hero, optimizer form, and results section here)*
