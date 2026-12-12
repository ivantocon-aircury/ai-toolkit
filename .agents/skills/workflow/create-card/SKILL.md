---
name: create-card
description: Use when the user explicitly asks to create a Kanban card or tracker issue. Refine their input using project and tracker context, present the draft, and create it in the appropriate destination.
---

# Create Card

Turn the user's notes into one actionable card that someone can pick up and
work on without asking for more context. An explicit `@create-card`
invocation requests creation, not just a draft, unless the user says otherwise.

## Understand The Request And Project

1. Identify the intended project and tracker from the request, project
   instructions, repository identity, and configured tracker tools. Prefer the
   project's documented integration (for example, an MCP tool or project CLI).
   Don't assume the repository and board share a name or that the first
   available tracker is the right one. Determine whether this workflow uses a
   board and columns, or an issue tracker without a board.
2. Read the relevant project docs and, when helpful, the smallest useful slice
   of code or tests. Keep the user's intended outcome and constraints separate
   from implementation guesses. Check accessible tracker templates and labels;
   review nearby examples only when useful. For a board-backed workflow, read
   its columns in displayed order. Search for existing cards or issues by topic
   and affected behavior before creating one, using a focused query.
3. Ask only when the target, scope, or expected outcome cannot be inferred
   safely. If there is a clear duplicate, return its reference and link rather
   than creating another card. If the overlap is uncertain or the request
   contains several independent outcomes, ask before choosing how to file it.
   If a required duplicate search or destination check is unavailable, report
   the limitation and stop rather than assuming no duplicate or destination.

## Diagnose Board Access

- Check the project's documented integration and other available supported
  options before concluding that the board is inaccessible. A denied command
  establishes only that the command was denied, not that all shell access or
  board access is unavailable. Respect permission decisions; don't retry the
  same denied operation or try to bypass them.
- If a documented integration requires an environment variable, an allowed
  shell check may test whether it is nonempty without printing its value or
  length. For example, replace `BOARD_TOKEN` below with the documented variable:

  ```sh
  if [ -n "${BOARD_TOKEN:-}" ]; then
    printf 'Board token is available\n'
  else
    printf 'Board token is not available\n'
  fi
  ```

  A present token does not establish that it is valid or that the board is
  accessible. Never include secrets in commands' output or card content.
- If access remains blocked, describe the specific integrations and checks
  attempted and their results, rather than claiming broader access is denied.
  Follow the draft and reporting guidance below.

## Refine The Card

Decide the card type (for example, bug, feature, task, or chore) from the
request and the board's taxonomy.

- **Title:** Use the project's language and style. Name the action or outcome
  and the affected behavior so the title is useful on its own. Don't add a
  reference the tracker will assign.
- **Description:** If the board or project has a template for this card type,
  use it and fill every section. Otherwise write a structured description
  with these sections, omitting one only when it truly doesn't apply:
  - **Context:** the problem or need and why it matters.
  - **Goal:** the expected outcome.
  - **Scope:** what's included and, when useful, what's explicitly out of
    scope.
  - **Acceptance criteria:** a short checklist of observable, testable
    results.
  - **For bugs:** steps to reproduce, actual versus expected behavior, and
    known environment details.
  - **Notes:** relevant evidence, links, affected areas, dependencies, and
    open questions.

  Mark non-blocking assumptions or unknowns explicitly rather than inventing
  facts, reproduction steps, or implementation requirements. Leave
  implementation choices to whoever works on the card unless the user
  specified them.
- **Labels:** Use the smallest useful set of existing labels (for example,
  type and affected area) based on the board's taxonomy. Don't create labels
  or guess priority, assignee, or dates. If no existing label fits, leave it
  unlabeled and explain why; ask if a required board field remains unresolved.
- Include only information appropriate for the board's audience. Omit secrets,
  personal data that is not needed, and unrelated repository content.

## Review The Draft And Destination

Show the complete proposed title, description (including acceptance criteria),
labels, and tracker destination before creating. Let the user request changes;
revise the draft and obtain confirmation of the resulting draft and destination
before the write. Follow any more stringent project approval rules.

For a board-backed workflow, define the default column: the column explicitly
named by the user, otherwise the repository's documented default Kanban column,
otherwise `Backlog`, and, if the board has none of those, its first intake
column in displayed order. Verify the default exists. Propose it even when the
user named it; offer it first as recommended and include other columns as
alternatives. If the named column doesn't exist, say so. If columns can't be
read, ask rather than relying on a tracker default.

For an issue-only workflow, identify the intended repository or tracker
destination and confirm the draft there without requiring a board or column.
If the user requested a board placement but it can't be determined, ask rather
than silently creating an unplaced issue.

Use the native question tool when available (see `ask-question`). If it is
unavailable, denied, or cannot represent the decision, use a conversational
fallback only when the host permits it; otherwise stop and report the blocker.
An unanswered, skipped, or unavailable prompt is not confirmation. When the
draft is too long for the question interface, show it in full in a readable
message and identify it precisely in the confirmation; never truncate material
the user needs to approve.

## Create And Verify

Create the card once in the confirmed destination, with a column when applicable.
Apply the selected labels and verify the saved title, description, destination,
and labels from the result or by reading back the card. If creation times out or
returns an ambiguous result, search for the card before attempting another
write. If the result remains uncertain, stop rather than risking a duplicate.

Return the confirmed reference, title, link, destination, applicable column, and
applied labels. If the tracker can't be determined or accessed, show the refined
draft and the missing detail or access needed. Clearly distinguish suggested
labels from applied ones, and never claim a draft was created on the tracker.
