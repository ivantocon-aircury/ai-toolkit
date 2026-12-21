---
name: development-lifecycle
description: Coordinate explicitly requested or approved Git lifecycle actions, including commits, pushes and PR creation; may offer a verified-work handoff without acting before approval.
---

# Development Lifecycle

Use this orchestration skill for Git steps the user explicitly requested or
approved. It does not design or implement the feature; the main agent or calling
domain workflow owns implementation and verification.

An implementation request alone does not authorize Git actions. After verified
work, the agent may offer a handoff with the proposed commit scope, branch,
remote, PR base and title as applicable; wait for approval of the listed steps.
An explicit request to create a PR authorizes the ordinary task-owned commits
and push needed for it. Lookup alone is read-only; cleanup, merge, and force-push
remain separate decisions. Respect stricter project and tool-permission gates.

## Related Skills

- Load `worktree-workflow` before implementation to decide and establish isolation.
- Load `inspect-git-state` at lifecycle boundaries and before considering Git work complete.
- Load `verify-changes` after implementation and before publication.
- Load `commit-changes` to create one or more logical commits.
- Load `push-branch` when branch publication is expected.
- Load `create-pull-request` when a pull request is expected.
- Load `clean-worktree` only for a direct invocation or an exact target approved
  through `audit-worktrees`; without a direct target it captures the active linked
  worktree, not when the skill name is merely mentioned.

Do not copy the execution rules from these skills. Load them and pass the relevant task, path, branch, base, remote, and issue-reference context.

Carry the base recorded at worktree creation (`branch.<branch>.aircury-base`)
through commit, push, and PR creation. Do not re-derive it from the remote default.

## Establish The Lifecycle

At the start, determine the requested endpoint of the Git workflow:

- Implementation only, with changes left uncommitted.
- Implementation plus one or more commits.
- A pushed branch.
- A pull request.

Perform only the requested or approved endpoint and its authorized prerequisites.
A commit request authorizes commits; a push request authorizes a push but not a
new commit. An explicit PR creation request authorizes needed task-owned commits
and push; show the intended scope and destinations before acting, and ask when
ownership, separation, or destination is ambiguous. A PR lookup is read-only.
Resolve context from user instructions, repository conventions, then global
defaults. Never treat a completed task as approval of an offered handoff.

## Sequence

1. Before implementation begins, load `worktree-workflow`. For any planning or
   specification workflow, invoke it only when work transitions into repository
   modification.
2. Pass the resulting absolute worktree path to the implementing agent or workflow. Require all implementation, tests, and later Git operations to use that path.
3. Allow the responsible implementation workflow to make the code changes. This
   skill coordinates state but does not implement features.
4. Load `inspect-git-state` after implementation. Reconcile the actual changes with the task and identify unrelated, missing, or misplaced work.
5. Load `verify-changes` and fix discovered implementation problems before Git
   publication steps.
6. Load `commit-changes` when commits are requested, included in an approved
   handoff, or needed for explicitly requested PR creation. Preserve unrelated work.
7. Load `push-branch` for an explicit or approved push, or as a prerequisite of
   explicitly requested PR creation.
8. Load `create-pull-request` for explicit creation or lookup, or an approved
   handoff including creation; keep lookup read-only and skip write steps.
9. Delegate cleanup only when the user directly invokes `clean-worktree` or
   approves an exact target through `audit-worktrees`. Do not infer cleanup
   authorization from a mention or a request to publish or finish the task.

The workflow may resume at a later stage for pre-existing work. Inspect current state first and skip only stages already completed correctly.

## Completion Gate

Before declaring the requested lifecycle complete, load `inspect-git-state` and verify:

- The task ran in the intended worktree and branch.
- Every relevant change is either intentionally uncommitted or included in an appropriate logical commit.
- Unrelated changes or commits were not accidentally included.
- Commit boundaries are coherent; a PR may contain multiple commits.
- Required checks ran and their real results are recorded.
- The branch is pushed when publication was expected.
- The pull request exists with the intended head and base when a PR was expected.
- Worktree cleanup occurred only through an authorized direct `clean-worktree`
  invocation or exact target approved through `audit-worktrees`.
- No unresolved divergence, detached `HEAD`, wrong-worktree state, or ambiguous Git ownership remains.

If unrelated changes make branch or commit ownership ambiguous, ask whether they belong in a separate commit on the same branch or a separate task, branch, and worktree. Do not silently choose.

## Completion Report

Report the worktree path and whether it was removed, the local branch state,
created commits, checks, push state, PR URL when applicable, and any
intentionally unfinished Git state. Completion means the endpoint established
at the start was reached, not that every task must always produce a commit or
PR.

## Review Checklist

- Atomic skills, rather than duplicated instructions, performed Git operations.
- Worktree isolation was considered before implementation for every modifying task.
- Commit count followed logical change boundaries rather than task count.
- Publication matched user intent and was verified.
- Worktree retention or explicitly requested cleanup is accurately reported.
- All unfinished or unrelated Git state is explicit.
