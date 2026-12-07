# EarnPilot

EarnPilot is a small, standalone micro-income planning dashboard included in this repository.

## What it does

- Tracks a fixed **$15 starting budget** and blocks recorded expenses above the remaining amount.
- Tracks leads, quotes, received revenue, expenses, and net result.
- Generates simple service-offer checklists and editable starter outreach messages.
- Opens targeted Google searches to help you research public freelance requests.
- Saves records in the current browser using localStorage.

## What it does NOT do

- It does not guarantee income or automatically earn money.
- It does not scrape, verify, or apply to job listings.
- It does not trade, invest, make purchases, or move money.
- It does not connect to a Visa/Mastercard or collect card numbers, CVV codes, banking passwords, or OTPs.
- The opportunity cards are starter ideas, not verified jobs or earnings forecasts.

## Run locally

From the repository root:

```bash
npm install
npm run dev
```

Then open `http://localhost:5173/earnpilot/`.

The files are in `public/earnpilot/`, so Vite serves them during development and copies them into the production build's `earnpilot/` directory.

## Privacy

Leads and transactions are stored only in this browser's localStorage. They are not sent to a server. Use the **Clear my data** control on shared devices.
