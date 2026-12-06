import { FormEvent, useMemo, useState } from "react";
import {
  Activity, ArrowDownRight, ArrowUpRight, BookOpen, Check, CheckCircle2,
  ChevronRight, CircleHelp, Clock3, Code2, ExternalLink, GitBranch, GitFork,
  Github, Globe2, Layers3, LoaderCircle, Search, ShieldCheck, Sparkles,
  Star, Users, X,
} from "lucide-react";

type Repository = {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
  description: string | null;
  homepage: string | null;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  watchers_count: number;
  language: string | null;
  default_branch: string;
  updated_at: string;
  created_at: string;
  license: { spdx_id: string; name: string } | null;
  topics: string[];
  archived: boolean;
  owner: { login: string; avatar_url: string; html_url: string };
};

type Contributor = {
  login: string;
  avatar_url: string;
  html_url: string;
  contributions: number;
};

type Commit = {
  html_url: string;
  commit: {
    message: string;
    author: { name: string; date: string } | null;
  };
  author: { login: string } | null;
};

type RootItem = { name: string; type: string };
type RepoData = {
  repo: Repository;
  languages: Record<string, number>;
  contributors: Contributor[];
  latestCommit: Commit | null;
  rootItems: RootItem[];
};
type Signal = { label: string; detail: string; good: boolean; points: number };

async function githubFetch<T>(path: string): Promise<T> {
  const response = await fetch("https://api.github.com" + path, {
    headers: { Accept: "application/vnd.github+json" },
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { message?: string } | null;
    if (response.status === 404) {
      throw new Error("Repository not found. Check the owner/repository name and make sure it is public.");
    }
    if (response.status === 403 || response.status === 429) {
      throw new Error(payload?.message || "GitHub's public API rate limit was reached. Please try again later.");
    }
    throw new Error(payload?.message || "GitHub returned an error (" + response.status + ").");
  }

  return response.json() as Promise<T>;
}

function parseRepositoryInput(value: string) {
  const cleaned = value.trim()
    .replace(/^https?:\/\/(www\.)?github\.com\//i, "")
    .replace(/^github\.com\//i, "")
    .replace(/\.git$/i, "")
    .replace(/\/+$/, "");
  const parts = cleaned.split("/");
  if (!parts[0] || !parts[1]) {
    throw new Error("Enter a repository as owner/name or paste its GitHub URL.");
  }
  return { owner: parts[0], name: parts[1] };
}

async function loadRepository(value: string): Promise<RepoData> {
  const parsed = parseRepositoryInput(value);
  const base = "/repos/" + encodeURIComponent(parsed.owner) + "/" + encodeURIComponent(parsed.name);
  const repo = await githubFetch<Repository>(base);

  const [languages, root, commits, contributors] = await Promise.allSettled([
    githubFetch<Record<string, number>>(base + "/languages"),
    githubFetch<RootItem[]>(base + "/contents"),
    githubFetch<Commit[]>(base + "/commits?per_page=1"),
    githubFetch<Contributor[]>(base + "/contributors?per_page=5"),
  ]);

  return {
    repo,
    languages: languages.status === "fulfilled" ? languages.value : {},
    rootItems: root.status === "fulfilled" && Array.isArray(root.value) ? root.value : [],
    latestCommit: commits.status === "fulfilled" ? commits.value[0] ?? null : null,
    contributors: contributors.status === "fulfilled" ? contributors.value : [],
  };
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("en", {
    notation: value >= 10000 ? "compact" : "standard",
    maximumFractionDigits: 1,
  }).format(value);
}

function relativeDate(value: string) {
  const days = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 86400000));
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 30) return days + " days ago";
  if (days < 365) return Math.floor(days / 30) + " months ago";
  return Math.floor(days / 365) + " years ago";
}

function dateLabel(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short", day: "numeric", year: "numeric",
  }).format(new Date(value));
}

