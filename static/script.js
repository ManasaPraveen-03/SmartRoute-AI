/* =====================================================
   SmartRoute AI – script.js
   Handles form interaction, API calls, result rendering,
   canvas route map, Chart.js chart, and animations.
   ===================================================== */

"use strict";

// ─── Intersection Observer for fade-up ───────────────
const observer = new IntersectionObserver(
  (entries) => entries.forEach(e => { if (e.isIntersecting) e.target.classList.add("visible"); }),
  { threshold: 0.12 }
);
document.querySelectorAll(".fade-up, .fade-up-delay").forEach(el => observer.observe(el));

// ─── Platform Card Selection ──────────────────────────
const platformCards = document.querySelectorAll(".platform-tile");
const hiddenPlatform = document.getElementById("selectedPlatform");

platformCards.forEach(card => {
  card.addEventListener("click", () => {
    platformCards.forEach(c => c.classList.remove("active"));
    card.classList.add("active");
    hiddenPlatform.value = card.dataset.platform;
  });
});

// ─── Swap Pickup/Destination ──────────────────────────
document.getElementById("swapBtn").addEventListener("click", () => {
  const p = document.getElementById("pickup");
  const d = document.getElementById("destination");
  const tmp = p.value;
  p.value = d.value;
  d.value = tmp;
});

// ─── Viva Accordion ──────────────────────────────────
document.querySelectorAll(".viva-q").forEach(btn => {
  btn.addEventListener("click", () => {
    const item = btn.closest(".viva-item");
    const isOpen = item.classList.contains("open");
    document.querySelectorAll(".viva-item").forEach(i => i.classList.remove("open"));
    if (!isOpen) item.classList.add("open");
  });
});

// ─── Chart.js instance ref ───────────────────────────
let metricsChartInstance = null;

// ─── Form Submit ──────────────────────────────────────
document.getElementById("routeForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  clearError();

  const pickup      = document.getElementById("pickup").value;
  const destination = document.getElementById("destination").value;
  const platform    = document.getElementById("selectedPlatform").value;
  const weather     = document.getElementById("weather").value;
  const traffic     = document.getElementById("traffic").value;
  const rideTime    = document.getElementById("rideTime").value;

  // Validation
  if (!pickup) { showError("Please select a pickup location."); return; }
  if (!destination) { showError("Please select a destination."); return; }
  if (pickup === destination) { showError("Pickup and destination cannot be the same location."); return; }

  setLoading(true);

  try {
    const res = await fetch("/optimize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pickup, destination, platform, weather, traffic, ride_time: rideTime }),
    });
    const data = await res.json();

    if (!res.ok) {
      showError(data.error || "Optimization failed. Please try again.");
      return;
    }

    renderResults(data);
  } catch (err) {
    showError("Network error. Ensure the Flask server is running.");
  } finally {
    setLoading(false);
  }
});

// ─── Loading state ────────────────────────────────────
function setLoading(on) {
  const btn  = document.getElementById("submitBtn");
  const text = document.getElementById("btnText");
  const load = document.getElementById("btnLoader");
  btn.disabled = on;
  text.classList.toggle("hidden", on);
  load.classList.toggle("hidden", !on);
}

// ─── Error helpers ────────────────────────────────────
function showError(msg) {
  const box = document.getElementById("formError");
  document.getElementById("formErrorMsg").textContent = msg;
  box.classList.remove("hidden");
}
function clearError() {
  document.getElementById("formError").classList.add("hidden");
}

