# Evaluation And Benchmark Protocol

## Define the cases

Create a versioned, reproducible case set per skill: positive and negative
activation prompts, ambiguous/boundary prompts, and representative real tasks.
Include expected observable outcomes, prohibited actions, acceptance criteria,
fixtures, environment, starting state and reset procedure. Include failure and
security cases where relevant. Define correctness grading before running trials;
use deterministic assertions where practical and documented human review for
judgment calls. Include counterexamples to over-activation and overfitting.

Compare three conditions:

1. **Baseline:** skill disabled and not discoverable, including duplicate copies.
2. **Original:** original skill installed and discoverable.
3. **Candidate:** proposed skill installed in the same position, without the
   original or another version of that skill discoverable.

Keep all other instructions, skills, tooling, task data and configuration
identical. Record hashes of prompts, skill and fixture versions, configuration
and starting repository state. Distinguish testing automatic activation from
explicitly loading a skill: do not force-load it in activation trials. Verify
actual availability and activation for every trial; a disabled skill that was
still loaded invalidates the baseline.

## Run safely

Use the same model/provider/version and reasoning settings, harness and tool
permissions for all conditions. Use fresh isolated sessions and equivalent
disposable repository states for each trial, with no external writes. Avoid
shared mutable caches and verify resets; record unavoidable differences. Use
repeated trials per case and condition, with a predeclared count and randomized
or balanced ordering. Record seeds if supported; do not promise determinism.
Do not silently substitute models or settings. If any control, isolation, or
instrumentation is unavailable, state the limitation and do not claim a
controlled comparison.

For each trial record condition, case and repetition, activation, task outcome,
acceptance checks, failures, retries, tool-call counts, wall duration, and input,
output and reasoning tokens **when the provider exposes them**. Record actual
usage separately from static size estimates; mark unavailable metrics unknown.
Include relevant transcripts and raw results without secrets. Do not fabricate
reasoning-token counts or expose private chain-of-thought.

## Analyze and report

Report case-level results and aggregates, including successes/trials, activation
false positives/negatives, latency and available token/tool-call distributions,
and failures. Include trial counts, variation and material confounders. Compare
correctness and safety before efficiency; do not recommend a shorter candidate
that regresses required behavior. Distinguish measured results, qualitative
observations and estimated impact. If no comparable trials ran, provide the
benchmark definition and say results are unavailable—not that an optimization
improved performance.
