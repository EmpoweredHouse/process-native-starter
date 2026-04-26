# Foundation Milestone Prompt

Use this as input when running `gsd-sdk init` or `/gsd:new-project`:

---

This is a Process Native project for __CLIENT_NAME__, building __PRODUCT_NAME__.

The foundation milestone should deliver a production-ready technical baseline with the
Process Native engineering harness. Success means: Phoenix umbrella boots with React
frontend via LiveReact, all quality gates pass (Credo, ESLint, Sobelow, Dialyzer,
90%+ test coverage), and the engineering harness validates clean.

Suggested foundation phases (GSD may adjust based on discovery):
1. Validate Phoenix/Postgres Baseline — verify generated umbrella compiles, boots, connects to Postgres, passes all upstream tests, CI green
2. Standardize on Bun — switch frontend/tooling commands from npm to Bun, verify all scripts work, update CI
3. Integrate Vite — replace esbuild with Vite for frontend builds, configure dev server proxy, HMR working
4. Integrate LiveReact Bridge — add LiveReact dependency, configure LiveView-to-React rendering, prove with hello-world component
5. React + Tailwind + ShadCN Baseline — install React 19, Tailwind CSS v4, ShadCN component library, configure build pipeline
6. Public Landing Page — build landing page with project identity, deploy to Fly.io

Tech stack constraints: Elixir + Phoenix + LiveReact + React 19 + Tailwind CSS v4 + ShadCN + PostgreSQL
Deployment: Fly.io
Default locale: __DEFAULT_LOCALE__