// ─── Render all results ──────────────────────────────
function renderResults(data) {
  const section = document.getElementById("resultsSection");
  section.classList.remove("hidden");

  // Animate summary counters
  animateCounter("resTimeVal", data.total_time, 1);
  animateCounter("resCostVal", data.total_cost, 2);
  animateCounter("resDistVal", data.total_distance, 1);
  animateCounter("resRiskVal", data.risk_score, 1);

  // Route chips
  const chips = document.getElementById("routeChips");
  chips.innerHTML = "";
  data.route.forEach((node, i) => {
    if (i > 0) {
      const arrow = document.createElement("span");
      arrow.className = "route-arrow";
      arrow.innerHTML = '<i class="fa-solid fa-chevron-right"></i>';
      chips.appendChild(arrow);
    }
    const chip = document.createElement("span");
    chip.className = "route-chip";
    chip.innerHTML = `<i class="fa-solid fa-location-dot"></i> ${node}`;
    chips.appendChild(chip);
  });

  // Risk badge
  const badge = document.getElementById("riskBadge");
  badge.textContent = data.risk_level;
  badge.className = "risk-badge " + riskClass(data.risk_level);

  // Risk meter
  const pct = Math.min(100, data.risk_score);
  document.getElementById("riskMeterBar").style.width = pct + "%";

  // Recommendation
  document.getElementById("recommendationBox").textContent = data.recommendation;

  // Route canvas
  drawRouteCanvas(data.node_coords, data.all_locations);

  // Chart
  renderChart(data);

  // Edge table
  renderEdgeTable(data.route, data.edge_details);

  // Scroll to results
  section.scrollIntoView({ behavior: "smooth", block: "start" });

  // Trigger fade-ups
  section.querySelectorAll(".fade-up").forEach(el => {
    el.classList.remove("visible");
    setTimeout(() => el.classList.add("visible"), 50);
  });
}

function riskClass(level) {
  if (level === "Low") return "risk-low";
  if (level === "Medium") return "risk-medium";
  return "risk-high";
}

// ─── Animated Counter ────────────────────────────────
function animateCounter(id, target, decimals) {
  const el = document.getElementById(id);
  const duration = 900;
  const start = performance.now();
  el.classList.add("counting");

  function step(now) {
    const progress = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = (eased * target).toFixed(decimals);
    if (progress < 1) requestAnimationFrame(step);
    else el.textContent = target.toFixed(decimals);
  }
  requestAnimationFrame(step);
}

// ─── Canvas Route Map ─────────────────────────────────
function drawRouteCanvas(pathNodes, allLocations) {
  const canvas = document.getElementById("routeCanvas");
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;

  ctx.clearRect(0, 0, W, H);

  // Background
  ctx.fillStyle = "rgba(13,19,35,0.6)";
  ctx.fillRect(0, 0, W, H);

  // Helper: convert % coords to canvas pixels
  function toCanvas(x, y) {
    return { cx: (x / 100) * W, cy: (y / 100) * H };
  }

  // Draw all non-path nodes (dim)
  Object.entries(allLocations).forEach(([name, pos]) => {
    const inPath = pathNodes.some(n => n.name === name);
    if (inPath) return;
    const { cx, cy } = toCanvas(pos.x, pos.y);
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(100,116,139,0.4)";
    ctx.fill();
    ctx.font = "10px Syne, sans-serif";
    ctx.fillStyle = "rgba(100,116,139,0.5)";
    ctx.fillText(name, cx + 6, cy + 4);
  });

  // Draw path edges with glow
  for (let i = 0; i < pathNodes.length - 1; i++) {
    const a = toCanvas(pathNodes[i].x, pathNodes[i].y);
    const b = toCanvas(pathNodes[i + 1].x, pathNodes[i + 1].y);

    // Glow line
    ctx.beginPath();
    ctx.moveTo(a.cx, a.cy);
    ctx.lineTo(b.cx, b.cy);
    ctx.strokeStyle = "rgba(0,229,255,0.2)";
    ctx.lineWidth = 10;
    ctx.lineCap = "round";
    ctx.stroke();

    // Main line
    ctx.beginPath();
    ctx.moveTo(a.cx, a.cy);
    ctx.lineTo(b.cx, b.cy);
    ctx.strokeStyle = "#00e5ff";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Draw path nodes
  pathNodes.forEach((node, i) => {
    const { cx, cy } = toCanvas(node.x, node.y);
    const isFirst = i === 0;
    const isLast  = i === pathNodes.length - 1;

    // Outer glow circle
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.fillStyle = isFirst ? "rgba(16,185,129,0.18)" : isLast ? "rgba(245,158,11,0.18)" : "rgba(0,229,255,0.12)";
    ctx.fill();

    // Main dot
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fillStyle = isFirst ? "#10b981" : isLast ? "#f59e0b" : "#00e5ff";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.6)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Label
    ctx.font = "bold 11px Syne, sans-serif";
    ctx.fillStyle = isFirst ? "#10b981" : isLast ? "#f59e0b" : "#e2e8f0";
    ctx.fillText(node.name, cx + 10, cy + 4);
  });

  // Legend
  const legends = [
    { color: "#10b981", label: "Pickup" },
    { color: "#f59e0b", label: "Destination" },
    { color: "#00e5ff", label: "Waypoint" },
  ];
  legends.forEach((l, i) => {
    const lx = 12, ly = H - 50 + i * 16;
    ctx.beginPath();
    ctx.arc(lx + 5, ly, 4, 0, Math.PI * 2);
    ctx.fillStyle = l.color;
    ctx.fill();
    ctx.font = "10px Syne, sans-serif";
    ctx.fillStyle = "rgba(226,232,240,0.7)";
    ctx.fillText(l.label, lx + 14, ly + 4);
  });
}

