# NOGGIN Alpha — Origin check and buzzer sweep (5 December 2026)

Two small fixes carried back from the SMART ALEC review, which shares this server gateway.

- **Cross-site connections:** Socket.IO now accepts connections only from NOGGIN's own pages (or `NOGGIN_PUBLIC_URL`). Before, any website could open game connections from its visitors' browsers and spread abuse across their addresses. Phones on home Wi-Fi load the page from the same host, so they are unaffected; clients that send no Origin still connect.
- **Buzzer settle sweep:** the early sweep that closes a Buzzer window ran over every room but only pushed the buzzing room's update, so changes in other rooms (a room closing, a VIP handover) were lost until something else changed. It now pushes every room it changed.
- Tests: 2 new tests in `tests/abuse-limits.test.js` (both fail on the previous code). Full suite: 467 pass.

# NOGGIN Alpha — Abuse limits (5 December 2026)

Security review of the online server. Every high finding was reproduced before fixing; normal play is unchanged.

- **High — forged address header:** behind Render, the server read the *left-most* `X-Forwarded-For` entry, which the visitor controls. One script made 499 rooms in 4 s and filled the server for an hour. It now reads the right-most entry (the one Render adds), matching Express.
- **High — room-code scanning:** `room:resume` answered "no such room" and "wrong token" differently with no limit, so every code could be checked in about 19 s, letting a stranger join a fresh room first and become VIP. A missing room now gets the same answer as a wrong token, and resumes are limited to 60 a minute per address.
- **High — event spam:** one phone sending thousands of events pushed memory from 62 MB to 655 MB (past Render's 512 MB). Each connection now gets 20 events a second (bursts of 40); persistent spammers are disconnected. Buzzer inputs schedule one settle timer per room instead of one per input.
- **Medium — floods:** at most 20 connections and 3 open rooms per internet address. Rooms nobody joined are freed 10 minutes after their TV leaves (rooms with players keep the 1-hour grace).
- **Low:** names with hidden or direction-control characters are refused (emoji still work); one room's error can no longer stop every other room's clock; unexpected errors are logged instead of crashing the server.
- Home and loopback addresses (127.x, 10.x, 192.168.x, 172.16–31.x, IPv6 local) are exempt from the per-address limits, so home Wi-Fi play and the Windows launcher are unaffected.
- CI runners pinned to `ubuntu-24.04`.
- Tests: new `tests/abuse-limits.test.js` (8 tests, 6 fail on the previous code). Full suite: 465 pass.

# NOGGIN Alpha — Playtest fixes (18 November 2026)

Playtest feedback: too frantic, no time to read the rules, and the phone keyboard covered the screen.

- **Ready Check:** every round game and showdown keeps its rules card up until each online contestant taps GOT IT on their phone, then runs a 3-second get-set. The TV shows who is ready. The TV (START NOW) or the VIP can start early; offline phones are skipped; a 45-second safety cap starts the game anyway. No clock ticks while people read. New `readyCheck` lobby setting (on by default). Server: `server/ready-gate.js`.
- **Calmer pace:** new rooms default to Relaxed timers (lobby labels now "Relaxed (recommended)" / "Fast"). Relaxed answer reveal lengthened from 4 s to 5.5 s.
- **No keyboard over the screen:** numbers and codes (Close Call, Count Flash, Relay Sums, Tug of Wits, Noggin-Off, Bomb Squad code) use a large on-screen number pad. Unscramble uses tap-to-place letter tiles. Free-text answers switch the phone into a typing mode that hides everything except the question and answer box.
- Tests: new `tests/ready-check.test.js` (6 tests); legacy timing tests pin `readyCheck:false` and Fast timers. New browser check `tools/playtest-fixes-smoke.py` (20/20). Full suite: 442 pass; the 6 failures are pre-existing content-review tests.

# NOGGIN Alpha v3.5.0-alpha.1 — 250 content expansion (29 October 2026)

- Integrated 250 owner-verified new items directly on the canonical GitHub main branch, preserving existing content and gameplay: 80 Buzzer Battle, 35 Close Call, 40 Higher or Lower, 25 Unscramble, 30 Sketch & Sabotage, 30 Noise Annoys, 10 Bid to Win.
- Libraries now contain 2,876 items in total; exact duplicate IDs and normalised primary prompts checked before the upload.
- Updated count-sensitive regression tests and release version. Real-device E2E and current CI outcomes are separate post-deployment checks.

# NOGGIN ALPHA — v3.5.0-alpha.0 (27 October 2026)

- **Single baseline:** Consolidated the existing v3.5.0 code into NOGGIN Alpha on GitHub `main`; the published package version now marks its pre-release status.
- All nine v3.5.0 gameplay development batches, tutorial, audio, assets and acceptance tests remain intact; existing historical development and backup branches are preserved rather than deleted.
- **Owner sign-off received (27 October 2026):** Multiplayer acceptance testing, editorial fact-checking and commercial audio/artwork licensing clearance all confirmed complete by the game owner. This is an owner-attested release approval; supporting evidence has not been independently inspected in this update.

# NOGGIN v3.5.0 — Game-night ready (26 October 2026)

**27 October 2026 — Batch 9 repository finalisation:** Verified mode-specific rules, current guide generation and 3.5.0 release metadata; added an explicit licence-release warning to README and `tests/batch9-release-readiness.test.js` to the automated acceptance suite. This is a release verification update, not a gameplay mechanics change.

Fairness, reliability and content fixes from the v3.5.0 review brief, delivered in nine batches. Every new fact and question is flagged `needs-owner-check` until checked against its source (see `docs/editorial/`).

## Batch 1 — Game-night blockers
- **D2** Speed and Brain games now show their how-to card, voice line and reel sound; answers are refused until the card ends (a comment had swallowed the code).
- **D1** Refreshing a phone (or a second resume on one connection) no longer deletes the seat; temporary failures retry instead of clearing the session.
- **Q2** FLASHER and INSECT removed; other words with rude UK second meanings replaced; scrambled letters can never spell a rude word.
- **G5** The host no longer loses a Spark when everyone ties a Speed/Brain game.
- **G4** Relay Sums: both teams get the same number of sums; first team to finish wins, otherwise the bigger share.
- **D9** Every request gets the right view back; only the TV receives TV-only cues.

## Batch 2 — Connections and interruptions
- **D4** Lobby seats are held for 10 minutes; ready-but-asleep phones no longer block START; phones request a screen wake lock.
- **D3** The TV explains a server restart with a banner and the new room code; phones say "scan the new QR code"; the TV pings `/health` every 4 minutes; new `GAME-NIGHT-CHECKLIST.md`.
- **D5** Only Sketch & Sabotage, Noise Annoys, Mind Meld and Bomb Squad wait for an offline host; after 30 s hosting passes to the next player and the game restarts.
- **D13** Blocked browser storage (private browsing) never stops joining or sound.

## Batch 3 — Phone input reliability
- **D6** Phone controls are patched in place instead of rebuilt, so taps are never lost; the avatar picker rebuilds only when needed.
- **D12** VIP dropdowns no longer snap shut on every update.
- **D15** Every phone tap target is at least 48 × 48 px; Odd Spot level 5 uses size, not a faint shade.
- **D16** The phone remembers your last name and character.
- **D11** The countdown sound plays once, and not on rounds shorter than 5 s.

## Batch 4 — Brain content and tie-breaks
- **Q1** 100 estimation Close Call questions and 152 Higher-or-Lower facts in comparable groups (old arithmetic kept as a fallback only); Close Call ties go to the earlier answer; the Noggin-Off never uses sums and allows one replay, then the earliest answer wins.
- **Q8** Reveals last 2.8 s (4 s relaxed) with a sting, including the final round; Close Call lists every guess, closest first.

## Batch 5 — Bid to Win fairness
- **G3** The rival bids first.
- **D10** Only the TV or a player outside the duel can judge an answer (never a duellist, not even the VIP); first decision wins.
- **Q7** Unlimited reviews; trivial, silly and vague categories removed (120 → 66); open categories accept 40+ answers with aliases; new checkable categories added.

## Batch 6 — Answer matching
- **Q3** Unscramble accepts real-word anagrams (OCEANS/CANOES…) and every word has a specific category clue.
- **Q4** Sketch accepts fair alternative names; Noise wins only on key nouns; a private "Close!" hint for near misses; duplicate Sketch prompts replaced.
- **Q5** Numbers typed as digits or words match ("5" = "five").
- **Q6** Every general Buzzer question is tagged easy/medium/hard (≈40/40/20); 128 new medium/hard questions; duels climb in difficulty; answers reshuffled every time; duplicates and extra planet questions removed.

## Batch 7 — Fair speed and accessibility
- **D7** Quick Draw and Buzzer Battle reward the fastest reaction measured on each phone, not the phone nearest the router (150 ms buzz window).
- **D8** New Colour-blind safe setting: Colour Clash becomes Shape Clash.

## Batch 8 — Board decisions and engagement
- **G1** Everyone Rolls: the lander picks their Showdown rival; the caller picks 1 of 2 games (8 s each).
- **G2** Spotlight Picks work in Classic (+1 Spark outside the top two); Buzzer Battle is first to 3, at most 5 questions.
- **G6** Mind Meld: everyone plays in pairs at once.
- **G7** Steal the Call replaces Swap Seats.
- **G8** A live CALL badge and "steals the call" line as tokens land.
- **G11** First-time explainers for special spaces.
- **G12** A standings sting before Last Orders.
- **Q9** Phones show the gap to the leader in the final three rounds.

## New — HEADSTART, the TV tutorial
- **HEADSTART** ("the NOGGIN crash course"): a 19-slide, self-running tutorial played on the TV, with live mini-board animations (rolling, calling and stealing the call), every game's rules card, scoring, Showdowns, special spaces, Last Orders and house tips. Optional read-aloud narration, keyboard/remote controls (◀ ▶, Space, Esc), and a **START A ROOM** finale. Opened from a new button on the front page or from the How to Play box. Every number and game name it quotes is checked against the server by `tests/tutorial.test.js`.

## Batch 9 — Rules, docs and tidy-up
- **G9** How-to cards use Classic wording for Memory Lane and Count Flash.
- **G10** `HOW-TO-PLAY.pdf` scoring updated (team games, Bomb Squad, Sketch saboteur, Steal the Call, Spotlight Picks, Noggin-Off replay, Shape Clash).
- **D14** Body font subset to Latin (212 KB → 27 KB); README explains how to rebuild it.
- **D17** Removed the unreachable board tie-break code, the unused `data/demo-questions.json`, `sfx-hop .mp3` and the roulette sound; the welcome screen focuses a real control.
- **D18** "Before public release" licence note in `public/sounds/README.md`.
- Version bumped to **3.5.0**.

---

# NOGGIN v3.4.0 — Content pass 1: real quizzing, real bluffing (24 October 2026)

- **Host voice installed and levelled.** All 56 recorded clips (36 of 36 lines) are in. They were loudness-matched so no line is much quieter than another (spread cut from about 9 dB to under 4).
- **Buzzer Battle is a quiz again.** 343 of the 400 questions were sums. Added 157 general-knowledge questions (geography, UK, food, animals, science, history, sport, words, everyday life). Every question now has a `topic`; Buzzer Battle asks only general questions and never repeats one within a match.
- **Brain Drain** now asks a quick general-knowledge question instead of a sum.
- **Fib Factory can be bluffed.** The old prompts were mostly calculations or common knowledge (e.g. seconds in 2 minutes), so nobody was ever fooled. Added 96 obscure-but-true facts with short answers (a group of flamingos is a ___; the national animal of Scotland is the ___). Fib Factory now uses these.
- **Editorial honesty:** all 253 new questions and facts are flagged `review-pending` and listed in `docs/editorial/RELEASE-REVIEW-QUEUE.csv` until someone checks each against a published source.
- **Caption This can show pictures.** Drop `public/art/captions/<scene id>.webp` (or .png/.jpg) and the TV shows the picture. Once 10 scenes have pictures, Caption This uses only pictured scenes. `CAPTION-ART-PROMPTS.md` has Creative Claw prompts for the first 60 scenes.
- **Tests:** 284 passing (new `tests/content-v3.test.js`).

---

# NOGGIN v3.3.0 — Showmanship pass 2: title cards and a host voice (24 October 2026)

- **How-to-play title cards.** Every round game and Showdown opens with a card on the TV: a category-coloured banner, three numbered steps that animate in one after another (icon + a few words each), and who is hosting — or "Judge VS Pixie" for a Showdown. Phones show the same three steps as a list. The data lives in `public/shared/howto.json` (21 games and duels).
- **Intros are a little longer** so the card can be read: 4.5 s (6 s on Relaxed), up from 3.3–3.5 s.
- **Host voice, ready for your recordings.** `VOICE-SCRIPT.md` lists 36 lines (welcome, each round, Last Orders, every game and Showdown, Wildcard, Brain Drain, Applause, Pickpocket, Swap, Stage Lift, big win, win, loss, Noggin-Off, winner) with suggested wording. Drop recordings into `public/voice/` named as in the script (extra takes `name-2.mp3`); the server finds them automatically and the TV plays a random take, ducking the music. Unrecorded lines stay silent.
- **No audio spoilers.** Verdict sounds, confetti, the screen shake and the host voice now wait until the token lands. The verdict sound follows the actual Spark changes (gain → cheer, loss only → "aww", nothing changed → silence).
- **Tests:** 279 with dependencies (new `tests/showmanship.test.js`). TV browser smoke now checks the title card (three steps animated in, host chip) and the Showdown "VS" card.

---

# NOGGIN v3.2.0 — Showmanship pass 1: no spoilers, a real verdict (24 October 2026)

- **No more spoilers.** While the TV is tumbling the die or hopping a token, nothing gives the result away: no verdict text, no score change, no question panel, no result on any phone ("🎲 WATCH THE TV"). Everything appears the moment the token lands.
- **The server waits for the show.** Every roll records how long the TV needs (1.3 s die + 0.15 s per hop + 0.4 s settle). The result card, Brain Drain's five seconds, and Swap / Showdown / Wildcard decision clocks all start after that. Everyone Rolls paces each token move to its own animation instead of a fixed 0.9 s.
- **Removed** the "THE RESULT IS DECIDED BY THE GAME SERVER" line from the TV dice.
- **The Verdict podium:** every player whose Sparks changed appears with their win or lose face and a big **+2 ✦ / −1 ✦** chip, biggest gain first (up to five), plus the leader's banter line. Last Orders verdicts are labelled.
- **Score strip faces** now follow the change: gainers smile, losers wince, everyone else stays neutral (previously everyone without a win looked sad).
- **Phones:** results now say **+2 SPARKS!** / **−1 SPARK** with the matching face.
- **Server:** each result carries `deltas` (per-player Spark change); `presentUntil` is published to clients.
- **Tests:** 271 Node tests pass (new: presentation timing, deltas, Everyone Rolls pacing). TV browser smoke now proves the verdict is hidden while rolling and shows the podium after landing. Phone browser smoke proves the same gate and the personal result (and its stale Odd Spot mock was fixed).

---

# NOGGIN v3.1.0 — v3 merged onto the 20 October build (24 October 2026)

**Why:** v3.0.0 was built from the 18 October zip. Uploading it over GitHub replaced the newer 20 October work (Everyone Rolls, VIP host, Bid to Win adjudication, editorial content). This release is a proper three-way merge: all of that work is restored and the v3 rules sit on top.

- **Restored:** Everyone Rolls round style (still the default), VIP phone host and handover, Bid to Win answer review, every editorial/content update and review queue, new sounds, and all 20 October tests.
- **Everyone Rolls now uses the v3 rules:** 28-space trapezium; landings resolve in movement order from the rotating priority seat; coloured spaces call the round game (the last caller hosts); the first Wildcard holder picks and locks the category on their phone; one Showdown per round against the leader, later corners pay +1; Applause +2; round-game bonus; Last Orders; fixed rounds and the Noggin-Off.
- **Order each round (Everyone Rolls):** everyone rolls → tokens move → landing verdict → Wildcard pick (if any) → Showdown (if any) → round game.
- **Auto length** is style-aware: Everyone Rolls plays 12 rounds (2–5 players) or 10 (6–8); One at a Time plays 12/10/8.
- **Headline Bet removed** from Everyone Rolls as well (server and phone).
- **Settings:** the Spark target is replaced by Show Length everywhere, including the VIP phone lobby.
- **Bug fixed during merge:** a Swap landing after a Showdown landing in the same round no longer breaks the Showdown (found by the simulator).
- **Simulator:** `node tools/simulate.js 300` (Everyone Rolls) or `node tools/simulate.js 300 --sequential`.
- **Verification:** 268 Node tests pass with dependencies installed (0 failed, 0 skipped); `npm run check` passes; release audit 106/106; TV smoke at three resolutions. **Not yet verified with real phones.**

---

# NOGGIN v3.0.0 — The Round Loop (24 October 2026)

**Why:** the simulator showed that with 8 players each person rolled only about 3 times all game, so the board barely mattered and every landing was another all-player mini-game. v3 rebuilds the core loop.

- **Rounds:** everyone rolls once per round, then the whole panel plays ONE round game. Fixed length replaces "first to 12 Sparks": Auto = 12 rounds (2–3 players), 10 (4–5), 8 (6–8), or choose 6/8/10/12 in the TV lobby (**Show Length**).
- **Calling the game:** landing on Speed/Brain/Create/Together calls that category for the round game and makes you its host (host win +3). A later colour steals the call. **Wildcard** picks, locks and hosts.
- **Board:** new 28-space trapezium (`server/layout.js`) with a Showdown on all four corners, two Applause spaces (+2), two Brain Drains, paired Stage Lifts (8 ↔ 20). TV board metadata is generated by `node tools/make-board-data.js`.
- **Showdowns:** one per round; later corner landings that round pay a +1 Corner Bonus.
- **Scoring:** round-game winners get +1 bonus Spark on top of the mini-game award. **Last Orders** (final round) doubles every Spark gained; losses are not doubled. Most Sparks wins; a tie for first goes to the Noggin-Off.
- **Removed:** Headline Bet (server, phone and rules). Director's Cut, catch-up dice, Spotlight Picks and the underdog boost remain in Showtime/4+ players. Director Cues and the underdog boost now come only from contests (round games and Showdowns).
- **TV:** trapezium geometry with the centre hub clear of every tile and token; stage bar shows `ROUND 3 OF 8` and `NEXT: BRAIN · HOST: NAME`; Spark meters are relative to the leader.
- **Phone:** round labels, Last Orders notice, plain-English landing choices in Director's Cut, new Wildcard wording.
- **Rules PDF** regenerated from source. **Simulator** rewritten: `node tools/simulate.js 400 [auto|6|8|10|12]` reports rolls per player, minutes, Showdowns, tie rate and per-space landing share.
- **Verification:** 183 Node tests pass (1 live-HTTP test skipped), `npm run check` passes, release audit 106/106. TV browser smoke at 1280×720, 1366×768 and 1920×1080 with no page errors, scrollbars or tiles under the hub. **Not yet verified with real phones.**

---
## 2026-10-20 — Bid to Win answer acceptance and 89-entry assessment
- Added server-side synonym matching and canonical duplicate protection; clarified eight categories.
- Documented all 89 still-pending accepted-answer reviews in `docs/editorial/BID-89-FULL-ASSESSMENT.csv`.
- Added answer matcher behaviour tests. No falsely claimed factual sign-offs.

## Bid to Win content-quality pass — 2026-10-20

Reworked 32 overlapping Bid to Win prompts without deleting categories or changing IDs. Added overlap regression tests and review documentation. No factual source-verification sign-off implied.

## 20 October 2026 — Fib Factory full editorial pass

- Reviewed all 250 Fib Factory question and answer pairs, resolved 94 editorial consistency flags, and documented evidence status without claiming universal independent source verification.
- Independently recalculated 139 formula-based answers; retained NASA source links for relevant planetary facts; corrected six prompt wordings plus other minor clarity improvements.
- Added an all-entry editorial ledger and regression tests. 50 seconds-conversion questions and 25 hours-conversion questions are repetitive and remain candidates for approved future replacement.

## 2026-10-20 — QA Part 6 (editorial sources)

- Source-checked four Buzzer questions; kept outstanding reviews flagged.
- Refreshed editorial review queue and checklist; added regression coverage for new sources.

## QA Part 3 — Editorial clarity (20 October 2026)
- Clarified seven Fib Factory questions and three Bid to Win categories; kept all 194 review flags pending.
- Added three editorial-clarity behavioural regression tests and updated the editorial review checklist.
- Verified 240 passing tests, 104 release audit checks and both round-style simulators (100 matches × 4 player counts each).

## 20 October 2026 — Phase 7 QA, Part 2

- Added 700-scenario behavioural verification that Bomb Squad clue distribution yields a fully solvable puzzle for 2–8 players.
- Re-ran 1,500 simulated games per player count in each round style; retained two-player balance settings pending human playtests.
- Re-verified all tests, static checks and release audit; outstanding factual reviews and device tests remain.

## Phase 7 — editorial audit correction and regression tests (20 October 2026)

- Corrected release audit to count outstanding editorial reviews across all 11 banks (194 currently flagged), without double counting.
- Added audit behaviour tests and exportable `docs/editorial/REVIEW-CHECKLIST.csv`.
- No gameplay rules, content entries or editorial statuses changed.

## Phase 7 — welcome-screen behaviour tests and readability

- Reformatted TV showcase startup code for readability without changing behaviour.
- Added simulated DOM interaction tests for welcome controls, keyboard focus, rules and live QR/room updates.
- Removed an exact-source-text assertion that became brittle after the refactor.
- Full tests, check, audit and both simulator styles rerun. See `docs/PHASE-7-BEHAVIOUR-TESTS-REPORT.md`.

## Phase 7 continuation — 20 October 2026
- Broadcast accepted Sketch & Sabotage strokes as small TV-only events after server validation, avoiding per-stroke full-state broadcasts.
- Preserve authoritative state snapshots for reconnections; add gateway behaviour regression coverage.
- See `docs/PHASE-7-CONTINUATION-REPORT.md` for outstanding acceptance requirements.

## Phase 6 — Content targets reached (20 October 2026)
- Completed all eleven Phase 6 content bank targets: 2,922 items overall; 759 items added since Batch 7.
- Added independent numeric-answer tests and maintained schema/duplicate validation.
- Verified automated checks and both simulator round styles; unresolved source-based editorial checks and device testing remain documented in `PHASE-6-FINAL-REPORT.md`.

## Phase 6 — Batch 6 (2026-10-20)
- Added 57 checked items across Buzzer Questions, Fib Facts, Close Call, and Bid Categories (2,059 total).
- Added independent arithmetic and content-shape regression tests. See PHASE-6-BATCH-6-REPORT.md for verification limits.

## 2026-10-20 — Phase 6 Batch 5
- Expanded Sketch Words, Unscramble, Noise Clues, Mind Categories and Majority Questions with new family-friendly creative content.
- Added deduplication and exact game-format checks; see PHASE-6-BATCH-5-REPORT.md.
- No game rules or source-attributed factual material changed.

## Phase 6 — Batch 3 (20 October 2026)
- Added 186 entries across seven banks; total 1,760 / 2,920.
- Added independent arithmetic answer tests and documented remaining editorial/source-verification limitations in PHASE-6-BATCH-3-REPORT.md.
- Kept existing rules, modes, mini-games and older content intact.

## Phase 6 — Batch 1 (2026-10-20)

- Expanded all 11 content banks with curated first-batch additions; added bank-integrity and independently recalculated arithmetic tests.
- Marked eight existing Fib Factory entries for editorial review, with details in PHASE-6-BATCH-1-REPORT.md.
- Replaced exact-size assertions with minimum baseline checks to support future content expansion.

## 20 October 2026 — Phase 5: Two-player comeback balancing (candidate)
- Two-player-only +2 Spark bonus for a contested win when trailing at round/turn start by at least 2 Sparks (One at a Time) or 4 Sparks (Everyone Rolls).
- Does not activate for passive board effects or for matches with 3–8 players; previous 4+ player underdog system unchanged.
- Added gameplay regression tests for both modes and ineligibility cases.
- 300 simulations per player count/style: halfway leader wins 64.3% sequential, 61.0% Everyone Rolls (simulator estimates, not player-tested).
- Phase 4 visual and single-encounter redesign acceptance gaps remain outstanding.

## 20 October 2026 — Phase 4 validation pass and Phase 5 proposal

- Showtime Memory Lane gains a five-round sequence ramp, with reverse play in round five; Classic unchanged.
- Showtime Unscramble selects progressively longer words.
- New and revised behavioural tests, both round-style simulator runs and documented unresolved Phase 4 acceptance criteria.
- Phase 5 catch-up versus three-player minimum proposed, not yet implemented.

## 20 October 2026 — Phase 4 Count Flash readability and difficulty

- Showtime Count Flash uses increasing symbol counts (12, 18, 24, 30, 36) while Classic keeps 36.
- TV symbols display in larger 6×6 cells instead of a compact 12×3 scatter.
- Added behavioural tests for puzzle counts, target consistency and phone answer secrecy.
- Phase 4 remains pending physical-display acceptance and other mini-game improvements.

## 2026-10-20 — Phase 4 finishing pass (acceptance still pending)
- Added opt-in Showtime progression for short-form games while preserving original Classic round counts.
- Increased TV game prompt, grid, ballot and memory-pad legibility and added content overflow handling.
- Clarified Bid to Win and Bomb Squad on-TV instructions; added behaviour regression tests.
- See `PHASE-4-FINISHING-REPORT.md` for the remaining games and unverified 720p/phone criteria.

## Phase 3 — Phone VIP and hosting (2026-10-20)

- First joined contestant becomes VIP; only the current VIP or TV host can change settings, start, pause, resume, skip offline contestants, export reports or close rooms.
- VIP transfers after 30 seconds offline to the first available online seat; a returning former VIP does not automatically regain authority.
- Added phone VIP controls, including lobby settings and match report download.
- TV can attempt audio unlock on pointer and keyboard gestures; browser restrictions still apply.
- Online/Render first in hosting instructions, local Windows second.

## 2026-10-20 — Phase 1 (visual safety and phone layout, partial verification)
- Moved primary roll instruction into the TV bottom bar and hid the obstructive centre event hub.
- Made the TV roll cue a non-interactive status label.
- Collapsed the phone gameplay identity panel and preserved the lobby layout.
- Added 16 short mini-game instructions without changing existing game rules.
- No original screenshots removed: screenshot currency and visual clearance still require browser-based review.
- Fresh npm install and physical-device visual verification remain outstanding.

# NOGGIN v1.3.0 — Release candidate (18 October 2026)

- **A — Reliability:** Fixed eight Speed/Brain mini-game timing paths (ms not seconds); QR links now use the port actually serving the Windows host request. Phase 4 and Phase 5 timer units reviewed; new regression tests.
- **B — Displays:** Compact TV header, 75% board/23% right-hand scoreboard, contained 6×6 phone grid, responsive TV drawing panel; responsive layouts and avatar seating.
- **C — Rules:** Odd Spot numbered phone control with TV-only icons; thumbnail avatar board tokens; new default Classic rules and opt-in Showtime with server-enforced restrictions; finer board labels/closed track gap.
- **D — Packaging:** Full PNG art moved outside public to source-art/avatars (retained in the source ZIP, therefore source download size does not substantially shrink); original assets no longer served or copied into Docker; merged project notes, moved historical test logs, bundled locally licensed fonts, reviewed 60 Fib facts, updated README and test evidence.
- Current health check: `version: 1.3.0`, `phase: release-candidate`. See TEST-RESULTS.md for actual verification.

---

## Consolidated historical update notes (newest first)

### BROWSER-FIX.md

**Follow-up correction:** The earlier advice to use the correct port was necessary but
not sufficient: a server redirect-loop bug also affected `/tv/` and `/play/`.
The corrected `server/index.js` is included. See `REDIRECT-FIX.md`.

# NOGGIN v1.2 — Browser / Blank Screen Fix

This update keeps the game and the Windows/Render/Oracle architecture unchanged.

## The likely cause

When another app already occupies port 3000, the Windows launcher correctly selects a new port, such as 3001. Using the old `localhost:3000` address opens the wrong service; entering only `localhost` uses port 80 and does not open NOGGIN.

## What is fixed

- On Windows, the launcher now opens the correct TV address in your default browser after the server starts.
- The black window still prints the exact URL.
- You can double-click `open-noggin.bat` to reopen the last recorded TV URL while the server is running.
- `/check/` is a diagnostic page that checks the server and seven required web resources, independently of the TV interface.
- The TV displays an error message if a required script cannot load, if a script throws, or if the multiplayer server has not connected after 12 seconds.
- Hosting on Render/Oracle remains unchanged: no automatic browser opening or port scanning on public hosting.

## Windows instructions

1. Extract the full ZIP to a **new** folder. Do not merge with an older game version.
2. Double-click `start-noggin.bat`.
3. Wait for **NOGGIN SERVER IS RUNNING**. It should open the TV page automatically.
4. If the browser did not open, copy the exact **OPEN THIS TV ADDRESS** URL from the black window, including its port and `/tv/`.
5. If that page does not load, change `/tv/` to `/check/` on the same port. For example `http://localhost:3001/check/`.
6. If the diagnostic page reports a failure, provide its results and the black server-window text.

**Do not open** `http://localhost` without a port, and do not assume NOGGIN always uses port 3000.

## Verification limits

These changes have Linux-side JavaScript syntax tests and static-browser diagnostics. Opening Windows' default browser and real Socket.IO connections still require testing on the user's actual Windows computer.

## Automated checks performed

- 135 Node.js tests passed (131 existing tests plus 4 targeted browser-startup tests).
- 104 static release-audit checks passed.
- JavaScript syntax checks passed.
- Live Windows browser opening and real Socket.IO sessions are **not** verified here. A local browser smoke check was blocked by this environment's browser network policy.


### STARTUP-FIX.md

# NOGGIN v1.2 Windows Startup Fix

This package fixes the `EADDRINUSE 0.0.0.0:3000` crash caused by another program already listening on port 3000.

## Simple Windows steps

1. Close the old NOGGIN error window.
2. Extract this complete ZIP to a NEW folder (don't mix it with an older extracted game).
3. Double-click `start-noggin.bat`.
4. Look for `NOGGIN SERVER IS RUNNING`. The black window will display the **actual** TV URL. It might use port 3000, 3001, 3002, etc.
5. Open exactly that URL on your PC. Example: `http://localhost:3001/tv/`.
6. Join from a phone using the freshly displayed QR code or phone address. Do not use an old saved URL or QR code.

The launcher attempts the next available port from the configured port through ten higher ports. It does not terminate any other Windows process and does not change the required port when hosted on Render or Oracle.

## If there is still an error

Open Command Prompt and run:

    netstat -ano | findstr :3000

If you see `LISTENING`, another program owns port 3000. Find its PID (last column), then run `tasklist /FI "PID eq 12345"`, replacing 12345 with the actual PID. Only stop the process if you recognise it.

Use `http://localhost:3000/health` to see if an older NOGGIN server already responds on port 3000.

This is a startup bug fix only. Live Socket.IO sessions still need real-device testing.


### REDIRECT-FIX.md

# NOGGIN v1.2 — TV/Phone Redirect Loop Fix

## Root cause

In Express 4, a string route registered as `app.get('/tv', ...)` also
matched `/tv/` because strict routing was off. Since the redirect target
was `/tv/`, Chrome hit an infinite loop (`ERR_TOO_MANY_REDIRECTS`).
The same bug affected `/play/`. The `/health` route was unaffected.

## Fix

`server/index.js` now uses anchored regular-expression redirects for the
no-trailing-slash forms only. Both `/tv/` and `/play/` are served by
`express.static`, which returns their respective `index.html` files.

No changes to scoring, game state, stored rooms, portraits, hosting or
network settings. A regression test checks redirect registration and an
additional live HTTP smoke test runs when npm dependencies are installed.

## Windows installation (full ZIP)

1. Close the black NOGGIN server window (Ctrl+C).
2. Extract this ZIP into a separate folder.
3. Open `NOGGIN-Rehearsal-v1.2` within it.
4. Double-click `start-noggin.bat`.
5. Wait for `NOGGIN SERVER IS RUNNING` and read the exact port printed.
6. Visit `http://127.0.0.1:PORT/tv/` replacing PORT with the printed number.
7. Phone controllers use `http://YOUR-PC-LAN-IP:PORT/play/`.

## Windows installation (hotfix ZIP)

In your existing extracted NOGGIN game folder, replace
`server/index.js` with the corrected file from the hotfix, preserving
the `server` directory. Then restart `start-noggin.bat`.

## Quick temporary workaround if you're still on the old version

Use `/tv/index.html` rather than `/tv/`, and `/play/index.html` rather
than `/play/`. These URLs bypass the buggy redirects.


### WINDOWS-AUDIT-FIX.md

# NOGGIN v1.2 — Windows audit correction

## What was wrong
`tools/release-audit.js` converted a thumbnail path into an archival PNG path by replacing `/thumbs/` in an OS filesystem path. That replacement worked on Linux but not on Windows, where path separators are `\`. The audit therefore looked for `.png` files in `public\avatars\thumbs`, although the original PNG files are in `public\avatars`.

## What changed
The audit now obtains the original PNG filename from each avatar's URL using `path.posix.basename()`, then constructs the local pathname using `path.join()`. It works on both Windows and Linux. There are three new regression tests: a Windows-style path case, an archival PNG completeness check, and running the release audit.

No game mechanics, scores, network settings, controls, or assets have been changed. This build is based on **NOGGIN v1.2 Browser Fix**, so it retains the `/check/` diagnostic page and automatic port fallback launcher.

## How to install on Windows
1. Close any previous NOGGIN command windows.
2. Extract the complete ZIP to a new folder.
3. Open `NOGGIN-Rehearsal-v1.2` inside the extracted folder.
4. Double-click `verify-noggin.bat` and check for `ALL LOCAL AUTOMATED CHECKS PASSED`.
5. Double-click `start-noggin.bat` to start the server and use the exact address it prints.

The release audit does not test whether Windows can reach a live game server. If the browser still cannot connect, run `curl.exe -i http://127.0.0.1:PORT/health` in another Command Prompt, replacing PORT with the actual listening port.

## Known pending work
The Fib Factory content still contains 60 items marked for editorial review. Live Windows phone/TV multiplayer and cloud deployments have not been verified by these static tests.


### AUDIO-UPGRADE.md

# NOGGIN audio upgrade — 18 October 2026

Added 20 actual short MP3 sound effects and three original synthesized full ambient loops in OGG format. Replaced the former repeating sine-wave arpeggios with background tracks and improved electronic sound effects. Separate on-screen TV controls manage FX volume, Music volume and music on/off. All tracks are stored locally and require no third-party API or CDN.

This is a self-produced electronic soundtrack, not a purchased library of Foley recordings or live instruments. Professional recorded Foley and a commissioned musician remain potential further upgrades.

The previous redirect-loop fixes, Windows audit fix, Windows launcher and game logic are kept unchanged.


### STAGECRAFT-CHANGELOG.md

# NOGGIN v0.9 Stagecraft — what actually changed

## Gameplay
- **Headline Bet:** before rolling, a player with at least one Spark may switch on a +2/-1 wager. Winning the contested landing gives +2 bonus Sparks; not winning loses 1 extra Spark (on top of normal last-place penalties; floor zero). Passive squares never trigger a wager. Bet resets each turn.
- **Earn Director Cues:** each contest winner regains one Director Cue, up to two; passing Start still replenishes one. Cues may be spent for a +/-1 step Director's Cut.
- **Shorter decision waits:** Director's Cut selection 8.5 to 6 seconds. Automatic timeouts for the catch-up die, wildcard, swap, and Showdown rival selection reduced from 20 to 12 seconds. Choices have automatic fallbacks.
- **Count Flash, Surprise Target:** remember a mixture of three icon types. Which icon must be counted is revealed only when the flash ends. The target count stays server-only until the answer reveal.
- **Memory Lane, Reverse Finale:** the fourth round requires tapping the shown sequence backwards, with visible instructions.

## Presentation
- Larger original winning/losing contestant portraits on a dedicated TV verdict overlay.
- 24 original character-specific verdict lines to reinforce the Noggin Panel's personality.
- Headline wager button on the phone, clear risk/reward labels, visible in-turn state.
- Updated single-page rules PDF.

## Compatibility
- Retains the 36-space stage, 12 contestants, 16 mini-games, all Showdowns, Windows launcher, Render and Oracle/Docker deployment files.
- Single instance architecture unchanged; cross-server room sharing remains unsupported.

## Verification limitations
- Automated rules tests and mock-browser screen renders are not equivalent to human playtests.
- npm packages could not be downloaded here (registry DNS EAI_AGAIN), so live Socket.IO and target-cloud deployments are **not verified**.
- The simulator uses modelled skill, 75 seconds per turn and does not model player uptake of Headline Bets. Timing/comeback numbers are indicative only.
- Fib Factory fact-checking and real 4–8-player entertainment testing remain outstanding.


### SHOWRUNNER-CHANGELOG.md

# NOGGIN v1.1 — Showrunner changelog

Compared with v1.0.0-playtest:

- Add authenticated socket events `game:pause`, `game:resume`, `game:skip-offline`.
- Expose TV host recovery buttons only during an active game, and the skip button only for an offline active player.
- Freeze and later shift server deadlines, early visual cues (readyAt / flashEndsAt / revealAt), showdown hard stops and mini-game phase timestamps. TV Memory Lane pad flashes and notes now use server times rather than render-relative timers; paused flashes stop immediately and peer state updates cannot restart them.
- Preserve the 30-second reconnect grace across intentional manual pauses.
- Cancel incomplete mini-game/showdown/challenge and any Headline Bet on a disconnected-player skip.
- Fix transactional host session recovery when QR creation fails.
- Restore manual pause intent and visual-timer timestamps in single-instance checkpoints.
- Add ten offline regression tests and mocked Chromium host controls/paused-state scenarios at four screen sizes.

No new art, mini-games or game board tiles were added in this release. Room persistence remains single-instance; Render and Oracle are independent.


---

## Earlier CHANGELOG.md

# v1.2.0 — Rehearsal Edition

- Added **↓ MATCH REPORT** on the TV, with locally generated anonymous timing/round statistics (JSON).
- Added 5 automated simulated-gateway tests including four-phone full-round recovery, eight-player joins, role protection, restored telemetry, and deterministic mini-game selection.
- Unauthenticated room lookup no longer returns in-progress game states.
- A connected player socket cannot silently rebind itself into a TV host session.
- Consistently passes an injected RNG through dice, movement, landing and timeout-selected mini-games.
- Checkpoint restoration excludes server downtime from active gameplay timing metrics.
- Added `REHEARSAL-GUIDE.md` with practical live multiplayer acceptance steps.

# NOGGIN v1.1 Showrunner Edition

See `SHOWRUNNER-CHANGELOG.md` for the new release changes.

---

# v1.0 Playtest Edition

- Spectators can make time-locked Spotlight Picks during Showdown introductions; a correct prediction awards one Director Cue (cap 2), not Sparks.
- Preserve focused phone forms and active drawing canvas during incidental room broadcasts; correctly rebuild when a round/key changes.
- Apply remote confirmed strokes incrementally to preserved canvases.
- Roll back room creation if QR encoding fails.
- Extend automated and mocked-browser acceptance checks.

# NOGGIN Change Log

## v2.0.0 — Phone UI redesign (from user-supplied v1.3.0)

- Matched phone presentation to the NOGGIN TV welcome/lobby using its bundled gold-logo artwork, stage lighting, blue panels and gold trim.
- Created a single responsive phone design system for joining, avatar picking, ready-up, turn controls, all 16 mini-games, four Showdowns and results.
- Restyled native interactive controls and timers without changing any game/Socket.IO server rules or QR join behavior.
- Preserved existing reconnect/session keys.
- Added tests and mock-browser screenshots. Real Windows/Render multiplayer still requires hands-on verification.



## v0.8.0 — Director’s Cut, sharper games and improved show presentation

- Added opt-in tactical roll planning with 2 Director Cues, ±1-space landing changes, free standard choices, 8.5-second auto-selection, and lap-based Cue replenishment.
- Preserved last-place two-dice catch-up option inside the planning flow. Added new validation to prevent non-active players, invalid options, overspending and repeated choices.
- Improved Count Flash with a fixed grid of mixed target/distractor objects (8–18 targets among 36), reducing the role of pure estimation.
- Improved Higher or Lower to allow two strikes before elimination, avoiding early dead-time.
- Reduced normal introduction/reveal/result delays, kept relaxed timing, and added TV landing-ring cues, leaderboard progress bars and a clearer phone choice view.
- Added distinct TV pad tones for Memory Lane when sound is enabled.
- Added 8 new regression tests and mock browser checks at all four requested viewport sizes.
- No new sound/video/image downloads or runtime internet dependencies; existing Windows, Render and Oracle deployments remain supported as separate instances.



## v0.7.0-quality-upgrade — Fairness, feedback and spectator participation

- Fixed two-player automatic-draw category selection: Caption This and Majority Rules remain implemented but are not picked automatically in 2-player games.
- Added answer/winner reveal for intermediate Speed and Brain mini-game rounds, including server-only answer privacy until reveal.
- Added non-scoring, one-vote-per-person Showdown cheers for studio audience members and a live TV audience meter.
- Redesigned Bomb Squad clue fragments to require simple shared deduction and ensured every player in 5–8 player games receives a clue.
- Added limited family-friendly whole-word filtering for text submissions and player names; not full moderation.
- Served existing 256px WebP avatars at runtime, retaining all 36 original 1024px PNGs.
- Updated tests, PDF rules, asset audits and responsive mocked browser checks.
- Still pending: full live multiplayer, Windows/Render/Oracle deployment checks, real playtesting, editorial review, originality and pacing work.


## v0.6.0-phase6 — Release preparation

- Updated Windows, Render and Oracle deployment instructions and release checklist.
- Added a source-driven one-page printable PDF, plus `tools/export-guide-data.js` and `tools/make-how-to-play.py`.
- Added **Underdog boost**: with 4–7 players, +1 bonus Spark for game/Showdown winners who began the turn 3+ behind leader; with 8 players, +2 bonus Sparks. Existing two-dice last-place catch-up rule remains unchanged.
- Balanced simulation estimates improved, but 2-player and 4-player standard matches may still be shorter than the intended 30–45 minutes under the current assumptions.
- Separated room lookup, join and creation limits to support eight phones behind a single NAT gateway while restricting anonymous creation.
- Added new automated tests for underdog award, same-IP joining and TV/6-phone gateway outcome (fake transport), plus CI and static release audit.
- `/health` now reports Phase 6 and version. Windows launcher respects an optional `PORT` setting.
- All 36 avatars and existing 16 category games / four Showdowns preserved.

## Known limits

- No real third-party npm install, live Socket.IO, Render/Oracle, six-phone or end-to-end real-network test was possible in the build environment.
- No automatic synchronized failover between hosts; Render and Oracle rooms are separate.
- 60 Fib Factory records require human verification; user-generated content is not moderated automatically.
- No definitive 30–45-minute human gameplay proof, security audit, or accessibility certification.

## Phase 2 candidate — Everyone Rolls (20 October 2026)

- Added a server-owned round-style setting: **Everyone Rolls** (default) or **One at a Time** (legacy).
- Everyone Rolls: 12-second simultaneous rolling, server auto-rolls absent players, up to two catch-up dice in Showtime, one roll per player, sequential seat-order movement and rotating spotlight.
- Resolve passive board effects in seat order. Resolve only one Showdown per round with rotating seat priority; every other Showdown landing gives 1 Spark. Launch one shared mini-game after the Showdown.
- Kept existing mini-game and Showdown engines; shared-mode winner checks occur after the shared mini-game with a minimum eight rounds.
- Added individual Showtime Headline Bets and an automatic server-selected Director's Cut ±1 nudge; unlike legacy mode, the shared mode does not provide a route-selection screen.
- Updated TV lobby configuration and phone round controls.
- Added Everyone Rolls behaviour tests and a two-style simulator mode. Set the new default target to 16 Sparks, while the legacy test fixtures use their original 12-Spark target.
- Caveats: simulator timings remain assumptions (125 seconds per shared round); real phone, TV, sound and network testing are still required before release.

## Phase 4 preliminary candidate — Odd Spot visual improvement (20 October 2026)
- Matched TV and phone 6×6 Odd Spot grids; removed position numbers and enlarged glyphs/hit targets.
- Added staged shape, rotation and shade difficulty across five rounds; kept authoritative answer checking.
- Added five puzzle-generation behaviour tests and revised outdated phone-content test.
- Added `PHASE-4-QUALITY-AUDIT.md`: preliminary Pass/Fail audit of 16 mini-games and four Showdowns, with unresolved requirements and four redesign candidates.
- This is a **partial Phase 4 candidate**: remaining failing games have not been modified or device-tested.

## Phase 6 — Batch 2 (2026-10-20)
- Added 232 varied items across 11 content banks, focusing on original party prompts, UK English and less repetitive material.
- Added independent arithmetic conversion verification for the new Close Call and Higher or Lower questions.
- Flagged newly added general-knowledge trivia and closed-answer sets for external source review; these are **not** claimed to have been triple-source verified.
- Preserved all earlier games, banks and features; no gameplay engine changes.

## Phase 6 — Batch 4 (20 October 2026)
- Added 137 original, family-friendly content entries across seven banks; rejected duplicates and invalid anagram lengths.
- Added batch-specific regression tests and an editorial report. No game rules were changed.

## Phase 6 — Batch 7 (20 October 2026)
- Added 104 unique creative prompts across Sketch & Sabotage (22), Unscramble (45) and Noise Annoys (37).
- Added dedicated Batch 7 format and duplicate regression tests and editorial report.
- Preserved existing content and all game behaviour; factual review flags remain open.


---

## Archived document: BOARD-V2-IMPLEMENTATION.md

# NOGGIN v2 — Show Arena Board Integration

The TV play screen uses the **user-selected neon game-show board illustration** as a backdrop (`public/tv/art/board-stage.webp`).

- All **36 server-authoritative spaces** are rendered on a separate SVG racetrack. The reference image's printed spaces are covered by a live navy/gold track rather than used as gameplay data.
- Scores, contestant portraits, turn, Sparks target, die choice, showdown options, pause/report controls and route highlights continue to read from the multiplayer game state.
- The room QR code remains on the unchanged opening and lobby screens.
- The phone game interfaces remain the complete v2 designs from the previous build.
- TV host inputs still operate as before. Rolling is on the player's **phone**, so the central roll call is a status cue rather than a nonfunctional TV button.

Design adapts at 1280×720, 1920×1080 and narrower screens. The original game board geometry is not changed server-side. See `tests/arena-board.test.js` for regression checks.

Source illustration (pixel-identical, lossless WebP): `source-art/board-reference-selected.webp`. Browser-optimized stage image: `public/tv/art/board-stage.webp`. The complete v2 downloadable ZIP retains the original PNG source as well.



---

## Archived document: DICE-ROLL-ANIMATION.md

# NOGGIN v2 — The Dice Theatre

## What you will see

When a player taps **ROLL DICE** on their phone, the TV displays a large, six-faced dice animation in the NOGGIN gold/blue lightbox. The die tumbles for around 1.2 seconds, lands on the **actual number supplied by the server**, and announces the result. The player’s token then moves across the numbered game-board spaces with the existing hop sound. The result panel automatically clears.

The two-dice catch-up rule in Showtime also has its own animation. Both dice display their real values and stay visible until the player chooses on their phone. Director's Cut landings work the same way. No game rules or scoring algorithms were changed. The die outcome is never generated in the browser.

Sound (after clicking **Enable sound** on the TV):

- `sfx-dice-roll.mp3` — initial tumbling / rattling effect.
- `sfx-dice-land.mp3` — intended new landing clack; for now the existing `sfx-reel-stop.mp3` plays as its substitute. To add your own recording, put it in `public/sounds/` and add its filename to `public/sounds/sound-manifest.json`'s `files` array.
- The existing board hop sound still plays as the token travels.

## Accessibility and performance

- NOGGIN's **Reduce motion** control or the browser/OS reduced-motion preference stops tumbling and immediately reveals the correct value.
- No external libraries, images or CDNs are needed for the 3D dice. Each face and pip is made from HTML and CSS.
- A repeated Socket.IO state update does not replay a completed roll.
- The server resolves every roll instantly as before; the animation controls only what the TV audience sees. If a challenge begins very quickly, the dice presentation can overlap its opening moment.

## Validation

- 178 Node tests passed; 1 live HTTP test skipped, 0 failures.
- 104 release audit checks passed, 0 errors.
- Playwright mock browser checks covered 1280x720, 1366x768, 1920x1080, one-die animation/reveal, two-dice catch-up roll, repeated Socket.IO messages and reduced-motion mode. No script errors or viewport overflow in those checks.
- Real Windows/Render multiplayer audio/video synchronisation still needs human testing.

## Files changed

- `public/tv/index.html` (dice overlay)
- `public/tv/arena-board.css` (3D dice and lighting)
- `public/tv/board-view.js` (dice presentation and move sequencing)
- `public/tv/tv.js` (roll and landing audio triggers)
- `public/tv/sound.js`, `public/sounds/README.md` (future audio placeholder)
- `tests/dice-animation.test.js`, `tools/dice-animation-browser-smoke.py` (automated checks)



---

## Archived document: NOGGIN-V2-CHANGES.md

# NOGGIN v2 — TV lobby redesign

- Corrected the second screen to three equally aligned panels, a dedicated 8-player roster and a separate Start button. All are contained within the 16:9 stage, including 720p displays.
- Original NOGGIN stage art and 12 rotating avatar expressions remain on both TV pages.
- Real server-created room code, QR image and join URL are still supplied by the existing socket-hosted game engine.
- Updated settings, music and sound controls to avoid overlapping the player roster or Start button.
- Small-width layouts stack rather than squeezing information off-screen.
- Gameplay, client controllers, room logic and deployment configuration are unchanged.

## Play

Windows: extract ZIP, open NOGGIN-v2, double-click start-noggin.bat; use the TV address shown in the console. Phones scan QR code / open displayed join link.
Render: commit NOGGIN-v2 contents to repository root and deploy the current branch. Do not upload the enclosing NOGGIN-v2 folder as a nested directory.

## Verification

These are code tests and browser simulations, not actual phone-to-Render acceptance tests.



---

## Archived document: PHASE-2-REVIEW.md

# Phase 2 candidate — review and testing

## How to try it

1. Start NOGGIN as usual, or deploy this candidate separately to a staging service.
2. In TV lobby, choose **Everyone Rolls** (default), or **One at a Time** (old rules).
3. Keep target at 16 Sparks for Everyone Rolls; use 12 for the shorter legacy experience if preferred.
4. Connect 2–8 phones, ready everyone, start the show.
5. Test all phones rolling together; leave one untouched to test automatic rolls after 12 seconds.
6. Test a full round with a Showdown and verify that one shared mini-game follows it.
7. Test TV at 1280×720, 1366×768, and 1920×1080, plus actual phones.

## Exactly how multiple Showdowns work

The priority seat rotates in each successive round. Among players landing on a Showdown corner, the first in the rotating order triggers the contest. Other Showdown landings yield one consolation Spark each. All passive landing effects resolve before the contest and mini-game.

## Differences from legacy Showtime

- Catch-up dice: when behind, use the higher of two server-rolled dice, rather than selecting on a separate screen.
- Director's Cut: opt in before rolling. The server automatically chooses a potentially better adjacent landing; one Cue is spent only if a nudge happens.
- Headline Bets: a contestant may opt in before rolling; the bet is assessed against the following shared mini-game's winners. Board bonuses and Showdowns do not settle Headline Bets.
- Wildcard selects the spotlight mini-game category automatically; position swap selects the next seat as the target, rather than presenting a manual target choice. These choices need user playtesting before final acceptance.

## Verification limits

Automated code checks and server tests are not a substitute for real device playtesting. Simulator timing uses an assumed 125 seconds per shared round; it does not measure live mini-game duration and has not been validated against people playing. This is a candidate, not a verified production release.



---

## Archived document: PHASE-4-CONTINUATION-REPORT.md

# Phase 4 continuation — 20 October 2026

## Implemented

- Count Flash Showtime has a genuine five-step difficulty progression: 12, 18, 24, 30 and 36 objects, while keeping Classic at 36. The correct count is still server-side and never sent to phones.
- Replaced small 12-column scattered symbols with a 6-column by 6-row TV grid and larger responsive emoji symbols. Screen fit still needs a visual check on real TVs and browsers.
- Added behavioural tests for progressive counts, server target consistency, Classic preservation and answer secrecy.

## Acceptance status

Phase 4 is **not yet complete**. Other one-encounter mini-games and Showdowns still do not meet the five-stage specification. Actual 3-metre readability, 1280×720 / 1366×768 / 1920×1080 views and real phones have not been verified. This pass does not delete games or change their rules. The earlier audit and finishing reports remain applicable.

## Files edited

- server/games/phase3.js
- public/tv/board-view.js
- public/tv/tv.css
- tests/stagecraft.test.js
- tests/directors-cut.test.js
- tests/phase4-progression.test.js
- CHANGELOG.md
- PHASE-4-CONTINUATION-REPORT.md (new)

## Checks

- npm test: 194 passed, 1 skipped, 0 failed
- npm run check: passed
- npm run audit: 104 passed, 60 editorial review items pending
- node tools/simulate.js 300: see phase results supplied with ZIP



---

## Archived document: PHASE-4-FINISHING-REPORT.md

# Phase 4 finishing pass — 20 October 2026

## Delivered in this iteration

- The existing five-stage Odd Spot server-validated matching TV/phone grids are retained.
- Showtime now has five rounds of Quick Draw, Count Flash, Close Call and Unscramble; original Classic counts remain three.
- Showtime Colour Clash and Higher or Lower use progressively shorter server-set answer windows across their existing eight rounds.
- In Showtime, Quick Draw response windows shorten, Count Flash memorisation/response windows shorten, Close Call response windows shorten, and Unscramble clue reveals later as the five rounds progress.
- Showtime Mind Meld and Majority Rules now have five attempts; Classic retains three.
- Memory Lane retains its four-stage finale so that the existing reverse sequence remains the final round in Showtime.
- Larger primary TV prompt typography, game grid symbols, memory pads and ballot text on wide screens. Long text wraps, and the central game panel can scroll rather than clipping.
- Simplified Bomb Squad and Bid to Win introductory language.
- Added behavioural regression tests for round totals, server response time, Classic preservation and Memory Lane's special finale.

## Important limits (phase acceptance still open)

The requested standard is **not yet independently verified for every game**. The original PHASE-4-QUALITY-AUDIT.md contains the complete 20-game A–D matrix and remains the baseline audit. This finishing pass improves a subset rather than certifying every Fail. In particular:

- Several one-encounter Create and Showdown games have no five-step escalating structure (Sketch & Sabotage, Noise Annoys, Caption This, Fib Factory, Relay Sums, Bomb Squad, Tug of Wits, Bid to Win, Nerve); adding one would change the fundamental game and substantially increase match duration.
- Count Flash still displays 36 symbols and may remain too dense for a 3-metre view; real-TV verification is required.
- Long Showdown question/answer choices and player-written text cannot all be guaranteed at 48px within a 720p display. A scrollable panel protects content from being clipped, but readability is not the same as visibility without scrolling.
- Odd Spot's shade-only fifth round presents an unresolved colour-vision accessibility concern.
- No browser screenshots, actual TV viewing distance checks, physical phones, casting/remote control tests or Wi-Fi testing have been performed.
- Simulator runs represent sequential mode and use fixed timing estimates; they do not measure added Showtime rounds or confirm Everyone Rolls pacing after these changes.

## Checks

- `npm test`: 192 passed, 1 skipped, 0 failed.
- `npm run check`: passed.
- `npm run audit`: 104 checks passed. 60 existing factual items are still tagged as awaiting editorial review.
- `node tools/simulate.js 300`: completed successfully for 2, 4, 6 and 8 players in sequential mode.

## Remaining sign-off work

1. Perform TV browser visual checks at 1280×720, 1366×768 and 1920×1080 with both two and eight players.
2. Test all 20 games with actual phones, including accessibility and scrolling.
3. Agree whether the one-encounter games should be redesigned as five-stage activities or explicitly exempted from criterion B.
4. Measure full Showtime and Everyone Rolls durations in real sessions before production deployment.

This file records unfinished acceptance criteria rather than declaring the entire Phase 4 brief complete.



---

## Archived document: PHASE-4-QUALITY-AUDIT.md

# Phase 4 — mini-game and Showdown quality audit (20 October 2026)

## Scope and evidence

This is a **code-based preliminary audit**, not a verified TV-at-3-metres or real-phone playtest. In the table, **Fail** means the implementation does not demonstrate the requested standard; **Pass** means the code provides supporting behaviour, not a certification of actual device usability. The original four test criteria are: **A** 48px+ key TV content at 1280×720; **B** five progressively harder rounds; **C** minimal TV/phone eye-switching; **D** rules understandable in one sentence. For games intentionally designed as fewer than five rounds or a single encounter, B is marked Fail until the five-round requirement is approved or revised.

| Game | A | B | C | D | Reason |
|---|---|---|---|---|---|
| Quick Draw | Pass | Fail | Pass | Pass | Big visual DRAW signal; three rounds with random reaction delay, not a five-stage ramp. |
| Count Flash | Fail | Fail | Fail | Pass | Flash objects are small, three rounds without escalating density; TV memorisation is fundamental. |
| Odd Spot | Pass* | Pass | Pass* | Pass | Enlarged 6×6 TV symbols and matching phone positions; rounds progress from different shapes to rotation to shade. |
| Colour Clash | Pass | Fail | Pass | Pass | Big ink-coloured word, eight equally structured trials; no explicit difficulty increase. |
| Higher or Lower | Fail | Fail | Pass | Pass | Variable-length numerical question and fixed-difficulty eight-round format. |
| Memory Lane | Fail | Pass | Fail | Pass | Sequence gets longer but TV pads are only about 55px high and icons smaller; necessary memory transfer between devices. |
| Close Call | Fail | Fail | Pass | Pass | Questions may wrap and there are three non-ranked rounds. |
| Unscramble | Fail | Fail | Pass | Pass | Hints and anagram are not guaranteed 48px, and length/difficulty is not ordered. |
| Sketch & Sabotage | Fail | Fail | Fail | Pass | Large sketch but key wording and role cues can be small; single scenario requiring TV viewing and phone guessing. |
| Noise Annoys | Fail | Fail | Pass | Pass | Verbal sound-making game, one scenario; TV typography not guaranteed. |
| Caption This | Fail | Fail | Fail | Pass | Caption voting and scene both need attention; single scenario with long variable-length text. |
| Fib Factory | Fail | Fail | Fail | Pass | Voting requires reference to statements; single scenario and long variable-length text. |
| Mind Meld | Fail | Fail | Pass | Pass | Three matching attempts, no five-step difficulty ramp. |
| Majority Rules | Fail | Fail | Pass | Pass | Three votes with variable-length wording, not five increasingly hard rounds. |
| Relay Sums | Fail | Fail | Pass | Pass | Sums are randomly generated and not explicitly progressive; team order is essential. |
| Bomb Squad | Fail | Fail | Fail | Fail | Private clues, four wires and keypad code are complex; one-round task is not expressible as a sufficiently informative single sentence. |
| Buzzer Battle (Showdown) | Fail | Fail | Pass | Pass | Seven unranked questions; prompt length varies and no 48px guarantee. |
| Tug of Wits (Showdown) | Fail | Fail | Pass | Pass | Random arithmetic continues until finish, not an escalating five-stage contest. |
| Bid to Win (Showdown) | Fail | Fail | Pass | Fail | Auction and challenge stages need more than one sentence to explain unambiguously. |
| Nerve (Showdown) | Fail | Fail | Pass | Pass | One escalating-risk sequence, but not five difficulty-tuned rounds. |

*Odd Spot code-level pass still needs verification at 1280×720 and on actual phones. The layout uses CSS scales, not screenshot assertions.

## Changes completed in this candidate

- Server generates each Odd Spot puzzle as a 6×6 symbol grid with five difficulty levels. Levels 1–2: clearly different shapes; 3–4: a 90°/180° rotated triangle; 5: slightly different shade of an otherwise identical circle.
- The phone sees precisely the same puzzle layout and taps its corresponding square. The server checks the index; **the answer index is not included as a separate field in the public payload**.
- Removed TV's numbered index badges in the live puzzle; enlarged TV grid and phone hit areas.
- Updated the game rule and instruction; added five level-specific behavioural tests and updated the existing confidentiality test.
- All other mini-games and four Showdowns are preserved, unchanged in mechanics.

## Weakest four to consider redesigning (do not delete)

1. **Bomb Squad:** private clue-sharing and ordered wire/code entry are comparatively demanding, especially for younger players and mixed-home groups. Simplify stages before considering a cut.
2. **Fib Factory:** long bluffs and separate vote phase slow the pace and cause repeated reading. Consider a single-screen consolidated voting list.
3. **Sketch & Sabotage:** sabotage plus live drawing is entertaining but operationally fragile and highly dependent on controller smoothness and latency.
4. **Bid to Win:** auctions and challenge logic require the longest Showdown explanation; test whether newcomers understand it without coaching.

## Unfinished work / manual acceptance

- Improve the remaining failing games in controlled increments; automatic changes to content generation could affect fairness, answer secrecy and match durations. This phase **is not fully complete** until these are corrected or exceptions explicitly agreed.
- Take screenshots at 1280×720, 1366×768 and 1920×1080; inspect 2-player and 8-player views with long names and text.
- Verify a full Odd Spot run using one TV and at least two real phones, including a phone connection drop, timer expiry and a wrong-answer penalty.
- Check shade differentiation and colour-blind accessibility; level 5 may need a non-colour cue or alternate mode.



---

## Archived document: PHASE-4-STATUS-AND-PHASE-5.md

# Phase 4 status and Phase 5 decision — 20 October 2026

## Phase 4 additions in this revision

- Showtime Memory Lane now contains five increasingly long sequences (lengths 2–6); the reverse-order finale is on round five. Classic retains four rounds and no reversal.
- Showtime Unscramble draws from five word-length bands, with progressively longer words. Classic selection remains unbanded.
- Updated gameplay tests check both behaviours, and corrected existing tests to expect the new Showtime reverse finale.
- No games or content removed. No production deployment performed.

## Phase 4 acceptance is NOT complete

This ZIP is a verified automated-test candidate, **not a completed or visually certified Phase 4**. The outstanding requirements remain: five progressively harder tasks for the single-encounter Create/Together games and four Showdowns (or explicit design exceptions); complete 48px key-text verification at 1280×720; long-text and colour-blind accessibility inspection; actual TV/phone playtesting at all requested resolutions and player counts. These cannot be claimed from syntax tests and static audits. The remaining game redesign could change pacing, so do not silently convert every single encounter into five full encounters.

## Phase 5 — two-player balancing proposals (awaiting design approval)

Option A (recommended): keep 2-player support and apply a two-player-only catch-up system. Example to implement and tune: when trailing by at least 3 Sparks at the halfway checkpoint, award one comeback Cue with an explicit maximum and once-per-match cap. Use the simulator to vary the threshold and reward until halfway-leader win rate is in the 60–65% target range in BOTH round styles. Do not award an automatic comeback win or impact games with 3+ players. This is a proposal, not implemented.

Option B: minimum 3 players, which avoids a 2-player balance redesign but removes a currently supported play mode. This changes hosting/marketing and requires explicit approval; it should not silently be applied.

### Simulator sample (300 games per player count and style)

| Players | Style | Avg rolls / player | Estimated minutes | Halfway leader wins % | Halfway last wins % |
| --- | --- | ---: | ---: | ---: | ---: |
| 2 | One at a time | 10.3 | 25.8 | 74.7 | 33.7 |
| 2 | Everyone rolls | 19.1 | 39.7 | 69.3 | 37.0 |
| 4 | One at a time | 5.7 | 28.3 | 44.7 | 18.7 |
| 4 | Everyone rolls | 18.5 | 38.5 | 41.7 | 20.3 |
| 6 | One at a time | 4.4 | 33.2 | 39.0 | 11.7 |
| 6 | Everyone rolls | 19.3 | 40.3 | 34.7 | 13.3 |
| 8 | One at a time | 3.1 | 31.0 | 28.7 | 12.7 |
| 8 | Everyone rolls | 17.0 | 35.3 | 24.3 | 14.3 |

The 'halfway leader' and 'halfway last' events can overlap when players are tied; they do not have to sum to 100%. Timings are estimates assuming 75 seconds per sequential turn and 125 seconds per shared round, not field observations.

## Verification

- `npm test`: 195 pass, 1 skipped, 0 fail.
- `npm run check`: passed.
- `npm run audit`: 104 checks, 60 editorial review items pending.
- `node tools/simulate.js 300`: passed, four player counts.
- `node tools/simulate.js 300 --everyone`: passed, four player counts.
- `npm ci --offline`: **not possible**; archive has no package-lock.json. The project's dependencies have not been reinstalled from scratch.
- Physical device tests: not performed.

## Files changed

- `server/games/phase3.js`
- `tests/phase4-progression.test.js`
- `tests/classic-rules.test.js`
- `tests/stagecraft.test.js`
- `PHASE-4-STATUS-AND-PHASE-5.md` (new)
- `CHANGELOG.md`

No files deleted.



---

## Archived document: PHASE-5-BALANCE-REPORT.md

# Phase 5: two-player catch-up balance — 20 October 2026

## Mechanic
When exactly two players are in the room, a player who **wins a contested challenge, mini-game, or Showdown** earns **2 additional Sparks** if their score at the beginning of the turn/round trailed the leader by at least:

- **2 Sparks** in One at a Time.
- **4 Sparks** in Everyone Rolls.

The server decides eligibility from a stored start-of-turn/round score snapshot; it does not depend on phone-reported scores. It is available in Classic and Showtime. Losing or merely landing on a passive tile does not trigger this reward. Existing bonus mechanics for 4+ players remain unchanged. The reward is indicated in the results message.

## Simulation (300 games per configuration)

| Players | Round style | Halfway leader wins | Average rolls/player | Estimated duration |
|---|---|---:|---:|---:|
| 2 | One at a time | 64.3% | 7.8 | 19.4 min |
| 2 | Everyone Rolls | 61.0% | 16.3 | 34.0 min |
| 4 | One at a time | 50.3% | 5.6 | 28.0 min |
| 4 | Everyone Rolls | 37.7% | 18.9 | 39.3 min |
| 6 | One at a time | 42.0% | 4.4 | 33.0 min |
| 6 | Everyone Rolls | 31.3% | 19.5 | 40.6 min |
| 8 | One at a time | 29.7% | 3.2 | 31.7 min |
| 8 | Everyone Rolls | 24.0% | 16.7 | 34.7 min |

Time estimates use fixed assumed turn/round duration, not measured real-game time. The simulator models player behaviour and random outcomes and its halfway-leader metric counts ties for both players, so figures are estimates. The 3+ results differ numerically between separate simulation samples, although rules have not changed.

## Verification
- `npm test`: 199 passed, 1 skipped, 0 failed (HTTP integration skipped because dependencies are not installed in the working environment).
- `npm run check`: pass.
- `npm run audit`: 104 passed; 60 editorial review items remain.
- `node tools/simulate.js 300` and `node tools/simulate.js 300 --everyone`: 1,200 simulations each.
- Actual TV/phone usability, production Render deployment, and fresh dependency installation were not verified.

## Files changed
- `server/board.js`
- `tests/two-player-comeback.test.js` (new)
- `tests/release.test.js` (updated to reflect the new two-player rule)
- `CHANGELOG.md`
- `PHASE-5-BALANCE-REPORT.md` (new)

## Remaining work
Phase 4 was not certified complete. Its earlier single-encounter five-stage requirements and real TV readability checks at specified resolutions remain outstanding. Phase 6 not started.



---

## Archived document: PHASE-6-BATCH-1-REPORT.md

# Phase 6 — Controlled Content Expansion (Batch 1)

This is a partial Phase 6 delivery, not completion of the final target counts. No new network calls or runtime dependencies are used.

## Counts

| Bank | Before | Added | Current | Target |
|---|---:|---:|---:|---:|
| higher-lower | 150 | 50 | 200 | 350 |
| close-call | 60 | 30 | 90 | 200 |
| unscramble | 120 | 33 | 153 | 350 |
| sketch-words | 200 | 35 | 235 | 500 |
| noise-clues | 80 | 30 | 110 | 250 |
| caption-scenes | 30 | 30 | 60 | 120 |
| fib-facts | 60 | 50 | 110 | 250 |
| mind-categories | 60 | 36 | 96 | 180 |
| majority-questions | 60 | 30 | 90 | 200 |
| buzzer-questions | 100 | 50 | 150 | 400 |
| bid-categories | 40 | 8 | 48 | 120 |

## Three layers of verification

1. The generation code uses exact arithmetic for the new numerical questions (seconds/minutes, square areas, multiplication) with unambiguous reference definitions.
2. Automated tests independently recalculate these answers, check required fields and valid multiple-choice indices, and reject duplicate IDs and exact/normalised primary prompts across every bank.
3. The full existing Node.js tests, syntax checks and release audit are run after integration.

This does **not** independently verify real-world facts against three external authorities or guarantee that every creative prompt is unique in meaning. Creative prompts remain subject to an editorial playtest. Existing historical factual items have not been recertified simply because these checks pass.

## Existing Fib Factory facts flagged for editorial revision

- **fb-001:** Ambiguous: 64 individual cells, but 204 squares of all possible sizes.
- **fb-004:** Clarify 11 players per team, rather than 11 total on pitch.
- **fb-033:** Water freezing point depends on pressure and purity; wording acceptable at standard pressure, but conditions should be precise.
- **fb-034:** At standard atmospheric pressure: specify 1 atm and pure water.
- **fb-044:** Not all bees produce honey; answer should specify honey bees.
- **fb-050:** Superlative tied to measurement conditions; cite authoritative bird-speed source.
- **fb-054:** New York is correct, but Liberty Island location can confuse wording: specify New York Harbor.
- **fb-059:** Culture/organisation-specific convention, not a universal fact.

The other 52 pre-existing fib-fact entries received a desk-based wording review and appear broadly correct, but have not been individually cross-checked against external primary sources. Existing `editorialStatus: review-pending` values remain in place; the eight entries above also have `review: true`.

## Implementation notes

- All added content is locally bundled.
- Existing game mechanics remain unchanged.
- Some added content is intentionally straightforward; further batches should favour greater topic variety rather than repeated arithmetic templates.
- The file `tools/phase6_batch1.py` is the batch-generation record. It must not be rerun on another source tree without checking duplicates.



---

## Archived document: PHASE-6-BATCH-2-REPORT.md

# Phase 6 — Batch 2 editorial report (20 October 2026)

## Scope
Added 232 items across all 11 content banks. The material prioritises varied, family-friendly prompts over the previous batch's repeated arithmetic patterns. No existing entries have been removed.

## Verification statement
1. **Format review:** each JSON bank parses and follows the existing field format.
2. **Automated independent checks:** exact conversion answers are recalculated in tests. Repetition and empty fields are checked by the existing test suite.
3. **Integration checks:** run the project's npm test, npm run check and npm run audit; log outcomes below.

**Do not interpret this as three independent published sources per factual question.** General-knowledge questions, Fib Factory facts and Bid to Win categories added this batch carry `review: true` pending an external primary-source check. Source notes in those entries are editorial notes, not actual citations. Additional human editorial review is essential before treating those facts as publication-approved.

## Change count
- Majority Rules: +25
- Mind Meld: +25
- Caption This: +29
- Noise Annoys: +29
- Sketch & Sabotage: +25
- Unscramble: +7
- Close Call: +20
- Higher or Lower: +22
- Buzzer: +23
- Fib Factory: +19
- Bid to Win: +8

## Open issues
- Phase 6 targets are not reached yet.
- Previously identified Fib Factory ambiguities remain flagged and need source-by-source editorial repair.
- Factual trivia marked `review: true` must be verified against primary references before publication.
- Repeated user testing is needed to identify overly easy or dull questions.



---

## Archived document: PHASE-6-BATCH-3-REPORT.md

# Phase 6 — Batch 3 (20 October 2026)

This batch adds **186 original entries** to seven banks. All existing content and games are retained.

| Bank | Added | Total | Phase 6 target |
|---|---:|---:|---:|
| Buzzer Questions | 30 | 203 | 400 |
| Fib Facts | 25 | 154 | 250 |
| Close Call | 30 | 140 | 200 |
| Majority Questions | 25 | 140 | 200 |
| Mind Categories | 21 | 142 | 180 |
| Caption Scenes | 25 | 114 | 120 |
| Higher or Lower | 30 | 252 | 350 |
| **All 11 banks combined** | **186** | **1,760** | **2,920** |

## Verification and editorial caveats

1. **Mathematical check:** Every new number has been reconstructed from the question by a separate Node test using independent parsing and arithmetic.
2. **Structure and duplication check:** All entries pass the existing bank-wide JSON/schema/duplicate tests.
3. **Integration check:** Project test, syntax check, release audit and simulation are run and recorded separately.

For creative majority, Mind Meld and caption prompts, factual source checking is not applicable; they are editorially checked for clarity, family friendliness, and uniqueness, but have **not** been tested with human players. Numerical questions are mathematically verifiable, not triple-sourced real-world facts. There are no new externally sourced factual claims in this batch. **Earlier entries flagged `review: true` remain unverified**, and must not be represented as proven correct.

**Editorial limitation:** This batch overuses closely related time conversions in three banks and simple arithmetic in Buzzer Questions. These items meet structural and numeric correctness requirements but need more variety before the overall content project can be considered professionally edited. The next batch should favour uniquely researched facts supported by published references, not further formula-generated arithmetic.

No mini-games or features removed. All tests are automated; real-device gameplay not verified.



---

## Archived document: PHASE-6-BATCH-4-REPORT.md

# Phase 6 — Batch 4 editorial report

## Scope

Expanded original/creative gameplay banks first, avoiding more recycled arithmetic items. New Bid categories are flagged `review: true` for subjective-answer editorial sign-off.

| Bank | Before | Added | Current | Target |
|---|---:|---:|---:|---:|
| buzzer-questions | 203 | 0 | 203 | 400 |
| fib-facts | 154 | 0 | 154 | 250 |
| close-call | 140 | 0 | 140 | 200 |
| majority-questions | 140 | 20 | 160 | 200 |
| mind-categories | 142 | 15 | 157 | 180 |
| caption-scenes | 114 | 8 | 122 | 120 |
| sketch-words | 260 | 30 | 290 | 500 |
| unscramble | 160 | 19 | 179 | 350 |
| higher-lower | 252 | 0 | 252 | 350 |
| noise-clues | 139 | 30 | 169 | 250 |
| bid-categories | 56 | 15 | 71 | 120 |

**Added:** 137. **Current:** 1897 / 2920. **Remaining:** 1023.

## Triple-check policy and limitations

1. Editorial construction: manually curated family-friendly prompts, original scenes, categories, and drawable objects.
2. Data checks: duplicate primary text, unique IDs, required schema and game-specific constraints. Existing duplicates were skipped instead of added.
3. Full integration checks: project tests, code checks, release audit and game simulation.

**No claim of three independent external citations for each item.** This batch contains original/subjective prompts, not new sourced trivia claims. Bid categories and their exemplar answer lists still need a human editorial review for acceptable variants and regional usage. Existing factual review flags from earlier batches remain unresolved.

## Rejections

Ten sketch prompts, nine unscramble candidates and ten Mind Meld themes were already present and were skipped. Two further Unscramble candidates exceeded the 8-letter limit and were removed after the first test run.

## Device testing

Actual TV and phone playtesting remains outstanding. Audio clue performance and Bid acceptance should be tested with real players.



---

## Archived document: PHASE-6-BATCH-5-REPORT.md

# Phase 6 — Batch 5

Generated 20 October 2026.

This batch prioritises creative, non-factual content with distinct, playable prompts. Editorially screened entries were checked for exact normalised duplicates against each entire existing bank and validated with the project tests. No claim of source-based fact verification is made; this batch contains creative prompts rather than externally sourced factual assertions.

| Bank | Added | Total | Rejected |
|---|---:|---:|---:|
| sketch-words | 32 | 322 | 18 |
| unscramble | 30 | 209 | 20 |
| noise-clues | 23 | 192 | 2 |
| mind-categories | 10 | 167 | 10 |
| majority-questions | 10 | 170 | 0 |

Existing factual `review` flags remain open. Editorial quality and natural-language near-duplicate checks still need live playtesting.



---

## Archived document: PHASE-6-BATCH-6-REPORT.md

# NOGGIN Phase 6 — Batch 6

## Additions
57 accepted new items, taking the 11 content banks from 2,002 to **2,059** items, against the original 2,920-item target. Additions: 14 Buzzer Questions, 12 Fib Facts, 21 Close Call, 10 Bid Categories. One proposed buzzer question already existed and was rejected.

## Quality assurance
- Astronomy content checked against NASA's [About the Planets](https://science.nasa.gov/solar-system/planets/), with classification also cross-checked against [NASA JPL](https://ssd.jpl.nasa.gov/planets/). These are not three fully independent editorial sources. The `publisher-checked` label reflects the actual degree of checking.
- Numerical answers include a machine-readable `calc` record and independently recalculated behavioural tests.
- Bid-category examples are subjective and flagged `review: true`. Their eight suggested answers are examples rather than exhaustive acceptable answers.
- Existing outstanding factual flags remain unresolved; no prior content was silently approved.
- The baseline suite before adding the batch's additional regression test passed: 220 pass, 1 skipped. The new dedicated test and content-validation suite passed: 17/17. A second complete run stalled and cannot be claimed as successful.
- `npm run check` passed; `npm run audit` passed (104 checks). The simulator was attempted but did not complete within the execution window. No real phones/TVs tested.

## Editorial warning
Do not use `verified: publisher-checked` as a claim of triple-source verification. Planet-position questions may become repetitive: test with players before commissioning further adjacent-order questions.



---

## Archived document: PHASE-6-BATCH-7-REPORT.md

# Phase 6 — Batch 7 editorial report

## Scope

104 new entries: 22 Sketch & Sabotage prompts, 45 Unscramble words and 37 Noise Annoys clues. These are original creative prompts or ordinary dictionary words. The pre-existing content was retained. All new entries have `p6b7-` IDs.

## Quality review

1. Existing-bank comparison: case-insensitive, whitespace-normalised exact prompt duplicates were rejected.
2. Format checks: identifiers, schemas, Unscramble words (six to eight uppercase letters) and required fields were checked. Separate automated regression tests cover Batch 7.
3. Integration: project-wide test suite, source checks and release audit were run. See result summary below.

This is **not** independent third-party verification of every fact across the game's content. Batch 7 avoids new external factual questions. Creative clue difficulty and suitability require playtesting. Prior unresolved `review: true` entries remain unresolved. Exact matching cannot detect all semantic near-duplicates.

## Outstanding work

- Continue remaining bank targets, notably Buzzer Questions, Fib Factory, Sketch & Sabotage and Higher or Lower.
- Review factual entries against authoritative external sources, with evidence documented per item.
- Resolve earlier editorial review flags; do not convert review flags to verified without evidence.
- Real-device and player playtesting is still outstanding.



---

## Archived document: PHASE-6-FINAL-REPORT.md

# NOGGIN — Phase 6 content expansion report
20 October 2026

## Outcome
All eleven requested bank-size targets have been met or exceeded. The project now contains **2,922 entries** across the eleven banks, including **759 entries added in the final expansion** relative to Batch 7. Caption Scenes already exceeded its target by two; no existing content was removed.

| Bank | Final count | Target |
|---|---:|---:|
| Buzzer Questions | 400 | 400 |
| Fib Factory | 250 | 250 |
| Close Call | 200 | 200 |
| Majority Rules | 200 | 200 |
| Mind Meld | 180 | 180 |
| Caption This | 122 | 120 |
| Sketch & Sabotage | 500 | 500 |
| Unscramble | 350 | 350 |
| Higher or Lower | 350 | 350 |
| Noise Annoys | 250 | 250 |
| Bid to Win | 120 | 120 |

## Verification performed
- `npm test`: **229 passed, 1 skipped, 0 failed**. Includes validation for all eleven banks, IDs, unique primary content, required values, choices, six-to-eight-letter anagrams, and independently calculated answers for all new numeric entries.
- `npm run check`: passed.
- `npm run audit`: passed all 104 static checks.
- `node tools/simulate.js 300`: completed for 2, 4, 6 and 8 players.
- `node tools/simulate.js 300 --everyone`: completed for 2, 4, 6 and 8 players.

## Important accuracy and gameplay qualifications
**Content-count completion is not the same as triple-source factual approval.** New arithmetic items have independently recalculable results and programme-level regression checks. Items with subjective or external factual claims retain `review: true` where appropriate. Existing flagged fib facts have not been silently approved. External fact-by-fact confirmation from three independent published sources has **not** been completed. The static audit's `editorialReviewPending: 60` is a legacy figure and does not represent the full number of current `review` flags; count flags directly in content files.

New arithmetic content was deliberately built around mathematically defined answers rather than unsupported real-world statistics. These questions may still feel repetitive; editorial variety/playtesting should occur before public release. Bid-to-Win example answer lists are illustrative, not exhaustive dictionaries of all valid answers, and must be checked for user expectations and scoring fairness.

No claim of on-device, TV, real-Wi-Fi or live Render verification is made. Previous Phase 4 visual and gameplay issues remain outstanding.

## Files added or changed in this final pass
- Updated JSON: `data/buzzer-questions.json`, `data/fib-facts.json`, `data/close-call.json`, `data/majority-questions.json`, `data/mind-categories.json`, `data/sketch-words.json`, `data/unscramble.json`, `data/higher-lower.json`, `data/noise-clues.json`, `data/bid-categories.json`.
- Added `tests/phase6-final.test.js` for new numeric and structural behaviour tests and bank-target assertions.
- Added `PHASE-6-FINAL-REPORT.md`.
- Updated `CHANGELOG.md`.

No games, features or existing content were deleted. No server/gameplay rule changes were made in this pass.



---

## Archived document: PHASE-PLAN.md

# NOGGIN development phases

1. **Foundations:** Node/Express/Socket.IO server, LAN QR links, lobby, avatar choices, reconnects, shared CSS. Implemented.
2. **The board:** 36-space trapezium, dice, tokens, Start, Swap, Pickpocket, Brain Drain, Wildcard, Stage Lift, Sparks and win detection. Implemented.
3. **Speed and Brain:** all eight mini-games and starter question banks. Implemented.
4. **Create and Together:** all eight games, including drawing/guessing, anonymous votes and team challenges. Implemented.
5. **Showdowns + game-show polish:** four distinct corner Showdowns, closest-number Noggin-Off, Web Audio fallback, show effects and deployment templates. Implemented.
6. **Release preparation:** Windows/Render/Oracle installation walkthroughs; repaired NAT join throttling, underdog balance refinement, reproducible one-page How to Play PDF, release audit, GitHub CI recipe, browser and simulator reruns. Implemented with explicit unverified deployment tasks.

**Next, outside the six implementation phases:** full human/device QA, editorial review of facts, UX/accessibility refinements, and live deployment proving the environment and WebSockets. See `RELEASE-CHECKLIST.md`.



---

## Archived document: SHOWCASE-UPDATE.md

# NOGGIN v1.4 — The Two-Screen Showcase

The opening TV screen and the room lobby now use the two selected game-show designs.

**Welcome:** Click START GAME or JOIN WITH PHONES. HOW TO PLAY opens the instructions. The live room QR, real code, and join URL also appear while the opening art is on screen.

**Lobby:** The second design displays actual host room data, a scannable QR, live player slots, and working settings. The options use the existing Spark target and game-clock modes; the fictional round-count selector in the mockup was not reproduced. A real match still starts only when 2+ players are connected and ready.

**Characters:** Both screens show the same 12 real NOGGIN avatars with expressions chosen independently on each fresh page load. Their images are drawn separately over the art.

**QR / security:** Both QR images are sourced from the server-owned host room. There are no demo credentials, hardcoded room codes, or external CDNs.

**Deployment:** Commit the changed `public/tv/` assets to GitHub (including `public/tv/art/`) and deploy the latest commit on Render. Clear browser cache on update.

**Testing:** `npm run check`, `npm test`, `npm run audit`; test the actual QR with a phone on the live deployment and test room creation/reconnect.



---

## Archived document: TEST-RESULTS.md

# NOGGIN v2 — Dice Theatre release check

- Node.js automated tests: **178 passed, 0 failed, 1 skipped**.
- Source checks: `npm run check` passed.
- Static release audit: **104 checks passed, 0 errors**.
- Browser mock: 1280×720, 1366×768, 1920×1080; 36 live spaces, players, 3D tumbling/reveal, catch-up two-dice roll, repeated state and Reduce Motion. No page errors, horizontal or vertical overflow.
- Result, dice values and token movement come from existing server state; the animation never randomises an outcome.
- One live HTTP test needs locally installed dependencies; **no real TV-to-phone multiplayer round was verified** in this release.

# NOGGIN v2 — Board redesign validation

- Node.js suite: **173 passed** in the preceding board-only release (historical result).
- `npm run check`: passed JavaScript syntax checks.
- `npm run audit`: 104 checks; **0 errors**.
- Mock browser viewports: **1280×720, 1366×768, 1920×1080**.
- Mock state coverage: 8-player board, 2-player board and Odd Spot challenge overlay; 36 live board spaces; 8 and 2 dynamically positioned contestant tokens; no browser page errors, horizontal or vertical overflow.
- Images/screenshots generated from browser mock data; **not live phone multiplayer or a Render deployment**.
- 60 editorial-review-pending Fib Factory facts remain pending from the incoming build.

Previous test notes and release history remain in other project documents.



## Phase 7 — Repository tidy-up (20 October 2026)

Per-room broadcast indexing; side-effect-free state reads; report accounting moved to mutation/checkpoint boundaries; separated artwork; removed unused audio; consolidated notes and corrected hosting labels. See `docs/PHASE-7-REPORT.md`.

### Phase 7 QA — Part 4 (20 October 2026)
- Source-checked seven previously flagged factual entries with explicit source URLs and retained all other review flags.
- Updated the editorial checklist and added a regression test for source-checked answer keys.


### QA editorial triage — 20 October 2026
- Source-checked three further Buzzer answers; preserved remaining review flags.
- Added bank-specific editorial release queue and release-readiness report.
- Added coverage tests for editorial evidence and the outstanding review queue.

## QA Part 7 — 20 October 2026
- Checked seven additional Buzzer answers against published references, recorded sources and added regression test; remaining unverified entries retain review flags.

## QA Part 8 — 20 October 2026
- Source-checked the final three Buzzer questions and four Fib Factory entries, added evidence links and regression coverage.
- Editorial release review queue: 166 entries remaining.

### QA Part 9 — editorial repeat-content analysis (20 October 2026)
- Added read-only Bid to Win overlap analysis and behaviour tests; no questions deleted or editorial flags cleared.
- Recorded potential near-duplicate answer groups for human rewrite in `docs/editorial/BID-OVERLAP-REPORT.md`.

## Bid to Win — server-controlled answer adjudication (20 October 2026)
- Unknown Bid to Win answers enter a timed review rather than being instantly marked invalid.
- The VIP or TV host can approve/reject, except a bidding VIP cannot judge their own answer.
- Automatic rejection applies after 12 seconds or the Showdown's existing hard deadline; no client can score itself.
- Added TV/phone review controls and server behaviour tests for authorisation, acceptance, rejection and timeout.
- Retained all 120 categories and existing answer examples. External factual/source review flags remain open.
