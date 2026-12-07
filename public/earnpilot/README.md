# EarnPilot V2

EarnPilot is a browser-based micro-income workspace. It is designed to help a person find and evaluate remote work, make a clear service offer, and track the path from prospect to payment.

## V2 features

- **Live public opportunity scout**: fetches public listings from the Remotive and Remote OK feeds when the app opens or the user scans.
- **Relevance ranking**: scores title, tags, category, description, contract/freelance signals, salary data, and publication recency against a selected creative-work focus.
- **Filters and sorting**: focus on video editing, design, content, or all creative work; add keywords; prioritize contract/freelance listings; hide senior roles; sort by fit, date, or salary metadata.
- **Source links and attribution**: every result links to the original listing and identifies the provider.
- **Basic risk signals**: flags language about upfront fees, payment/crypto, sensitive details, off-platform contact, and unusual application instructions. This is a heuristic, not a fraud-detection or employer-verification service.
- **Daily action queue**: a local checklist for reviewing opportunities, saving prospects, sending tailored applications, and creating portfolio proof. It resets on the device's local calendar date.
- **Offer builder**: creates an editable starter message for video, design, or content services.
- **Lead pipeline**: save public listings or enter a prospect manually; update status through Saved, Contacted, Replied, Interview, Won, and Lost.
- **Income / expense ledger**: tracks received revenue and recorded expenses, with a $15 total starting-budget limit for expenses.
- **Local persistence and export**: stores records and cached feed data in browser localStorage and allows JSON backup export.

## Run locally

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite and navigate to `/earnpilot/`.

Build and preview:

```bash
npm run build
npm run preview
```

The static app is located in `public/earnpilot/` and is copied into the production build as `earnpilot/`.

## Public feed behavior and attribution

- Remotive: `https://remotive.com/api/remote-jobs?limit=100`. Remotive's public terms require attribution and links back to original listings; they say public feed listings may be delayed by 24 hours and advise no more than four API calls per day. EarnPilot caches results and limits the browser to three scans per local day.
- Remote OK: `https://remoteok.com/api`. Remote OK asks API users to credit the source and link to each original job post. EarnPilot does not use the Remote OK logo.
- The app calls the feeds from the user's browser. If the provider, network, or browser CORS policy blocks a feed, use the direct search links or retry later.
- Providers control their own listings, eligibility, salary details, publication times, and availability. A result is not a verified vacancy, client, or offer.

## Important limitations

- EarnPilot does **not** guarantee income, apply to jobs, contact employers, negotiate, or receive payments.
- The fit score is keyword relevance only, not probability of getting hired or a safety rating.
- The risk flags are simple phrase checks. They can miss scams and can flag legitimate listings.
- Job descriptions are untrusted third-party text. Review the original posting and never follow embedded requests for money, identity documents, passwords, card details, one-time codes, or wallet recovery phrases.
- The app does not connect to Visa/Mastercard, bank accounts, trading accounts, cryptocurrency wallets, or payment processors.
- The $15 limit is a local tracker rule, not a bank-level spending block. EarnPilot cannot prevent a payment made outside the app.
- Records are stored only in the browser profile. Export a JSON backup before clearing browser data or moving to another device.

## Sources

- Remotive API documentation and terms: https://github.com/remotive-com/remote-jobs-api
- Remote OK feed and terms: https://remoteok.com/faq

## Privacy

EarnPilot does not send leads or transactions to a backend. The browser makes read-only requests to the two public job feeds. It does not collect payment information or application credentials.
