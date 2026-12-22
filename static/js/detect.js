/* AI Detection page: upload UX, live pre-check, 3-stage pipeline, demo samples. */
(function () {
  "use strict";

  const dropZone = document.getElementById("dropZone");
  const input = document.getElementById("imageInput");
  const preview = document.getElementById("preview");
  const previewWrap = document.getElementById("previewWrap");
  const scanBeam = document.getElementById("previewScanBeam");
  const clearBtn = document.getElementById("clearImage");
  const analyseBtn = document.getElementById("analyseBtn");
  const errorBox = document.getElementById("errorBox");
  const progress = document.getElementById("progress");
  const pipelineStatus = document.getElementById("pipelineStatus");
  const clientQuality = document.getElementById("clientQuality");
  const demoGrid = document.getElementById("demoSamplesGrid");

  let selectedFile = null;
  let pipeTimer = null;

  const ALLOWED = ["image/jpeg", "image/jpg", "image/png"];
  const MAX_BYTES = 8 * 1024 * 1024;

  function escapeHtml(value) {
    const div = document.createElement("div");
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

  function setPipelineStage(stage, text) {
    document.querySelectorAll(".pipe-step").forEach(function (el) {
      const n = Number(el.getAttribute("data-pipe"));
      el.classList.toggle("active", n === stage);
      el.classList.toggle("done", n < stage);
    });
    if (pipelineStatus && text) pipelineStatus.textContent = text;
  }

  function stopPipeline() {
    if (pipeTimer) {
      clearTimeout(pipeTimer);
      pipeTimer = null;
    }
    if (scanBeam) scanBeam.classList.add("d-none");
    progress.classList.add("d-none");
    setPipelineStage(0, "");
  }

  function resetPreview() {
    selectedFile = null;
    preview.src = "";
    previewWrap.classList.add("d-none");
    analyseBtn.disabled = true;
    clientQuality.innerHTML = "";
    stopPipeline();
    clearError();
  }

  function handleFile(file) {
    clearError();
    if (!file) return;
    const extension = (file.name.split(".").pop() || "").toLowerCase();
    if (!ALLOWED.includes(file.type) || !["jpg", "jpeg", "png"].includes(extension)) {
      showError("Unsupported file type. Please upload a JPG or PNG image.");
      return;
    }
    if (file.size > MAX_BYTES) {
      showError("Image is too large. Maximum allowed size is 8 MB.");
      return;
    }
    selectedFile = file;
    const objectUrl = URL.createObjectURL(file);
    preview.src = objectUrl;
    previewWrap.classList.remove("d-none");
    analyseBtn.disabled = false;

    const kb = (file.size / 1024).toFixed(0);
    clientQuality.innerHTML =
      '<span class="pill pill-teal"><i class="bi bi-check2"></i> ' +
      escapeHtml(file.name) + " · " + kb + " KB</span>";

    preview.onload = function () {
      const w = preview.naturalWidth;
      const h = preview.naturalHeight;
      const ok = Math.min(w, h) >= 100;
      clientQuality.innerHTML =
        '<span class="pill pill-teal"><i class="bi bi-file-earmark-image"></i> ' +
        escapeHtml(file.name) + " · " + kb + " KB</span>" +
        '<span class="pill ' + (ok ? "pill-teal" : "pill-amber") + '"><i class="bi bi-aspect-ratio"></i> ' +
        w + "×" + h + " px" + (ok ? "" : " (small)") + "</span>";
    };
  }

  dropZone.addEventListener("click", function () { input.click(); });
  input.addEventListener("change", function (e) {
    if (e.target.files && e.target.files[0]) handleFile(e.target.files[0]);
  });
  ["dragenter", "dragover"].forEach(function (evt) {
    dropZone.addEventListener(evt, function (e) {
      e.preventDefault();
      dropZone.classList.add("drag");
    });
  });
  ["dragleave", "drop"].forEach(function (evt) {
    dropZone.addEventListener(evt, function (e) {
      e.preventDefault();
      dropZone.classList.remove("drag");
    });
  });
  dropZone.addEventListener("drop", function (e) {
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  });
  clearBtn.addEventListener("click", resetPreview);

  analyseBtn.addEventListener("click", function () {
    if (!selectedFile) return;
    clearError();
    analyseBtn.disabled = true;
    progress.classList.remove("d-none");
    if (scanBeam) scanBeam.classList.remove("d-none");

    setPipelineStage(1, "Stage 1/3 · Inspecting sharpness, lighting & contrast…");
    pipeTimer = setTimeout(function () {
      setPipelineStage(2, "Stage 2/3 · Classifying lesion with MobileNetV2…");
      pipeTimer = setTimeout(function () {
        setPipelineStage(3, "Stage 3/3 · Generating Grad-CAM attention heatmap…");
      }, 950);
    }, 650);

    const symptoms = {
      duration: document.getElementById("symptomDuration").value || "",
      itching: document.getElementById("symptomItching").checked,
      bleeding: document.getElementById("symptomBleeding").checked,
      growth: document.getElementById("symptomGrowth").checked,
      color_change: document.getElementById("symptomColor").checked,
      sun_exposure: document.getElementById("symptomSun").checked,
      notes: document.getElementById("symptomNotes").value || ""
    };

    const formData = new FormData();
    formData.append("file", selectedFile);
    formData.append("symptoms_json", JSON.stringify(symptoms));

    fetch("/detect", { method: "POST", body: formData, credentials: "same-origin" })
      .then(function (res) {
        return res.json().then(function (data) { return { ok: res.ok, data: data }; });
      })
      .then(function (result) {
        if (result.ok && result.data.ok) {
          setPipelineStage(4, "Analysis complete — opening report…");
          setTimeout(function () {
            window.location.href = result.data.redirect;
          }, 220);
          return;
        }
        throw new Error(result.data.error || "The image could not be analysed. Please try again.");
      })
      .catch(function (err) {
        showError(err.message || "Network error while analysing the image.");
        analyseBtn.disabled = false;
        stopPipeline();
      });
  });

  // Load one-click curated demo samples from repository
  if (demoGrid) {
    fetch("/api/demo-samples", { credentials: "same-origin" })
      .then(function (res) { return res.json(); })
      .then(function (data) {
        const samples = (data && data.samples) || [];
        if (!samples.length) {
          demoGrid.innerHTML = '<div class="text-muted small">No demo samples found.</div>';
          return;
        }
        demoGrid.innerHTML = "";
        samples.forEach(function (s) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "demo-sample-card";
          btn.title = "Load sample: " + s.label;
          btn.innerHTML =
            '<img src="' + s.url + '" alt="' + escapeHtml(s.label) + '" loading="lazy">' +
            '<div class="demo-sample-meta"><strong>' + escapeHtml(s.label) + "</strong>" +
            "<span>" + escapeHtml(s.note) + "</span></div>";
          btn.addEventListener("click", function () {
            btn.classList.add("loading");
            fetch(s.url, { credentials: "same-origin" })
              .then(function (r) { return r.blob(); })
              .then(function (blob) {
                const file = new File([blob], s.filename, { type: "image/jpeg" });
                handleFile(file);
                previewWrap.scrollIntoView({ behavior: "smooth", block: "center" });
              })
              .catch(function () {
                showError("Could not load demo sample image.");
              })
              .finally(function () {
                btn.classList.remove("loading");
              });
          });
          demoGrid.appendChild(btn);
        });
      })
      .catch(function () {
        demoGrid.innerHTML = "";
      });
  }
})();
