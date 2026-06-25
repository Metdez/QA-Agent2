---
name: login-deterministic
description: Login is deterministic Python, not LLM-driven; creds/OTP never sent to the model
type: decision
updated: 2026-06-24
---

Login is a **deterministic Python state machine** (`browser/auth_flow.complete_login`),
not LLM-driven: submit credentials → check for 2FA → if yes, open a throwaway webmail
tab, read the code, enter it, confirm advance. Credentials and OTP codes are **never**
sent to the model; `secrets.redact()` strips password, username, and mailbox password
from every status string, log, and trace. Don't route auth through the agent loop.

Related: [[public-url-open]]