function scoreRepository(repo: Repository, items: RootItem[]) {
  const names = items.map((item) => item.name.toLowerCase());
  const hasReadme = names.some((name) => name.startsWith("readme"));
  const hasLicense = Boolean(repo.license) || names.some(
    (name) => name.startsWith("license") || name.startsWith("licence"),
  );
  const recent = Date.now() - new Date(repo.updated_at).getTime() < 90 * 86400000;
  const signals: Signal[] = [
    { label: "README file", detail: hasReadme ? "A README is present at the repository root." : "Add a README explaining the project and how to use it.", good: hasReadme, points: 25 },
    { label: "Open-source license", detail: hasLicense ? "A license file or recognized license is present." : "Add a license so people understand how they may use the project.", good: hasLicense, points: 20 },
    { label: "Project description", detail: repo.description ? "A short repository description is available." : "Add a concise description to explain the project.", good: Boolean(repo.description), points: 15 },
    { label: "Topics", detail: repo.topics.length ? repo.topics.length + " topic tag(s) help people discover the project." : "Add relevant GitHub topics to improve discoverability.", good: repo.topics.length > 0, points: 15 },
    { label: "Homepage", detail: repo.homepage ? "A project homepage or documentation link is configured." : "Add a homepage or documentation link when available.", good: Boolean(repo.homepage), points: 10 },
    { label: "Recent activity", detail: recent ? "The repository was updated within the last 90 days." : "The latest repository update was more than 90 days ago.", good: recent, points: 15 },
  ];
  const score = signals.reduce((total, item) => total + (item.good ? item.points : 0), 0);
  return { score, signals };
}

