---
name: commit-changes
description: Use when the user explicitly requests commits, approves a handoff including commits, or explicitly requests PR creation requiring commits. Preserve unrelated work and follow repository message conventions.
---

Do not commit merely because implementation is complete, tests pass, a branch
exists, or another skill refers to this one. Commit when explicitly requested,
approved as part of a shown handoff, or needed for an explicitly requested PR
creation. A request only to push or locate a PR does not authorize a commit.
Respect stricter project and tool-permission gates. Repository instructions and
recent commit history override the defaults below.

1. Load `inspect-git-state` and inspect staged, unstaged, untracked, and recent
   commit state in the intended worktree.

2. Group related files into the smallest coherent functional commits. Preserve
   unrelated user changes outside those groups.

3. Follow the repository's documented and demonstrated message style. If none
   exists, use `<type>(<scope>): <description>` with a concise imperative subject.
   Include a supplied issue reference where the project requires it. Never invent
   one or ask for one unless the project requires it. Conventional fallback types:
   - `feat`: new feature
   - `fix`: bug fix
   - `refactor`: code restructuring without behavior change
   - `docs`: documentation only
   - `style`: formatting, whitespace, semicolons (no logic change)
   - `test`: adding or updating tests
   - `chore`: tooling, configs, dependencies
   - `perf`: performance improvement
   - `ci`: CI/CD changes
   - `build`: build system changes
   - `revert`: reverting a previous commit

4. Before each commit, show the intended scope. Inspect the existing index and
   stage only task-owned changes; use hunk-level staging for mixed files where
   safe. Preserve unrelated staged and unstaged work, and ask if ownership or
   separation is ambiguous. Never include unrelated pre-staged changes in the
   commit or silently unstage them; use a safe isolation method or stop and ask.
   Inspect the complete staged diff before committing.
   Do not use `git add .` unless every change belongs to the same commit.

5. Write the message using the repository's established body and trailer
   conventions. Never add AI/tool attribution, generated-by markers, bot
   signatures, or invented co-authors.

6. After each commit, verify the resulting message and load `inspect-git-state`
   to confirm the intended paths were committed and unrelated work remains intact.
