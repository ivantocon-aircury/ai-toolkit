---
name: create-pull-request
description: Use when the user explicitly requests creating or locating a GitHub pull request, or approves a handoff including creation. Lookup is read-only; creation may include necessary task-owned commits and push.
---

# Create Pull Request

Distinguish a request to locate a PR from a request to create one. A completed
implementation or pushed branch does not authorize PR creation. A pull request
may contain multiple logical commits. Follow stricter project and tool-permission
gates.

## Locate Only

For a lookup request, identify the intended repository and PR, search read-only,
and report the confirmed URL and state or that it was not found. Do not commit,
push, create, or modify anything. If the intent is unclear, ask.

## Create

An explicit request to create a PR, or approval of a shown handoff including PR
creation, authorizes ordinary task-owned commits and the push needed for that PR.
Show the intended commit scope, branch, remote, base, and title before acting.
Do not ask for routine separate commit or push approval when scope and ownership
are clear. Ask if changes, commits, destination, or ownership are ambiguous.

## Related Skills

- Load `inspect-git-state` for repository, branch, worktree, and change state.
- Use `verify-changes` before publication.
- Use `commit-changes` for uncommitted task-owned work needed by the PR.
- Use `push-branch` when the head or intended commits are not published. The
  explicit PR creation request or approved handoff authorizes this push.
- Return PR state to `development-lifecycle` or the calling workflow.

## Verify Readiness

- Resolve head, remote, and base from the explicit request, the base recorded when
  the worktree was created (`git config branch.<branch>.aircury-base`, without the
  `origin/` prefix for `gh`), repository instructions, upstream and remote
  default, then global defaults. The PR targets the branch the head was created
  from. If the requested and recorded bases differ, ask before proceeding. Ask
  only when ambiguity remains.
- Do not create a PR whose head and base are the same.
- Verify that the base exists, then inspect the complete head-to-base commit list,
  diff, staged and unstaged changes, and untracked files. The title and body must
  describe the whole PR, not only the latest commit.
- Commit clearly task-owned uncommitted work needed by the PR. Preserve unrelated
  files and hunks; stop and ask if ownership or separation is unclear, or if
  unrelated commits would be included. Do not rewrite history in this skill.
- Publish when needed, then confirm that `push-branch` published the intended
  current head according to repository policy. Recheck if remote state changed.
- Confirm the selected remote is the intended GitHub repository and run `gh auth status` before attempting creation.

## Find Or Create

- Check for an existing open pull request for the exact remote and head branch, for example with `gh pr list --head <branch> --state open`.
- If one exists, verify its base and return its URL rather than creating a duplicate. Ask before changing an existing PR's base or metadata.
- Otherwise use `gh pr create --base <base> --head <branch>`.
- If creation times out or its result is ambiguous, search for the exact PR
  before retrying; stop if the outcome remains uncertain.
- Follow demonstrated repository title conventions and preserve explicit issue references. Do not invent issue references, reviewers, labels, milestones, or draft status.
- Write a concise body with a summary and the checks actually run. State that checks were not run when applicable; never invent results.

## Report

Report the head and base branches, included commit range, PR title, and URL. Do not claim a PR exists until `gh` returns or confirms its URL.

## Review Checklist

- The PR represents a coherent unit of work, regardless of commit count.
- Head, base, remote, pushed state, commits, and diff were reviewed.
- No duplicate PR was created.
- Title, body, and test results are accurate.
- The confirmed PR URL was returned.
