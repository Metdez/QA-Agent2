# PRD: QA Agent — Persistent Memory, Hybrid Testing & User Accounts
We have accses to railway via CLI and superbase via the API's in. the ENV for storage. We could also use https://github.com/surrealdb/surrealdb. This is our tech stack with railway and superbase

##SurrealDB is a multi-model database built in Rust designed to unify multiple data models into a single engine. SurrealDB combines document, graph, relational, time-series, geospatial and key-value data types with powerful search and retrieval functionalities (full-text, vector, hybrid) and real-time and event-driven capabilities, enabling developers to build powerful applications faster and more efficiently. SurrealDB can also be used as a backend-as-a-service given its support for end user authentication. Given that it’s a single Rust binary, SurrealDB can run embedded (in‐app), in the browser (via WebAssembly), in the edge, self-hosted as single backend node, or in a distributed cluster in the cloud.

SurrealDB is used for data-intensive systems such as applications requiring multiple data types, data layer for AI agents, knowledge graphs, real-time apps (e.g. recommendation engines, fraud detection systems) and embedded/edge systems. With SurrealDB, you can simplify your database and API infrastructure, reduce development time, and build secure, performant apps quickly and cost-effectively.##

**Version:** 0.1 Draft  
**Status:** In Review  
**Owner:** Product  
USE THE FRONT END AGENT when thinking bout front end.
---

## Overview

This document covers three feature areas being added to the QA Agent:

1. **User Accounts** — login, signup, and persistent storage per user
2. **Domain-Aware Memory** — the agent remembers what it has tested, per domain, and stores the resulting Playwright scripts
3. **Hybrid Test Execution** — a smarter blend of coded (fast, deterministic) Playwright tests and agentic (exploratory, discovery-based) tests

The core idea: the agent stops re-discovering things it already knows. Once it learns a feature exists and tests it, it writes a coded script for that feature. Future runs use the script — not the agent — unless something new is detected.

---

## Problem

Right now the agent has no memory between sessions. Every run starts from scratch. It re-explores features it has already tested, re-generates tests it has already written, and doesn't distinguish between a known feature and a new one. This is slow, expensive, and doesn't compound value over time.

---

## Goals

- Users can log in and have their runs, domains, reports, and scripts saved to their account
- The agent builds a persistent memory of every domain it has tested, every feature it has found, and every script it has written
- Future runs for known features skip the agent and run the stored Playwright script directly — much faster
- New or changed features are detected and handed to the agent for exploration and script generation
- Developers can also manually add or edit coded tests outside of the agent flow

---

---

## Feature 1: User Accounts

### What It Is

Standard email/password authentication. Users sign up, log in, and all of their data — domains, runs, reports, scripts — is scoped to their account.

### Flows

**Sign Up**

```
User lands on /signup
→ Enters email + password
→ Account created
→ Redirected to dashboard (empty state)
```

**Log In**

```
User lands on /login
→ Enters email + password
→ Authenticated
→ Redirected to their dashboard
```

**Forgot Password**

```
User clicks "Forgot password"
→ Enters email
→ Receives reset link
→ Sets new password
→ Redirected to login
```

### What Gets Stored Per User

- Domains they have tested
- All runs per domain (timestamps, status, pass/fail counts)
- All feature records per domain
- All generated Playwright scripts
- Reports and logs per run

---

---

## Feature 2: Domain-Aware Memory

### What It Is

Every time the agent tests a URL, it detects and stores the domain. All subsequent data — features, runs, scripts, reports — is organized under that domain. Users can see a history per domain and the agent can reference what it already knows before starting a new run.

### Domain Dashboard (UI)

The main dashboard shows a list of domains the user has run tests on. Selecting a domain expands to show:

```
myapp.com
├── Runs
│   ├── Run #14 — June 24, 2025 — 12 passed / 2 failed
│   ├── Run #13 — June 20, 2025 — 14 passed / 0 failed
│   └── ...
├── Known Features
│   ├── Login flow ✓ (script on file)
│   ├── Signup flow ✓ (script on file)
│   ├── Project creation ✓ (script on file)
│   └── ...
└── Playwright Scripts
    ├── login.spec.ts
    ├── signup.spec.ts
    └── project-creation.spec.ts
```

### Feature Memory

When a run completes, each feature tested is logged to the domain's feature registry:

| Feature | First Tested | Last Run | Script | Status |
|---|---|---|---|---|
| Login flow | June 1 | June 24 | login.spec.ts | ✓ Passing |
| Signup flow | June 1 | June 24 | signup.spec.ts | ✓ Passing |
| Project chat | June 10 | June 24 | project-chat.spec.ts | ✗ Failing |
| Export PDF | June 24 | June 24 | — | New, script pending |

### Detection Logic: New vs. Known Feature

Before each run, the agent compares what it's about to test against the domain's feature registry:

