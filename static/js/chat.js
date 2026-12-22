/* AI Skin Health Assistant page behaviour (enhanced typing dots + copy + time). */
(function () {
  "use strict";

  const form = document.getElementById("chatForm");
  const inputField = document.getElementById("chatInput");
  const windowEl = document.getElementById("chatWindow");
  const suggestionsEl = document.getElementById("chatSuggestions");

  function nowTime() {
    try {
      return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    } catch (e) {
      return "";
    }
  }

  function appendMessage(role, text, isThinking) {
    const wrapper = document.createElement("div");
    wrapper.className = "chat-msg " + role;
    const avatar = document.createElement("span");
    avatar.className = "chat-avatar";
    avatar.innerHTML = role === "bot" ? '<i class="bi bi-robot"></i>' : '<i class="bi bi-person-fill"></i>';

    const bubbleWrap = document.createElement("div");
    bubbleWrap.className = "chat-bubble-wrap";

    const bubble = document.createElement("div");
    bubble.className = "bubble";
    if (isThinking) {
      bubble.innerHTML = '<span class="typing-dots"><span></span><span></span><span></span></span>';
    } else {
      bubble.textContent = text;
    }

    const meta = document.createElement("div");
    meta.className = "chat-meta";
    const timeEl = document.createElement("span");
    timeEl.textContent = nowTime();
    meta.appendChild(timeEl);

    let copyBtn = null;
    if (role === "bot") {
      copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "chat-copy-btn";
      copyBtn.title = "Copy response";
      copyBtn.innerHTML = '<i class="bi bi-clipboard"></i> Copy';
      copyBtn.hidden = Boolean(isThinking);
      copyBtn.addEventListener("click", function () {
        const content = bubble.textContent || "";
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(content).then(function () {
            copyBtn.innerHTML = '<i class="bi bi-check2"></i> Copied';
            setTimeout(function () {
              copyBtn.innerHTML = '<i class="bi bi-clipboard"></i> Copy';
            }, 1600);
          });
        }
      });
      meta.appendChild(copyBtn);
    }

    bubbleWrap.appendChild(bubble);
    bubbleWrap.appendChild(meta);
    wrapper.appendChild(avatar);
    wrapper.appendChild(bubbleWrap);
    windowEl.appendChild(wrapper);
    windowEl.scrollTop = windowEl.scrollHeight;
    return { bubble: bubble, copyBtn: copyBtn };
  }

  function ask(question) {
    appendMessage("user", question, false);
    const pending = appendMessage("bot", "", true);

    fetch("/api/chat", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: question })
    })
      .then(function (res) { return res.json(); })
      .then(function (data) {
        pending.bubble.textContent = data.ok ? data.reply : (data.error || "Sorry, something went wrong.");
        if (pending.copyBtn) pending.copyBtn.hidden = false;
        renderSuggestions(data.suggestions || []);
        windowEl.scrollTop = windowEl.scrollHeight;
      })
      .catch(function () {
        pending.bubble.textContent = "Network error. Please try again.";
        if (pending.copyBtn) pending.copyBtn.hidden = true;
      });
  }

  function renderSuggestions(items) {
    suggestionsEl.innerHTML = "";
    items.forEach(function (item) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "suggestion-chip";
      chip.textContent = item;
      chip.addEventListener("click", function () { ask(item); });
      suggestionsEl.appendChild(chip);
    });
  }

  // Wire initial static suggestion chips on load
  if (suggestionsEl) {
    suggestionsEl.querySelectorAll(".suggestion-chip").forEach(function (chip) {
      chip.addEventListener("click", function () {
        const q = chip.getAttribute("data-q") || chip.textContent;
        if (q) ask(q);
      });
    });
  }

  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      const value = inputField.value.trim();
      if (!value) return;
      inputField.value = "";
      ask(value);
    });
  }
})();
