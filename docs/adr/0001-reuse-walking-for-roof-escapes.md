---
status: accepted
date: 2026-12-12
decision-makers: project owner
---

# Reuse walking for roof escapes and restrict cat pursuit to floor rats

## Context

Cage escapes previously jumped to a fixed point on the right, ignoring the pointer. The project owner requested normal walking across the roof, an automatic jump at its edge, and continued pointer steering after landing. Rats above floor level must remain safe from the cat; this rule should also support future activities.

## Options

1. Send a clicked destination with a separate jump command. This fixes direction with little movement code, but skips walking across the roof and introduces a separate control path.
2. Reuse walking input and acceleration on the roof, with an automatic edge transition. This preserves normal controls but requires roof boundary and airborne movement handling. Chosen.

## Decision

1. Use the existing held-pointer steering and server acceleration for both floor and roof walking. Project the pointer onto roof height (2 units) while on the roof so aiming matches the visible surface.
2. Accept movement input while free, on the roof, and jumping. Releasing the pointer stops input normally. During a jump, retain updated input for walking after landing; do not redirect the airborne trajectory.
3. Roof walking ignores floor obstacles. At the cage boundary (2.2 units from its center on either axis), launch from the crossed edge in the current velocity direction. Land beyond the cage's collision bounds plus the rat radius and 0.1 units clearance. Interpolate both horizontal axes over the existing 0.8-second jump and retain the existing visual arc.
4. Keep the server authoritative over transitions: roof → jumping → free. Remove the manual jump command. Score remains paused on the roof and during the jump.
5. Centralize floor eligibility in `isRatOnFloor` in `server/game.ts`. Only the `free` state is on the floor. Cat pursuit and capture target selection must use this predicate, excluding caged, carried, roof, and jumping rats. A rat becomes eligible immediately upon landing. Future activities must explicitly classify their states here rather than duplicating cat-specific exclusions.

## Consequences

1. Players use the same controls before, during, and after an escape; client and server must ship together because the manual jump message is removed.
2. Fixed airborne trajectories guarantee clearance even if input changes midair; steering changes take effect after landing.
3. Regression tests cover shared acceleration and stopping, edge launches in cardinal and diagonal directions, safe landing, continued walking, paused scores, and cat eligibility for every current state. These tests must accompany future state additions.

## Non-goals

New activities, arbitrary elevated platforms, jumping back onto the cage, airborne steering, changes to puzzles, and changes to cat carrying/delivery behavior are outside this decision.

## More Information

### 2026-12-12 — Subsequent implementation changes

The pointer-based roof walking and automatic edge jump remain in use, but parts of the original decision no longer describe current behavior in `server/game.ts`:

1. Jumps now last 0.4 seconds, rather than 0.8 seconds.
2. Cage-roof and fireplace rats lose 51 points per second, clamped at zero; jumping still pauses scoring.
3. Rats on sofas (including cat beds represented as sofa surfaces) are eligible for pursuit and capture. `isRatOnFloor` still means only the `free` state, but target selection also includes these raised rats.

[ADR 0002](0002-model-object-clearance-and-risk-reward.md) describes the safe versus risk–reward distinction but remains proposed. These notes record implemented behavior, not approval of that proposal or a rewrite of the original decision.