```
For each feature in scope:

  Is this feature in the registry?
  
  YES → Does a Playwright script exist?
        YES → Run the coded script (fast path)
        NO  → Send to agent to explore + write script
  
  NO  → This is a new feature
        → Send to agent to explore + write script
        → Add to registry when done
```

This means the agent only does agentic work on things it hasn't seen before. Everything else runs as fast coded tests.

---

---

## Feature 3: Hybrid Test Execution

### What It Is

This is the core of the developer's suggestion: don't use the agent for everything. Some tests — especially auth flows, navigation, and well-understood UI interactions — are better as coded Playwright tests. They run faster, are more stable, and don't need an agent to reason about them.

The agent's job is discovery and script generation. Once it has written a script, that script runs on its own.

### Two Test Modes

**Coded Test (Fast Path)**

Used when a script already exists for the feature.

- Playwright runs the `.spec.ts` file directly
- No agent involved
- Results logged to the run report
- Much faster, fully deterministic

Typical candidates: login, signup, logout, navigation, known form submissions, project creation, project chat

**Agentic Test (Discovery Path)**

Used when a feature is new or no script exists yet.

- Agent explores the feature, clicks around, understands what it does
- Agent writes a Playwright `.spec.ts` for that feature
- Script is stored in the domain's script library
- Feature is added to the registry
- Next run uses the coded path

Typical candidates: new features, recently changed flows, anything not yet in the registry

### Execution Flow Per Run

```
User triggers a run on a domain
        │
        ▼
Agent checks feature registry for this domain
        │
        ├─── Known features with scripts ──→ Run as coded Playwright tests (parallel)
        │
        └─── New / unknown features ──→ Agent explores each one
                                              │
                                              ▼
                                        Agent writes Playwright script
                                              │
                                              ▼
                                        Script saved to library
                                        Feature added to registry
                                              │
                                              ▼
                                        Script runs for this run too
        │
        ▼
All results collected → Run report generated → Stored under domain
```

### Script Storage

All generated scripts are stored per domain and per user. They are:

- Named by feature (e.g., `login.spec.ts`, `project-chat.spec.ts`)
- Viewable and editable in the UI
- Runnable on demand outside of a full agent run
- Exportable (developers can pull them into their own CI/CD pipelines)

---

---

## Data Model (High Level)

```
User
├── id, email, password_hash, created_at

Domain
├── id, user_id, domain_url, first_seen, last_run

Feature
├── id, domain_id, name, description
├── first_tested_at, last_run_at
├── script_id (nullable — null if not yet written)
├── status (passing | failing | new | pending_script)

PlaywrightScript
├── id, domain_id, feature_id
├── filename, script_content
├── created_at, last_updated_at

Run
├── id, domain_id, triggered_at, triggered_by (user_id)
├── status (running | complete | failed)
├── features_tested[], passed_count, failed_count

RunLog
├── id, run_id, feature_id
├── test_mode (coded | agentic)
├── result (pass | fail), error_message, screenshot_url
```

---

---

## Out of Scope (For Now)

- OAuth / social login
- Team accounts / multi-user workspaces
- CI/CD integration (export only, not direct pipeline trigger)
- Automatic re-testing when code changes are pushed
- Visual diffing / screenshot comparison

---

----------
##My orginal thoughts a. transcript of dev##

Okay I have this idea for a feature, attached is some feedback I got from a developer. So the feature I want to add is his idea plus this like I want to add user logins and sign up flows with email and password and stored user data and runs, I want toa dd a feature where the AI detects the domain and somewhere in the UI is each domain they had runs on sorted by the domain and the runs and the reports and all that logs stuff but once it tests a feature on a domain it remembers and it writes a playwright script that automatically test that feature again so it sondt need to do that and there memory somewhere of all the features for the applications its testing so it knows what features it has done before and what the features of the product is. And somewhere is storage of all the playwright scripts it has to automatiy test those features ready to go so it doesn't have to click around. It needs to be smart enough to detect if a feature is something they have tested beforehand or is something new that they need to do and create a feature for overall I want the agent to have constant memory on all of this stuff and 
—---

Can you combine this with, like, some, um, more manual test protocols? Because the authentication and the, uh, testing of some features, like those who are going to the, the, the project chats and stuff like that. This could be done without an agent. By just coded tests, not agent-based tests. So can you, like, combine flows like that? What do you...? That would be a playwright. If you looked that player as it primarily, was not... Is this using player? Yeah Okay, cool. Yeah, this is you can play, right? Player at 1st was a thing where you basically coated the test for self, so you, you, uh, wrote some code to click on that bottom, write this thing, and not be able to. Okay. And then the expected results. Yeah. And I'm curious if you, we could combine some things that are like coded or some things that are in agentic. Okay. much, much faster. And then, uh, but still keeping us, giving us the questions. Uh, features and that's a point.
