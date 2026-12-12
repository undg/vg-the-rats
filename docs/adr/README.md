# Architecture Decision Records

Architecture Decision Records (ADRs) document significant architectural choices, their context, alternatives, and consequences. They help future contributors understand why a decision was made and how to apply it.

## Structure

Keep ADRs in this directory using sequential, zero-padded filenames and a short action-oriented title, for example `0001-choose-networking-approach.md`. List each ADR in the index below.

Each ADR should include:

1. A title and frontmatter with `status`, `date` (YYYY-MM-DD), and `decision-makers`.
2. **Context:** the problem, constraints, and reasons for making the decision.
3. **Options:** the alternatives considered and their trade-offs.
4. **Decision:** the chosen approach and concrete implementation constraints.
5. **Consequences:** benefits, costs, risks, and actionable follow-up work.
6. **Non-goals:** what the decision deliberately does not cover.

Write enough detail for a contributor or coding agent to act without guessing. Remove optional sections that do not apply rather than leaving placeholders.

## Lifecycle

Start decisions as `proposed` and discuss them before marking them `accepted` or `rejected`. Mark an accepted decision `deprecated` if it no longer applies. If a new decision replaces it, mark the old ADR `superseded` and link both records to each other. Preserve historical context; append dated learnings rather than rewriting history.

## Index

1. [Reuse walking for roof escapes and restrict cat pursuit to floor rats](0001-reuse-walking-for-roof-escapes.md) — accepted.
2. [Model object clearance and risk–reward behavior](0002-model-object-clearance-and-risk-reward.md) — proposed.
