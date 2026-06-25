---
name: playwright-noble-image
description: Docker base image must be playwright noble (py3.12); jammy's 3.10 breaks deepagents
type: gotcha
updated: 2026-06-24
---

The image derives from `mcr.microsoft.com/playwright/python:v1.60.0-noble`. Two
constraints: (1) the image tag must match the pinned `playwright` version, and
(2) the distro must be **noble** (Python 3.12) — the older **jammy** ships Python
3.10, which `deepagents` (≥3.11) rejects. Bumping playwright = bump the image tag too.

Related: [[ephemeral-fs]]
