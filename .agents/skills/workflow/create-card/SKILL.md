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

- Prefer the project's documented integration and its supported credential
  handling; check other available supported options before concluding that the
  board is inaccessible. A board URL and token variable alone don't establish
  an authentication method. Don't invent one.
- Don't use `printenv` or inspect token values or lengths. Avoid token presence
  checks unless necessary and permitted; presence doesn't establish validity or
  board access. Never expose secrets in commands, output, logs, or card content.
- Respect permission decisions; don't retry a denied operation or bypass it.
  A denied command establishes only that the command was denied, not that all
  shell access or board access is unavailable.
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
  specified or confirmed them.
- **Labels:** Use the smallest useful set of existing labels (for example,
  type and affected area) based on the board's taxonomy. Don't create labels
  or guess priority, assignee, or dates. If no existing label fits, leave it
  unlabeled and explain why; ask if a required board field remains unresolved.
- Include only information appropriate for the board's audience. Omit secrets,
  personal data that is not needed, and unrelated repository content.

## Prepare An Implementation Handoff

When planning or a workflow selection has already taken place, include an
**Implementation Handoff** section, or use an appropriate section of the
project's template. Carry forward only relevant information needed by someone
working in a new session:

- The workflow explicitly selected by the user, using the project's own name;
  distinguish a recommendation or unresolved choice from a confirmed selection.
  Discover options and required gates from project documentation, not this skill.
- A concise plan or summary, confirmed decisions and constraints, relevant code
  locations and dependencies, completed phases, the next unfinished step, and
  outstanding questions. Record approval status and evidence when known; never
  imply that selecting a workflow approves its plan or other gates.
- Identify files generated for this task by the selected workflow from the
  conversation, existing artifacts, and project instructions.
  Include their paths and purpose, and attach those files to the card. Do not
  create planning files merely for attachment. Include essential context inline
  so the handoff is understandable without relying solely on attachments.

Review attachment contents for suitability for the board's audience. Do not
attach secrets, unrelated content, or files the user has not authorized sharing.
If an expected file is unavailable, unsafe to share, or attachment support is
unavailable, identify the missing artifact and blocker in the draft; do not
claim the handoff is complete. Omit the handoff section when there is no
relevant planning or selection to carry forward.

## Review The Draft And Destination

Show the complete proposed title, description (including acceptance criteria),
labels, tracker destination, and exact files to attach before creating. Let the
user request changes; revise the draft and obtain confirmation of the resulting
draft, destination, and attachments before the writes. Follow any more stringent
project approval rules.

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
Apply the selected labels and upload the approved files using the tracker's
supported integration. Verify the saved title, description, destination, labels,
and each approved attachment from the result or by reading back the card. If
creation or an upload times out or returns an ambiguous result, inspect or search
the tracker before attempting another write. If the result remains uncertain,
stop rather than risking a duplicate card or attachment. If an upload fails or
cannot be verified, report the existing card and each missing or unverified file
and the blocker; do not claim a complete handoff or create a replacement card.

Return the confirmed reference, title, link, destination, applicable column,
applied labels, and attachment results. If the tracker can't be determined or
accessed, show the refined draft and the missing detail or access needed.
Clearly distinguish suggested labels from applied ones, and never claim a draft
was created on the tracker.
