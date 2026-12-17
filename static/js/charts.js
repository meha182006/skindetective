/* Chart.js renderers for user and admin dashboards. */
(function () {
  "use strict";

  const PALETTE = ["#0E9F8A", "#4A90D9", "#F2A93B", "#7A5FD0", "#E5484D", "#38B2AC",
                   "#54718A", "#2BB8A9", "#93C5FD"];

  function baseOptions() {
    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { display: false }, ticks: { color: "#5A6B7B", font: { size: 11 } } },
        y: { beginAtZero: true, ticks: { precision: 0, color: "#5A6B7B" }, grid: { color: "#E9F1F8" } }
      }
    };
  }

  function lineChart(canvasId, labels, values, color) {
    const ctx = document.getElementById(canvasId);
    if (!ctx) return null;
    return new Chart(ctx, {
      type: "line",
      data: {
        labels: labels,
        datasets: [{
          data: values,
          borderColor: color,
          backgroundColor: color + "22",
          fill: true,
          tension: 0.4,
          pointRadius: 4,
          pointBackgroundColor: color
        }]
      },
      options: baseOptions()
    });
  }

  function doughnutChart(canvasId, labels, values) {
    const ctx = document.getElementById(canvasId);
    if (!ctx) return null;
    return new Chart(ctx, {
      type: "doughnut",
      data: {
        labels: labels,
        datasets: [{
          data: values,
          backgroundColor: labels.map(function (_, i) { return PALETTE[i % PALETTE.length]; }),
          borderWidth: 2,
          borderColor: "#fff"
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "62%",
        plugins: { legend: { position: "bottom", labels: { boxWidth: 12, color: "#5A6B7B" } } }
      }
    });
  }

  function fillRecent(rows) {
    const tbody = document.getElementById("recentRows");
    if (!tbody) return;
    if (!rows || !rows.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-muted">No analyses yet — run your first AI detection.</td></tr>';
      return;
    }
    tbody.innerHTML = rows.map(function (r) {
      const status = r.is_uncertain
        ? '<span class="badge badge-soft-warning">Inconclusive</span>'
        : '<span class="badge badge-soft-success">Normal</span>';
      return "<tr><td>#" + r.id + "</td><td><strong>" + r.predicted_class +
             "</strong></td><td>" + (r.confidence * 100).toFixed(1) + "%</td><td>" + status +
             "</td><td>" + r.created_at + '</td><td class="text-end"><a class="btn btn-sm btn-outline-blue" href="/result/' +
             r.id + '"><i class="bi bi-eye"></i></a></td></tr>';
    }).join("");
  }

  window.DV = {
    renderUserDashboard: function () {
      fetch("/api/stats/user", { credentials: "same-origin" })
        .then(function (res) { return res.json(); })
        .then(function (payload) {
          const stats = payload.stats;
          const set = function (id, value) {
            const el = document.getElementById(id);
            if (el) el.textContent = value;
          };
          set("statTotal", stats.total_analyses);
          set("statAvg", stats.average_confidence
            ? (stats.average_confidence * 100).toFixed(1) + "%" : "—");
          set("statLast", stats.last_analysis ? stats.last_analysis.predicted_class : "—");
          set("statUncertain", stats.uncertain_analyses);
          const weekly = stats.weekly || [];
          set("statWeek", weekly.length ? weekly[weekly.length - 1].value : 0);
          lineChart("weeklyChart", weekly.map(function (w) { return w.label; }),
                    weekly.map(function (w) { return w.value; }), "#4A9EDB");
          doughnutChart("distChart", (stats.distribution || []).map(function (d) { return d.label; }),
                        (stats.distribution || []).map(function (d) { return d.value; }));
          fillRecent(stats.recent);
        })
        .catch(function () {
          const el = document.getElementById("statTotal");
          if (el) el.textContent = "—";
        });
    },

    renderAdminDashboard: function () {
      fetch("/api/stats/admin", { credentials: "same-origin" })
        .then(function (res) { return res.json(); })
        .then(function (payload) {
          const stats = payload.stats;
          const set = function (id, value) {
            const el = document.getElementById(id);
            if (el) el.textContent = value;
          };
          set("statUsers", stats.users_total);
          set("statAnalyses", stats.analyses_total);
          set("statUncertain", stats.uncertain_total);
          set("statRating", stats.feedback_total
            ? stats.average_rating + " / 5" : "—");
          set("statConfidence", stats.average_confidence
            ? (stats.average_confidence * 100).toFixed(1) + "%" : "—");
          lineChart("userWeeklyChart", stats.user_weekly.map(function (w) { return w.label; }),
                    stats.user_weekly.map(function (w) { return w.value; }), "#7C6FCD");
          lineChart("analysisWeeklyChart", stats.analysis_weekly.map(function (w) { return w.label; }),
                    stats.analysis_weekly.map(function (w) { return w.value; }), "#4A9EDB");
          doughnutChart("adminDistChart", stats.distribution.map(function (d) { return d.label; }),
                        stats.distribution.map(function (d) { return d.value; }));
        });
    }
  };
})();
