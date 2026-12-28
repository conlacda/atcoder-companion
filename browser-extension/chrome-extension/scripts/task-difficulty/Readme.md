# Task difficulty

Colors the task names of past contests by their estimated difficulty, on the task list, the task
pages and the print page (`/tasks_print`). Off by default (it is a spoiler): the setting is
`showTaskDifficulty`, "Task difficulty colors" in the popup.

- **Data**: `https://raw.githubusercontent.com/conlacda/ac-perf-data/main/data/task_difficulties/<abc|arc|agc|other>/<contest>.json`, for example `{"arc234_a": 1216}`. All the rated algorithm contests since 2016 have a file, except three with too few rated users. A task without enough data is not in the file.
- **Meaning**: the rating at which a user solves the task with a probability of 50%:
    ```
    P(solve) = 1 / (1 + 6^((difficulty - rating) / 400))
    ```
    This is [Codeforces' rule](https://codeforces.com/blog/entry/62865) with the constant of AtCoder's rating formula (6 instead of 10).
- **Color**: AtCoder's rating colors. Raw values can be negative: `positivize` maps those under 400 to 0-400 (gray).
- **Unsolved**: a gradient (`styles/task_difficulty.css`), as if the difficulty was infinite. The file leaves out the tasks that nobody solved in the contest, like AGC081's E and F. It also leaves out the easy A and B of a few ABCs, like ABC150: they come before the first task of the file, and keep their normal color.
- **Cache**: 3 days in atcoder.jp's `localStorage` (`task-difficulty`, an object with an entry for each contest). The backend calculates a contest twice, after the final results and 6.5 days after the end, because AtCoder removes cheaters in between. A missing file is not cached: it may be published soon.
- **Not shown**: the number itself, contests that have not ended, heuristic contests, and during a virtual participation (`hideTaskDifficultyInVirtual`, "Hide in virtual contests" in the popup, on by default).
- **Print page**: it shows the letters of the tasks but not their IDs, so the IDs are read on the task list (one more request, shared with the Submit links: `shared/task_list.js`).
- **Virtual participation**: AtCoder's task pages do not tell that one is running: see `shared/virtual_contest.js`, and [virtual-timer](../virtual-timer/Readme.md).

The formula and the publishing are in the backend, the `ac-perf-data` project (`docs/task-difficulty.md` there; it is not in the public repository).
