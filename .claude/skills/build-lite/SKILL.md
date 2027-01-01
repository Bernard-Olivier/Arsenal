---
name: build-lite
description: Implement a task's plan sub-task by sub-task, ticking them off as they complete. -all builds every planned task.
argument-hint: [task id | -all]
arguments: task_id
disable-model-invocation: true
---

# Plan to code

## Resolve arguments first

If `$task_id` is empty, ask for one and stop. If it is `-all`, follow [All tasks](#all-tasks), which runs the rest of this skill once per task.

Sub-tasks run unattended. The whole-task iteration is the first the user sees of the run.

`$task_id` is the id only, e.g. `qn-00`. The task directory is named `{task id}-{title}`, e.g. `qn-00-auth`, so find it by globbing `artifacts/lite-workflow/$task_id-*/`. If `$task_id` already includes the title, use it as given. If no directory matches, list the directories that do exist and stop. If it holds no `plan.md`, send the user to `/plan-lite` and stop.

Read `plan.md` and `task.md` from disk rather than trusting anything seen earlier in the session — another session may have moved them on.

Where to start depends on `plan.md` first, then `task.md`'s **Status**, first match wins:

- A sub-task is not `Done` — start at the first one, and set `task.md`'s **Status** to `In progress`, whatever it was: an amendment can add sub-tasks to a task that is already `Review required` or `Done`. An `In progress` sub-task was interrupted, so check the working tree before redoing that work.
- `task.md` is `Done` — say so and stop.
- `task.md` is `Review required` — the sub-agent review is finished. Re-run the verification, then resume the whole-task iteration at step 3.
- Anything else — start the whole-task iteration.

State where you are starting or resuming, and why, before making any change.

Before the first change, set the base commit — see [The diff](#the-diff).

## All tasks

`-all` builds every task in `artifacts/lite-workflow/` one at a time, with a single human review at the end.

1. **Check the plans.** Read every `task.md` and `plan.md`. Leave out a task that is `Done` with every sub-task `Done`. If any other task has no `plan.md`, list those tasks, send the user to `/plan-lite` for each, and stop before building anything. If no tasks are left, say so and stop.
2. **State the order.** Id order, except that a task comes after its **Dependencies**. If none of the tasks has started, do the `git status` check from [The diff](#the-diff) now. This is the only time it runs: later changes in the tree are the run's own.
3. **Build each task** in that order. Skip one that is `Review required` with every sub-task `Done`: it only needs the human review. For the others:
   - Read its `task.md` and `plan.md` from disk again, pick where to start and set its base commit as for a single task.
   - Run its sub-tasks, then steps 1 and 2 of [The whole-task iteration](#the-whole-task-iteration). Its diff also holds the uncommitted work of tasks built earlier, so give the sub-agent those tasks' `task.md` paths and have it review only the current task's changes and how they fit with the earlier ones.
   - Set its `task.md` **Status** to `Review required` and go straight to the next task.
4. **Human review.** Run the full build and tests and fix what fails. Then run steps 3 to 5 of the whole-task iteration once, over every `Review required` task: present the results per task, make each requested change against the task it belongs to, and set them all to `Done` when the user approves.

The plans were written before the earlier tasks were built. Where the code has moved on, adapt the sub-task and note the change under it in `plan.md`.

Stop early only for a blocker: a build or test that cannot be made green, or a requirement that can no longer be met as written. Leave that task `In progress`, start no further tasks, and report what is blocked and which tasks are built. `/build-lite -all` resumes the run.

## The diff

`plan.md`'s **Base commit** is the commit the build started from. If it is empty, set it to `git rev-parse HEAD`. On a fresh run, with no sub-task started, check `git status` first: if anything outside `artifacts/lite-workflow/` has changed, list it and ask whether to go on, because it will show in the task's diff.

The task's diff is everything since the base commit, outside the artifacts:

- `git diff {base commit} -- . ':(exclude)artifacts/lite-workflow'` — changes to tracked files, staged or not, including anything committed since.
- `git ls-files --others --exclude-standard -- . ':(exclude)artifacts/lite-workflow'` — new files, which `git diff` leaves out. Read them in full.

A sub-task's diff is the same, limited to the files it changed.

## Standing rules

- `task.md` is the contract and `plan.md` is the route.
- Update `plan.md` as you go. It is the only state — a session that dies mid-sub-task must be resumable from the file alone.
- You review your own work on every sub-task. What you never spawn for a sub-task is a *sub-agent* — the task's one sub-agent review happens on the whole-task iteration.

## The iteration

One iteration covers one sub-task, in plan order.

1. **Mark it `In progress`** in `plan.md` before touching any code.
2. **Implement** what its **TODO** describes, in the files it lists.
3. **Verify.** Run the build, run the tests for the touched area, and clear any diagnostics or lint the change introduced. Fix and re-run until clean. Then check the sub-task's **Acceptance criteria** are met — a green build is not the same as the criteria being satisfied.
4. **Review your own work.** Read the sub-task's diff back — see [The diff](#the-diff) — and check it against the sub-task and the requirements in `task.md` — correctness bugs, acceptance criteria missed, scope creep, departures from the codebase's existing patterns. Fix what you find and re-verify.
5. **Close it out.** Change the sub-task's **Status** to `Done` in `plan.md` and move on to the next sub-task without waiting for the user.

## The whole-task iteration

Once every sub-task is `Done`, run one last iteration to review the whole task against `task.md`.

1. **Sub-agent review.** Spawn a sub-agent, point it at `task.md`, and give it the base commit and both commands from [The diff](#the-diff) to read the whole task's diff. Brief it to report correctness bugs, requirements missed, scope creep, departures from existing patterns, and seams between sub-tasks. Do not review the diff yourself — this pass is the sub-agent's.
2. **Act on the findings.** Fix what is real and re-verify. Record each finding you reject, and why, under **Review** in `plan.md`.
3. **Human review.** Set `task.md`'s **Status** to `Review required`, then present the diff summary, the verification result, and the rejected findings under **Review**. Wait.
4. **Refine** — only if they had findings. Implement, re-verify, review the diff yourself, back to step 3. No sub-agent from here on: step 1 happens once per task.
5. **Close it out.** Set `task.md`'s **Status** to `Done`. If a task under the same two-letter code is still not `Done`, name the next one — `/clear`, then `/plan-lite {next task id}`.
