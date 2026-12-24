---
name: work-on
description: Use when explicitly asked to work on a Kanban card or issue. Resolve the card, choose the simplest permitted workflow, implement and verify its acceptance criteria, and honor scoped approvals for tracker and Git handoff actions.
---

# Work On Card

An explicit `@work-on` invocation requests work on one card. In interactive
sessions it does not authorize board writes, commits, pushes, or pull requests:
board writes are approved individually, except that the final handoff is
approved once as a single bundle. The narrowly scoped unattended exception
below requires explicit advance authorization; absence of a user is not consent.

The repository's rules and processes always take priority over this skill and
the toolkit's defaults. That covers its instructions, documented workflows, and
demonstrated conventions for branches, commits, pull requests, reviews, and the
board. Use this skill's defaults only where the project defines nothing.

## Approval Rule

Reading the board is allowed without asking. Except for explicitly authorized
unattended actions below, every board write needs explicit
user approval first, including moving the card, adding or editing comments,
and changing labels, assignees, fields, checklists, or the description.
Ask with the native question tool (see `ask-question`), stating the exact
action, for example "Move `APP-42` from `Backlog` to `In Progress`?" or the
full comment text. Approval covers only the action shown. Ask again for later
actions, except for the combined handoff approval described in "Hand Off
Completed Work". If the user declines, don't perform the action and continue the
remaining work unless they say otherwise. Never claim a declined or
unperformed action happened.

If the native question tool is unavailable, denied, or cannot represent the
decision, use a conversational fallback only when the host permits it; otherwise
stop and report the blocker. A skipped or unanswered question is not approval.

## Explicitly Authorized Unattended Work

Only use unattended mode when the user or authorized automation explicitly
requests it for this run and specifies the card and the exact allowed actions,
targets, and endpoint. A generic "work autonomously", scheduled invocation, or
unavailable question tool does not authorize writes or waive approvals. Record
the authorization and bounds in the checkpoint. Apply only those preauthorized
actions; do not broaden them from project conventions or inferred intent.

For example, advance authorization may cover moving this card between named
columns, or creating task-owned commits, pushing a named branch to a named
remote, and opening a PR against a named base. It must explicitly authorize
each action; PR creation does not implicitly authorize a board move. Determine
commit contents and title from the task and project rules, show them in the
execution report, and stop if ownership, destination, or authorization is
ambiguous or materially changes. Verify state before and after each write and
handle uncertain outcomes as in the handoff rules. No force-push, merge, release,
cleanup, unrelated tracker write, or destructive operation is implied. Tool
denials and stricter governing rules always apply. Required plan or workflow
approvals may be waived only when the governing rule permits advance approval
and the authorization explicitly covers that gate. Otherwise stop and report
the precise decision needed; never fabricate a response.

## Resolve The Card

Find the intended tracker and, when applicable, board using the project's
instructions, repository identity, and configured tools. A specifically
identified issue may use an issue-only tracker without a board or column moves.
Prefer the documented integration and its
supported credential handling; a board URL and token variable alone don't
establish an authentication method. Don't invent one. Check other available
supported options before concluding access is unavailable.

Don't use `printenv` or inspect token values or lengths. Avoid token presence
checks unless necessary and permitted; presence doesn't establish validity or
board access. Never expose secrets in commands, output, logs, or board content.
Respect permission decisions: don't retry a denied operation or bypass it. A
denied command doesn't establish that all shell or board access is unavailable.
If access remains blocked, report the specific integrations and checks
attempted, their results, and what access is needed.

Then select the card or issue using the first of these sources that yields one.
Move to the next source only when the current one doesn't apply:

1. **Card specified by the user.** If the user supplies a card reference or
   direct link, resolve that exact card regardless of its column. If it isn't
   found or is ambiguous, ask instead of falling back to another source.
2. **Card created in this session.** If a card was created earlier in the
   current session (for example, with `create-card`), use it. If several were
   created, ask which one to work on.
3. **First card in the "to work on" column.** Only for a board-backed workflow,
   use the column explicitly named
   by the user, otherwise the repository's documented work-intake column,
   otherwise `Backlog`. If none of those columns exists on the board, list the
   board's columns in their displayed order and ask the user which one to use.
   Don't guess a column. Select the top card in the board's displayed
   top-to-bottom order; don't independently sort by priority, date, or
   reference. If the column is empty or its order can't be verified, report
   that and ask for a reference or another column.

If no reference or session-created issue is available and the tracker has no
board, ask the user to identify the issue rather than choosing one arbitrarily.
Verify the selected card belongs to the intended project before renaming the
session or editing files. Read its canonical reference and title, description,
acceptance criteria, status, relevant comments, linked dependencies, and
relevant attachments, including any implementation handoff and workflow files.
If tracker access is unavailable, only work from a supplied copy if the user
provides the card's reference, title, and enough context to establish its
project and scope. Note when you're working from a supplied copy rather than
verified board state. Never infer the top card from a copy of a single card.
Without tracker access or such a copy, stop and report what access or
details are needed.

