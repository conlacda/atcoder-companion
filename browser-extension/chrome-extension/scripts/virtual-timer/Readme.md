# Virtual timer

During a virtual participation, AtCoder's clock (bottom right) shows the time left, or the countdown
before the start, like in a contest. A small line, "Virtual contest", tells it from a real contest's
clock. AtCoder shows the date instead, because its clock uses the times
of the original contest.

- `main.js` gives the participation's start and end to AtCoder's clock through `startTime` and `endTime`. AtCoder uses those times for its start and end messages. Clarification polling depends on whether AtCoder is still polling when the virtual times load.
- The timer runs on the task list, individual tasks, submit, submissions, custom test, clarifications, and the virtual participation page. The print view has no AtCoder clock. The standings keep the original contest times for rating predictions. AtCoder provides its own timer on the virtual standings.
- `shared/virtual_contest.js` reads the start time at `/contests/<contest>/virtual` and caches it for 10 minutes in atcoder.jp's `localStorage` (`virtual-contest:<user>:<contest>`). Opening or leaving the registration page invalidates the cache so the next contest page fetches a fresh result.
