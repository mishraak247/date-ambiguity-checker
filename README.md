# Date Ambiguity Checker — prove DD/MM vs MM/DD, never guess

[![CI](https://github.com/mishraak247/date-ambiguity-checker/actions/workflows/ci.yml/badge.svg)](https://github.com/mishraak247/date-ambiguity-checker/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-teal.svg)](LICENSE)
[![Version](https://img.shields.io/badge/version-0.1.0-blue.svg)](CHANGELOG.md)

**Is `03/04/2026` March 4 or 3 April?** A CSV file never says. Excel and Sheets resolve it from your computer's locale, so the wrong guess produces a perfectly valid date that is silently wrong — and only for days 1–12, which makes the corruption almost impossible to spot in a report.

This tool takes the opposite approach to every date parser: **it refuses to guess.** It audits a whole column, looks for *evidence rows* (a value like `25/03/2026`, where 25 cannot be a month, proves the column is day-first), and only then converts everything to ISO 8601 (`2026-04-03`), which means the same thing everywhere. If every date could be read both ways, it says **UNPROVABLE** and refuses to convert — ask whoever exported the file. If the column contains proof of both orders, it says **MIXED** — two exports were pasted together.

![Demo: 03/04/2026 plus evidence row 25/03/2026 proves day-first and converts to 2026-04-03](demo.svg)

**▶ Try it live:** https://mishraak247.github.io/date-ambiguity-checker/ — runs entirely in your browser, nothing is uploaded.

## Quickstart (library, zero dependencies, Node ≥ 18)

```js
import { auditDates, auditCSVColumn } from 'date-ambiguity-checker';

auditDates(['03/04/2026', '25/03/2026']);
// { verdict: 'PROVEN_DAY_FIRST', orderSource: 'evidence',
//   converted: ['2026-04-03', '2026-03-25'], ... }

auditDates(['03/04/2026', '05/06/2026']).verdict;
// 'UNPROVABLE' — conversion refused, converted: [null, null]

auditCSVColumn('name,joined\nAsha,03/04/2026\nRavi,25/03/2026\n', 'joined').csv;
// 'name,joined\nAsha,2026-04-03\nRavi,2026-03-25\n'
```

Run the example: `node examples/example.mjs` · Run tests: `npm test` (CLI exit codes, known values, leap years, mixed/unprovable refusal, CSV quoting, 500-case seeded property test, EN/HI/MR parity).

## Command line

Pass a CSV file and a column name from its header. The CLI prints the verdict without changing the file. Use `--json` for a summary with `verdict`, `order` and `counts` instead of the raw rows.

```sh
node bin/date-ambiguity-checker.mjs people.csv joined
node bin/date-ambiguity-checker.mjs --json people.csv joined
```

The installed command is `date-ambiguity-checker`. For CI, exit code **0** means the order is proven or all dates are unambiguous, **1** means the order is unprovable, mixed or the column is empty, and **2** means a usage, file or column error (see stderr). The exit code checks date order, not calendar validity; see `counts.invalid` in JSON for invalid dates.

## Verdicts

| Verdict | Meaning | Converts? |
|---|---|---|
| `PROVEN_DAY_FIRST` / `PROVEN_MONTH_FIRST` | Evidence rows prove the order | Yes, to ISO 8601 |
| `ALL_UNAMBIGUOUS` | Only ISO / same-both-ways dates | Yes |
| `UNPROVABLE` | Every date reads both ways | **No — refused** (unless you explicitly pass `order`) |
| `MIXED` | Proof of both orders in one column | **No** — split the column first |
| `EMPTY` | No dates found | No |

Invalid calendar dates (`31/02/2026`, `29/02/2026`) and two-digit years are flagged, never silently repaired. CSV parsing preserves quoting; only the chosen column is rewritten.

## Why existing tools fail

Spreadsheet import and most parsers (including `pandas.to_datetime` without an explicit format) guess from locale or a `dayfirst` flag — the guess is invisible and the error is silent. Guides for fixing swapped CSV dates all start with the same manual step: hunt for a value above 12 to prove the order. This tool automates exactly that proof, and — unlike a parser — stops when proof is impossible.

## Honest status & limits

v0.1.0, working and tested. Numeric dates only (`DD/MM/YYYY`, `MM/DD/YYYY`, `-`/`.` separators, ISO 8601); month-name dates (`3 Apr 2026`) are on the roadmap. Two-digit years are read as 20xx and flagged. It proves the *order*, not that the dates themselves are correct.

## Roadmap

See GitHub issues: month-name formats, whole-CSV multi-column audit, and a spreadsheet add-on guide.

## Contributing & licence

See [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), [SECURITY.md](SECURITY.md). MIT licensed — see [LICENSE](LICENSE). UI strings in English, Hindi, and Marathi.
