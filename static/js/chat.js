/* AI Skin Health Assistant page behaviour. */
(function () {
  "use strict";

  const form = document.getElementById("chatForm");
  const inputField = document.getElementById("chatInput");
  const windowEl = document.getElementById("chatWindow");
  const suggestionsEl = document.getElementById("chatSuggestions");

  function appendMessage(role, text) {
    const wrapper = document.createElement("div");
    wrapper.className = "chat-msg " + role;
    const avatar = document.createElement("span");
    avatar.className = "chat-avatar";
    avatar.innerHTML = role === "bot" ? '<i class="bi bi-robot"></i>' : '<i class="bi bi-person-fill"></i>';
    const bubble = document.createElement("div");
    bubble.className = "bubble";
    bubble.textContent = text;
    wrapper.appendChild(avatar);
    wrapper.appendChild(bubble);
    windowEl.appendChild(wrapper);
    windowEl.scrollTop = windowEl.scrollHeight;
  }

  function ask(question) {
    appendMessage("user", question);
    appendMessage("bot", "Thinking…");
    const thinking = windowEl.lastElementChild.querySelector(".bubble");

    fetch("/api/chat", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: question })
    })
      .then(function (res) { return res.json(); })
      .then(function (data) {
        thinking.textContent = data.ok ? data.reply : (data.error || "Sorry, something went wrong.");
        renderSuggestions(data.suggestions || []);
      })
      .catch(function () {
        thinking.textContent = "Network error. Please try again.";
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

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    const value = inputField.value.trim();
    if (!value) return;
    inputField.value = "";
    ask(value);
  });
})();