function App() {
  const [query, setQuery] = useState("");
  const [data, setData] = useState<RepoData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const analysis = useMemo(() => data ? scoreRepository(data.repo, data.rootItems) : null, [data]);
  const languages = useMemo(() => {
    if (!data) return [];
    const entries = Object.entries(data.languages).sort((a, b) => b[1] - a[1]);
    const total = entries.reduce((sum, item) => sum + item[1], 0);
    return entries.slice(0, 5).map(([name, bytes]) => ({
      name, percent: total ? Math.round(bytes / total * 100) : 0,
    }));
  }, [data]);

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!query.trim()) {
      setError("Enter a GitHub repository to get started.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      setData(await loadRepository(query));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const scoreTone = analysis && analysis.score >= 75 ? "good" : analysis && analysis.score >= 45 ? "medium" : "low";

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" onClick={() => { setData(null); setError(""); }}>
          <span className="brand-mark"><Layers3 size={19} /></span>
          <span>repo<span className="brand-accent">insight</span></span>
          <span className="brand-beta">BETA</span>
        </a>
        <nav className="topnav">
          <a href="#how-it-works">How it works</a>
          <a href="https://github.com/marianscx8-hub/repo-insight" target="_blank" rel="noreferrer">Source <ExternalLink size={13} /></a>
        </nav>
        <a className="github-link" href="https://github.com/marianscx8-hub/repo-insight" target="_blank" rel="noreferrer">
          <Github size={16} /><span>Star on GitHub</span>
        </a>
      </header>

      <main>
        <section className={data ? "hero hero-compact" : "hero"}>
          <div className="eyebrow"><span className="eyebrow-dot" /> YOUR REPOSITORY, DECODED</div>
          <h1>Know what’s happening<br className="desktop-break" /> <span>inside your code.</span></h1>
          <p className="hero-copy">A clearer view of your GitHub projects. Explore activity, understand your stack, and spot practical improvements.</p>
          <form className="search-form" onSubmit={handleSearch}>
            <Search size={19} className="search-icon" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Paste a GitHub URL or enter owner/repository"
              aria-label="GitHub repository"
              autoComplete="off"
            />
            {query && <button type="button" className="clear-button" onClick={() => setQuery("")} aria-label="Clear search"><X size={16} /></button>}
            <button className="search-button" type="submit" disabled={loading}>
              {loading ? <><LoaderCircle className="spin" size={16} /> Analyzing</> : <>Analyze repository <ArrowUpRight size={16} /></>}
            </button>
          </form>
          {error && <div className="error-message" role="alert"><CircleHelp size={16} /> {error}</div>}
          <div className="search-hint">
            Try a public repository:
            <button type="button" onClick={() => setQuery("vercel/next.js")}>vercel/next.js</button><span>·</span>
            <button type="button" onClick={() => setQuery("microsoft/TypeScript")}>microsoft/TypeScript</button><span>·</span>
            <button type="button" onClick={() => setQuery("fastapi/fastapi")}>fastapi/fastapi</button>
          </div>
        </section>

        {data && analysis ? (
          <section className="results-section" aria-live="polite">
            <div className="results-heading">
              <div><div className="section-kicker">REPOSITORY OVERVIEW</div><h2>Your project at a glance</h2></div>
              <a className="external-button" href={data.repo.html_url} target="_blank" rel="noreferrer">View on GitHub <ExternalLink size={14} /></a>
            </div>
            <div className="repo-card">
              <div className="repo-main">
                <img className="owner-avatar" src={data.repo.owner.avatar_url} alt="" />
                <div className="repo-title-wrap">
                  <div className="repo-owner">{data.repo.owner.login} <ChevronRight size={13} /> <span>{data.repo.name}</span></div>
                  <h3>{data.repo.full_name}</h3>
                  <p>{data.repo.description || "No description has been added to this repository yet."}</p>
                  <div className="repo-tags">
                    <span><GitBranch size={13} /> {data.repo.default_branch}</span>
                    {data.repo.language && <span><Code2 size={13} /> {data.repo.language}</span>}
                    {data.repo.license && <span><ShieldCheck size={13} /> {data.repo.license.spdx_id || data.repo.license.name}</span>}
                    {data.repo.archived && <span className="archived-tag">Archived</span>}
                  </div>
                </div>
              </div>
              <div className="repo-stats">
                <div><Star size={17} /><strong>{formatNumber(data.repo.stargazers_count)}</strong><span>Stars</span></div>
                <div><GitFork size={17} /><strong>{formatNumber(data.repo.forks_count)}</strong><span>Forks</span></div>
                <div><CircleHelp size={17} /><strong>{formatNumber(data.repo.open_issues_count)}</strong><span>Open issues</span></div>
                <div><Users size={17} /><strong>{formatNumber(data.repo.watchers_count)}</strong><span>Watchers</span></div>
              </div>
            </div>
            <div className="dashboard-grid">
              <div className="main-column">
                <div className="panel">
                  <div className="panel-heading">
                    <div><div className="section-kicker">MAINTENANCE SNAPSHOT</div><h3>Project signals</h3></div>
                    <span className="heuristic-label"><Sparkles size={13} /> Heuristic overview</span>
                  </div>
                  <div className="health-content">
                    <div className={"score-ring " + scoreTone} style={{ "--score": analysis.score } as React.CSSProperties}>
                      <div><strong>{analysis.score}</strong><span>out of 100</span></div>
                    </div>
                    <div className="score-description">
                      <h4>{analysis.score >= 75 ? "A solid starting point" : analysis.score >= 45 ? "Room to strengthen" : "A few basics are missing"}</h4>
                      <p>This score reflects visible repository metadata. It is not a security audit or an assessment of source-code quality.</p>
                      <div className="score-legend"><span><i className="legend-dot green" /> Present</span><span><i className="legend-dot gray" /> Needs attention</span></div>
                    </div>
                  </div>
                  <div className="signals-list">
                    {analysis.signals.map((signal) => (
                      <div className="signal-row" key={signal.label}>
                        <span className={signal.good ? "signal-icon pass" : "signal-icon"}>{signal.good ? <Check size={15} /> : <ArrowDownRight size={15} />}</span>
                        <div className="signal-copy"><strong>{signal.label}</strong><span>{signal.detail}</span></div>
                        <span className={signal.good ? "signal-status pass-text" : "signal-status"}>{signal.good ? "Present" : "Review"}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="panel activity-panel">
                  <div className="panel-heading"><div><div className="section-kicker">LATEST CHANGE</div><h3>Recent activity</h3></div><Activity size={19} className="panel-icon" /></div>
                  {data.latestCommit ? (
                    <a className="commit-card" href={data.latestCommit.html_url} target="_blank" rel="noreferrer">
                      <span className="commit-icon"><GitBranch size={17} /></span>
                      <span className="commit-copy"><strong>{data.latestCommit.commit.message.split("\n")[0]}</strong><span>{data.latestCommit.commit.author?.name || data.latestCommit.author?.login || "Unknown author"} · {data.latestCommit.commit.author?.date ? relativeDate(data.latestCommit.commit.author.date) : "Date unavailable"}</span></span>
                      <ExternalLink size={14} className="muted-icon" />
                    </a>
                  ) : <p className="empty-note">Latest commit details are not available from the public API.</p>}
                  <div className="repo-meta-line"><span><Clock3 size={14} /> Updated {relativeDate(data.repo.updated_at)}</span><span>Created {dateLabel(data.repo.created_at)}</span></div>
                </div>
              </div>
              <aside className="side-column">
                <div className="panel">
                  <div className="panel-heading"><div><div className="section-kicker">TECH STACK</div><h3>Languages</h3></div><Code2 size={18} className="panel-icon" /></div>
                  {languages.length ? (
                    <>
                      <div className="language-bar">{languages.map((language) => <span key={language.name} style={{ width: language.percent + "%" }} title={language.name + ": " + language.percent + "%"} />)}</div>
                      <div className="language-list">{languages.map((language) => <div className="language-row" key={language.name}><span className="language-name"><i />{language.name}</span><strong>{language.percent}%</strong></div>)}</div>
                    </>
                  ) : <p className="empty-note">Language data is not available for this repository.</p>}
                </div>
                <div className="panel">
                  <div className="panel-heading"><div><div className="section-kicker">COMMUNITY</div><h3>Contributors</h3></div><Users size={18} className="panel-icon" /></div>
                  {data.contributors.length ? (
                    <div className="contributors-list">{data.contributors.map((person) => <a key={person.login} href={person.html_url} target="_blank" rel="noreferrer"><img src={person.avatar_url} alt="" /><span>{person.login}</span><small>{formatNumber(person.contributions)} commits</small><ExternalLink size={12} /></a>)}</div>
                  ) : <p className="empty-note">Contributor data is not available.</p>}
                </div>
                {data.repo.topics.length > 0 && <div className="panel"><div className="panel-heading"><div><div className="section-kicker">DISCOVERY</div><h3>Topics</h3></div><Globe2 size={18} className="panel-icon" /></div><div className="topics-list">{data.repo.topics.map((topic) => <span key={topic}>{topic}</span>)}</div></div>}
              </aside>
            </div>
            <p className="api-note"><ShieldCheck size={14} /> Data comes from GitHub's public API. Some sections may be unavailable for rate-limited or very large repositories.</p>
          </section>
        ) : (
          <section className="intro-section">
            <div className="intro-card">
              <div className="intro-visual">
                <div className="visual-grid" /><div className="visual-orbit orbit-one" /><div className="visual-orbit orbit-two" />
                <div className="visual-core"><Github size={34} /></div>
                <span className="float-chip chip-stars"><Star size={13} /> Stars</span>
                <span className="float-chip chip-code"><Code2 size={13} /> Code</span>
                <span className="float-chip chip-activity"><Activity size={13} /> Activity</span>
              </div>
              <div className="intro-copy">
                <div className="section-kicker">ONE SEARCH. MORE CONTEXT.</div>
                <h2>Less guessing.<br /><span>More understanding.</span></h2>
                <p>RepoInsight brings useful project signals into one calm, readable space—so you can spend less time clicking through tabs and more time building.</p>
                <div className="intro-points"><span><CheckCircle2 size={16} /> No sign-in required</span><span><CheckCircle2 size={16} /> Public repositories</span><span><CheckCircle2 size={16} /> Free and open source</span></div>
              </div>
            </div>
            <div className="feature-row" id="how-it-works">
              <div><span className="feature-icon"><Activity size={18} /></span><strong>Understand activity</strong><p>See repository momentum and recent changes.</p></div>
              <div><span className="feature-icon"><Code2 size={18} /></span><strong>Explore the stack</strong><p>Get a quick view of the languages used.</p></div>
              <div><span className="feature-icon"><BookOpen size={18} /></span><strong>Spot the basics</strong><p>Review documentation and discoverability signals.</p></div>
            </div>
          </section>
        )}
      </main>

      <footer className="footer">
        <a className="footer-brand" href="#"><span className="brand-mark small"><Layers3 size={14} /></span> RepoInsight</a>
        <span>Built for people who build in public.</span>
        <a href="https://github.com/marianscx8-hub/repo-insight" target="_blank" rel="noreferrer">Open source on GitHub <ExternalLink size={12} /></a>
      </footer>
    </div>
  );
}

export default App;
