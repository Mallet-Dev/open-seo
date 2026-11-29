# OpenSEO STATE

Updated: 2026-11-28 by the OpenSEO owner chat (successor session fd040db6 from STATE cb0abf20) (first built 2026-11-23 from the 19 Nov owner note, git and chat history). Repo: `/Users/firstlast/Documents/AI_Workspace/projects/open-seo` (`Mallet-Dev/open-seo`, public). Owner chat: OpenSEO owner (Claude, since 16 Nov 2026).

## Goal

Mallet Tile's fork of the OpenSEO research app, used for Mallet SEO work (rankings, Maps grid, Search Console, competitors). Done for now: the fork is published, CI is green, Mallet brand and navigation are applied, and an overview page with decision numbers is built.

## Taza's instructions (his words, dated)

- 2026-11-16, chat 55c06b14 (growth strategy chat): "You also have access to openseo that you can use freely in order to help you get us there. We should create workflows that allow you to go through a website and use openseo to improve and rank it highly and for AI search and increase sales by alot hopefully." Meaning: OpenSEO use for Mallet SEO is pre-authorised; cost rules in AGENTS.md still apply.
- 2026-11-16, relayed by the coordinator: "Lets also keep the openseo build moving from where i left off last as well"
- 2026-11-16, relayed by the coordinator: "Lets also do all your recommendations" (approved the migration recommendations: canonical checkout, retire empty worktrees, continue the design correction).
- Design correction (Mallet brand colours, more meaningful navigation and pages, competitor-informed UX): his exact words were not found. The Codex handover and the coordinator cite it second hand.
- 2026-11-27, in this chat: "Lets finish the openseo changes we were making before when I was working with codex."
- 2026-11-27, in this chat: "Okay then let us continue and plan and build this further to be the ultimate tool and a true competitor to the top tools out there and comprehensive and works best with and SEO's mind and truly helps making the best decisions and optimizing and tracking and understanding and insights and everything so we can allow both the human and the agents using it to have a full picture on visibility and seo and all tracking and everything and anything we can build or that is useful or that is possible with the dataforseo api then we should plan and propose and build it and ensure good answers and results. Design and experience need to be very exceptional as well"
- 2026-11-27, in this chat, answering the three roadmap picks (slice order, a $2 provider pilot at slice 2, publishing local `main` to the public `Mallet-Dev/open-seo` after each slice passes its tests): "Yes, all three"
- 2026-11-27, in this chat, on turning on a weekly Maps scan with a $5 monthly cap: "Keep manual". Maps scans stay manual; no scheduled provider spend.
- 2026-11-28, via coordinator: "lets also get openseo to finish building as well so we can replace our current one on mallet tile and start using it". Coordinator's reading: say what "replaces the current one" means in concrete terms; finish the remaining slices, name exactly what OpenSEO replaces on Mallet Tile and what moves over, write cutover and rollback steps with a monthly cost, put publish and cutover to Taza as picks, and give the Hub CRM owner (`local_8f9c3e0e-4731-48bb-a809-aff455a43d51`) OpenSEO data access when it asks.
- 2026-11-28, in chat fd040db6, answering the four cutover picks in order (move now and after each slice; Google app to Production; server login; Local Falcon compare then decide): "yes." / "yes, fill in its details and publish." / "yes, approve the prompt when I ask." / "yes."
- 2026-11-25, relayed by the coordinator: "Yes, apply all six" on the memory audit. Pick 4 was "each owner does its own" STATE.md: each owner keeps its own STATE.md in its repo.

- 2026-11-28, via the coordinator: "Done the Openseo signin. Openseo needs alot of polishing too. Maybe we should use fable to do some stuff because we have only a couple hours to reset and alot of our limit left so we can use it a little until then and get higher quality results where it matters for design and architecture and possiblities and everything else." Meaning: audit the whole UI and flows against the premium-output bar, score each area, fix the highest-value items, then slice 3. Fable for verdicts and design, Sonnet helpers for gathering. Check 28 Nov: Search Console reads work again (8 daily rows, 19 to 26 Nov); Analytics still returns `ga4_reconnect_required`, so Analytics needs its own reconnect.
- 2026-11-28, in this chat, on the two leftover 3102 preview servers: "Yes, stop them".

