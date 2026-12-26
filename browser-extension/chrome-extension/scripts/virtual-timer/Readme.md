# Virtual timer

During a virtual participation, AtCoder's clock (bottom right) shows the time left, or the countdown
before the start, like in a contest. A small line, "Virtual contest", tells it from a real contest's
clock. AtCoder shows the date instead, because its clock uses the times
of the original contest.

* **How**: `main.js` gives the participation's start and end to AtCoder's own clock (its globals `startTime` and `endTime`). AtCoder then also shows its "Contest started" and "Contest is over" messages, and asks for new clarifications once a minute, like in a contest.
* **Pages**: the tasks, the print page, submit, the submissions, custom test, clarifications and the virtual participation page. Not the standings: the predictions there need the contest's own times, and AtCoder shows the time left on the virtual standings.
* **The participation**: `shared/virtual_contest.js` reads its start on `/contests/<contest>/virtual`, and saves it for 10 minutes in atcoder.jp's `localStorage` (`virtual-contest:<user>:<contest>`). Opening that page, where the user registers, removes it.
