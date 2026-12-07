(() => {
  "use strict";

  const STARTING_CAPITAL = 15;
  const STORAGE_KEY = "earnpilot-v2";
  const CACHE_KEY = "earnpilot-v2-feed-cache";
  const SCAN_LIMIT = 3;
  const MAX_CACHE_AGE = 24 * 60 * 60 * 1000;

  const FOCUS_TERMS = {
    video: ["video editor","video editing","short form","short-form","reels","reel editor","tiktok","youtube shorts","youtube editor","motion graphics","capcut","premiere pro","after effects","podcast editor","content editor"],
    design: ["graphic design","graphic designer","designer","thumbnail","visual designer","social graphics","brand designer","illustrator","canva","figma","creative designer","ad creative"],
    content: ["content writer","copywriter","copywriting","social media manager","content creator","content marketing","caption","blog writer","editorial","newsletter","seo writer","community manager"],
    all: ["video editor","video editing","short form","reels","tiktok","youtube editor","motion graphics","graphic design","graphic designer","thumbnail","visual designer","content writer","copywriter","social media manager","content creator","content marketing","caption","blog writer","canva","creative designer"]
  };

  const OFFER_COPY = {
    video: function(price) {
      return "Hi! I saw your content and had an idea for a stronger short-form edit. I can deliver one vertical video with captions, clean pacing and a clear opening hook. My starting quote for this scoped sample is $" + price + ". If useful, I can share relevant examples first. Would you be open to discussing the brief?";
    },
    design: function(price) {
      return "Hi! I noticed your brand's recent posts and thought a consistent visual set could help them stand out. I can create three social graphics or thumbnails in your style, with agreed sizes and one revision round. My starting quote is $" + price + ". I can share relevant samples before we begin. Would you like to see them?";
    },
    content: function(price) {
      return "Hello! I can help make your posting routine easier with five tailored captions and a simple one-week content idea list. I'll match the tone to your brand and agree the brief before writing. My starting quote is $" + price + ". Would you be interested in a few sample ideas?";
    }
  };

  const DAILY_TASKS = [
    ["Review the strongest matches", "Open the original listings, check location and requirements, and reject anything that asks for money or sensitive information."],
    ["Save two real prospects", "Add only opportunities that match your skills and where you can meet the stated requirements."],
    ["Send three tailored applications", "Personalize each message with the client's actual brief and relevant portfolio proof. Do not mass-spam."],
    ["Create one proof sample", "Improve a short edit, thumbnail, or caption pack you can show to the next potential client."]
  ];

  const defaultState = { leads: [], transactions: [], daily: { date: "", done: [] } };
  let state = loadState();
  let feedCache = loadCache();
  let toastTimer = null;
  let currentJobs = [];
  let isScanning = false;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return clone(defaultState);
      const parsed = JSON.parse(raw);
      return {
        leads: Array.isArray(parsed.leads) ? parsed.leads : [],
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
        daily: parsed.daily && typeof parsed.daily === "object" ? parsed.daily : clone(defaultState.daily)
      };
    } catch (error) { return clone(defaultState); }
  }

  function clone(value) { return JSON.parse(JSON.stringify(value)); }

  function loadCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return { date: "", count: 0, fetchedAt: 0, jobs: [], sources: {} };
      const parsed = JSON.parse(raw);
      return {
        date: parsed.date || "",
        count: Number(parsed.count) || 0,
        fetchedAt: Number(parsed.fetchedAt) || 0,
        jobs: Array.isArray(parsed.jobs) ? parsed.jobs : [],
        sources: parsed.sources && typeof parsed.sources === "object" ? parsed.sources : {}
      };
    } catch (error) { return { date: "", count: 0, fetchedAt: 0, jobs: [], sources: {} }; }
  }

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch (error) { showToast("Browser storage is full or unavailable. Export your data."); }
  }

  function saveCache() {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(feedCache)); } catch (error) {}
  }

  function money(value) {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(value) || 0);
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function(char) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
    });
  }

  function stripHtml(value) {
    return String(value || "")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]*>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/\s+/g, " ")
      .trim();
  }

  function todayKey() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function totals() {
    const income = state.transactions.filter(function(x) { return x.kind === "income"; }).reduce(function(sum, x) { return sum + Number(x.amount || 0); }, 0);
    const expenses = state.transactions.filter(function(x) { return x.kind === "expense"; }).reduce(function(sum, x) { return sum + Number(x.amount || 0); }, 0);
    return { income: income, expenses: expenses, net: income - expenses, remaining: Math.max(0, STARTING_CAPITAL - expenses) };
  }

  function showToast(message) {
    const toast = document.getElementById("toast");
    toast.textContent = message;
    toast.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function() { toast.classList.remove("show"); }, 2700);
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
    renderOutreachSelect();
    renderFollowUps();
    renderActivity();
    renderDailyTasks();
  }


  function renderLeads() {
    const host = document.getElementById("lead-list");
    if (!state.leads.length) {
      host.innerHTML = '<div class="empty-state">Save a listing or add a real prospect to start your pipeline.</div>';
      return;
    }
    const statuses = ["Saved", "Contacted", "Replied", "Interview", "Won", "Lost"];
    host.innerHTML = state.leads.slice().reverse().map(function(lead) {
      const options = statuses.map(function(status) {
        return '<option value="' + status + '"' + (lead.stage === status ? " selected" : "") + ">" + status + "</option>";
      }).join("");
      const url = safeHttpUrl(lead.website || lead.sourceUrl);
      const due = lead.followUpDate ? '<span class="lead-due">Follow up ' + escapeHtml(formatDate(lead.followUpDate)) + "</span>" : "";
      const link = url ? '<a class="lead-site" href="' + escapeHtml(url) + '" target="_blank" rel="noopener noreferrer">Open profile ↗</a>' : "";
      const paid = lead.paid ? '<span class="paid-mark">PAID ✓</span>' : "";
      const payButton = lead.stage === "Won" && !lead.paid ? '<button class="lead-action paid-action" type="button" data-record-paid="' + escapeHtml(lead.id) + '">Record payment</button>' : "";
      return '<div class="lead-item v3-lead-item"><div class="lead-detail"><div class="lead-name">' + escapeHtml(lead.name) + '</div><div class="lead-service">' + escapeHtml(lead.service) + (lead.source ? " · " + escapeHtml(lead.source) : "") + '</div><div class="lead-extras">' + due + link + paid + '</div></div><div class="lead-right"><span class="lead-price">' + (Number(lead.quote || 0) > 0 ? money(lead.quote) : "—") + '</span><select class="lead-status" data-lead-status="' + escapeHtml(lead.id) + '" aria-label="Update lead status">' + options + '</select><button class="lead-action draft-action" type="button" data-draft-lead="' + escapeHtml(lead.id) + '">Draft</button>' + payButton + '<button class="lead-delete" type="button" data-delete-lead="' + escapeHtml(lead.id) + '" aria-label="Delete lead">×</button></div></div>';
    }).join("");
  }


  function safeHttpUrl(value) {
    try { const url = new URL(String(value || "")); return url.protocol === "http:" || url.protocol === "https:" ? url.href : ""; }
    catch (error) { return ""; }
  }

  function formatDate(value) {
    const d = new Date(String(value || "") + "T12:00:00");
    return Number.isNaN(d.getTime()) ? "date not set" : d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }

  function renderOutreachSelect() {
    const select = document.getElementById("outreach-lead");
    if (!select) return;
    const previous = select.value;
    if (!state.leads.length) { select.innerHTML = '<option value="">Add a prospect first</option>'; return; }
    select.innerHTML = '<option value="">Choose a prospect…</option>' + state.leads.slice().reverse().map(function(lead) {
      return '<option value="' + escapeHtml(lead.id) + '">' + escapeHtml(lead.name + " — " + lead.service) + '</option>';
    }).join("");
    if (state.leads.some(function(lead) { return lead.id === previous; })) select.value = previous;
  }

  function renderFollowUps() {
    const host = document.getElementById("followup-list");
    if (!host) return;
    const today = todayKey();
    const active = state.leads.filter(function(lead) { return lead.followUpDate && lead.stage !== "Won" && lead.stage !== "Lost"; })
      .sort(function(a, b) { return String(a.followUpDate).localeCompare(String(b.followUpDate)); });
    const due = active.filter(function(lead) { return lead.followUpDate <= today; });
    document.getElementById("followup-count").textContent = due.length + " DUE";
    if (!active.length) { host.innerHTML = '<div class="empty-state">No follow-ups scheduled. Add a date to a prospect to create a reminder.</div>'; return; }
    host.innerHTML = active.map(function(lead) {
      const isDue = lead.followUpDate <= today;
      return '<div class="followup-item' + (isDue ? " is-due" : "") + '"><div class="followup-date"><strong>' + escapeHtml(formatDate(lead.followUpDate)) + '</strong><small>' + (isDue ? "DUE NOW" : "UPCOMING") + '</small></div><div class="followup-client"><strong>' + escapeHtml(lead.name) + '</strong><small>' + escapeHtml(lead.service) + '</small></div><div class="followup-actions"><button class="lead-action draft-action" type="button" data-follow-draft="' + escapeHtml(lead.id) + '">Prepare follow-up</button><button class="lead-action" type="button" data-follow-done="' + escapeHtml(lead.id) + '">Done</button></div></div>';
    }).join("");
  }

  function createOutreachSequence(lead, observation, service, quote) {
    const offer = service === "video" ? "short-form video edits with captions and strong opening hooks" : service === "design" ? "social graphics or thumbnails matched to your brand" : "captions and weekly content ideas";
    const detail = observation.trim().replace(/[.!?]+$/, "");
    return [
      { label: "1 · First contact", timing: "Send only after checking this is an appropriate public business contact.", message: "Hi " + lead.name + "! I noticed " + detail.charAt(0).toLowerCase() + detail.slice(1) + ". I help businesses create " + offer + ". Would it be useful if I shared a relevant sample and a simple plan? My starting quote for this package is $" + quote.toFixed(2) + "." },
      { label: "2 · Gentle follow-up", timing: "Suggested after 3–4 business days, only if no reply.", message: "Hi " + lead.name + ", just following up on my note about " + detail + ". I can share a short example of how I would approach " + offer + ". No pressure either way." },
      { label: "3 · Final follow-up", timing: "Suggested once more after another 5–7 days, then stop.", message: "Hi " + lead.name + ", one last follow-up from me. If improving your content is a priority, I would be happy to discuss a clearly scoped first project. If the timing is not right, no worries." }
    ];
  }

  function renderOutreachSequence(sequence) {
    const host = document.getElementById("outreach-output");
    host.innerHTML = sequence.map(function(item, index) {
      return '<div class="sequence-card"><div class="sequence-head"><strong>' + escapeHtml(item.label) + '</strong><span>' + (index === 0 ? "INTRO" : "FOLLOW-UP") + '</span></div><p class="sequence-timing">' + escapeHtml(item.timing) + '</p><div class="sequence-message">' + escapeHtml(item.message) + '</div><button class="copy-button" type="button" data-copy-sequence="' + index + '">Copy message ↗</button></div>';
    }).join("");
    host.dataset.messages = JSON.stringify(sequence);
  }

  function addPaymentForLead(lead) {
    if (!lead || lead.paid || lead.stage !== "Won") return;
    const proposed = Number(lead.quote || 0);
    const raw = window.prompt("Enter the amount actually received from " + lead.name + " (USD).", proposed > 0 ? proposed.toFixed(2) : "");
    if (raw === null) return;
    const amount = Number(raw);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 100000) { showToast("Enter a valid received payment amount."); return; }
    if (!window.confirm("Confirm you have actually received " + money(amount) + " from " + lead.name + "?")) return;
    state.transactions.push({ id: makeId(), kind: "income", note: "Payment received — " + lead.name, amount: Number(amount.toFixed(2)), date: new Date().toISOString(), leadId: lead.id });
    lead.paid = true;
    lead.paidAmount = Number(amount.toFixed(2));
    lead.paidDate = new Date().toISOString();
    saveState();
    updateDashboard();
    showToast("Confirmed payment added to your income log.");
  }

  function renderActivity() {
    const host = document.getElementById("activity-list");
    const items = state.transactions.slice().reverse().slice(0, 5);
    if (!items.length) { host.innerHTML = '<div class="empty-state">Your transactions will show here.</div>'; return; }
    host.innerHTML = items.map(function(item) {
      const isIncome = item.kind === "income";
      const date = new Date(item.date).toLocaleDateString(undefined, { month: "short", day: "numeric" });
      return '<div class="activity-item"><div class="activity-left"><span class="activity-dot ' + item.kind + '"></span><div style="min-width:0"><div class="activity-desc">' + escapeHtml(item.note) + '</div><div class="activity-date">' + date + '</div></div></div><span class="activity-amount ' + item.kind + '">' + (isIncome ? "+" : "−") + money(item.amount) + "</span></div>";
    }).join("");
  }

  function ensureDailyState() {
    if (state.daily.date !== todayKey()) state.daily = { date: todayKey(), done: [] };
    saveState();
    document.getElementById("today-label").textContent = new Date().toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }).toUpperCase();
  }

  function renderDailyTasks() {
    const host = document.getElementById("daily-tasks");
    const done = Array.isArray(state.daily.done) ? state.daily.done : [];
    host.innerHTML = DAILY_TASKS.map(function(task, index) {
      const checked = done.indexOf(index) !== -1;
      return '<label class="daily-task' + (checked ? " done" : "") + '"><input class="task-check" type="checkbox" data-task="' + index + '"' + (checked ? " checked" : "") + ' /><span><span class="task-title">' + escapeHtml(task[0]) + '</span><span class="task-detail">' + escapeHtml(task[1]) + "</span></span></label>";
    }).join("");
    document.getElementById("daily-progress-label").textContent = done.length + " / " + DAILY_TASKS.length + " complete";
    document.getElementById("daily-progress-fill").style.width = (done.length / DAILY_TASKS.length * 100) + "%";
  }

  function scoreJob(job, focus, searchTerm) {
    const terms = FOCUS_TERMS[focus] || FOCUS_TERMS.video;
    const title = String(job.title || "").toLowerCase();
    const tags = (job.tags || []).join(" ").toLowerCase();
    const category = String(job.category || "").toLowerCase();
    const desc = String(job.description || "").toLowerCase();
    let score = 0;
    if (terms.some(function(term) { return title.includes(term); })) score += 44;
    if (terms.some(function(term) { return tags.includes(term); })) score += 22;
    if (terms.some(function(term) { return category.includes(term); })) score += 12;
    const foundInDescription = terms.filter(function(term) { return desc.includes(term); }).length;
    score += Math.min(18, foundInDescription * 3);
    const all = (title + " " + tags + " " + category + " " + desc);
    if (/freelance|freelancer|contractor|contract\b|part.time|temporary|project.based/.test(all)) score += 16;
    else if (/full.time/.test(String(job.jobType || "").toLowerCase())) score -= 4;
    if (job.salary) score += 4;
    if (/senior|principal|lead |director|head of|10+ years|7+ years/.test(title + " " + desc.slice(0, 800))) score -= 15;
    if (/unpaid|equity only|commission only/.test(all)) score -= 10;
    const published = Date.parse(job.published || "");
    if (Number.isFinite(published)) {
      const ageDays = Math.max(0, (Date.now() - published) / 86400000);
      if (ageDays <= 2) score += 8;
      else if (ageDays <= 7) score += 5;
      else if (ageDays > 30) score -= 7;
    }
    if (searchTerm) {
      const custom = searchTerm.toLowerCase().split(/[ ,]+/).filter(Boolean);
      const matches = custom.filter(function(word) { return all.includes(word); }).length;
      score += Math.min(12, matches * 4);
    }
    return Math.max(0, Math.min(99, Math.round(score)));
  }

  function isRelevant(job) {
    const focus = document.getElementById("work-focus").value;
    const terms = FOCUS_TERMS[focus] || FOCUS_TERMS.video;
    const text = (job.title + " " + (job.tags || []).join(" ") + " " + (job.category || "") + " " + (job.description || "")).toLowerCase();
    const coreMatch = terms.some(function(term) { return text.includes(term); });
    const custom = document.getElementById("market-search").value.toLowerCase().split(/[ ,]+/).filter(Boolean);
    const customMatch = !custom.length || custom.some(function(word) { return text.includes(word); });
    return coreMatch && customMatch;
  }

  function suspiciousText(job) {
    const text = (job.title + " " + job.description).toLowerCase();
    const reasons = [];
    if (/pay (a |the )?(fee|deposit|registration)|upfront fee|training fee|buy (your own )?(equipment|laptop)|purchase (equipment|kit)|pay to apply/.test(text)) reasons.push("Requests upfront payment");
    if (/crypto|bitcoin|wallet seed|recovery phrase|gift card|wire transfer/.test(text)) reasons.push("Mentions high-risk payment methods");
    if (/bank account details|cvv|credit card number|one.time password|otp code|passport scan/.test(text)) reasons.push("Requests sensitive information");
    if (/telegram|whatsapp/.test(text)) reasons.push("Moves contact off-platform");
    if (/mention the word|tag [a-z0-9]{8,}|show you read the job post/.test(text)) reasons.push("Contains an unusual anti-spam instruction");
    return reasons;
  }

  function normalizeRemotive(job) {
    return {
      id: "remotive-" + String(job.id),
      source: "Remotive",
      title: job.title || "Untitled role",
      company: job.company_name || "Company not listed",
      url: job.url || "https://remotive.com",
      category: job.category || "",
      jobType: (job.job_type || "").replace(/_/g, " "),
      location: job.candidate_required_location || "Location not specified",
      salary: job.salary || "",
      published: job.publication_date || "",
      tags: [],
      description: stripHtml(job.description || "").slice(0, 720)
    };
  }

  function normalizeRemoteOk(job) {
    const salary = job.salary_min || job.salary_max
      ? (job.salary_min ? money(job.salary_min) : "") + (job.salary_min && job.salary_max ? "–" : "") + (job.salary_max ? money(job.salary_max) : "") + " / year (as listed)"
      : "";
    return {
      id: "remoteok-" + String(job.id || job.slug || job.url),
      source: "Remote OK",
      title: job.position || "Untitled role",
      company: job.company || "Company not listed",
      url: job.url || job.apply_url || "https://remoteok.com",
      category: "",
      jobType: "remote listing",
      location: job.location || "Location not specified",
      salary: salary,
      published: job.date || "",
      tags: Array.isArray(job.tags) ? job.tags : [],
      description: stripHtml(job.description || "").slice(0, 720)
    };
  }

  function makeListingDate(value) {
    const date = Date.parse(value || "");
    if (!Number.isFinite(date)) return "Date not provided";
    return new Date(date).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  }

  function isContract(job) {
    const text = (job.jobType + " " + job.title + " " + job.description).toLowerCase();
    return /freelance|contract|part.time|temporary|project.based|gig/.test(text);
  }

  function renderJobs() {
    const focus = document.getElementById("work-focus").value;
    const searchTerm = document.getElementById("market-search").value.trim();
    const contractOnly = document.getElementById("contract-only").checked;
    const hideSenior = document.getElementById("hide-senior").checked;
    const sort = document.getElementById("sort-mode").value;
    let jobs = currentJobs.filter(isRelevant).map(function(job) {
      const warnings = suspiciousText(job);
      return Object.assign({}, job, { fit: scoreJob(job, focus, searchTerm), warnings: warnings });
    });
    if (contractOnly) {
      const contractJobs = jobs.filter(isContract);
      if (contractJobs.length) jobs = contractJobs;
    }
    if (hideSenior) jobs = jobs.filter(function(job) { return !/senior|principal|director|head of|lead\b/i.test(job.title); });
    if (sort === "newest") jobs.sort(function(a, b) { return (Date.parse(b.published) || 0) - (Date.parse(a.published) || 0); });
    else if (sort === "salary") jobs.sort(function(a, b) { return Number(Boolean(b.salary)) - Number(Boolean(a.salary)) || b.fit - a.fit; });
    else jobs.sort(function(a, b) { return b.fit - a.fit || (Date.parse(b.published) || 0) - (Date.parse(a.published) || 0); });

    document.getElementById("results-count").textContent = jobs.length + (jobs.length === 1 ? " matching opportunity" : " matching opportunities");
    const host = document.getElementById("opportunity-list");
    if (!jobs.length) {
      host.innerHTML = '<div class="feed-empty"><span class="empty-icon">⌕</span><strong>No matches in the current feed.</strong><p>Try All creative work, remove custom keywords, or open the source search links below.</p><div class="quick-searches"><a href="https://www.upwork.com/nx/search/jobs/?q=video%20editing" target="_blank" rel="noopener noreferrer">Search Upwork ↗</a><a href="https://contra.com/opportunities" target="_blank" rel="noopener noreferrer">Search Contra ↗</a><a href="https://www.fiverr.com" target="_blank" rel="noopener noreferrer">Explore Fiverr ↗</a></div></div>';
      return;
    }

    host.innerHTML = jobs.slice(0, 40).map(function(job) {
      const saved = state.leads.some(function(lead) { return lead.sourceUrl === job.url; });
      const fitClass = job.fit >= 65 ? "" : (job.fit >= 40 ? " medium" : " low");
      const warning = job.warnings.length
        ? '<div class="job-warning">⚠ Check carefully: ' + escapeHtml(job.warnings.join(" · ")) + '</div>'
        : "";
      const salary = job.salary ? '<span class="meta-pill salary">' + escapeHtml(job.salary) + '</span>' : "";
      const desc = job.description
        ? '<p class="job-description">' + escapeHtml(job.description.slice(0, 230)) + (job.description.length > 230 ? "…" : "") + '</p>'
        : "";
      const sourceUrl = job.source === "Remotive" ? "https://remotive.com" : "https://remoteok.com";
      const listingUrl = safeHttpUrl(job.url) || sourceUrl;

      return '<article class="job-card">' +
        '<div class="job-main">' +
          '<div class="job-title-line"><span class="job-title">' + escapeHtml(job.title) + '</span><span class="fit-chip' + fitClass + '">' + job.fit + ' FIT</span></div>' +
          '<div class="job-company">' + escapeHtml(job.company) + '</div>' +
          '<div class="job-meta">' +
            '<span class="meta-pill">' + escapeHtml(job.source) + '</span>' +
            '<span class="meta-pill">' + escapeHtml(job.jobType || "Remote") + '</span>' +
            '<span class="meta-pill">' + escapeHtml(job.location) + '</span>' +
            salary +
            '<span class="meta-pill">Posted ' + escapeHtml(makeListingDate(job.published)) + '</span>' +
          '</div>' +
          desc + warning +
          '<div class="job-source">Source: <a href="' + escapeHtml(sourceUrl) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(job.source) + '</a> · Fit score measures keyword relevance only.</div>' +
        '</div>' +
        '<div class="job-actions">' +
          '<a class="open-job" href="' + escapeHtml(listingUrl) + '" target="_blank" rel="noopener noreferrer">Open listing ↗</a>' +
          '<button class="save-job' + (saved ? " saved" : "") + '" type="button" data-save-job="' + escapeHtml(job.id) + '"' + (saved ? " disabled" : "") + '>' + (saved ? "Saved ✓" : "Save to pipeline +") + '</button>' +
        '</div>' +
      '</article>';
    }).join("");
  }

  function setScanStatus(text, mode) {
    const el = document.getElementById("scan-status");
    el.className = "scan-status" + (mode ? " " + mode : "");
    el.innerHTML = "<i></i>" + escapeHtml(text);
  }

  async function fetchJson(url, timeoutMs) {
    const controller = new AbortController();
    const timer = setTimeout(function() { controller.abort(); }, timeoutMs || 15000);
    try {
      const response = await fetch(url, { method: "GET", mode: "cors", credentials: "omit", referrerPolicy: "strict-origin-when-cross-origin", headers: { "Accept": "application/json" }, signal: controller.signal });
      if (!response.ok) throw new Error("HTTP " + response.status);
      return await response.json();
    } finally { clearTimeout(timer); }
  }

  async function scanListings(force) {
    if (isScanning) return;
    const day = todayKey();
    const age = Date.now() - (feedCache.fetchedAt || 0);
    if (!force && feedCache.jobs.length && age < MAX_CACHE_AGE) {
      currentJobs = feedCache.jobs;
      document.getElementById("feed-updated").textContent = "Cached " + new Date(feedCache.fetchedAt).toLocaleString();
      document.getElementById("feed-alert").textContent = "Showing cached listings to avoid unnecessary API requests. Select Scan listings to check again (daily request limit applies).";
      renderJobs();
      return;
    }
    if (feedCache.date !== day) { feedCache.date = day; feedCache.count = 0; }
    if (feedCache.count >= SCAN_LIMIT) {
      if (feedCache.jobs.length) {
        currentJobs = feedCache.jobs;
        renderJobs();
        document.getElementById("feed-alert").className = "feed-alert warn";
        document.getElementById("feed-alert").textContent = "Daily scan limit reached. Cached results are shown; try again tomorrow. This keeps requests respectful of the job feed providers.";
      } else {
        document.getElementById("feed-alert").className = "feed-alert warn";
        document.getElementById("feed-alert").textContent = "Daily scan limit reached. Please try again tomorrow.";
      }
      return;
    }

    isScanning = true;
    document.getElementById("scan-button").disabled = true;
    document.getElementById("scan-button").textContent = "Scanning…";
    setScanStatus("Checking public feeds", "loading");
    document.getElementById("feed-alert").className = "feed-alert";
    document.getElementById("feed-alert").textContent = "Connecting to Remotive and Remote OK. Listings are public third-party data; always verify details on the original site.";

    const requests = await Promise.allSettled([
      fetchJson("https://remotive.com/api/remote-jobs?limit=100", 18000),
      fetchJson("https://remoteok.com/api", 18000)
    ]);
    const nextJobs = [];
    const sources = { remotive: "unavailable", remoteok: "unavailable" };

    if (requests[0].status === "fulfilled" && requests[0].value && Array.isArray(requests[0].value.jobs)) {
      requests[0].value.jobs.forEach(function(job) { nextJobs.push(normalizeRemotive(job)); });
      sources.remotive = "ok";
    }
    if (requests[1].status === "fulfilled" && Array.isArray(requests[1].value)) {
      requests[1].value.forEach(function(job) {
        if (job && job.position && (job.url || job.apply_url)) nextJobs.push(normalizeRemoteOk(job));
      });
      sources.remoteok = "ok";
    }

    const deduped = [];
    const seen = new Set();
    nextJobs.forEach(function(job) {
      const key = (job.company + "|" + job.title).toLowerCase().replace(/\s+/g, " ").trim();
      if (!seen.has(key)) { seen.add(key); deduped.push(job); }
    });

    feedCache.date = day;
    feedCache.count += 1;
    feedCache.fetchedAt = Date.now();
    feedCache.sources = sources;
    if (deduped.length) feedCache.jobs = deduped.slice(0, 300);
    saveCache();
    currentJobs = feedCache.jobs;

    const successCount = Number(sources.remotive === "ok") + Number(sources.remoteok === "ok");
    document.getElementById("feed-updated").textContent = deduped.length + " listings fetched · " + new Date(feedCache.fetchedAt).toLocaleString();
    if (successCount === 0) {
      setScanStatus("Feed connection failed", "");
      document.getElementById("feed-alert").className = "feed-alert error";
      document.getElementById("feed-alert").textContent = "The public feeds could not be reached from this browser (possibly a network or CORS restriction). Use the direct search links below or retry later. No account credentials are needed.";
    } else if (successCount === 1) {
      setScanStatus("One source connected", "ok");
      document.getElementById("feed-alert").className = "feed-alert warn";
      document.getElementById("feed-alert").textContent = "One source responded; the other was unavailable. Remotive may delay listings by 24 hours. Results are not vetted or guaranteed.";
    } else {
      setScanStatus("Two public sources connected", "ok");
      document.getElementById("feed-alert").className = "feed-alert";
      document.getElementById("feed-alert").textContent = "Fresh public listings loaded from both providers. Remotive data may be delayed by 24 hours. Fit scores rank keyword relevance only — they do not validate an employer or predict hiring.";
    }
    if (deduped.length === 0 && successCount > 0) {
      document.getElementById("feed-alert").textContent += " No listings were returned by the feeds.";
    }
    renderJobs();
    isScanning = false;
    document.getElementById("scan-button").disabled = false;
    document.getElementById("scan-button").innerHTML = "Scan listings <span>↻</span>";
  }

  function buildOffer() {
    const type = document.getElementById("offer-type").value;
    const amount = Number(document.getElementById("offer-price").value);
    if (!Number.isFinite(amount) || amount < 5 || amount > 500) { showToast("Choose a quote between $5 and $500."); return; }
    const message = OFFER_COPY[type](amount.toFixed(2));
    const output = document.getElementById("offer-output");
    output.innerHTML = '<div class="pitch-title">PERSONALIZE BEFORE SENDING</div><div class="pitch-text" id="offer-message">' + escapeHtml(message) + '</div><button class="copy-button" type="button" id="copy-offer">Copy offer message ↗</button>';
    document.getElementById("copy-offer").addEventListener("click", async function() {
      try { await navigator.clipboard.writeText(message); showToast("Offer message copied."); }
      catch (error) { showToast("Copy unavailable. Select the message to copy it."); }
    });
  }

  function addJobToPipeline(jobId) {
    const job = currentJobs.find(function(item) { return item.id === jobId; });
    if (!job) return;
    if (state.leads.some(function(lead) { return lead.sourceUrl === job.url; })) { showToast("This listing is already saved."); return; }
    state.leads.push({
      id: makeId(), name: job.company, service: job.title, quote: 0, stage: "Saved",
      source: job.source, sourceUrl: job.url, website: job.url, note: "", followUpDate: "", paid: false, createdAt: new Date().toISOString()
    });
    saveState();
    updateDashboard();
    renderJobs();
    showToast("Opportunity saved to your pipeline.");
  }

  function makeId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") return window.crypto.randomUUID();
    return "ep-" + Date.now() + "-" + Math.random().toString(36).slice(2, 9);
  }

  function exportData() {
    const payload = { exportedAt: new Date().toISOString(), state: state, feedCache: { fetchedAt: feedCache.fetchedAt, sources: feedCache.sources, jobCount: feedCache.jobs.length } };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "earnpilot-backup-" + todayKey() + ".json";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    showToast("Backup exported.");
  }

  document.getElementById("scan-button").addEventListener("click", function() { scanListings(true); });
  ["work-focus", "market-search", "contract-only", "hide-senior", "sort-mode"].forEach(function(id) {
    const element = document.getElementById(id);
    element.addEventListener("change", renderJobs);
    if (id === "market-search") element.addEventListener("input", renderJobs);
  });

  document.getElementById("opportunity-list").addEventListener("click", function(event) {
    const button = event.target.closest("[data-save-job]");
    if (!button) return;
    addJobToPipeline(button.dataset.saveJob);
  });

  document.getElementById("daily-tasks").addEventListener("change", function(event) {
    const input = event.target.closest("[data-task]");
    if (!input) return;
    ensureDailyState();
    const index = Number(input.dataset.task);
    const done = new Set(state.daily.done || []);
    if (input.checked) done.add(index); else done.delete(index);
    state.daily.done = Array.from(done).sort();
    saveState();
    renderDailyTasks();
  });

  document.getElementById("build-offer").addEventListener("click", buildOffer);

  document.getElementById("generate-outreach").addEventListener("click", function() {
    const lead = state.leads.find(function(item) { return item.id === document.getElementById("outreach-lead").value; });
    const observation = document.getElementById("outreach-observation").value.trim();
    const service = document.getElementById("outreach-service").value;
    const quote = Number(document.getElementById("outreach-quote").value);
    if (!lead) { showToast("Choose a prospect first."); return; }
    if (observation.length < 12) { showToast("Add a specific, accurate observation about this prospect."); return; }
    if (!Number.isFinite(quote) || quote < 5 || quote > 500) { showToast("Choose a quote between $5 and $500."); return; }
    lead.note = observation; lead.quote = quote; lead.offerType = service;
    saveState(); updateDashboard(); document.getElementById("outreach-lead").value = lead.id;
    renderOutreachSequence(createOutreachSequence(lead, observation, service, quote));
    showToast("Three editable drafts prepared. Nothing was sent.");
  });

  document.getElementById("outreach-output").addEventListener("click", function(event) {
    const button = event.target.closest("[data-copy-sequence]");
    if (!button) return;
    const sequence = JSON.parse(document.getElementById("outreach-output").dataset.messages || "[]");
    const item = sequence[Number(button.dataset.copySequence)];
    if (!item) return;
    try {
      navigator.clipboard.writeText(item.message).then(function() { showToast("Message copied. Review it before sending."); }).catch(function() { showToast("Clipboard unavailable. Select and copy the message."); });
    } catch (error) { showToast("Clipboard unavailable. Select and copy the message."); }
  });

  document.getElementById("followup-list").addEventListener("click", function(event) {
    const draft = event.target.closest("[data-follow-draft]");
    const done = event.target.closest("[data-follow-done]");
    if (draft) {
      const lead = state.leads.find(function(item) { return item.id === draft.dataset.followDraft; });
      if (!lead) return;
      document.getElementById("outreach-lead").value = lead.id;
      document.getElementById("outreach-observation").value = lead.note || ("I wanted to follow up on the idea I shared about " + lead.service + ".");
      document.getElementById("outreach-service").value = lead.offerType || "video";
      document.getElementById("outreach-quote").value = Number(lead.quote || 15);
      document.getElementById("outreach").scrollIntoView({ behavior: "smooth", block: "center" });
      showToast("Review the observation, then prepare a follow-up draft.");
      return;
    }
    if (done) {
      const lead = state.leads.find(function(item) { return item.id === done.dataset.followDone; });
      if (!lead) return;
      lead.followUpDate = "";
      saveState(); updateDashboard(); showToast("Follow-up reminder cleared.");
    }
  });

  function updateProspectSearchLinks() {
    const niche = document.getElementById("prospect-niche").value;
    const location = document.getElementById("prospect-location").value.trim();
    const place = location ? " " + location : "";
    const q = encodeURIComponent(niche + place);
    const ig = encodeURIComponent("site:instagram.com " + niche + place);
    const li = encodeURIComponent("site:linkedin.com/company " + niche + place);
    const rd = encodeURIComponent("site:reddit.com " + niche + " looking for editor OR designer OR social media");
    document.getElementById("maps-prospect-link").href = "https://www.google.com/maps/search/" + q;
    document.getElementById("instagram-prospect-link").href = "https://www.google.com/search?q=" + ig;
    document.getElementById("linkedin-prospect-link").href = "https://www.google.com/search?q=" + li;
    document.getElementById("reddit-prospect-link").href = "https://www.google.com/search?q=" + rd;
  }

  ["prospect-niche", "prospect-location"].forEach(function(id) {
    document.getElementById(id).addEventListener("input", updateProspectSearchLinks);
    document.getElementById(id).addEventListener("change", updateProspectSearchLinks);
  });


  document.getElementById("lead-form").addEventListener("submit", function(event) {
    event.preventDefault();
    const name = document.getElementById("lead-name").value.trim();
    const service = document.getElementById("lead-service").value.trim();
    const quote = Number(document.getElementById("lead-price").value);
    const website = document.getElementById("lead-url").value.trim();
    const note = document.getElementById("lead-note").value.trim();
    const followUpDate = document.getElementById("lead-followup").value;
    if (!name || !service || !Number.isFinite(quote) || quote < 0) { showToast("Enter a valid client, service, and quote."); return; }
    if (website && !safeHttpUrl(website)) { showToast("Use a valid http:// or https:// website link."); return; }
    state.leads.push({ id: makeId(), name: name, service: service, quote: quote, stage: "Saved", source: "Manual", sourceUrl: "", website: website, note: note, followUpDate: followUpDate, paid: false, createdAt: new Date().toISOString() });
    saveState();
    updateDashboard();
    event.target.reset();
    showToast("Prospect saved to your pipeline.");
  });

  document.getElementById("lead-list").addEventListener("click", function(event) {
    const button = event.target.closest("[data-delete-lead], [data-draft-lead], [data-record-paid]");
    if (!button) return;
    if (button.dataset.deleteLead) {
      state.leads = state.leads.filter(function(lead) { return lead.id !== button.dataset.deleteLead; });
      saveState(); updateDashboard(); showToast("Lead removed."); return;
    }
    if (button.dataset.draftLead) {
      document.getElementById("outreach-lead").value = button.dataset.draftLead;
      document.getElementById("outreach").scrollIntoView({ behavior: "smooth", block: "center" });
      showToast("Prospect selected. Add a real observation to prepare messages."); return;
    }
    if (button.dataset.recordPaid) addPaymentForLead(state.leads.find(function(lead) { return lead.id === button.dataset.recordPaid; }));
  });

  document.getElementById("lead-list").addEventListener("change", function(event) {
    const select = event.target.closest("[data-lead-status]");
    if (!select) return;
    const lead = state.leads.find(function(item) { return item.id === select.dataset.leadStatus; });
    if (!lead) return;
    lead.stage = select.value;
    saveState(); updateDashboard();
    showToast(lead.stage === "Won" ? "Deal marked won. Log payment after receipt." : "Pipeline updated.");
  });

  document.getElementById("income-form").addEventListener("submit", function(event) {
    event.preventDefault();
    const note = document.getElementById("income-note").value.trim();
    const amount = Number(document.getElementById("income-amount").value);
    if (!note || !Number.isFinite(amount) || amount <= 0) { showToast("Enter a description and valid payment amount."); return; }
    state.transactions.push({ id: makeId(), kind: "income", note: note, amount: Number(amount.toFixed(2)), date: new Date().toISOString() });
    saveState(); updateDashboard(); event.target.reset(); showToast("Received income recorded.");
  });

  document.getElementById("expense-form").addEventListener("submit", function(event) {
    event.preventDefault();
    const note = document.getElementById("expense-note").value.trim();
    const amount = Number(document.getElementById("expense-amount").value);
    const remaining = totals().remaining;
    if (!note || !Number.isFinite(amount) || amount <= 0) { showToast("Enter a description and valid expense amount."); return; }
    if (amount > remaining + 0.000001) { showToast("Blocked: this would exceed your remaining $15 budget."); return; }
    state.transactions.push({ id: makeId(), kind: "expense", note: note, amount: Number(amount.toFixed(2)), date: new Date().toISOString() });
    saveState(); updateDashboard(); event.target.reset(); showToast("Expense recorded within the budget.");
  });

  document.getElementById("export-data").addEventListener("click", exportData);
  document.getElementById("clear-data").addEventListener("click", function() {
    if (!window.confirm("Clear all EarnPilot leads, transaction records, daily tasks, and cached listings from this browser? This cannot be undone.")) return;
    state = clone(defaultState);
    feedCache = { date: "", count: 0, fetchedAt: 0, jobs: [], sources: {} };
    saveState(); saveCache(); currentJobs = [];
    updateDashboard(); renderJobs();
    document.getElementById("feed-updated").textContent = "Scan to fetch public listings.";
    document.getElementById("feed-alert").className = "feed-alert";
    document.getElementById("feed-alert").textContent = "Your browser records and cached public feed data were cleared.";
    setScanStatus("Not scanned yet", "");
    showToast("Your local data was cleared.");
  });

  ensureDailyState();
  updateProspectSearchLinks();
  updateDashboard();
  if (feedCache.jobs.length && Date.now() - feedCache.fetchedAt < MAX_CACHE_AGE) {
    currentJobs = feedCache.jobs;
    document.getElementById("feed-updated").textContent = "Cached " + new Date(feedCache.fetchedAt).toLocaleString();
    setScanStatus("Cached listings available", "ok");
    document.getElementById("feed-alert").textContent = "Showing cached listings. Press Scan listings to refresh (maximum " + SCAN_LIMIT + " scans per day).";
    renderJobs();
  } else {
    scanListings(false);
  }
})();