# EarnPilot V3

EarnPilot is a browser-based client-acquisition and micro-income workspace. It helps a solo freelancer find potential clients, prepare tailored messages, manage follow-ups, and track sales through confirmed payment.

## V3 client acquisition features

- **Prospect discovery shortcuts**: builds Google Maps, Instagram, LinkedIn, and Reddit searches for a selected business niche and optional location. These are public search links, not verified customer records or scraped leads.
- **Personalized outreach sequence**: creates a first message and two polite follow-ups using a specific observation entered by the user. The user must review and send each message manually.
- **Lead profile details**: records a prospect's website/profile URL, service, quote, notes, and next follow-up date.
- **Follow-up queue**: highlights due and upcoming follow-ups when the app is open. Clearing a reminder does not send anything.
- **Sales pipeline**: stages include Saved, Contacted, Replied, Interview, Won, and Lost.
- **Confirmed payment tracking**: a Won lead exposes a Record payment action. It asks for the actual received amount and an explicit confirmation before adding revenue to the ledger. A won deal is not treated as paid until then.
- **V2 opportunity scout**: reads Remotive and Remote OK public feeds, ranks roles by keyword relevance, applies filters, and links to original listings.
- **Offer builder and daily checklist**: helps scope a small service and plan daily actions.
- **Budget protection tracker**: blocks recorded expenses above the remaining $15 starting budget.
- **Local persistence and export**: leads, notes, stages, reminders, income, and expenses remain in this browser profile. Export JSON to back up or move the records.

## Run locally

Requirements: Node.js 20+ and npm.

~~~bash
npm install
npm run dev
~~~

Open the Vite local URL and navigate to `/earnpilot/`.

Build and preview:

~~~bash
npm run build
npm run preview
~~~

The static application is in `public/earnpilot/` and is copied into the production build as `earnpilot/`.

## What remains manual

- Prospect searches open public search pages. EarnPilot does not scrape sites or infer that a business needs your service.
- The user must verify each prospect, comply with applicable platform rules, and use an appropriate contact channel.
- EarnPilot drafts messages but never sends emails, DMs, proposals, or follow-ups.
- Follow-ups are in-app reminders. There are no background notifications or scheduled messages.
- A Won stage records a sale outcome; revenue is recorded only when the user explicitly confirms receipt of money.
- EarnPilot does not negotiate, invoice, process payments, access accounts, connect to a Visa/Mastercard, or use a bank/card.
- It does not guarantee customers or earnings. A quote, job listing, or lead is not a payment.

## Public feed sources

- Remotive API: `https://remotive.com/api/remote-jobs?limit=100`. Remotive says listings may be delayed by 24 hours and requests attribution and links to original postings; the app caches results and limits scans to three per local day.
- Remote OK feed: `https://remoteok.com/api`. The app links back to original posts and credits the feed.
- API/network/CORS availability varies by the user's browser and the providers. If a feed cannot be reached, use the source search shortcuts.

## Privacy and safety

- No backend stores prospect or ledger data. Records stay in browser localStorage until cleared.
- The browser makes read-only requests to public job feeds. Prospect searches open third-party websites.
- Never enter card numbers, CVV, banking passwords, one-time codes, crypto wallet keys, or recovery phrases.
- Never pay an upfront fee to get a job or unlock an interview. Scam phrase checks are limited heuristics and do not certify a listing or prospect as legitimate.
- The $15 budget limit is a local record-keeping guard, not a bank-level block. It cannot prevent an external payment.

## Sources

- Remotive API: https://github.com/remotive-com/remote-jobs-api
- Remote OK API: https://remoteok.com/faq
