# Overstrung

Before each task, including in an existing chat, one agent runs `node tools/refresh-kits.mjs` from the project root. Each kit checks for updates at most once per 24 hours after success. Use the same revision throughout the task. Report refresh failures, keep trusted cached copies when offline and continue independent work. Read `kits/agent-kit/START.md` for coordination. For design reviews read `docs/design.md` and `kits/design-kit/START.md`. Project instructions take precedence. Stop at review findings unless fixes were requested.
