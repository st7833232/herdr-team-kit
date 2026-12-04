// trimmed from `herdr-synapse who --team webhtv-dev --json`, 2026-10-12 (only the fields the wall reads)
export default {
  "team": "webhtv-dev",
  "source": "who.json",
  "daemon": {
    "alive": true
  },
  "members": [
    {
      "name": "human",
      "role": "operator",
      "kind": "human",
      "status": "active",
      "agent_status": null,
      "last_headline": "Seen by the operator.",
      "muted_until": null,
      "pending_nudges": 0,
      "manager": false,
      "last_seen_at": null,
      "context": null
    },
    {
      "name": "webhtv-dev-claude-dev",
      "role": "claude-dev",
      "kind": "claude",
      "status": "active",
      "agent_status": "working",
      "last_headline": "W-48: QIST-GATE-BEILEHU…",
      "muted_until": null,
      "pending_nudges": 0,
      "manager": false,
      "last_seen_at": "2026-10-12T05:56:13.943Z",
      "context": {
        "percent": 32.4
      }
    },
    {
      "name": "webhtv-dev-claude-manager",
      "role": "codex-manager",
      "kind": "claude",
      "status": "active",
      "agent_status": "idle",
      "last_headline": "等 W-37 重審→push；W-48…",
      "muted_until": null,
      "pending_nudges": 1,
      "manager": true,
      "last_seen_at": "2026-10-12T05:59:33.807Z",
      "context": {
        "percent": 13.5
      }
    },
    {
      "name": "webhtv-dev-codex-reviewer",
      "role": "codex-reviewer",
      "kind": "codex",
      "status": "left",
      "agent_status": null,
      "last_headline": null,
      "muted_until": null,
      "pending_nudges": 0,
      "manager": false,
      "last_seen_at": "2026-10-08T09:51:13.532Z",
      "context": null
    },
    {
      "name": "webhtv-dev-codex-reviewer-2",
      "role": "codex-reviewer",
      "kind": "claude",
      "status": "active",
      "agent_status": "idle",
      "last_headline": "等 W-37 補測試重交；其…",
      "muted_until": null,
      "pending_nudges": 0,
      "manager": false,
      "last_seen_at": "2026-10-12T05:59:19.823Z",
      "context": {
        "percent": 30.2
      }
    }
  ]
}