// ─── Chart.js Metrics Chart ───────────────────────────
function renderChart(data) {
  const ctx = document.getElementById("metricsChart").getContext("2d");
  if (metricsChartInstance) metricsChartInstance.destroy();

  const labels = data.route.slice(0, -1).map((n, i) => `${n} → ${data.route[i + 1]}`);
  const times  = data.edge_details.map(e => e.time);
  const costs  = data.edge_details.map(e => e.cost);
  const risks  = data.edge_details.map(e => parseFloat((e.risk * 100).toFixed(1)));

  metricsChartInstance = new Chart(ctx, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "Time (min)",
          data: times,
          backgroundColor: "rgba(0,229,255,0.6)",
          borderColor: "#00e5ff",
          borderWidth: 1,
          borderRadius: 6,
        },
        {
          label: "Cost (₹)",
          data: costs,
          backgroundColor: "rgba(124,58,237,0.6)",
          borderColor: "#7c3aed",
          borderWidth: 1,
          borderRadius: 6,
        },
        {
          label: "Cancel Risk %",
          data: risks,
          backgroundColor: "rgba(239,68,68,0.5)",
          borderColor: "#ef4444",
          borderWidth: 1,
          borderRadius: 6,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: {
            color: "#94a3b8",
            font: { family: "Syne, sans-serif", size: 12 },
            boxWidth: 14,
          },
        },
        tooltip: {
          backgroundColor: "rgba(13,19,35,0.95)",
          borderColor: "rgba(0,229,255,0.2)",
          borderWidth: 1,
          titleColor: "#00e5ff",
          bodyColor: "#e2e8f0",
          padding: 12,
        },
      },
      scales: {
        x: {
          ticks: { color: "#64748b", font: { size: 11 } },
          grid: { color: "rgba(255,255,255,0.04)" },
        },
        y: {
          ticks: { color: "#64748b", font: { size: 11 } },
          grid: { color: "rgba(255,255,255,0.04)" },
        },
      },
    },
  });
}

// ─── Edge Detail Table ────────────────────────────────
function renderEdgeTable(route, edgeDetails) {
  const tbody = document.getElementById("edgeTableBody");
  tbody.innerHTML = "";
  edgeDetails.forEach((e, i) => {
    const riskPct = (e.risk * 100).toFixed(1);
    const riskColor = e.risk < 0.2 ? "#10b981" : e.risk < 0.45 ? "#f59e0b" : "#ef4444";
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${route[i]}</strong> → ${route[i + 1]}</td>
      <td>${e.distance} km</td>
      <td>${e.time} min</td>
      <td>₹${e.cost.toFixed(2)}</td>
      <td style="color:${riskColor};font-weight:600">${riskPct}%</td>
    `;
    tbody.appendChild(tr);
  });
}
