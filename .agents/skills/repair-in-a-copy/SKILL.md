---
name: repair-in-a-copy
description: Find the root cause of a failing test or a wrong behaviour in one of our repositories and repair it, in a separate git worktree, ending with a report for the coordinator. Use when a brief names a failure to be explained or repaired.
---

# Repair in a copy

The coordinator gives: the repository, the worktree you work in, the failure and how to see it. If one of these is missing, say so and stop.

1. Read `AGENTS.md` (in the repository, or `/home/salboaie/work/sopworlds/AGENTS.md`). Its rules hold, first of all the model integrity rule: the policy chooses the calls, a tool only works out its own parameters.
2. Run the command that shows the failure. Keep its output.
3. Find the root cause before any change: `git log` and `git blame` on the code and on the test, to see when they parted and why. Say which of the two is wrong.
4. Make the smallest general change. No special case for one sentence, no new word list, no regular expression on what the visitor says. Never weaken or delete a check to make it pass; bring it up to date only when the behaviour was changed on purpose.
5. Run the failing command again, then the tests of the files you changed. Slow parts in parallel, each with `timeout`, always `< /dev/null`.

Limits: work only in the worktree; other folders may be read. No commit, no push, no network, no server left running, no program stopped that you did not start, nothing deleted that you did not create. Built folders (`docs/` in nlu-demo) are not edited by hand: name the command that builds them. A command that is refused to you is left out, and the report says so.

Report, at most 25 lines, plain words: the root cause with `file:line`; what changed and why; each command run and its result; what could not be checked; what you noticed and left alone.
