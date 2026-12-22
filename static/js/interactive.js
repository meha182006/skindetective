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

    // Put a real dermoscopy sample image as the base layer so dragging 0% -> 100%
    // unmistakably transitions between original lesion photo and vivid Grad-CAM map.
    var baseImg = document.createElement("img");
    baseImg.className = "cv-mock-photo";
    baseImg.src = "/demo-sample/nevus";
    baseImg.alt = "Dermoscopy preview sample";
    mockImage.insertBefore(baseImg, mockImage.firstChild);

    function applyHeatmap(pct) {
      if (valLabel) valLabel.textContent = pct + "%";
      if (heatmap) {
        heatmap.style.opacity = (pct / 100).toFixed(2);
        heatmap.style.transform = "scale(" + (0.85 + (pct / 100) * 0.28).toFixed(2) + ")";
      }
      if (hud) {
        var modeText =
          pct === 0
            ? "ORIGINAL PHOTO · 224×224"
            : pct === 100
            ? "FULL GRAD-CAM · 224×224"
            : "GRAD-CAM " + pct + "% · 224×224";
        hud.innerHTML = '<span class="cv-live-dot"></span> ' + modeText;
      }
    }

    if (slider) {
      slider.addEventListener("input", function () {
        applyHeatmap(Number(slider.value));
      });
      applyHeatmap(78);
    }

    var PRESETS = {
      nevus: {
        img: "/demo-sample/nevus",
        pill: "94.2% confidence",
        bars: ["94%", "4%", "2%"],
        heatBg: "radial-gradient(circle at 48% 50%, rgba(255,35,35,0.92) 0%, rgba(255,165,0,0.8) 28%, rgba(250,240,40,0.58) 50%, rgba(20,184,166,0.32) 72%, transparent 88%)",
        cap: "Benign melanocytic focus · symmetrical border activation."
      },
      melanoma: {
        img: "/demo-sample/melanoma",
        pill: "87.6% confidence",
        bars: ["88%", "7%", "5%"],
        heatBg: "radial-gradient(circle at 58% 42%, rgba(255,20,20,0.95) 0%, rgba(255,120,0,0.85) 30%, rgba(255,220,30,0.62) 52%, rgba(16,185,129,0.3) 74%, transparent 90%)",
        cap: "Asymmetric margin & pigment network strongly highlighted."
      },
      keratosis: {
        img: "/demo-sample/seborrheic",
        pill: "91.4% confidence",
        bars: ["91%", "6%", "3%"],
        heatBg: "radial-gradient(circle at 42% 54%, rgba(255,55,20,0.92) 0%, rgba(255,190,0,0.78) 32%, rgba(34,211,238,0.48) 58%, rgba(15,118,110,0.2) 78%, transparent 92%)",
        cap: "Surface texture clusters drove the classification."
      }
    };

    if (heatmap) {
      heatmap.style.background = PRESETS.nevus.heatBg;
    }

    controls.querySelectorAll(".cv-pipe-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        controls.querySelectorAll(".cv-pipe-btn").forEach(function (b) {
          b.classList.remove("active");
        });
        btn.classList.add("active");
        var preset = PRESETS[btn.getAttribute("data-mode")];
        if (!preset) return;
        baseImg.src = preset.img;
        if (heatmap) heatmap.style.background = preset.heatBg;
        if (pill) pill.textContent = preset.pill;
        if (bars.length >= 3) {
          bars[0].style.width = preset.bars[0];
          bars[1].style.width = preset.bars[1];
          bars[2].style.width = preset.bars[2];
        }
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

/* =========================================================================
   Upgrades Pack (v2):
   7. Before / After Grad-CAM Curtain Slider (Result Page)
   8. Interactive ABCDE Visual Guide with inline SVGs (Home / Skin Care)
   9. Instant History Search & Class Filter (History Page)
   10. Ctrl+K Command Palette (Global quick switcher + live library search)
   ========================================================================= */
