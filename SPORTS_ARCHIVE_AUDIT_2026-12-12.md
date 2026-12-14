# NPDS sports archive audit · December 12, 2026

## Supabase audit

The audit compared public player rows with the imported MaxPreps source metadata and compared MaxPreps team season snapshots with staged, scored games. A separate check sampled current MaxPreps pages for Indiana School for the Deaf.

| Player data | Rows |
| --- | ---: |
| Boys baseball | 3,818 |
| Boys basketball | 12,969 |
| Boys football | 17,863 |
| Boys soccer | 914 |
| Girls basketball | 10,836 |
| Girls soccer | 914 |
| Girls softball | 4,173 |
| Girls volleyball | 10,116 |
| **Total** | **61,603** |

Within each sport and team category, the check found no exact duplicates by school, season, format, statistic payload, and source URL. All 914 girls soccer rows duplicated boys soccer rows, including the source URL and payload. All came from legacy MaxPreps history URLs ending in `//soccer/history/`. The public record normalizer excludes that mislabeled source pattern for girls soccer. Supabase retains the imported rows.

The public school season view had 513 published team seasons across football, boys basketball, girls basketball, baseball, and softball before the two source-backed ISD updates. It had no published team records for soccer, volleyball, or wrestling. The staged team game data contained 3,587 rows, with no repeated exact game keys or conflicting scores for that same key. The season record and staged game-log checks returned different totals for 206 of 597 comparable source seasons. Game coverage, forfeits, neutral-site entries, and other source discrepancies should be checked by season before bulk changes. The exact duplicate check does not resolve differently spelled athlete names or cross-school transfers.

## Live MaxPreps spot checks for Indiana School for the Deaf

