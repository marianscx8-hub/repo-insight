(() => {
  "use strict";

  const STARTING_CAPITAL = 15;
  const STORAGE_KEY = "earnpilot-v1";
  const strategies = {
    video: {
      label: "Short-form video editing",
      search: "short-form video editor freelance remote client",
      steps: [
        ["Create one proof sample", "Make a 15–30 second vertical edit using footage you own or have permission to use. Show the hook, captions, pacing, and final result."],
        ["Package one simple offer", "Offer one clearly scoped deliverable, such as one edited short with captions. State the turnaround and revision limit before agreeing."],
        ["Contact relevant prospects", "Search for creators and small businesses already publishing video. Send a personal message that mentions one specific improvement you could make."]
      ],
      pitch: "Hey! I saw your recent content and had an idea for making one of your videos work better as a short vertical clip. I edit short-form videos with captions and a strong opening hook. I can share a small sample of my style — would you be open to seeing it?"
    },
    visuals: {
      label: "AI visuals & thumbnails",
      search: "YouTube thumbnail designer social media graphics freelance",
      steps: [
        ["Build a tiny portfolio", "Create three original thumbnail or social-post examples for different topics. Do not use a brand's logo or assets without permission."],
        ["Offer a fixed mini-pack", "Describe exactly what the client receives, the image sizes, delivery time, and how many revisions are included."],
        ["Find active publishers", "Look for creators or local businesses posting regularly. Show a relevant example instead of sending generic mass messages."]
      ],
      pitch: "Hi! I came across your page and put together a few ideas for making your posts stand out more clearly in the feed. I create social visuals and thumbnails. Would you like me to send a couple of examples and a simple fixed-price package?"
    },
    content: {
      label: "Captions & content packs",
      search: "social media caption writer content creator freelance",
      steps: [
        ["Prepare a sample pack", "Write five captions and a one-week post outline for a sample business. Keep the tone consistent and make the ideas specific."],
        ["Define a small deliverable", "Offer a clear number of captions or post ideas, plus the tone, format, and delivery date."],
        ["Approach businesses with a content gap", "Find pages that post inconsistently or have useful products but unclear descriptions. Suggest one concrete improvement."]
      ],
      pitch: "Hello! I noticed your page has interesting products and thought a more consistent set of short captions could make posting easier. I prepare simple caption and content-idea packs for social pages. Would it help if I sent a short example for your business?"
    }
  };

  const defaultState = { leads: [], transactions: [] };
  let state = loadState();
  let toastTimer;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(defaultState);
      const parsed = JSON.parse(raw);
      return {
        leads: Array.isArray(parsed.leads) ? parsed.leads : [],
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : []
      };
    } catch {
      return structuredClone(defaultState);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      showToast("Browser storage is unavailable. Export or note your records.");
    }
  }

  function money(value) {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(value) || 0);
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[char]));
  }

  function totals() {
    const income = state.transactions.filter(x => x.kind === "income").reduce((sum, x) => sum + x.amount, 0);
    const expenses = state.transactions.filter(x => x.kind === "expense").reduce((sum, x) => sum + x.amount, 0);
    return { income, expenses, net: income - expenses, remaining: Math.max(0, STARTING_CAPITAL - expenses) };
  }

  function updateDashboard() {
    const t = totals();
    document.getElementById("capital-value").textContent = money(STARTING_CAPITAL);
    document.getElementById("spent-value").textContent = money(t.expenses);
    document.getElementById("earned-value").textContent = money(t.income);
    document.getElementById("net-value").textContent = money(t.net);
    document.getElementById("budget-caption").textContent = money(t.expenses) + " of " + money(STARTING_CAPITAL);
    document.getElementById("budget-remaining").textContent = money(t.remaining) + " remaining";
    document.getElementById("budget-fill").style.width = Math.min(100, t.expenses / STARTING_CAPITAL * 100) + "%";
    document.getElementById("lead-count").textContent = state.leads.length + (state.leads.length === 1 ? " LEAD" : " LEADS");
    renderLeads();
    renderActivity();
  }

  function renderLeads() {
    const host = document.getElementById("lead-list");
    if (!state.leads.length) {
      host.innerHTML = '<div class="empty-state">No leads yet. Add a real prospect after checking a listing.</div>';
      return;
    }
    host.innerHTML = state.leads.slice().reverse().map(lead => `
      <div class="lead-item">
        <div><div class="lead-name">${escapeHtml(lead.name)}</div><div class="lead-service">${escapeHtml(lead.service)}</div></div>
        <div class="lead-right"><span class="lead-price">${money(lead.quote)}</span><span class="lead-status">${escapeHtml(lead.stage)}</span><button class="lead-delete" type="button" data-delete-lead="${escapeHtml(lead.id)}" aria-label="Delete lead">×</button></div>
      </div>`).join("");
  }

  function renderActivity() {
    const host = document.getElementById("activity-list");
    const items = state.transactions.slice().reverse().slice(0, 5);
    if (!items.length) {
      host.innerHTML = '<div class="empty-state">Your transactions will show here.</div>';
      return;
    }
    host.innerHTML = items.map(item => {
      const isIncome = item.kind === "income";
      const date = new Date(item.date).toLocaleDateString(undefined, { month: "short", day: "numeric" });
      return `<div class="activity-item">
        <div class="activity-left"><span class="activity-dot ${item.kind}"></span><div style="min-width:0"><div class="activity-desc">${escapeHtml(item.note)}</div><div class="activity-date">${date}</div></div></div>
        <span class="activity-amount ${item.kind}">${isIncome ? "+" : "−"}${money(item.amount)}</span>
      </div>`;
    }).join("");
  }

  function showToast(message) {
    const toast = document.getElementById("toast");
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
  }

  function generatePlan(strategyKey) {
    const plan = strategies[strategyKey] || strategies.video;
    const output = document.getElementById("plan-output");
    output.innerHTML = plan.steps.map((step, index) => `
      <div class="plan-step"><span class="plan-number">${index + 1}</span><div><strong>${escapeHtml(step[0])}</strong><p>${escapeHtml(step[1])}</p></div></div>`).join("") +
      `<div class="pitch-box"><div class="pitch-title">STARTER OUTREACH MESSAGE</div><div class="pitch-text" id="pitch-text">${escapeHtml(plan.pitch)}</div><button type="button" class="copy-button" id="copy-pitch">Copy message ↗</button></div>`;
    document.getElementById("copy-pitch").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(plan.pitch);
        showToast("Message copied.");
      } catch {
        showToast("Copy is unavailable in this browser. Select the message to copy it.");
      }
    });
    document.getElementById("plan").scrollIntoView({ behavior: "smooth", block: "center" });
  }

  document.getElementById("generate-plan").addEventListener("click", () => generatePlan(document.getElementById("strategy-select").value));
  document.getElementById("make-plan-top").addEventListener("click", () => {
    document.getElementById("plan").scrollIntoView({ behavior: "smooth", block: "center" });
    generatePlan(document.getElementById("strategy-select").value);
  });

  document.querySelectorAll(".choose-strategy").forEach(button => {
    button.addEventListener("click", () => {
      document.getElementById("strategy-select").value = button.dataset.strategy;
      generatePlan(button.dataset.strategy);
    });
  });

  document.getElementById("search-term").addEventListener("input", (event) => {
    const phrase = event.target.value.trim() || "freelance remote client";
    const query = encodeURIComponent(phrase + " remote freelance client hiring");
    const redditQuery = encodeURIComponent("site:reddit.com " + phrase + " paid freelance");
    document.getElementById("google-search").href = "https://www.google.com/search?q=" + query;
    document.getElementById("reddit-search").href = "https://www.google.com/search?q=" + redditQuery;
  });

  document.getElementById("lead-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const name = document.getElementById("lead-name").value.trim();
    const service = document.getElementById("lead-service").value.trim();
    const quote = Number(document.getElementById("lead-price").value);
    if (!name || !service || !Number.isFinite(quote) || quote < 0) {
      showToast("Enter a valid client, service, and quote.");
      return;
    }
    state.leads.push({ id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), name, service, quote, stage: "new", date: new Date().toISOString() });
    saveState();
    updateDashboard();
    event.target.reset();
    showToast("Lead saved.");
  });

  document.getElementById("lead-list").addEventListener("click", (event) => {
    const button = event.target.closest("[data-delete-lead]");
    if (!button) return;
    state.leads = state.leads.filter(lead => lead.id !== button.dataset.deleteLead);
    saveState();
    updateDashboard();
    showToast("Lead removed.");
  });

  document.getElementById("income-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const note = document.getElementById("income-note").value.trim();
    const amount = Number(document.getElementById("income-amount").value);
    if (!note || !Number.isFinite(amount) || amount <= 0) {
      showToast("Enter a description and valid payment amount.");
      return;
    }
    state.transactions.push({ id: String(Date.now()), kind: "income", note, amount: Number(amount.toFixed(2)), date: new Date().toISOString() });
    saveState();
    updateDashboard();
    event.target.reset();
    showToast("Received income recorded.");
  });

  document.getElementById("expense-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const note = document.getElementById("expense-note").value.trim();
    const amount = Number(document.getElementById("expense-amount").value);
    const remaining = totals().remaining;
    if (!note || !Number.isFinite(amount) || amount <= 0) {
      showToast("Enter a description and valid expense amount.");
      return;
    }
    if (amount > remaining + 0.000001) {
      showToast("Blocked: this would exceed your remaining $15 budget.");
      return;
    }
    state.transactions.push({ id: String(Date.now()), kind: "expense", note, amount: Number(amount.toFixed(2)), date: new Date().toISOString() });
    saveState();
    updateDashboard();
    event.target.reset();
    showToast("Expense recorded within the budget.");
  });

  document.getElementById("clear-data").addEventListener("click", () => {
    if (!window.confirm("Clear all EarnPilot leads and transaction records from this browser? This cannot be undone.")) return;
    state = structuredClone(defaultState);
    saveState();
    updateDashboard();
    showToast("Your local records were cleared.");
  });

  updateDashboard();
})();