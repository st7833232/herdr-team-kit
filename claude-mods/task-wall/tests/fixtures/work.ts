// trimmed from `herdr-synapse work list --team webhtv-dev --json`, 2026-10-12 (only the fields the wall reads)
export default {
  "team": "webhtv-dev",
  "work": [
    {
      "id": "W-37",
      "title": "GULU-STAGE1：js.host 1.4 九個原語實作（無 adapter）",
      "status": "in_progress",
      "owner": "webhtv-dev-claude-dev",
      "ready": false,
      "waiting_on": [],
      "updated_at": "2026-10-12T05:55:37.759Z",
      "attempt": {
        "claimed_at": "2026-10-12T05:55:37.759Z"
      }
    },
    {
      "id": "W-39",
      "title": "POSTER-IMPL：受 Referer 保護海報的最小請求適配",
      "status": "assigned",
      "owner": "webhtv-dev-claude-dev",
      "ready": true,
      "waiting_on": [],
      "updated_at": "2026-10-12T05:44:11.354Z",
      "attempt": null
    },
    {
      "id": "W-40",
      "title": "FOLDER-IMPL：既有 category 路徑的最小資料夾導覽",
      "status": "assigned",
      "owner": "webhtv-dev-claude-dev",
      "ready": false,
      "waiting_on": [
        "W-37"
      ],
      "updated_at": "2026-10-12T02:42:00.499Z",
      "attempt": null
    },
    {
      "id": "W-41",
      "title": "IKANBOT-IMPL：Ikanbot adapter 實作",
      "status": "assigned",
      "owner": "webhtv-dev-claude-dev",
      "ready": false,
      "waiting_on": [
        "W-39",
        "W-40"
      ],
      "updated_at": "2026-10-12T02:42:01.191Z",
      "attempt": null
    },
    {
      "id": "W-42",
      "title": "DJUU-IMPL：Djuu 音樂來源 adapter 實作",
      "status": "assigned",
      "owner": "webhtv-dev-claude-dev",
      "ready": false,
      "waiting_on": [
        "W-39",
        "W-40"
      ],
      "updated_at": "2026-10-12T02:42:01.418Z",
      "attempt": null
    },
    {
      "id": "W-43",
      "title": "DUBOKU-IMPL：Duboku adapter 實作",
      "status": "assigned",
      "owner": "webhtv-dev-claude-dev",
      "ready": false,
      "waiting_on": [
        "W-37"
      ],
      "updated_at": "2026-10-12T02:42:01.649Z",
      "attempt": null
    },
    {
      "id": "W-44",
      "title": "GULU-STAGE2：Gulu.js adapter（依賴 Stage 1 原語）",
      "status": "assigned",
      "owner": "webhtv-dev-claude-dev",
      "ready": false,
      "waiting_on": [
        "W-37"
      ],
      "updated_at": "2026-10-12T03:29:46.629Z",
      "attempt": null
    },
    {
      "id": "W-48",
      "title": "QIST-GATE-BEILEHU：BeiLeHu 唯讀資料閘門",
      "status": "in_progress",
      "owner": "webhtv-dev-claude-dev",
      "ready": false,
      "waiting_on": [],
      "updated_at": "2026-10-12T05:58:46.251Z",
      "attempt": {
        "claimed_at": "2026-10-12T05:58:46.251Z"
      }
    },
    {
      "id": "W-49",
      "title": "QIST-GATE-SPORTSKAFEI：SportsKafei 唯讀資料閘門（順位 2）",
      "status": "assigned",
      "owner": "webhtv-dev-claude-dev",
      "ready": true,
      "waiting_on": [],
      "updated_at": "2026-10-12T05:52:08.411Z",
      "attempt": null
    },
    {
      "id": "W-50",
      "title": "QIST-GATE-APPLY：AppLY 唯讀資料閘門（順位 3）",
      "status": "assigned",
      "owner": "webhtv-dev-claude-dev",
      "ready": true,
      "waiting_on": [],
      "updated_at": "2026-10-12T05:52:08.625Z",
      "attempt": null
    },
    {
      "id": "W-51",
      "title": "QIST-GATE-SHORTXINGYA：ShortXingya 唯讀資料閘門（順位 4）",
      "status": "assigned",
      "owner": "webhtv-dev-claude-dev",
      "ready": true,
      "waiting_on": [],
      "updated_at": "2026-10-12T05:52:08.842Z",
      "attempt": null
    },
    {
      "id": "W-52",
      "title": "QIST-GATE-WEB1905：Web1905 唯讀資料閘門（順位 5）",
      "status": "assigned",
      "owner": "webhtv-dev-claude-dev",
      "ready": true,
      "waiting_on": [],
      "updated_at": "2026-10-12T05:52:09.054Z",
      "attempt": null
    },
    {
      "id": "W-53",
      "title": "QIST-GATE-SPORTSFEIQIU：SportsFeiqiu 唯讀資料閘門（順位 6）",
      "status": "assigned",
      "owner": "webhtv-dev-claude-dev",
      "ready": true,
      "waiting_on": [],
      "updated_at": "2026-10-12T05:52:09.291Z",
      "attempt": null
    },
    {
      "id": "W-54",
      "title": "QIST-GATE-TINGBOKAN：TingBokan 唯讀資料閘門（順位 7）",
      "status": "assigned",
      "owner": "webhtv-dev-claude-dev",
      "ready": true,
      "waiting_on": [],
      "updated_at": "2026-10-12T05:52:09.522Z",
      "attempt": null
    },
    {
      "id": "W-55",
      "title": "QIST-GATE-QINGTINGFM：QingtingFM 唯讀資料閘門（順位 8）",
      "status": "assigned",
      "owner": "webhtv-dev-claude-dev",
      "ready": true,
      "waiting_on": [],
      "updated_at": "2026-10-12T05:52:09.739Z",
      "attempt": null
    }
  ]
}