## Name The Active Session

In OpenCode, as soon as the target card is confirmed from the tracker, rename
the current session to `<card ref> - <card title>` using its actual reference and
title, for example `APP-42 - Keep filters when returning to search`.
The global development instructions allow the same naming only when the user
asks for it or explicitly tells you to work on or investigate a specific card.
Don't rename a session that is merely continuing earlier work, and don't rename
it again unless the user asks or explicitly moves the task to another card.
On other hosts, use a supported active-session rename only when available and
permitted; do not require OpenCode tools. If working from a supplied copy
because the tracker cannot be read, do not rename from that copy; report the
skipped rename and its reason.

In OpenCode Code Mode, prefer `tools.opencode.session.rename({ title })` with no
`sessionID`, so it targets the current session. Check the returned title.
If the native tool isn't available, use a supported OpenCode session-update
interface only if the active session can be identified reliably. Report an
unavailable or failed rename and give the exact intended title; don't select
another session or claim the title changed.

## Propose A Column

For a board-backed workflow, whenever this skill moves the card, fetch the
board's columns in their displayed order and propose the next column,
recommending the one that makes most sense for the new state. Base it on the
project's documented workflow, then on column names and the card's current
column. Offer the recommendation first and list the board's other columns as
alternatives, so the user can pick a different one. In unattended mode use only
the explicitly authorized destination. Don't move the card without approval,
and don't guess when the columns can't be read.

## Start Work

For a board-backed workflow, before starting, propose moving the card to the
column for active work (for example, `In Progress`), as described in "Propose A
Column". In unattended mode, move only if that exact transition was authorized;
otherwise leave it unchanged and continue independent work. Move it only after
approval. For an issue-only workflow, do not invent
a board or column; follow applicable project status rules and obtain approval
before any tracker write.

Before editing repository files, follow the host and project's isolation rules;
when available, use `worktree-workflow` and `create-worktree` when it directs.
If a required isolation mechanism is unavailable, stop and report it. Follow governing project
instructions; a branch-naming convention alone is not an isolation exception.
Reuse a verified worktree that belongs to this card. Name a new branch with the
card reference, as described in "Card Reference". Pass the card context to
`create-worktree` so it can pick the environment base branch (for example a card
naming its target environment); it asks the developer when several exist. In
unattended mode the authorization must name the base; stop if several
environment branches exist and none is named. Then do what the card asks,
following the project's instructions and established workflows.

## Drive The Selected Workflow

Own the card through implementation and verification, without depending on
OpenCode `/goal` mode. First inspect the relevant project instructions, card,
code, and existing artifacts. Follow any mandatory routing protocol. When project
rules permit, reuse an explicit user-confirmed workflow choice recorded on the
card or supplied in the current session instead of asking the user to select it
again. A recommendation is not a selection. Ask when a required choice is
missing, ambiguous, conflicts with governing rules, or is no longer applicable
because the scope materially changed. Otherwise choose the simplest permitted
approach sufficient for the task's complexity, ambiguity, architectural impact,
and risk. A trivial, well-understood, low-risk change need not have a formal
plan or specification unless the project requires one. Escalate if investigation reveals greater
uncertainty or risk; don't bypass a mandatory gate. Reuse relevant, current
specifications, plans, decisions, and task lists, including card attachments,
after checking their scope and actual state against the project. If an artifact
needed for a required phase is missing or inaccessible, report the blocker and
obtain access or clarification rather than assuming it was completed. Update
them only as needed; don't regenerate completed phases, create parallel plans,
or repeat validation and reviews when recorded evidence remains applicable.

Maintain progress in the host's existing task tracker or the project's existing
task list when the work has multiple steps; use a few outcome-oriented items,
mark them as work completes, and keep the acceptance criteria visible. Do not
create a second tracking system merely for this skill. For a trivial change, a
short in-session checklist is sufficient when no tracker is needed.

Once selected, execute the mode's required phases and skills in order. A
phase or child skill finishing returns control to `work-on`; a suggested "next
step" is a transition to perform, not a reason to end the session or ask the
user to invoke the next skill. Briefly announce the transition and continue
until the card is complete or a genuine gate or blocker requires a pause.
Do not treat a specification, plan, task list, analysis, or a partially
implemented phase as completed card work.

Discover the actual sequence and gates from the project rather than assuming
every project uses the same modes. Run the required sequence through
implementation and any required convergence; work any convergence tasks and
reassess as the project's rules require, subject to its iteration limits. Do
not skip required phases or claim convergence when the project's rules have not
established it.