(function () {
  "use strict";

  function escapeHtml(value) {
    var d = document.createElement("div");
    d.textContent = value == null ? "" : String(value);
    return d.innerHTML;
  }

  /* ---------- 7. Before / After Grad-CAM Curtain Slider ---------- */
  var curtain = document.getElementById("gradcamCurtain");
  var overlay = document.getElementById("curtainOverlay");
  var divider = document.getElementById("curtainDivider");
  var range = document.getElementById("curtainRange");

  if (curtain && overlay && divider && range) {
    var setSplit = function (pct) {
      var clamped = Math.max(0, Math.min(100, pct));
      overlay.style.width = clamped + "%";
      divider.style.left = clamped + "%";
      range.value = String(Math.round(clamped));
    };

    range.addEventListener("input", function () {
      setSplit(Number(range.value));
    });

    var dragging = false;
    var pointerUpdate = function (clientX) {
      var rect = curtain.getBoundingClientRect();
      if (!rect.width) return;
      setSplit(((clientX - rect.left) / rect.width) * 100);
    };

    curtain.addEventListener("pointerdown", function (e) {
      dragging = true;
      pointerUpdate(e.clientX);
      if (curtain.setPointerCapture) curtain.setPointerCapture(e.pointerId);
    });
    curtain.addEventListener("pointermove", function (e) {
      if (dragging) pointerUpdate(e.clientX);
    });
    curtain.addEventListener("pointerup", function () { dragging = false; });
    curtain.addEventListener("pointercancel", function () { dragging = false; });
  }

  /* ---------- 8. Interactive ABCDE Visual Guide ---------- */
  var abcdeStage = document.getElementById("abcdeStage");
  if (abcdeStage) {
    var ABCDE = {
      A: {
        title: "Asymmetry",
        summary: "If you draw an imaginary line through the middle of a mole, both halves should look similar.",
        benignLabel: "Symmetrical halves",
        warnLabel: "Mismatched halves",
        benignSvg: '<svg viewBox="0 0 120 100"><circle cx="60" cy="50" r="28" fill="#8C5B3C"/><line x1="60" y1="10" x2="60" y2="90" stroke="#0F766E" stroke-width="1.8" stroke-dasharray="4 3"/></svg>',
        warnSvg: '<svg viewBox="0 0 120 100"><path d="M58 20 C30 22 25 56 42 74 C52 84 82 78 90 56 C96 40 76 18 58 20 Z" fill="#6D3B27"/><line x1="60" y1="10" x2="60" y2="90" stroke="#B91C1C" stroke-width="1.8" stroke-dasharray="4 3"/></svg>',
        tip: "Photograph lesions straight-on to check symmetry accurately."
      },
      B: {
        title: "Border",
        summary: "Benign moles typically have smooth, crisp edges. Irregular, scalloped, or blurred borders warrant attention.",
        benignLabel: "Smooth, even edge",
        warnLabel: "Notched or blurred edge",
        benignSvg: '<svg viewBox="0 0 120 100"><circle cx="60" cy="50" r="27" fill="#8C5B3C" stroke="#5A3520" stroke-width="2"/></svg>',
        warnSvg: '<svg viewBox="0 0 120 100"><path d="M35 38 Q40 20 55 28 Q70 15 80 34 Q98 42 86 58 Q94 78 72 76 Q58 92 44 74 Q24 72 30 54 Z" fill="#5A2F1F" opacity="0.92"/></svg>',
        tip: "Look closely in natural daylight for feathered or jagged edges."
      },
      C: {
        title: "Color",
        summary: "Consistent shades of tan or brown are common in benign spots. Multiple mixed colors can be a warning sign.",
        benignLabel: "Single uniform tone",
        warnLabel: "Multiple uneven shades",
        benignSvg: '<svg viewBox="0 0 120 100"><circle cx="60" cy="50" r="27" fill="#9A6848"/></svg>',
        warnSvg: '<svg viewBox="0 0 120 100"><circle cx="60" cy="50" r="28" fill="#8C5B3C"/><circle cx="48" cy="44" r="14" fill="#2A1812"/><circle cx="72" cy="58" r="11" fill="#B91C1C" opacity="0.65"/><circle cx="62" cy="36" r="8" fill="#D9B391" opacity="0.7"/></svg>',
        tip: "Watch for black, dark brown, red, white, or bluish patches inside one spot."
      },
      D: {
        title: "Diameter",
        summary: "Warning lesions are often larger than 6 mm (about the size of a pencil eraser), though smaller ones can occur.",
        benignLabel: "Under 6 mm",
        warnLabel: "6 mm or larger",
        benignSvg: '<svg viewBox="0 0 120 100"><circle cx="60" cy="48" r="13" fill="#8C5B3C"/><line x1="47" y1="74" x2="73" y2="74" stroke="#0F766E" stroke-width="2"/><text x="60" y="90" text-anchor="middle" font-size="11" fill="#0F766E" font-family="monospace">3.5 mm</text></svg>',
        warnSvg: '<svg viewBox="0 0 120 100"><circle cx="60" cy="46" r="28" fill="#5A2F1F"/><line x1="32" y1="80" x2="88" y2="80" stroke="#B91C1C" stroke-width="2"/><text x="60" y="94" text-anchor="middle" font-size="11" fill="#B91C1C" font-family="monospace">&gt; 6 mm</text></svg>',
        tip: "Keep a millimeter ruler nearby if tracking a mole over months."
      },
      E: {
        title: "Evolution",
        summary: "Any mole that changes in size, shape, color, elevation, or begins itching, bleeding, or crusting should be reviewed.",
        benignLabel: "Stable over time",
        warnLabel: "Noticeably changing",
        benignSvg: '<svg viewBox="0 0 120 100"><circle cx="30" cy="50" r="12" fill="#8C5B3C"/><circle cx="60" cy="50" r="12" fill="#8C5B3C"/><circle cx="90" cy="50" r="12" fill="#8C5B3C"/><text x="60" y="84" text-anchor="middle" font-size="10" fill="#586765" font-family="monospace">Mo 1 → Mo 6</text></svg>',
        warnSvg: '<svg viewBox="0 0 120 100"><circle cx="24" cy="52" r="9" fill="#8C5B3C"/><circle cx="56" cy="50" r="15" fill="#6D3B27"/><path d="M82 28 C100 32 108 54 96 68 C86 78 72 68 74 48 Z" fill="#3B1D14"/><text x="60" y="88" text-anchor="middle" font-size="10" fill="#B91C1C" font-family="monospace">Growing / changing</text></svg>',
        tip: "Use DermaVision AI Compare History to spot visual shifts side by side."
      }
    };

    function renderAbcde(key) {
      var item = ABCDE[key] || ABCDE.A;
      abcdeStage.innerHTML =
        '<div class="abcde-grid">' +
        '<div class="abcde-copy">' +
        '<div class="abcde-eyebrow">Letter ' + key + ' · Clinical Check</div>' +
        '<h3>' + escapeHtml(item.title) + '</h3>' +
        '<p>' + escapeHtml(item.summary) + '</p>' +
        '<div class="abcde-tip"><i class="bi bi-lightbulb me-1"></i> ' + escapeHtml(item.tip) + '</div>' +
        '</div>' +
        '<div class="abcde-compare">' +
        '<div class="abcde-card benign">' + item.benignSvg + '<span class="abcde-badge ok"><i class="bi bi-check-circle me-1"></i>' + escapeHtml(item.benignLabel) + '</span></div>' +
        '<div class="abcde-card warn">' + item.warnSvg + '<span class="abcde-badge bad"><i class="bi bi-exclamation-triangle me-1"></i>' + escapeHtml(item.warnLabel) + '</span></div>' +
        '</div></div>';
    }

    document.querySelectorAll(".abcde-tab").forEach(function (tab) {
      tab.addEventListener("click", function () {
        document.querySelectorAll(".abcde-tab").forEach(function (t) {
          t.classList.remove("active");
        });
        tab.classList.add("active");
        renderAbcde(tab.getAttribute("data-key"));
      });
    });

    renderAbcde("A");
  }

  /* ---------- 9. Instant History Search & Class Filter ---------- */
  var historySearch = document.getElementById("historySearch");
  var historySelect = document.getElementById("historyClassFilter");
  var historyCount = document.getElementById("historyCountLabel");
  var historyRows = Array.prototype.slice.call(document.querySelectorAll(".history-row"));

  if (historySearch && historySelect && historyRows.length) {
    var labels = {};
    historyRows.forEach(function (r) {
      var lbl = r.getAttribute("data-label");
      if (lbl) labels[lbl] = true;
    });
    Object.keys(labels).sort().forEach(function (lbl) {
      var opt = document.createElement("option");
      opt.value = lbl.toLowerCase();
      opt.textContent = lbl;
      historySelect.appendChild(opt);
    });

    var applyFilter = function () {
      var q = historySearch.value.trim().toLowerCase();
      var cls = historySelect.value;
      var shown = 0;
      historyRows.forEach(function (row) {
        var disease = row.getAttribute("data-disease") || "";
        var text = (row.textContent || "").toLowerCase();
        var matchClass = !cls || disease === cls;
        var matchQuery = !q || text.indexOf(q) >= 0;
        var visible = matchClass && matchQuery;
        row.style.display = visible ? "" : "none";
        if (visible) shown++;
      });
      if (historyCount) {
        historyCount.textContent = shown + (shown === 1 ? " scan" : " scans");
      }
    };

    historySearch.addEventListener("input", applyFilter);
    historySelect.addEventListener("change", applyFilter);
  }

  /* ---------- 10. Ctrl+K Command Palette ---------- */
  var QUICK_COMMANDS = [
    { label: "Home", desc: "Public overview & live demo preview", href: "/", icon: "bi-house" },
    { label: "Dashboard", desc: "Analytics & recent scans", href: "/dashboard", icon: "bi-speedometer2" },
    { label: "New AI Detection", desc: "Upload or try a 1-click demo sample", href: "/detect", icon: "bi-magic" },
    { label: "Scan History", desc: "Search, export PDF, or delete scans", href: "/history", icon: "bi-clock-history" },
    { label: "Compare Images", desc: "Side-by-side tracking", href: "/compare", icon: "bi-layout-split" },
    { label: "Disease Library", desc: "Explore all 9 skin conditions", href: "/library", icon: "bi-journal-medical" },
    { label: "Skin Care Centre", desc: "ABCDE guide & routines", href: "/skincare", icon: "bi-heart-pulse" },
    { label: "AI Skin Assistant", desc: "Ask educational questions", href: "/chatbot", icon: "bi-chat-dots" },
    { label: "Profile & Settings", desc: "Manage account details", href: "/profile", icon: "bi-person-circle" }
  ];

  var paletteEl = document.createElement("div");
  paletteEl.id = "cvCmdPalette";
  paletteEl.className = "cv-cmd-backdrop";
  paletteEl.hidden = true;
  paletteEl.innerHTML =
    '<div class="cv-cmd-modal" role="dialog" aria-modal="true" aria-label="Quick command palette">' +
    '<div class="cv-cmd-input-row">' +
    '<i class="bi bi-search"></i>' +
    '<input type="text" id="cvCmdInput" placeholder="Jump to page or search 9 skin conditions…" autocomplete="off">' +
    '<kbd>ESC</kbd>' +
    '</div>' +
    '<div class="cv-cmd-list" id="cvCmdList"></div>' +
    '<div class="cv-cmd-foot"><span><kbd>↑↓</kbd> Navigate</span><span><kbd>↵</kbd> Open</span><span><kbd>Ctrl+K</kbd> Toggle</span></div>' +
    '</div>';
  document.body.appendChild(paletteEl);

  var cmdInput = paletteEl.querySelector("#cvCmdInput");
  var cmdList = paletteEl.querySelector("#cvCmdList");
  var activeIndex = 0;
  var currentItems = [];
  var searchTimer = null;

  function renderCmdList(items) {
    currentItems = items;
    activeIndex = 0;
    if (!items.length) {
      cmdList.innerHTML = '<div class="cv-cmd-empty">No matching pages or conditions.</div>';
      return;
    }
    cmdList.innerHTML = items.map(function (item, idx) {
      return '<a class="cv-cmd-item' + (idx === 0 ? " active" : "") + '" href="' + item.href + '">' +
        '<i class="bi ' + item.icon + '"></i>' +
        '<div><strong>' + escapeHtml(item.label) + '</strong><span>' + escapeHtml(item.desc) + '</span></div>' +
        '<i class="bi bi-arrow-return-left cv-cmd-go"></i>' +
        '</a>';
    }).join("");
  }

  function updateCmdActive() {
    var nodes = cmdList.querySelectorAll(".cv-cmd-item");
    nodes.forEach(function (n, idx) {
      n.classList.toggle("active", idx === activeIndex);
    });
    if (nodes[activeIndex] && nodes[activeIndex].scrollIntoView) {
      nodes[activeIndex].scrollIntoView({ block: "nearest" });
    }
  }

  function openPalette() {
    paletteEl.hidden = false;
    cmdInput.value = "";
    renderCmdList(QUICK_COMMANDS);
    setTimeout(function () { cmdInput.focus(); }, 20);
  }

  function closePalette() {
    paletteEl.hidden = true;
  }

  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (paletteEl.hidden) openPalette();
      else closePalette();
    } else if (!paletteEl.hidden && e.key === "Escape") {
      closePalette();
    }
  });

  paletteEl.addEventListener("click", function (e) {
    if (e.target === paletteEl) closePalette();
  });

  cmdInput.addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (currentItems.length) {
        activeIndex = (activeIndex + 1) % currentItems.length;
        updateCmdActive();
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (currentItems.length) {
        activeIndex = (activeIndex - 1 + currentItems.length) % currentItems.length;
        updateCmdActive();
      }
    } else if (e.key === "Enter" && currentItems[activeIndex]) {
      e.preventDefault();
      window.location.href = currentItems[activeIndex].href;
    }
  });

  cmdInput.addEventListener("input", function () {
    var q = cmdInput.value.trim().toLowerCase();
    var navMatches = QUICK_COMMANDS.filter(function (c) {
      return !q || c.label.toLowerCase().indexOf(q) >= 0 || c.desc.toLowerCase().indexOf(q) >= 0;
    });
    renderCmdList(navMatches);

    if (searchTimer) clearTimeout(searchTimer);
    if (q.length >= 2) {
      searchTimer = setTimeout(function () {
        fetch("/api/search?q=" + encodeURIComponent(q), { credentials: "same-origin" })
          .then(function (r) { return r.json(); })
          .then(function (data) {
            var diseaseItems = ((data && data.results) || []).map(function (d) {
              return {
                label: d.label,
                desc: d.summary || "Disease library entry",
                href: "/library/" + encodeURIComponent(d.slug),
                icon: "bi-activity"
              };
            });
            renderCmdList(navMatches.concat(diseaseItems));
          })
          .catch(function () {});
      }, 200);
    }
  });
})();

