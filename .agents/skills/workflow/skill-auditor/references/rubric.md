# Skill Audit Rubric

Score each applicable dimension from 0 to 4: 0 = absent or unsafe, 1 = major
problems, 2 = mixed, 3 = sound with minor gaps, 4 = strong and evidenced.
Use N/A for inapplicable dimensions and unknown when evidence is insufficient;
neither contributes points or the denominator. Cite evidence and explain any
score below 3. Do not treat an untested assertion as a verified outcome.

| Dimension | Assess |
| --- | --- |
| Specification and discovery | Valid frontmatter, naming, discovery and compatible referenced paths. |
| Activation | Specific task and conditions; plausible positive and negative triggers. |
| Correctness and safety | Accurate, consistent, version-aware guidance and appropriate boundaries. |
| Execution and efficiency | Actionable decisions, justified steps, bounded tool use, no needless repetition. |
| Context and disclosure | Essential instructions in the body; focused, discoverable optional resources. |
| Maintainability and portability | Clear ownership, local convention and platform compatibility, minimal assumptions. |
| Verification | Observable acceptance criteria and proportionate checks for the skill's risks. |

Calculate `100 * sum(points) / (4 * scored dimensions)` and report the fraction
as well as the rounded score. Mark the result provisional if any dimension is
unknown. Scores are a navigation aid, not proof of quality: flag high-risk
security or correctness findings regardless of the total. For collections use
the same dimensions for every skill; separately report overlap, conflicts,
loading relationships, scope, and recommended disposition with evidence.

Prioritize by likely harm and scope: critical security/data-loss or authorization
problems first, then correctness and activation failures, then measurable or
credible efficiency and maintainability opportunities. Describe expected impact
as a hypothesis unless supported by comparable benchmark results.