## Decisions

- 2026-11-28: Cutover before slices 3 to 9, then redeploy after each slice. Why: the live site is broken on Google data and misses slices 1 and 2. Build on the Mac and copy built output, because the 1,800 MB VPS container ran out of memory building on 5 Oct. Rollback: old image tag plus the pre-cutover database backup (migrations only go forward).
- 2026-11-28: Board row `openseo-publish` closed: its changes are on `origin/main`.

- 2026-11-16: `projects/open-seo` follows `Mallet-Dev/open-seo` branch `workbench`. The original project `every-app/open-seo` is remote `upstream`, push disabled. Why: the shipped product was not in the canonical checkout. Source: owner note.
- 2026-11-16: Buttons and links use `#1F6882`. Brand mark and charts use `#2B8CAE`. `#F47920` is a small accent only. Why: white on `#2B8CAE` is 3.9 to 1, under the 4.5 to 1 rule. Source: `output/claude-migration-20261116/projects/openseo-decisions.html`.
- 2026-11-16: Montserrat and Inter are bundled in the app, so users never call Google Fonts. A Cmd K or Ctrl K command palette is added. Why: the Mallet guide sets these fonts, bundling avoids a third-party request, and the palette finds tools by the job ("clicks", "map pack") instead of the internal name.
- 2026-11-16: The local database was 6 migrations behind. It was backed up, then migrated. Backup: `output/claude-migration-20261116/projects/openseo-local-state-backup-20261116`.
- 2026-11-19: Old local branches were renamed to `archive/...`, nothing deleted. Old `main` is `archive/main-local-20261023`. `workbench` was rebuilt so `start.sh`, `status.sh` and `stop.sh` are not committed (kept on disk, in `.git/info/exclude`). Why: `start.sh` runs `kill -9` on port 3001 (Hermes) and hardcodes a local path. Pre-split branch: `archive/workbench-with-local-scripts-20261119`.
- 2026-11-27: GitHub default branch is now `main`. Taza created it himself at `61df2f3b`, the commit that was already live on `workbench`, so nothing new was published. The coordinator confirmed the default branch. Local `main` tracks `origin/main` and is the working branch. `workbench` is kept (rename to `archive/workbench` if it goes stale, never delete). Why: repo cleanup item 4, Taza 27 Nov: "Repo cleanup: Yes, all of it". The Docker and sourcemap publish workflows only run on the upstream repos, so a push to `main` only starts CI.
- 2026-11-16: Live provider use, hosted deployment and production-readiness claims need their own approval. None given. The local preview runs with a dummy DataForSEO key. Why: no paid credits without a recorded yes. Source: owner note.
- 2026-11-25: STATE.md is committed in this repo. Why: Taza's memory-audit pick 4.
- 2026-11-27: Roadmap of 9 slices, free stored-data slices first (`output/openseo-roadmap-20261127/04-gap-map-and-roadmap.md`, decision page https://claude.ai/artifact/7hkdUW1AQ9ShJC8nCu4ZAA). Slice 1 was built before his picks because it is free, local and reversible (autonomy rule); slices 2 onward wait for his answer on order and spend.
- 2026-11-27: The "This week" brief ranks actions by priority, then estimated clicks at stake. Click estimates use a fixed position click-rate table and are labelled "est."; they size an opportunity, they are not a forecast. A missing or never-checked source shows as missing, never as zero. Urgent ("Act now") needs 100+ estimated clicks per 28 days, a critical audit issue, or a 35%+ click fall. Why: the first sample run marked 6 of 8 rows urgent, which hid the real priorities.
- 2026-11-27: The overview and Search Performance share one query key (`searchPerformanceReportQuery`), so the Search Console report loads once. This was the cause of the duplicate overview load.

## Open requests

- Finish OpenSEO and replace Mallet's current one (28 Nov) | status: cutover done 28 Nov 19:20 local. Live runs image `open-seo:mallet-0ebf9a54` (main at 0ebf9a54, prebuilt dist, built on the server with the app stopped, about 8 minutes offline); migrations 0044 to 0052 applied; health 200, public root and /mcp 401 without the password, tunnel MCP lists 47 tools incl. `get_project_brief`, brief reads live data; memory 634 MB of 1,800 MB; recovery timer active. Rank schedules do not run in Docker mode, so no scheduled spend. Backup and rollback: `/opt/open-seo/backups/20261128-precutover/` (data.tgz, compose.yaml, env, image.txt = `mallet-node-patched:open-seo-20261022`); release source `/opt/open-seo/releases/0ebf9a54/`. Google sign-in app (project `claude-ga4-mcp-467414`) set to In production 28 Nov with home page and privacy link (no terms page exists; field left blank); unverified, so Google shows an unverified-app screen at sign-in. Left: Taza reconnects Search Console and GA4 in OpenSEO settings (needs the site password), 48-hour watch, Local Falcon two-week comparison. Was: plan done, four picks (board row `openseo-cutover`, page https://claude.ai/artifact/9XPZZBm3vWwV85kP1Ln8NE, plan `AI_Workspace/output/openseo-finish-20261128/FINISH-PLAN.md`). "The current one" is the hosted OpenSEO at https://seo.mallettile.ca (Hostinger VPS, image `open-seo:mallet-search-history-7e96430`, 7 Oct, v0.1.6): 22 commits and migrations 0044 to 0052 behind `main`. On 28 Nov its Search Console (`api_error`) and GA4 (`ga4_reconnect_required`) links were expired (Google app in Testing, 7-day grants). Side tools: Local Falcon weekly campaign, `city_rank_watch.py` (ends 3 Dec), no SEMrush plan found | asked 2026-11-28

- Full SEO platform plan and build (board row `openseo-ultimate`) | status: picks answered 27 Nov (yes to all three); slice 1 done and published; slice 2 (Maps grid v2) done and published 27 Nov (commit 869c7c5c), proof `output/openseo-roadmap-20261127/slice2/`; slice 3 next | asked 2026-11-27
- Overview decision layer: top-line clicks, impressions, rank and map numbers with drill-down | status: done locally as slice 1, the "This week" brief on the overview plus the `get_project_brief` MCP tool. Proof: `output/openseo-roadmap-20261127/slice1/`. Verified with sample data in a test browser only; real data needs a live rank check, audit and working Search Console | asked 2026-11-16
- Competitor-informed Maps grid review using Local Falcon evidence | status: done as slice 2. Real pilot on 27 Nov, two 5x5 scans for "tile installer" around the Burlington shop, US$0.03 of the $2 cap: Mallet top-3 share 60%, average rank where found 1.8, found at 15 of 25 points; Vule Tile is closest at 13 top-3 points | asked 2026-11-16
- Factory's reported duplicate overview load | status: fixed locally (shared query key); the overview now makes one Search Console report request | reported 2026-11-16
- Retire 15 local branches with unpushed commits (the coordinator's loose-ends scan, 20 Nov) | status: done. All 15 were already in `workbench` by content and are renamed `archive/...`; `loose_ends.py --no-prs --repo-roots projects/open-seo` lists no open-seo branches | 2026-11-20

## Waiting on Taza

- Tailscale Serve is disabled on his tailnet. Enable it in the admin console (DNS and HTTPS settings) for a secure preview link. Until then the preview used the Tailscale IP on port 3102.

## In flight

- Correction 2026-11-28: two vite dev servers from the slice 2 pilot still listen on port 3102 (PIDs 87112 on Tailscale IP 100.89.234.90, 87297 on 127.0.0.1). The earlier note that 3102 was stopped was wrong. Stopped 28 Nov on Taza's word ("Yes, stop them"); port 3102 is free. OpenSEO is not running locally, `open-seo.pid` is stale, and port 3001 belongs to hermes-workspace. Check: `lsof -i :3001` and `launchctl list | grep openseo`.
- The `openseo` MCP is connected in Claude sessions. Other chats used it on 22 Nov for a read-only Maps audit of the Mallet profile. Nothing was changed on the profile.

## Branch

`main` (tracks `origin/main`, the GitHub default) | slices 1 and 2 are on `origin/main` | no PR | checked 2026-11-28. Local `workbench` is kept at the earlier commit and is not used for new work.

## Next

0. DONE 28 Nov: finish plan for the 28 Nov request: remaining slices, what OpenSEO replaces on Mallet Tile (current tools and workflows, what moves over), cutover and rollback steps, cost a month in credits and US$. Put publish and cutover to Taza as picks (board rows `openseo-ultimate`, `openseo-publish`).
   0a. DONE 28 Nov except Google reconnect (Taza) and the 48-hour watch (check 30 Nov: health, memory, timer). Was: run the cutover steps in FINISH-PLAN.md (backup, Mac build, trial on port 3002 with the memory cap, switch, Google reconnect, proof, 48-hour watch).
1. DONE 28 Nov locally: slice 3. Change log card on the overview (table `project_change_notes`, migrations d1 0053 and pg 0031), orange note lines on the keyword trend chart, MCP tools `get_what_changed` (movements from the brief plus notes) and `add_change_note`. Checked: tsc, knip, oxlint, Prettier, vitest 1,358 passed; note added and listed in a test browser on desktop and phone; `get_what_changed` called on local MCP. Not checked: note lines on a chart with real rank history (local data has no finished rank check). Not built: email or push alerts; the Search Console chart has no note lines yet.
   1a. DONE 28 Nov locally: polish pass (Taza, 28 Nov). One page frame and title size on all pages; styled selects, checkboxes and disclosure arrows on Maps, Reviews and Performance; Analytics card shows "Reconnect needed" when the grant is dead; phone fixes (Brand Lookup overflow, squashed search boxes, double arrow on scope picker); wording ("1 click", "Performance", dates in en-CA, "Mississauga" once). Evidence: `AI_Workspace/output/openseo-polish-20261128/` (before, after, after2). Still open from the audit: project domain prefill on Site Audit, Backlinks and Domain Overview; nav says "GSC Insights" while the page says "Search Performance"; Chat tab shows env-var setup text; small 11 to 12 px type; almost no motion; "Daily" schedule label although schedules do not run in Docker.
2. Then slices 4 to 9 in the order in `output/openseo-roadmap-20261127/04-gap-map-and-roadmap.md`.
3. Small follow-ups seen in slice 2: the Maps page breaks over plain HTTP on the Tailscale IP (`crypto.randomUUID` needs a secure origin; logged in `.agents/PAPERCUTS.md`); the business picker lists 100+ names with duplicates; add ATRP and top-3 share to the `get_local_rank_grid` MCP summary.
4. After any change: CI check (Prettier, knip, both type checks, oxlint, skills sync), vitest (1,352 passed on 27 Nov) and the rendered UI in light, dark, phone and keyboard. Publish after each slice passes (pick 3, 27 Nov).

## Sources and conflicts

- The 16 Nov note says `projects/open-seo` tracks `workbench`. The 19 Nov note and git agree and are newer.
- The 16 Nov note says the Codex worktrees were removed. The 19 Nov note says branches were renamed to `archive/...`. The newer note wins.
- Notes: `output/claude-migration-20261116/projects/openseo.md`, `openseo-decisions.html`.