/* =========================================================================
   Fun & Playful Pack (v4):
   11. Confetti Burst Launcher (fires on quiz wins, demo clicks & celebrations)
   12. Myth vs Fact Interactive Skin-Health Quiz (injected on Homepage!)
   13. Subtle Playful Sparkle Trail on mouse movement
   ========================================================================= */
(function () {
  "use strict";

  var prefersReduced =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var CONFETTI_COLORS = ["#FF6B6B", "#FFB703", "#10B981", "#0EA5A4", "#6366F1", "#EC4899", "#2DD4BF"];

  /* ---------- 11. Confetti Burst ---------- */
  function fireConfetti(x, y, count) {
    if (prefersReduced) return;
    var n = count || 28;
    var ox = x != null ? x : window.innerWidth / 2;
    var oy = y != null ? y : window.innerHeight / 2;
    for (var i = 0; i < n; i++) {
      var piece = document.createElement("div");
      piece.className = "cv-confetti";
      piece.style.left = ox + "px";
      piece.style.top = oy + "px";
      piece.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      piece.style.borderRadius = i % 2 === 0 ? "50%" : "2px";
      document.body.appendChild(piece);

      var angle = Math.random() * Math.PI * 2;
      var speed = 90 + Math.random() * 190;
      var dx = Math.cos(angle) * speed;
      var dy = Math.sin(angle) * speed - 90;
      var rot = (Math.random() - 0.5) * 720;

      piece.animate(
        [
          { transform: "translate(0, 0) rotate(0deg) scale(1)", opacity: 1 },
          { transform: "translate(" + dx + "px, " + (dy + 190) + "px) rotate(" + rot + "deg) scale(0.4)", opacity: 0 }
        ],
        {
          duration: 750 + Math.random() * 450,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          fill: "forwards"
        }
      );
      (function (el) {
        setTimeout(function () { el.remove(); }, 1300);
      })(piece);
    }
  }
  window.DVConfetti = fireConfetti;

  // Cheerful mini confetti pop when switching hero case presets or ABCDE tabs
  document.addEventListener("click", function (e) {
    var hit = e.target && e.target.closest ? e.target.closest(".cv-pipe-btn, .demo-sample-card") : null;
    if (hit) {
      var rect = hit.getBoundingClientRect();
      fireConfetti(rect.left + rect.width / 2, rect.top + rect.height / 2, 16);
    }
  });

  /* ---------- 12. Myth vs Fact Fun Quiz on Homepage ---------- */
  var abcdeSection = document.getElementById("abcdeSection");
  if (abcdeSection && window.location.pathname === "/") {
    var QUIZ = [
      {
        q: "You don't need sunscreen on cloudy days because UV rays are blocked.",
        answer: "myth",
        why: "Up to 80% of UV rays pass right through clouds! Broad-spectrum SPF 30+ works rain or shine."
      },
      {
        q: "Most harmless moles are symmetrical, smooth-edged, and one even color.",
        answer: "fact",
        why: "Yep! The ABCDE rule helps spot asymmetrical, multi-colored, or changing moles worth showing a doctor."
      },
      {
        q: "Only fair-skinned people need to worry about skin damage from the sun.",
        answer: "myth",
        why: "Every skin tone can develop UV damage and skin cancer — everyone benefits from daily sun protection."
      },
      {
        q: "An AI skin app should replace seeing a dermatologist for diagnosis.",
        answer: "myth",
        why: "Always use AI demos for learning only! A qualified dermatologist is essential for real medical diagnosis."
      },
      {
        q: "Tracking a mole's size and shape over a few months helps spot 'E' (Evolution).",
        answer: "fact",
        why: "Spot on! Comparing clear photos side by side makes subtle changes much easier to notice."
      }
    ];

    var idx = 0;
    var score = 0;
    var streak = 0;

    var quizSec = document.createElement("section");
    quizSec.className = "section container";
    quizSec.id = "funQuizSection";
    quizSec.innerHTML =
      '<div class="fun-quiz-card">' +
      '<div class="fun-quiz-head">' +
      '<span class="fun-quiz-badge">✨ Mini Game · Myth vs Fact</span>' +
      '<span class="fun-quiz-score" id="funQuizScore">Score: 0 · Streak: 0 🔥</span>' +
      '</div>' +
      '<div class="fun-quiz-question" id="funQuizQ"></div>' +
      '<div class="fun-quiz-actions">' +
      '<button type="button" class="fun-quiz-btn myth" data-pick="myth">🙅 Myth!</button>' +
      '<button type="button" class="fun-quiz-btn fact" data-pick="fact">✅ Fact!</button>' +
      '</div>' +
      '<div id="funQuizFeedback"></div>' +
      '</div>';

    abcdeSection.parentNode.insertBefore(quizSec, abcdeSection.nextSibling);

    var qEl = quizSec.querySelector("#funQuizQ");
    var scoreEl = quizSec.querySelector("#funQuizScore");
    var fbEl = quizSec.querySelector("#funQuizFeedback");
    var btns = quizSec.querySelectorAll(".fun-quiz-btn");

    function renderQuiz() {
      var item = QUIZ[idx % QUIZ.length];
      qEl.textContent = (idx + 1) + "/" + QUIZ.length + " · " + item.q;
      fbEl.innerHTML = "";
      btns.forEach(function (b) { b.disabled = false; });
      scoreEl.textContent = "Score: " + score + " · Streak: " + streak + (streak >= 2 ? " 🔥" : " ✨");
    }

    btns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var pick = btn.getAttribute("data-pick");
        var item = QUIZ[idx % QUIZ.length];
        var correct = pick === item.answer;
        btns.forEach(function (b) { b.disabled = true; });
        if (correct) {
          score++;
          streak++;
          var r = btn.getBoundingClientRect();
          fireConfetti(r.left + r.width / 2, r.top + r.height / 2, 34);
          fbEl.innerHTML =
            '<div class="fun-quiz-feedback good">🎉 Nailed it! ' + item.why + '</div>' +
            '<button type="button" class="btn btn-teal btn-sm fun-quiz-next">Next Question →</button>';
        } else {
          streak = 0;
          fbEl.innerHTML =
            '<div class="fun-quiz-feedback nope">💡 Good guess — it\'s actually a <strong>' + item.answer.toUpperCase() + '</strong>! ' + item.why + '</div>' +
            '<button type="button" class="btn btn-outline-blue btn-sm fun-quiz-next">Try Next →</button>';
        }
        scoreEl.textContent = "Score: " + score + " · Streak: " + streak + (streak >= 2 ? " 🔥" : " ✨");
        fbEl.querySelector(".fun-quiz-next").addEventListener("click", function () {
          idx = (idx + 1) % QUIZ.length;
          if (idx === 0) score = 0;
          renderQuiz();
        });
      });
    });

    renderQuiz();
  }
})();

