/* Shared shell behaviour.
   1. Mobile sidebar toggle
   2. Dark mode (localStorage persisted)
   3. Alert auto-dismiss after 6s
   4. Global loading overlay for .show-loading forms
   5. Debounced topbar search against /api/search
*/
(function () {
  "use strict";

  /* ---------- 1. Mobile sidebar toggle ---------- */
  var sidebar = document.getElementById("sidebar");
  var backdrop = document.getElementById("sidebarBackdrop");
  var toggle = document.getElementById("sidebarToggle");

  function closeSidebar() {
    if (sidebar) sidebar.classList.remove("open");
    if (backdrop) backdrop.classList.remove("show");
  }

  if (toggle && sidebar && backdrop) {
    toggle.addEventListener("click", function () {
      sidebar.classList.toggle("open");
      backdrop.classList.toggle("show", sidebar.classList.contains("open"));
    });
    backdrop.addEventListener("click", closeSidebar);
  }

  /* ---------- 2. Dark mode ---------- */
  var darkToggle = document.getElementById("darkToggle");
  var darkToggleIcon = document.getElementById("darkToggleIcon");

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    if (darkToggleIcon) {
      darkToggleIcon.className = theme === "dark" ? "bi bi-sun" : "bi bi-moon-stars";
    }
  }

  var savedTheme = null;
  try {
    savedTheme = window.localStorage.getItem("dv-theme");
  } catch (e) {
    savedTheme = null;
  }
  applyTheme(savedTheme === "light" ? "light" : "dark");

  if (darkToggle) {
    darkToggle.addEventListener("click", function () {
      var next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next);
      try {
        window.localStorage.setItem("dv-theme", next);
      } catch (e) {
        /* storage unavailable — theme still applies for this page */
      }
    });
  }

  /* ---------- 3. Alert auto-dismiss ---------- */
  document.querySelectorAll(".alert").forEach(function (alertEl) {
    setTimeout(function () {
      alertEl.style.transition = "opacity .5s ease";
      alertEl.style.opacity = "0";
      setTimeout(function () { alertEl.remove(); }, 550);
    }, 6000);
  });

  /* ---------- 4. Global loading overlay ---------- */
  var overlay = document.getElementById("loadingOverlay");

  function showOverlay() {
    if (!overlay) return;
    overlay.classList.remove("d-none");
    overlay.classList.add("show");
  }

  function hideOverlay() {
    if (!overlay) return;
    overlay.classList.remove("show");
    overlay.classList.add("d-none");
  }

  hideOverlay();

  document.querySelectorAll("form.show-loading").forEach(function (formEl) {
    formEl.addEventListener("submit", function () {
      showOverlay();
    });
  });

  window.addEventListener("beforeunload", function () { /* overlay already visible if shown */ });

  window.DVOverlay = { show: showOverlay, hide: hideOverlay };

  /* ---------- 5. Search bar ---------- */
  var searchInput = document.getElementById("searchInput");
  var searchResults = document.getElementById("searchResults");
  var debounceTimer = null;

  function escapeHtml(value) {
    var div = document.createElement("div");
    div.textContent = value;
    return div.innerHTML;
  }

  function closeSearch() {
    if (searchResults) {
      searchResults.hidden = true;
      searchResults.innerHTML = "";
    }
  }

  function renderResults(items) {
    if (!searchResults) return;
    if (!items || !items.length) {
      searchResults.innerHTML = '<div class="search-empty">No matching conditions found.</div>';
    } else {
      searchResults.innerHTML = items.map(function (item) {
        return '<a class="search-item" href="/library/' + encodeURIComponent(item.slug) + '">' +
               "<strong>" + escapeHtml(item.label) + "</strong>" +
               "<span>" + escapeHtml(item.summary) + "…</span>" +
               "</a>";
      }).join("");
    }
    searchResults.hidden = false;
  }

  if (searchInput && searchResults) {
    searchInput.addEventListener("input", function () {
      var query = searchInput.value.trim();
      if (debounceTimer) clearTimeout(debounceTimer);
      if (query.length < 2) {
        closeSearch();
        return;
      }
      debounceTimer = setTimeout(function () {
        fetch("/api/search?q=" + encodeURIComponent(query), { credentials: "same-origin" })
          .then(function (res) { return res.json(); })
          .then(function (data) { renderResults(data.results || []); })
          .catch(function () { closeSearch(); });
      }, 300);
    });

    searchInput.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeSearch();
    });

    document.addEventListener("click", function (e) {
      if (!searchResults.hidden && !e.target.closest(".search-bar")) closeSearch();
    });
  }
})();
