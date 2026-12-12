---
name: ask-question
description: Use when a user decision, confirmation, or preference is needed, or the user explicitly requests an interview or questions. Use the host's question tool when appropriate and respect its interaction and permission rules.
---

# Ask Question

For unsolicited clarification, investigate available context first and ask only
when a consequential decision remains unresolved. If the user explicitly asks
for an interview or questions, asking is itself the task; follow their requested
scope and style without repeating questions already answered.

Use the host's native question tool when appropriate and permitted. Follow the
user's request, repository instructions, and host interaction rules over these
defaults.

## Investigate First

Before asking, inspect the user's request, repository instructions, relevant
code and configuration, established project conventions, and prior decisions in
the conversation. Prefer the smallest safe action supported by that evidence.

Do not ask merely because several technically valid approaches exist. Ask only
when the answer materially affects behavior, scope, security, data, cost, or an
irreversible operation and cannot be resolved from available context.

## When To Ask

- A requirement, scope, preference, environment, or strategy is ambiguous.
- A choice affects implementation, security, data, cost, or an irreversible
  operation.
- The user needs to confirm a discovered conflict, tradeoff, or next step.

Do not ask when repository instructions, the user's request, or established
project conventions already determine the answer. Make routine implementation
decisions without interrupting the user.

## How To Ask

1. Ask one decision per question unless choices are inseparable. Include the
   relevant facts, consequences, and exact action or material being approved in
   or clearly accessible from the question. Do not silently truncate material
   needed for a decision.
2. Offer choices when useful, with short, concrete labels and meaningful
   consequences. Recommend an option first only when there is a defensible
   recommendation; otherwise present neutral choices.
3. Use the host tool's actual capabilities for free-text and custom responses.
   Do not add a separate custom-answer option if the tool already supplies one.
4. Wait for an actual response before taking the dependent action. A skipped,
   cancelled, or unanswered question is not approval.

## Unavailable Tool And Secrets

If the question tool is unavailable or cannot represent the decision, use a
conversational fallback only when the host permits it. If the tool or action is
denied, respect the permission decision; do not bypass it through another channel.
When no user can answer, or no permitted way to ask exists, continue only
independent work; report the blocker and stop any dependent action.

Never ask the user to paste credentials, tokens, or other secrets into chat or a
question-tool answer. Ask them to configure the secret through the project's
supported secret store, environment, or authentication flow, without revealing
its value. Request non-secret free text such as a reference or custom name
through a permitted channel supported by the host.
