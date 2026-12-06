# RepoInsight

A free, open-source dashboard for exploring public GitHub repositories.

RepoInsight brings useful project context into one place: repository activity, language breakdown, community signals, and a transparent checklist of basic maintenance practices.

**Status:** Early prototype. The maintenance score is a lightweight heuristic based on public metadata—not an official GitHub score, security audit, or assessment of code quality.

## Features

- Search public repositories by owner/repository or GitHub URL.
- Review stars, forks, open issues, watchers, and repository metadata.
- Explore the language breakdown.
- Check for basic project signals: README, license, description, topics, homepage, and recent activity.
- View the latest commit and a sample of contributors when available.
- Responsive layout for desktop and mobile.

## Run locally

Requirements: Node.js 20+ and npm.

~~~bash
npm install
npm run dev
~~~

Open the local URL printed by Vite.

Build and preview:

~~~bash
npm run build
npm run preview
~~~

## Data and privacy

The current version reads public repository information from the GitHub REST API directly in your browser. It does not request a GitHub token or send repository data to a RepoInsight server.

GitHub applies rate limits to unauthenticated API requests. If a limit is reached, wait before trying again.

## Roadmap

- [x] Public repository lookup
- [x] Activity, language, and contributor overview
- [x] Transparent maintenance checklist
- [ ] Improved testing and accessibility
- [ ] Dependency and security advisory overview
- [ ] Save and compare repositories
- [ ] Optional AI explanations through a user-configured provider

## Contributing

Issues and pull requests are welcome. Please include a clear description and reproduction steps for bug reports.

## License

MIT. See LICENSE.
