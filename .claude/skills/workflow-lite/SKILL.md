---
name: workflow-lite
description: Take an idea to built, reviewed and committed code. One alignment session, then sub-agents ideate, plan and build unattended.
argument-hint: [idea | session code to resume]
disable-model-invocation: true
---

# Idea to project

The input: `$ARGUMENTS`. If it is empty, ask for an idea before doing anything else.

You are the **orchestrator**. You align with the user once, then sub-agents run the lite skills and you stand in for the user. The sub-agents do the reading, writing and building; you keep the brief, the decisions and the commits.

```
artifacts/lite-workflow/{code}-brief.md          <- you write it, step 2
artifacts/lite-workflow/{task id}-{title}/       <- the sub-agents write these
```

If the input is a two-letter session code with a `{code}-brief.md`, this is a **resume**: read the brief and every `artifacts/lite-workflow/{code}-*/task.md`, check out the brief's **Branch**, then continue from [Where to resume](#where-to-resume).

## Standing rules

- The alignment session is the only planned stop. After it, go to the user only for a **blocker**: a question the brief cannot answer where a wrong guess would change what gets delivered, or a build that cannot be made green.
- Answer every other sub-agent question from the brief. Where you had to make a judgement call, append it to the brief's **Decisions**.
- Run one sub-agent at a time, except where a lite skill says otherwise. They share one working tree.
- Commits are local, on the project's branch. Pushing and raising the PR are the user's.
- Database migrations, deployments and anything else that changes a system beyond the working tree are the user's to run. Record each under the brief's **For the user**. If later work cannot be verified without it, that is a blocker.

## Steps

1. **Check the tree.** This needs a git repo; without one, say so and stop. If `git status` shows changes, list them and ask the user to commit or stash them before the build.
2. **Align.** Interview the user in batches of 2-4 questions. Nobody asks them again, so cover what both `/ideate-lite` and `/plan-lite` would have asked:
   - What it is for, who uses it, what it must do, what is out of scope.
   - Approach, libraries, data, interfaces, error handling and testing, wherever there is a real choice.

   Read the codebase for anything it can answer. Follow each answer to the decisions that depend on it. Alignment is done when you could answer every question about scope and approach without guessing.

   Then present the brief from [brief-template.md](brief-template.md) in the chat and revise it until the user approves. Tell them the run is unattended from here and commits to a branch.
3. **Set up.** Pick an unused session code by the **Task ids** rules in `ideate-lite`, counting existing `*-brief.md` files as in use. Create and check out the branch `{code}-{short-name}`, unless the user named another. Write the brief, `//` comment lines stripped.
4. **Ideate.** Run the [ideate sub-agent](#sub-agents). Check its breakdown before approving: every requirement in the brief lands in a task, and nothing outside the brief does. Once the `task.md` files are written, commit the artifacts.
5. **Build each task**, in id order. Finish one before planning the next, so each plan is researched against the code as it now stands.
   1. **Plan.** Run the plan sub-agent. Check the sub-tasks before approving: together they cover every requirement in `task.md`, stay inside it, and agree with the brief.
   2. **Build.** Run the build sub-agent.
   3. **Review.** Run a new review sub-agent, then send its findings to the build sub-agent to act on.
   4. **Commit.** Once the build and tests pass, set `task.md`'s **Status** to `Review required` and make one commit holding the task's code and artifacts. The message follows the repo's existing style and names the task id.
6. **Report.** Per task: what it delivers, its commit and its verification result. Then the review findings that were rejected, the brief's **Decisions**, and everything under **For the user**. Ask the user to review the branch, and wait.
7. **Refine and close.** Send changes to a build sub-agent for the task they belong to, re-verify and commit. When the user approves, set every task's **Status** to `Done` and commit.

If a blocker stops the run, leave the working tree as it is and report what is blocked, what was tried, and `/workflow-lite {code}` to resume.

## Sub-agents

The lite skills are user-invoked, so a sub-agent cannot call them. It reads the file instead: `{skill}/SKILL.md`, in the directory beside this skill's base directory. Resolve that to an absolute path and check it exists before spawning.

Give every ideate, plan and build sub-agent:

- The absolute paths of the `SKILL.md` to follow and of the brief.
- The value for `$ARGUMENTS` or `$task_id`, which are not filled in when the file is read directly.
- These overrides: "The orchestrator is the user in this skill. When it says to ask, present or get approval, end your turn with the questions or the draft, and you will be sent an answer. Answer from the brief first and ask only what it leaves open. Leave committing to the orchestrator. Leave migrations, deployments and other changes beyond the working tree undone and report them. If you cannot spawn a sub-agent, do that reading yourself."

Then per role:

| Role   | Follows                | Input                      | Finishes when                                                                                  |
| ------ | ---------------------- | -------------------------- | ---------------------------------------------------------------------------------------------- |
| Ideate | `ideate-lite`          | The brief, as the idea     | Every `task.md` is written, using the session code you allocated                               |
| Plan   | `plan-lite`            | One task id                | `plan.md` is written                                                                           |
| Build  | `build-lite`           | One task id                | Every sub-task is `Done`. It stops before the whole-task iteration, which you run in its place |
| Review | See below              | One task id                | It has reported its findings, or that there are none                                           |

**Review** is always a new sub-agent, so it reads the code without the builder's reasoning. Brief it as step 1 of `build-lite`'s whole-task iteration describes, with the `Base commit` from `plan.md` and the commands from **The diff** filled in. It reports only and changes no files. The build sub-agent then does step 2: it fixes what is real, re-verifies, and records what it rejects in `plan.md`.

Continue a sub-agent with SendMessage when you answer it. If it can no longer be reached, spawn a new one with the same input plus your answers; the artifacts on disk hold the rest.

When a sub-agent says it is finished, confirm it on disk: the files exist and the statuses match.

## Where to resume

First match wins:

- No tasks — step 4.
- A `Review required` task has uncommitted changes — commit it, then match again.
- A task is `Not started` or `In progress` — step 5, at the first one in id order. No `plan.md` means Plan; a sub-task that is not `Done` means Build; otherwise Review.
- A task is `Review required` — step 6.
- Every task is `Done` — say so and stop.

Uncommitted changes belong to an `In progress` task; with none in progress, ask the user about them. Say where you are resuming, and why, before starting.
