Fresh replacement currently supports Claude Code, Codex, OpenCode, and Pi.

## Install

Requirements: Herdr 0.8.2 through 0.9.x, Python 3.9 or newer (standard library
only), macOS or Linux. Other Herdr lines require the explicit, unsupported
`daemon start --allow-version` override. Windows is not supported.

Boards, teams, nudges, and explicit `!!` delivery work across those supported
Herdr lines. Race-free `!name text` additionally requires the running server
to expose `agent.prompt_if_idle`; the console and `daemon status` show that
