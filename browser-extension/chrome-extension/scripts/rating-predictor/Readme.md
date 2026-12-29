# Predict rating changes

- [Algorithm contest](#algorithm-contest) (ABC, ARC, AGC)
- [Heuristic contest](#heuristic-contest) (AHC)

After a contest, once AtCoder has the final results (`/contests/<contest>/results/json`), we show them and predict nothing. The extended standings show performances only then. A page that is already open keeps its predictions until you reload it: we do not ask AtCoder again and again, because some contests never get final results.

## Algorithm contest

The formulas are in AtCoder's document: [rating.pdf](https://www.dropbox.com/scl/fo/kwegqfivzi6poaxrzjv5c/AHjoZ-NKH5T-1h5xG__eUbc?dl=0&e=1&preview=rating.pdf&rlkey=mdcoluspeabxfouitvoqdb8cd). The numbers below, like (2), are its numbers.

### Input

| From                                          | Data                                                                      | Example                      |
| --------------------------------------------- | ------------------------------------------------------------------------- | ---------------------------- |
| AtCoder: `/contests/<contest>/standings/json` | Each user's rank, rating before the contest, and number of rated contests | rank 1000, 337, 3            |
| GitHub: `<contest>_ranking_to_perf.json`      | The performance of each rank, from the 1st                                | `[2400, 2400, ...]`          |
| GitHub: `<contest>_rounded_perf_history.json` | Each user's past performances, the oldest first                           | `{"user": [914, 524, 1099]}` |

The GitHub files are in [ac-perf-data](https://github.com/conlacda/ac-perf-data/tree/main/data). Our backend updates them during the contest.

### Step 1: the performance of each rank

The backend does this step, and the result is `<contest>_ranking_to_perf.json`.

1. `APerf`, the average of each user's past performances (1). The newest one counts the most: its weight is 0.9, then 0.9², 0.9³... A user without a past contest has 1200 in ABC.
2. The performance of rank `r` is the `X` that solves (2):
    ```
    sum of 1 / (1 + 6^((X - APerf) / 400)) for all the rated users = r - 0.5
    ```

**Example**: 3 users, all with `APerf` = 1200. The 1st gets 1559, the 2nd 1200 and the 3rd 841.

### Step 2: the performance of a user

We take the user's rank among the rated users, then read the performance of this rank. Tied users have the average of their places: 3 users tied at the 2nd place are all 3rd.

Many contests never have this file: we add no columns to their standings. Once the columns are there, we show "-" if the file has no performance for this rank, for example because its download failed. A performance of 0 in the file is a real one.

**Example**: in ABC490, rank 1000 is a performance of 1518.

### Step 3: the new rating

Put the new performance before the past ones: `p1` is the newest, `pn` the oldest. Then (8) and (6):

```
average = 800 * log2( (0.9 * 2^(p1/800) + 0.9² * 2^(p2/800) + ... + 0.9ⁿ * 2^(pn/800)) / (0.9 + 0.9² + ... + 0.9ⁿ) )
rating  = average - f(n)
```

`f(n)` lowers the rating of the users with few contests:

| n    | 1    | 2   | 3   | 4   | 5   | 10  | 20  |
| ---- | ---- | --- | --- | --- | --- | --- | --- |
| f(n) | 1200 | 745 | 545 | 427 | 347 | 157 | 46  |

A rating under 400 is then changed, so that it stays above 0: `400 / e^((400 - rating) / 400)`.

**Example**: the past performances are 914, 524 and 1099, and the new one is 1518.

```
performances, the newest first: 1518, 1099, 524, 914
average = 1103
rating  = 1103 - f(4) = 1103 - 427 = 676
```

The rating was 337, so the change is +339.

The code is `calc_rating` in `rating.js`.

### Without the full history

Our history can miss a user or a contest: its length is then not the number of rated contests on AtCoder. We use the rating before the contest instead, with `n` past contests. A rating under 400 first goes back to its value before the change of step 3: `400 + 400 * ln(rating / 400)`. For 337, it is 331.

```
old    = rating before + f(n)
weight = 9 - 9 * 0.9ⁿ
rating = 800 * log2( (weight * 2^(old/800) + 2^(performance/800)) / (weight + 1) ) - f(n + 1)
```

The rating before the contest is rounded, so the result is usually 0 to 2 points off, and sometimes more for a rating under 50. For a first contest (`n` = 0), step 3 is exact.

**Example**: with the rating 337, 3 past contests and the performance 1518, the result is 676 too.

The code is `calc_rating_from_last` in `rating.js`.

## Heuristic contest

AtCoder's documents: [rating](https://img.atcoder.jp/file/AHC_rating_v2_en.pdf) (ver.2) and [performance](https://info.atcoder.jp/entry/ahc_rating_v3_en) (ver.3, from AHC074).

### Input

| From                                          | Data                                                                            | Example                                        |
| --------------------------------------------- | ------------------------------------------------------------------------------- | ---------------------------------------------- |
| AtCoder: `/contests/<contest>/standings/json` | Each user's rank and rating before the contest                                  | rank 100, 273                                  |
| GitHub: `<contest>_ranking_to_perf.json`      | The performance of each rank, from the 1st                                      | `[3335, 3084, ...]`                            |
| GitHub: `<contest>_rounded_perf_history.json` | Each user's past performances and their contests, the oldest first              | `{"user": [[59, 1480], ["ahc064", "ahc075"]]}` |
| GitHub: `heuristic_contests.json`             | The date and the weight of each contest: 0.5 for a short one since 2025, else 1 | AHC076: 0.5                                    |

Users enter the GitHub files at their first submission. When AtCoder refreshes the standings, we download the past performances again if a user who submitted has none, and the list of contests if it misses one of theirs. Until then, this user has no predicted rating ("-").

### The performance

The backend calculates the performance of each rank, and the extension only reads the result. The formula is in AtCoder's article on ver.3: section [2.2](https://info.atcoder.jp/entry/ahc_rating_v3_en#22-APerf) for `APerf`, and [2.3](https://info.atcoder.jp/entry/ahc_rating_v3_en#23-Performance) for the performance. It is the one of an [algorithm contest](#step-1-the-performance-of-each-rank), with two differences:

- `APerf`: a past contest of the other format (long, 24 hours or more, or short) counts half. A user without a past contest has 1000, and a user with few contests is pulled towards it.
- Divisions: each one is calculated by itself. The right side of (2) is then `r - 1 + n / (2N)`, with `n` users in the division and `N` in all of them.

The code and our notes are in the backend, the `ac-perf-data` project (`acperf/performance.py` and `docs/rating-rules.md` there; they are not in the public repository).

Only the users who submitted are ranked: the others have "-". Tied users have the average performance of their places, rounded to the nearest integer (section 2.3 too). During a contest, new users submit all the time, so the file is usually a bit older than the standings and misses the last places: we use the average of the others. It is close to the final one, because the backend gives all the places of a tie the same performance. Waiting for the missing places would show "-" most of the time.

**Example**: in AHC076, rank 100 is a performance of 1761. In AHC065, 26 users share the places 680 to 705 with 0 points. Their average is 121, shown as 199: a performance under 400 is changed like a rating.

### The new rating

1. Old performances count less. For each one, the new one too, `days` after its contest:
    ```
    p = performance + 150 - 100 * days / 365
    ```
2. Each `p` gives 100 values, with the weight of its contest:
    ```
    p - 724.4744301 * ln(j), for j = 1, 2, ... 100
    ```
3. Sort all the values of all the contests from the highest: `q1, q2, ...`. `s1, s2, ...` are the sums of their weights so far (`s0` = 0):
    ```
    rating = sum of q_i * (0.8271973364^s_(i-1) - 0.8271973364^s_i)
    ```

A rating under 400 is changed like in an algorithm contest.

**Example**: a user has 59 in AHC064 and 1480 in AHC075, then 1761 in AHC076. The three contests have the weight 0.5.

| Contest | Performance | Days before AHC076 | p    |
| ------- | ----------- | ------------------ | ---- |
| AHC064  | 59          | 244                | 142  |
| AHC075  | 1480        | 27                 | 1623 |
| AHC076  | 1761        | 0                  | 1911 |

The 300 values of these three `p` give 789. The rating was 273, so the change is +516.

The code is in `heuristic_predicted_standing_table.js`.

### Divisions

A long contest can have divisions (Human Only, With AI), each with its own standings page and performances. The performance file of the first one in AtCoder's menu has the contest's name, like a contest without divisions; the others have their division's name too (`ahc074_with_ai_ranking_to_perf.json`).

The divisions share one `_rounded_perf_history.json` file containing participants from every division.
