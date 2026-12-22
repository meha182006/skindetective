/* =========================================================================
   DermaVision AI — Interactive Clinical Layer (zero-dependency, safe)
   1. Top scroll progress indicator
   2. Cursor-tracking spotlight sheen on cards
   3. Scroll-reveal staggered entrances (IntersectionObserver)
   4. Animated numeric counters
   5. Interactive Grad-CAM heatmap slider + 3D tilt on Hero imaging viewer
   6. Interactive pipeline status pills inside hero mock card
   ========================================================================= */
(function () {
  "use strict";

  var prefersReduced =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- 1. Top scroll progress bar ---------- */
  var bar = document.createElement("div");
  bar.className = "cv-scroll-progress";
  document.body.appendChild(bar);

  function updateScrollBar() {
    var scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
    var docHeight =
      Math.max(
        document.body.scrollHeight,
        document.documentElement.scrollHeight
      ) - window.innerHeight;
    var pct = docHeight > 0 ? Math.min(100, (scrollTop / docHeight) * 100) : 0;
    bar.style.width = pct.toFixed(2) + "%";
  }
  window.addEventListener("scroll", updateScrollBar, { passive: true });
  updateScrollBar();

  /* ---------- 2. Cursor-tracking spotlight sheen on cards ---------- */
  var spotlightSelector =
    ".feature-card, .stat-card, .panel-card, .library-chip, .quick-action, .step";
  document.addEventListener(
    "pointermove",
    function (e) {
      var card = e.target && e.target.closest ? e.target.closest(spotlightSelector) : null;
      if (!card) return;
      var rect = card.getBoundingClientRect();
      var x = e.clientX - rect.left;
      var y = e.clientY - rect.top;
      card.style.setProperty("--mx", x + "px");
      card.style.setProperty("--my", y + "px");
    },
    { passive: true }
  );

  /* ---------- 3. Staggered scroll-reveal entrances ---------- */
  var revealTargets = document.querySelectorAll(
    ".feature-card, .step, .library-chip, .stat-card, .panel-card, .quick-action, .auth-card, .result-simple-card"
  );
  if (!prefersReduced && "IntersectionObserver" in window && revealTargets.length) {
    revealTargets.forEach(function (el, idx) {
      el.classList.add("cv-reveal");
      el.style.transitionDelay = (idx % 6) * 55 + "ms";
    });
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("cv-revealed");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -24px 0px" }
    );
    revealTargets.forEach(function (el) {
      observer.observe(el);
    });
  }

  /* ---------- 4. Animated counters ---------- */
  function animateNumber(el, target, decimals, suffix) {
    if (prefersReduced) return;
    var start = 0;
    var duration = 850;
    var startTime = performance.now();
    function tick(now) {
      var t = Math.min(1, (now - startTime) / duration);
      var eased = 1 - Math.pow(1 - t, 3);
      var val = start + (target - start) * eased;
      el.textContent = val.toFixed(decimals) + suffix;
      if (t < 1) requestAnimationFrame(tick);
      else el.textContent = target.toFixed(decimals) + suffix;
    }
    requestAnimationFrame(tick);
  }

  document.querySelectorAll(".hero-stats strong, .mock-pill").forEach(function (el) {
    var raw = (el.textContent || "").trim();
    var m = raw.match(/^(\d+(?:\.\d+)?)(.*)$/);
    if (!m) return;
    var num = parseFloat(m[1]);
    var suffix = m[2] || "";
    var dec = m[1].indexOf(".") >= 0 ? m[1].split(".")[1].length : 0;
    animateNumber(el, num, dec, suffix);
  });

  /* ---------- 5. Interactive Hero Diagnostic Viewer ---------- */
  var mockWindow = document.querySelector(".mock-window");
  var mockImage = document.querySelector(".mock-image");
  var mockBody = document.querySelector(".mock-body");

  if (mockWindow && mockImage && mockBody) {
    // Inject live scanning laser line inside preview viewport
    var scanLine = document.createElement("div");
    scanLine.className = "cv-scan-line";
    mockImage.appendChild(scanLine);

    // Inject subtle crosshair reticle overlay
    var reticle = document.createElement("div");
    reticle.className = "cv-reticle";
    mockImage.appendChild(reticle);

    // Inject corner HUD coordinates
    var hud = document.createElement("div");
    hud.className = "cv-hud-tag";
    hud.innerHTML = '<span class="cv-live-dot"></span> LIVE PREVIEW · 224×224 RGB';
    mockImage.appendChild(hud);

    // Inject interactive Grad-CAM intensity slider + mode toggle
    var controls = document.createElement("div");
    controls.className = "cv-mock-controls";
    controls.innerHTML =
      '<div class="cv-control-row">' +
      '<span class="cv-control-label">Grad-CAM Overlay</span>' +
      '<span class="cv-control-val" id="cvHeatVal">78%</span>' +
      "</div>" +
      '<input type="range" min="0" max="100" value="78" class="cv-slider" id="cvHeatSlider" aria-label="Grad-CAM heatmap intensity">' +
      '<div class="cv-pipeline-row">' +
      '<button type="button" class="cv-pipe-btn active" data-mode="nevus">Nevus 94.2%</button>' +
      '<button type="button" class="cv-pipe-btn" data-mode="melanoma">Melanoma 3.1%</button>' +
      '<button type="button" class="cv-pipe-btn" data-mode="keratosis">Keratosis 1.8%</button>' +
      "</div>";

    var caption = mockBody.querySelector(".mock-caption");
    if (caption) {
      mockBody.insertBefore(controls, caption);
    } else {
      mockBody.appendChild(controls);
    }

    var slider = controls.querySelector("#cvHeatSlider");
    var valLabel = controls.querySelector("#cvHeatVal");
    var heatmap = mockImage.querySelector(".heatmap");
    var pill = mockBody.querySelector(".mock-pill");
    var bars = mockBody.querySelectorAll(".mock-bars div");

    function applyHeatmap(pct) {
      if (valLabel) valLabel.textContent = pct + "%";
      if (heatmap) {
        heatmap.style.opacity = (pct / 100).toFixed(2);
      }
      mockImage.style.setProperty("--heat", (pct / 100).toFixed(2));
    }

    if (slider) {
      slider.addEventListener("input", function () {
        applyHeatmap(Number(slider.value));
      });
      applyHeatmap(78);
    }

    var PRESETS = {
      nevus: {
        pill: "94.2% confidence",
        bars: ["94%", "4%", "2%"],
        pos: "46% 48%",
        color: "rgba(45, 212, 191, 0.8)",
        cap: "Benign melanocytic focus · symmetrical border activation."
      },
      melanoma: {
        pill: "87.6% confidence",
        bars: ["88%", "7%", "5%"],
        pos: "58% 42%",
        color: "rgba(251, 146, 60, 0.9)",
        cap: "Asymmetric margin & pigment network strongly highlighted."
      },
      keratosis: {
        pill: "91.4% confidence",
        bars: ["91%", "6%", "3%"],
        pos: "38% 55%",
        color: "rgba(56, 189, 248, 0.85)",
        cap: "Surface texture clusters drove the classification."
      }
    };

    controls.querySelectorAll(".cv-pipe-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        controls.querySelectorAll(".cv-pipe-btn").forEach(function (b) {
          b.classList.remove("active");
        });
        btn.classList.add("active");
        var preset = PRESETS[btn.getAttribute("data-mode")];
        if (!preset) return;
        if (pill) pill.textContent = preset.pill;
        if (bars.length >= 3) {
          bars[0].style.width = preset.bars[0];
          bars[1].style.width = preset.bars[1];
          bars[2].style.width = preset.bars[2];
        }
        mockImage.style.background =
          "radial-gradient(circle at " +
          preset.pos +
          ", " +
          preset.color +
          " 0%, rgba(15, 118, 110, 0.38) 38%, rgba(10, 36, 35, 0.96) 76%)";
        if (caption) {
          caption.innerHTML = '<i class="bi bi-fire"></i> ' + preset.cap;
        }
      });
    });

    // Subtle 3D tilt following cursor
    if (!prefersReduced) {
      mockWindow.addEventListener("pointermove", function (e) {
        var rect = mockWindow.getBoundingClientRect();
        var px = (e.clientX - rect.left) / rect.width - 0.5;
        var py = (e.clientY - rect.top) / rect.height - 0.5;
        mockWindow.style.transform =
          "perspective(900px) rotateY(" +
          (px * 6).toFixed(2) +
          "deg) rotateX(" +
          (-py * 5).toFixed(2) +
          "deg)";
      });
      mockWindow.addEventListener("pointerleave", function () {
        mockWindow.style.transform = "perspective(900px) rotateY(0deg) rotateX(0deg)";
      });
    }
  }
})();
