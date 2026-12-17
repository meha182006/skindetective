/* AI Detection page: upload UX, client-side validation, submission. */
(function () {
  "use strict";

  const dropZone = document.getElementById("dropZone");
  const input = document.getElementById("imageInput");
  const preview = document.getElementById("preview");
  const previewWrap = document.getElementById("previewWrap");
  const clearBtn = document.getElementById("clearImage");
  const analyseBtn = document.getElementById("analyseBtn");
  const errorBox = document.getElementById("errorBox");
  const progress = document.getElementById("progress");
  const clientQuality = document.getElementById("clientQuality");

  let selectedFile = null;

  const ALLOWED = ["image/jpeg", "image/jpg", "image/png"];
  const MAX_BYTES = 8 * 1024 * 1024;

  function showError(message) {
    errorBox.textContent = message;
    errorBox.classList.remove("d-none");
  }

  function clearError() {
    errorBox.textContent = "";
    errorBox.classList.add("d-none");
  }

  function resetPreview() {
    selectedFile = null;
    preview.src = "";
    previewWrap.classList.add("d-none");
    analyseBtn.disabled = true;
    clientQuality.innerHTML = "";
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
    preview.src = URL.createObjectURL(file);
    previewWrap.classList.remove("d-none");
    analyseBtn.disabled = false;

    clientQuality.innerHTML =
      '<span class="pill pill-teal"><i class="bi bi-check2"></i> ' +
      escapeHtml(file.name) + " · " + (file.size / 1024).toFixed(0) + " KB</span>";
  }

  function escapeHtml(value) {
    const div = document.createElement("div");
    div.textContent = value;
    return div.innerHTML;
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
          window.location.href = result.data.redirect;
          return;
        }
        throw new Error(result.data.error || "The image could not be analysed. Please try again.");
      })
      .catch(function (err) {
        showError(err.message || "Network error while analysing the image.");
        analyseBtn.disabled = false;
        progress.classList.add("d-none");
      });
  });
})();