Respect explicit pauses and approvals in the selected mode and its skills.
A recorded workflow choice does not itself approve a plan or another gate;
reuse a recorded approval only if its evidence and scope satisfy project rules.
For example, if the project requires the user to see and approve a plan before
building, stop for that approval unless valid approval is already recorded.
Ask about material ambiguities, required quality-gate decisions, and unsafe or
blocked work; do not ask for permission
merely because a phase ended. Fix issues and continue where the governing
workflow permits; where it requires a stop, report the blocker and the next
action instead of bypassing it. Board and publication approvals remain
separate under "Approval Rule" and "Hand Off Completed Work".

On an answer or resumption, retain or reconstruct the selected mode, change
location, completed phases, outstanding findings, and next action. Inspect the
actual worktree and workflow artifacts before continuing from the first
unfinished required step; do not restart completed work or assume a previous
claim is still valid. If interrupted or blocked, give a concise checkpoint with
that state and what is needed to continue.

Before handoff, check the whole card against its acceptance criteria and the
project's definition of done, including all required application layers,
tests, specifications, checks, and any required convergence. Task checkboxes
alone are not proof of completion. Report incomplete work or verification gaps
and do not present the card as complete when a required gate is unmet.

Use the project's documented verification and `verify-changes` where applicable:
inspect the complete diff, run relevant focused and project-required tests,
static analysis, lint and other quality checks, and fix failures introduced by
the work. Rerun affected checks after fixes; reuse still-valid evidence and
report unavailable checks and pre-existing failures. Prefer deterministic
checks over optional additional LLM reviews; honor mandatory reviews and do
not duplicate an already valid required review. Stop implementation when the
acceptance criteria and required gates are satisfied; report unrelated findings
instead of expanding scope.

## Card Reference

The card reference is the supplied work reference for this task. Include it in
the branch name, the commit messages, and the pull-request title, placed the
way the repository's instructions and recent history show. If the repository
has no convention, use `feature/APP-42_short-description` (or the matching
`fix/` or `refactor/` prefix) for the branch and `[APP-42] Description` for
commit and pull-request titles. Use the card's actual reference and never
invent one.

## Hand Off Completed Work

When the card's work is complete and verified under the project's workflow,
summarize the changes and verification, then request a single handoff approval
with the native question tool, unless those exact actions and targets were
explicitly preauthorized for unattended work. In unattended mode perform only
the authorized subset, in order, and report omitted steps; do not ask an absent
user or infer approval for the rest. The question must list every step it covers,
in order, with the specifics the user needs to judge them:

1. Commit the changes: the intended commit message and the files included.
2. Push the branch: branch name and remote.
3. Open the pull request: intended title and base branch, which is the branch
   the worktree was created from (recorded in `branch.<branch>.aircury-base`,
   for example `preview`). The user may override it in the same approval. If a
   matching open PR already exists, say so and confirm it instead of creating
   another.
4. For a board-backed workflow, move the card to the next column, as described
   in "Propose A Column", recommending the one for work awaiting review (for
   example, `In Review`).
   Name the current column and the recommended target, and let the user choose
   another column instead.

Only include steps that apply: skip the commit if the work is already
committed; include a push if a new commit is planned. Otherwise, skip the push
only if the intended remote head already contains the intended local head,
verified against current remote state. Omit Git steps and the PR for cards that
need no repository changes. A separately approved board move can still follow
the project's completion flow. Don't bundle anything unrelated to this handoff,
such as comments, label changes, merging, or releasing.

Approval or scoped unattended authorization covers exactly the authorized steps,
executed in order. Follow the
repository's own commit, push, and pull-request rules and processes first,
including templates, checks, and required reviewers. Use the toolkit's
`development-lifecycle`, `commit-changes`, `push-branch`, and
`create-pull-request` skills for anything the project doesn't define. Their
verification requirements still apply, but this approval replaces their
per-step confirmation. Use the card reference as described in "Card
Reference". Before each write, recheck the relevant approved state: commit files
and message, remote branch head and intended commits, PR head and base, or card
status and destination. If a material detail differs from the approved action,
stop and obtain renewed approval before proceeding (or report a blocker when
unattended). If a write times out or
returns an ambiguous result, inspect the remote or tracker before any retry;
stop if its outcome remains uncertain. Stop and report if a step fails. Never
force-push under this approval. If a PR is required for the authorized handoff
and is blocked, fails, or has an uncertain outcome, don't perform the card move.

If the user declines, or approves only some steps, perform only the approved
ones and report the current state. Don't advance the card to a status that
implies merge or release unless that milestone has actually happened. Verify
any card move and report the confirmed status and PR URL when applicable. If the
card doesn't require repository changes, don't create an empty PR; follow the
project's completion flow for that kind of card, still asking before any
board action.

For every move, verify the result. If the card is already in the right column,
leave it there. Don't move it backward on resume unless the project expects
that transition. If the board's columns can't be read or the move can't be
verified, report the blocker rather than claiming the card moved.
