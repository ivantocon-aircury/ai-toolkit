---
name: refine-card
description: Use when the user explicitly asks to refine, groom, or improve an existing Kanban card or issue by reference. Review the card and the repository, propose a ready-to-work rewrite that preserves the author's intent, and update the card only with user approval.
---

# Refine Card

Improve one existing card written by a person so someone can pick it up and
work on it without asking for more context. An explicit `@refine-card
<reference>` invocation requests a reviewed rewrite of that card. Refinement
clarifies the card; it doesn't implement it.

## Approval Rule

Reading the board is allowed without asking. Every board write needs explicit
user approval first, including editing the title, description, or labels and
adding comments. Ask with the native question tool (see `ask-question`),
showing the exact change. Approval covers only the action shown. If the user
declines, don't perform the action, and never claim a declined or unperformed
action happened.

## Resolve The Card

Prefer the project's documented board integration and its supported credential
handling; a board URL and token variable alone don't establish an authentication
method. Don't invent one. Check other available supported options before
concluding access is unavailable.

Don't use `printenv` or inspect token values or lengths. Avoid token presence
checks unless necessary and permitted; presence doesn't establish validity or
board access. Never expose secrets in commands, output, logs, or board content.
Respect permission decisions: don't retry a denied operation or bypass it. A
denied command doesn't establish that all shell or board access is unavailable.
If access remains blocked, report the specific integrations and checks
attempted, their results, and what access is needed.

1. Require a card reference or direct card link. If none is supplied, ask for
   one; don't pick a card from a column.
2. Find the intended board using the project's instructions, repository
   identity, and configured tracker tools. Don't assume the repository and
   board share a name. If the reference isn't found or is ambiguous, ask
   instead of falling back to another card.
3. Read the card's canonical reference, title, description, labels, status,
   comments, attachments, and linked cards, plus the board's card templates
   and labels. Note what the author asked for, in their own words. If tracker
   access is unavailable, stop and report what access is needed; don't refine
   from memory.

## Review The Card And Repository

- Separate the author's intended outcome and constraints from any solution
  they proposed. Keep the outcome; treat a proposed solution as a suggestion
  unless the card says it's required.
- Ground the card in the repository: read the relevant project docs, then the
  smallest useful slice of code, tests, and Git history for the affected
  behavior. Confirm that the behavior, names, and paths the card mentions
  exist. For bugs, check whether the described behavior still matches the
  code and whether it's already fixed.
- Search the board for duplicates and related cards by topic and affected
  behavior. For a clear duplicate, report it and ask before changing either
  card.
- If the card holds several independent outcomes, recommend a split and ask
  before creating new cards or narrowing this one.

## Refine

Decide the card type (for example, bug, feature, task, or chore) from the card
and the board's taxonomy.

- **Title:** Use the project's language and style. Name the outcome and the
  affected behavior so the title is useful on its own. Keep the reference.
- **Description:** If the board or project has a template for this card type,
  use it and fill every section. Otherwise use the same structure as
  `create-card`: **Context**, **Goal**, **Scope**, **Acceptance criteria**
  (observable, testable results), **For bugs** (reproduction steps, actual
  versus expected behavior, environment), and **Notes** (evidence, related
  cards, affected areas you confirmed in the repository, dependencies).
  Mark anything you couldn't confirm. Leave implementation choices to whoever
  works on the card unless the author specified them.
- **Open questions:** List what only the author or product owner can decide.
  Never invent requirements, numbers, or reproduction steps to fill gaps.
- **Labels:** Adjust only with existing board labels. Don't create labels or
  set priority, assignee, estimate, or dates unless the user asks.
- Include only information appropriate for the board's audience. Omit
  secrets, unneeded personal data, and unrelated repository content.
- Preserve the author's original text in an "Original request" section at the
  end of the description, or as a comment if the project prefers.

## Propose, Update, And Verify

Show the proposed title, description, label changes, and a short summary of
what changed and why, then ask for approval to update the card. Ask separately
before posting the open questions as a comment addressed to the author.
Don't delete existing comments or attachments, and don't move the card.

Apply each approved change once, then read the card back and verify the saved
title, description, and labels. If an update times out or the result is
ambiguous, read the card before writing again.

Return the reference, link, what was applied, the repository evidence used,
and the open questions. If the update is declined or can't be made, return the
refined draft and the reason, and never claim the card was updated.