- Published 2025–26 softball totals appeared as 0–1 in the Supabase public view. The [MaxPreps schedule](https://www.maxpreps.com/in/indianapolis/indiana-school-for-the-deaf-orioles/softball/25-26/schedule/) and history both report 6–13. The school and sport pages use 6–13, with the archive game log clearly marked incomplete.
- The [2025–26 volleyball schedule](https://www.maxpreps.com/in/indianapolis/indiana-school-for-the-deaf-orioles/volleyball/25-26/schedule/) and history both report 16–15. The school and sport pages now include that record.
- MaxPreps and the staged record agree on the 2025–26 boys basketball record (7–18), 2024–25 boys basketball (1–23), 2024–25 girls basketball (13–11), 2025–26 football (4–5), 2024–25 football (2–6), and 2024–25 softball (7–12). MaxPreps also agrees with the previously reviewed 2026–27 8-on-8 football record (5–3).
- The live MaxPreps history shows 0–0 for 2025–26 girls basketball and 2024–25 baseball, where Supabase already had scored results. The 2024–25 boys basketball coach differs between MaxPreps and the Harrell-derived school record. These disagreements need source-level review before replacement. The school continues to use the existing Harrell coach overrides.
- The [ISD MaxPreps wrestling athlete statistics](https://www.maxpreps.com/in/indianapolis/indiana-school-for-the-deaf-orioles/wrestling/stats/) pages for 2023–24 through 2026–27 had no reported athlete statistics. The [IHSAA state archive](https://www.ihsaa.org/sports/boys/wrestling) provides Indiana state results, but its boys records book did not identify ISD wrestlers by school name. Verified individual brackets or season record sheets are needed from the relevant events and schools. Season W–L covers all weights. Tournament placement uses the wrestler's weight that day and keeps every recorded place.

## Tournament archive sources

- [ESDAA](https://www.esdaa.org/past-tournaments.html) supplied Division II [soccer](https://www.esdaa.org/esdaa-d1--d2-soccer.html), Division II [volleyball](https://www.esdaa.org/d2-volleyball.html), and [ESDAA / Open wrestling](https://www.esdaa.org/esdaa-wrestling.html). The published columns include host, championship coach, and podium schools where reported.
- [Great Plains Schools for the Deaf](https://deafsportslogos.com/great-plains-schools-for-the-deaf/) supplied basketball, volleyball, and track champion ledgers. The first pass flagged conflicting 2022 boys track entries and repeated 2015 volleyball entries. The official follow-up below resolves both.
- [Mason-Dixon](https://deafsportslogos.com/mason-dixon/) supplied the historical champion ledgers. The [2026 official host results](https://msd.mdsports.org/sat-results.html) establish Mississippi as host and champion, Louisiana as runner-up, and Alabama third in the double-elimination bracket.
- [Western States Basketball Classic](https://deafsportslogos.com/western-states-basketball-classic/) supplied boys and girls champion ledgers.
- [Willigan](https://deafsportslogos.com/willigan-wrestling-champs/) supplied the team champion ledger. It does not list individual weights or places.
- [Hoy](https://deafsportslogos.com/hoy/) supplied softball and baseball champion ledgers. The most recent edition in that source is 2023. The two champion pages contain 2011 cards labeled Clerc Classic, which were excluded from the Hoy tables pending confirmation.
- Recent Hoy softball results, the last Hoy baseball edition, and the chronology of boys volleyball need additional primary sources before publishing the sports transition history.

## Official tournament sources and follow-up

- [GPSD conference history](https://thegpsd.org/our-history/) identifies CSSD as the Central States Schools for the Deaf tournament and traces the regional split in 1989. The first CSSD basketball tournament was hosted by ISD in 1925. The CSSD timeline covers documented milestones. An edition-by-edition basketball champions list is still missing. The [CSSD track and field meet record book](https://www.usadtf.org/prep/cssd/) supplied the published individual and relay marks.
- GPSD conference ledgers supplied [boys basketball](https://thegpsd.org/boys-basketball-history-results/), [girls basketball](https://thegpsd.org/girls-basketball-history-results/), [volleyball](https://thegpsd.org/volleyball-history-results/), [cheerleading](https://thegpsd.org/cheerleading-history-results/), and [track and field](https://thegpsd.org/track-field-history-results/). The 1990 and 1991 cheerleading entries need reconciliation with the conference's own history, which dates the first competition to 1991 and names a different winner. The school hosting listed in the conference travel schedule was attached to confirmed results where applicable.
- [USA Deaf Track & Field GPSD meet archive](https://www.usadtf.org/prep/gpsd/meet-results/) supplied host data and scoring summaries. The 2022 boys meet results and conference ledger both identify Wisconsin as champion. In 2023 the official meet report places Oklahoma first and Kansas second in boys track, and Kansas first in girls track. The final page of the 2024 meet report confirms Oklahoma and Minnesota won the boys and girls events, respectively, with full scored standings and ties.
- The [2025 Mason-Dixon host site](https://lsd.mdsports.org/) names Louisiana as host. The published [boys scores](https://lsd.mdsports.org/bb-games.html) and [girls scores](https://lsd.mdsports.org/gb-games.html) show Florida winning both events. Boys game listings with incomplete or missing final status are omitted.
- The [2024 Western States Basketball Classic host results](https://wsbc2024.com/results/) and [schedule](https://wsbc2024.com/wp-content/uploads/2024/01/2024-WSBC-Tournament-Schedule-1.pdf) establish the rounds, scores, and podium finishes. The published schedule places the event in Tucson, Arizona.
- [USA Deaf Track & Field](https://www.usadtf.org/bergseeger-classic/) supplied Berg/Seeger official reports, a [host history](https://www.usadtf.org/bergseeger-classic/history/), and the [meet record book](https://www.usadtf.org/bergseeger-classic/meet-records/). The archive displays team champions from 2008 onward, complete scored team standings for 2023–2026, and official marks. The 2008–2019 team champions come from the Deaf Sports Logos boys and girls ledgers. Team standings include the places and ties reported by the meet, including places below third.
- Division II appears where the source explicitly identifies the bracket. A single enrollment cutoff or blanket Division I exclusion across these tournament series was not established by the sources reviewed.

## School trophy room

- The leaderboard uses current school-directory divisions to group schools. A school’s championship ledger uses only the division published for that event. Track and field, other editions without brackets, and national football honors appear under titles without a recorded division. The coverage starts at the earliest sourced title for each school.
- The [ESDAA Division I ledgers](https://www.esdaa.org/past-tournaments.html) add soccer, volleyball, and girls basketball editions alongside the Division II results. Only champion rows with a confirmed year and winner count. Unresolved names such as combined programs and schools missing from the active directory are not attributed to a single school.
- The [Deaf Sports Logos 11-man football archive](https://deafsportslogos.com/11-man-football-champs/) provides 92 unique school-year selections for 1936–2019. Its duplicate 1945 Indiana entry is counted once. The [8-man archive](https://deafsportslogos.com/8-man-football-champion-logos/) provides six school-year selections for 2016–2021, including two 2017 co-champions. Earlier entries that mirror the 11-man ledger are excluded. Shared titles count once for each credited school. Schools that could not be confidently mapped to the NPDS directory are excluded from totals.
- Clerc Classic titles are grouped by year, event, and school. An edition won by a school with multiple coaches credits one championship to that school.

## Hoy and National Deaf Boys Volleyball results added December 13, 2026

- [Fremont's 2025 softball schedule](https://www.maxpreps.com/ca/fremont/california-school-for-the-deaf-eagles/softball/24-25/schedule/) identifies four Hoy games on April 25–26. The game reports reviewed do not identify the championship round.
- The 2026 Hoy softball scores come from school schedules for [Fremont](https://www.maxpreps.com/ca/fremont/california-school-for-the-deaf-eagles/softball/25-26/schedule/), [Indiana](https://www.maxpreps.com/in/indianapolis/indiana-school-for-the-deaf-orioles/softball/25-26/schedule/), [Maryland](https://www.maxpreps.com/md/frederick/maryland-school-for-the-deaf-orioles/softball/25-26/schedule/), and [Model](https://www.maxpreps.com/dc/washington/model-secondary-school-for-the-deaf-eagles/softball/25-26/schedule/). Maryland's entry names Fremont as host. Duplicate matches are shown once. The champion is unconfirmed.
- [Maryland's 2025 boys volleyball schedule](https://www.maxpreps.com/md/frederick/maryland-school-for-the-deaf-orioles/volleyball/boys/24-25/schedule/) identifies two tournament matches at Model. The champion is unconfirmed. [Model's 2026 boys volleyball schedule](https://www.maxpreps.com/dc/washington/model-secondary-school-for-the-deaf-eagles/volleyball/boys/25-26/schedule/) records five tournament games including the 2–0 championship win over Maryland, confirmed in [Maryland's schedule](https://www.maxpreps.com/md/frederick/maryland-school-for-the-deaf-orioles/volleyball/boys/25-26/schedule/).
- The scoreboards include games explicitly labeled as part of each tournament. Softball and volleyball shared the April weekend. Hoy baseball champions are preserved, and the final baseball edition and reason for the change remain unconfirmed.

## Basketball school standings added December 14, 2026

- Boys and girls varsity history pages supplied 958 published nonzero season totals across 32 additional schools. Each school and season links to its program history source in the school profile. Current-season totals are a December 14 snapshot.
- NPDS team records take precedence if the same school, team, and season is already published. The 2021–22 boys slice includes 20 additional teams beyond the existing ISD record. Sources with a missing team, a blank record, or only a 0–0 placeholder do not populate the standings.
- The snapshot covers team W–L totals. Individual athlete data, coaches, and full game logs are outside this import.