/* ---------- 14. Library Live Search & Severity Filter ---------- */
(function () {
  var search = document.getElementById("librarySearch");
  var pillsWrap = document.getElementById("libraryPills");
  var items = Array.prototype.slice.call(document.querySelectorAll(".library-grid-item"));
  if (!search || !pillsWrap || !items.length) return;

  var activeSev = "all";

  function applyLibraryFilter() {
    var q = search.value.trim().toLowerCase();
    items.forEach(function (el) {
      var lbl = el.getAttribute("data-label") || "";
      var sum = el.getAttribute("data-summary") || "";
      var sev = el.getAttribute("data-sev") || "";
      var matchSev = activeSev === "all" || sev === activeSev;
      var matchQ = !q || lbl.indexOf(q) >= 0 || sum.indexOf(q) >= 0;
      el.style.display = matchSev && matchQ ? "" : "none";
    });
  }

  search.addEventListener("input", applyLibraryFilter);
  pillsWrap.querySelectorAll(".lib-pill").forEach(function (pill) {
    pill.addEventListener("click", function () {
      pillsWrap.querySelectorAll(".lib-pill").forEach(function (p) {
        p.classList.remove("active");
      });
      pill.classList.add("active");
      activeSev = pill.getAttribute("data-sev") || "all";
      applyLibraryFilter();
    });
  });
})();
