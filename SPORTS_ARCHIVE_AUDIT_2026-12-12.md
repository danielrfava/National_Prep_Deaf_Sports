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
- [Great Plains Schools for the Deaf](https://deafsportslogos.com/great-plains-schools-for-the-deaf/) supplied basketball, volleyball, and track champion ledgers. The archive lists two schools for the 2022 boys track title without explaining whether it was shared. That year needs confirmation. Repeated identical 2015 volleyball entries are displayed once.
- [Mason-Dixon](https://deafsportslogos.com/mason-dixon/) supplied the historical champion ledgers. The [2026 official host results](https://msd.mdsports.org/sat-results.html) establish Mississippi as host and champion, Louisiana as runner-up, and Alabama third in the double-elimination bracket.
- [Western States Basketball Classic](https://deafsportslogos.com/western-states-basketball-classic/) supplied boys and girls champion ledgers.
- [Willigan](https://deafsportslogos.com/willigan-wrestling-champs/) supplied the team champion ledger. It does not list individual weights or places.
- [Hoy](https://deafsportslogos.com/hoy/) supplied softball and baseball champion ledgers. The most recent edition in that source is 2023. The two champion pages contain 2011 cards labeled Clerc Classic, which were excluded from the Hoy tables pending confirmation.
- CSSD remains unidentified. Recent Hoy softball results, the last Hoy baseball edition, and the chronology of boys volleyball need additional primary sources before publishing the sports transition history.
