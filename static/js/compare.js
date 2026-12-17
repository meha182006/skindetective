/* Compare page: dual drag-and-drop upload and side-by-side result rendering. */
(function () {
  "use strict";

  var dropA = document.getElementById("dropZoneA");
  var dropB = document.getElementById("dropZoneB");
  var inputA = document.getElementById("fileInputA");
  var inputB = document.getElementById("fileInputB");
  var fileA = null;
  var fileB = null;
  var form = document.getElementById("compareForm");
  var compareBtn = document.getElementById("compareBtn");
  var errorBox = document.getElementById("compareError");
  var progress = document.getElementById("compareProgress");
  var resultsRow = document.getElementById("uploadResultsRow");
  var cardA = document.getElementById("resultCardA");
  var cardB = document.getElementById("resultCardB");

  var ALLOWED = ["image/jpeg", "image/jpg", "image/png"];
  var MAX_BYTES = 8 * 1024 * 1024;

  function escapeHtml(value) {
    var div = document.createElement("div");
    div.textContent = value;
    return div.innerHTML;
  }

  function showError(message) {
    errorBox.textContent = message;
    errorBox.classList.remove("d-none");
  }

  function clearError() {
    errorBox.textContent = "";
    errorBox.classList.add("d-none");
  }

  function refreshButton() {
    compareBtn.disabled = !(fileA && fileB);
  }

  function bindZone(zone, input, slot) {
    zone.addEventListener("click", function () { input.click(); });
    input.addEventListener("change", function (e) {
      if (e.target.files && e.target.files[0]) handleFile(e.target.files[0], slot);
    });
    ["dragenter", "dragover"].forEach(function (evt) {
      zone.addEventListener(evt, function (e) {
        e.preventDefault();
        zone.classList.add("drag");
      });
    });
    ["dragleave", "drop"].forEach(function (evt) {
      zone.addEventListener(evt, function (e) {
        e.preventDefault();
        zone.classList.remove("drag");
      });
    });
    zone.addEventListener("drop", function (e) {
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleFile(e.dataTransfer.files[0], slot);
      }
    });
  }

  function handleFile(file, slot) {
    clearError();
    if (!file) return;
    var extension = (file.name.split(".").pop() || "").toLowerCase();
    if (!ALLOWED.includes(file.type) || !["jpg", "jpeg", "png"].includes(extension)) {
      showError("Unsupported file type. Please upload JPG or PNG images only.");
      return;
    }
    if (file.size > MAX_BYTES) {
      showError("Image is too large. Maximum allowed size is 8 MB per image.");
      return;
    }
    if (slot === "a") {
      fileA = file;
      document.getElementById("previewA").src = URL.createObjectURL(file);
      document.getElementById("previewWrapA").classList.remove("d-none");
      document.getElementById("qualityA").innerHTML =
        '<span class="pill pill-blue"><i class="bi bi-check2"></i> ' + escapeHtml(file.name) +
        " · " + (file.size / 1024).toFixed(0) + " KB</span>";
    } else {
      fileB = file;
      document.getElementById("previewB").src = URL.createObjectURL(file);
      document.getElementById("previewWrapB").classList.remove("d-none");
      document.getElementById("qualityB").innerHTML =
        '<span class="pill pill-purple"><i class="bi bi-check2"></i> ' + escapeHtml(file.name) +
        " · " + (file.size / 1024).toFixed(0) + " KB</span>";
    }
    refreshButton();
  }

  function severityBadge(result) {
    var label = result.severity_label || "Information";
    var tone = result.severity_color || "info";
    return '<span class="badge severity-badge tone-' + tone + ' my-1">' + escapeHtml(label) + '</span>';
  }

  function renderCard(card, result, title, pillClass) {
    var confidence = result.confidence != null ? (result.confidence * 100).toFixed(1) + "%" : "–";
    card.hidden = false;
    card.innerHTML =
      '<span class="pill ' + pillClass + ' mb-2">' + title + '</span>' +
      '<div class="compare-class">' + escapeHtml(result.predicted_class || "Unknown") + '</div>' +
      '<div class="compare-conf">' + confidence + ' AI confidence</div>' +
      severityBadge(result) +
      (result.ok && result.id
        ? '<ul class="compare-result-list">' +
          '<li><i class="bi bi-eye"></i><span>Full report <a href="/result/' + result.id + '">available here</a>.</span></li>' +
          '<li><i class="bi bi-file-earmark-pdf"></i><span><a href="/report/' + result.id + '/pdf">Download PDF report</a>.</span></li>' +
          '</ul>'
        : '<div class="text-danger small mt-2">' + escapeHtml(result.error || "Analysis failed") + '</div>');
  }

  bindZone(dropA, inputA, "a");
  bindZone(dropB, inputB, "b");

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!fileA || !fileB) {
      showError("Please select both Image A and Image B before comparing.");
      return;
    }
    clearError();
    compareBtn.disabled = true;
    progress.classList.remove("d-none");

    var formData = new FormData();
    formData.append("file_a", fileA);
    formData.append("file_b", fileB);

    fetch("/compare/upload", { method: "POST", body: formData, credentials: "same-origin" })
      .then(function (res) {
        return res.json().then(function (data) { return { ok: res.ok, data: data }; });
      })
      .then(function (outcome) {
        var results = (outcome.data && outcome.data.results) || [];
        renderCard(cardA, results[0] || { ok: false, error: "No result returned" }, "Image A result", "pill-blue");
        renderCard(cardB, results[1] || { ok: false, error: "No result returned" }, "Image B result", "pill-purple");
        resultsRow.classList.remove("d-none");
        progress.classList.add("d-none");
        compareBtn.disabled = false;
        resultsRow.scrollIntoView({ behavior: "smooth", block: "center" });
      })
      .catch(function () {
        showError("Network error while comparing the images. Please try again.");
        progress.classList.add("d-none");
        compareBtn.disabled = false;
      });
  });
})();
