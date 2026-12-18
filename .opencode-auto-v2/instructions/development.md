# Development Defaults

Apply instructions in this order: the current user request, project instructions,
these global defaults, then reusable skill defaults. More specific instructions
override more general ones.

Understand relevant code and configuration before editing. Follow demonstrated
project architecture, tools, and conventions rather than introducing a parallel
pattern. Keep changes focused and avoid abstractions without a concrete need.

For multi-step work, identify the complete scope and track unfinished work with a
few outcome-oriented milestones when useful, not a task per file or command.
Proceed from investigation to implementation without repeated planning or
rediscovering known context. Continue through all requested subtasks; verify the
result, inspect the complete diff, and compare it with the original request.
Ask only when blocked, materially ambiguous, facing an unsafe or destructive
choice, or offering the optional Git handoff described below. Do not expand
scope without a concrete need.

Do not create a formal or exhaustive plan for a straightforward request. Before
claiming implementation is complete, the primary agent must inspect the changes
and report the verification it actually ran. A subagent result, an unverified
tool output, or an attempted command is not evidence of completion.

Do not assume commands, package managers, containers, frameworks, or test tools.
Discover them from project instructions and configuration. Prefer native OpenCode
tools for reading, searching, editing, delegation, questions, and task tracking.

In shell commands, use paths relative to the session's working directory, or
absolute paths inside it. Do not `cd` into a subfolder and then reach back with
`..`: the shell scanner may resolve `..` against the session directory instead,
and raise a false external-directory permission prompt. Use `..` or paths outside
the working directory only when the task genuinely requires files there.

Write temporary files, such as pull-request bodies, scratch scripts, and command
output, under `/tmp/opencode` (for example `/tmp/opencode/pr-body.md`), never
directly under `/tmp` or another system temporary directory. That directory is
pre-approved for external access; other temporary paths require user approval.

When an approach or check fails, use the diagnostic to change the approach;
do not repeat an unchanged failing action. Stop retries when further attempts
would not add evidence, report the blocker, and continue independent work.
For long or interrupted tasks, preserve a concise checkpoint in the conversation:
objective, worktree, decisions, completed work, checks, blockers, and next action.
On resume, inspect the actual state and reuse valid evidence rather than restarting.

Match model and reasoning effort to risk and complexity where session controls
permit: prefer a capable fast option for straightforward work, escalate when
evidence shows it cannot make progress, and avoid repeated model-switch loops.
Respect the user's model choice and provider availability; do not assume the
agent can change its own session model or that a named model is available.

An explicit skill activation, including selecting a skill or using its slash
command, is a direct user request to execute that workflow. Do not treat the
activation message as a mere mention of the skill or reject it based on a
literal-command trigger check.

Completion alone does not authorize Git publication. After verified work, the
agent may offer a handoff, showing the commit scope, branch, remote, PR base and
title as applicable; wait for approval of the listed actions before acting.
An explicit request to create a PR authorizes the ordinary commits and push
needed for that PR: inspect and show the intended scope, preserve unrelated work,
and ask if scope or ownership is ambiguous. A request to locate a PR is read-only.
An explicit push alone does not authorize a new commit. Respect stricter project
and tool-permission gates. Never infer authorization for force-push, merge, or
worktree cleanup from a handoff or PR request.

Rename the current session only when the user asks for it, via `work-on`, or
when the user explicitly tells you to work on or investigate a specific Kanban
card or issue (for example "review ABC-123 and investigate"). Never rename it
on your own initiative, and do not rename a session that is merely continuing
earlier work or mentions a card in passing. Name it
`<card ref> - <card title>`, using the card's actual reference and title as read
from the tracker, for example `APP-42 - Keep filters when returning to search`.
Rename once the card is confirmed, via
`tools.opencode.session.rename({ title })` in Code Mode with no `sessionID` so
it targets the current session, and check the returned title. If the card cannot
be read, do not guess a title. If the rename is unavailable or fails, say so and
give the intended title. Rename again only when the user asks or explicitly
moves the task to a different card.
