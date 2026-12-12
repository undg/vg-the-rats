---
status: proposed
date: 2026-12-12
decision-makers: project owner
---

# Model object clearance and risk–reward behavior

## Context

The room is gaining walls and furniture that affect placement, movement, scoring and cat behavior. Treating every object as only a floor obstacle cannot describe protected access, raised surfaces, or a sofa that both characters can use. Players use held-pointer steering on desktop and mobile; there must be no separate jump button. The server remains authoritative for movement, scores and cat decisions.

[ADR 0001](0001-reuse-walking-for-roof-escapes.md) excludes all raised rats from cat pursuit and pauses roof scoring. This proposal changes those rules: the sofa is a pursuable raised surface, and safe surfaces incur a penalty. The cage escape's existing pointer-based controls and automatic edge jump remain.

## Options

1. Implement each object's placement and interactions separately. This is direct for a small number of objects, but duplicates collision and scoring rules and makes future furniture inconsistent.
2. Express object-specific geometry and behavior using shared placement rules and explicit safe or risk–reward interactions. This makes the rules reusable and testable, but requires shared surface state and coordination across server and client. Chosen.

For cat navigation, a hand-authored waypoint graph is simpler at runtime but needs maintenance for each layout. A navigation mesh supports more complex geometry but adds tooling. A radius-aware A* grid automatically routes around rectangular walls and furniture without navmesh tooling; its grid resolution limits the size of navigable passages.

## Decision

1. Use one manually designed fixed layout initially. Future layouts are also individually designed, not randomly generated. Room placement and behavior must be described in shared, testable data, not inferred from rendered meshes.
2. Give each object a rectangular footprint and per-side placement clearance, including zero. The protected clearances keep other objects and walls out; they do not block character movement. Keep enough usable space for rats and the cat to move and chase. The milk bowl, sofa and fireplace protect their fronts and sides; their fronts face +Z and their backs face −Z in the initial layout. Clearances cover side strips, not diagonal corners; any rotated object must use appropriately rotated world-axis clearances. The fireplace's back has no clearance and sits against a room wall. Include interior walls as placement footprints, and validate each fixed layout, including access and intended floor connectivity.
3. Route the cat using A* within room bounds, accounting for the cat's collision radius and preventing diagonal corner cutting. Rats continue using pointer steering and collision sliding. Room walls can be composed from straight segments; place the final wall layout after the furniture interactions work.
4. Represent an object's raised surface and access independently of its visual model. Each surface must explicitly specify which characters can access it and whether rats there are targetable. Walking toward an accessible object initiates a jump without a new control; walking off a raised surface initiates a jump down. The server controls the transition and sends enough state for every client to render it.
5. Classify interactions by consequences, so later objects can reuse them:
   - **Safe hideout:** the cat ignores the rat; the rat loses three times the base score rate while on the surface, clamped at zero. The cage roof and fireplace are safe hideouts.
   - **Risk–reward location:** the rat earns the bonus multiplier of 670 instead of the normal free multiplier of 67, while the cat pursues at twice its current speed. The sofa and milk bowl are risk–reward locations. Rats and the cat can both access the sofa; the milk bonus applies when the rat touches or nearly touches the bowl.
6. Make the cat's doubled pursuit temporary: it must not permanently multiply its stored speed or affect delivery of a captured rat. Continue normal cage penalties and score clamping.

Current implementation defaults, subject to playtesting, are 2 world units of protected-side clearance and a milk-bowl proximity threshold of 0.3 units beyond the rat's radius. A rat using a risk–reward location is prioritized over ordinary floor rats; the nearest eligible rat wins within the same priority class.

## Consequences

1. Add server and client support for surface state, jumping onto and off objects, and reconnection while raised. Test target eligibility, scoring and input transitions for each surface.
2. Check fixed layouts against placement clearances and radius-aware pathfinding; playtest that protected sides are practically usable. Adjust clearance and proximity defaults if they do not produce the intended interactions.
3. A* may miss passages narrower than its grid resolution, so authored layouts must use wider corridors. Profile real layouts before adding caching.
4. Update the existing roof-scoring and floor-only pursuit tests to reflect the explicit safe versus pursuable surface rules. Keep cage puzzle progress and escape behavior intact.
5. Validate interaction and visibility on desktop and mobile. A server and client with matching surface-state support must be deployed together.

## Non-goals

Random room generation, a navigation-mesh toolchain, keyboard controls, independent jump buttons, and external furniture assets are outside this decision.

## More Information

### 2026-12-12 — Implementation and level-designer changes

This proposal remains unapproved. The implementation has adopted raised-surface interactions, safe-surface penalties, bonus scoring, and radius-aware A* navigation, but the fixed-layout and placement requirements above are no longer requirements for player-authored levels:

1. The game now has 20 persistent, editable level slots rather than a single fixed layout. The original layout seeds new slots only. See `shared/level-design.ts` and `server/level-store.ts`.
2. Editor data is validated for format, room-coordinate bounds, rotations, object IDs, and required object counts. It does not enforce protected-side clearances, fireplace wall placement, or floor connectivity. Do not add those restrictions based on this proposal; humans control placement in the designer.
3. Cat beds reuse sofa surface behavior: bonus scoring, cat access, and pursuit risk. Cage roofs and fireplaces remain safe surfaces with a score penalty.
4. Cat pursuit prioritizes risk–reward rats. Sofa or cat-bed occupancy doubles pursuit speed even when the selected target is elsewhere; bowl proximity doubles pursuit of that bowl rat. Sleeping and drinking activities finish before pursuit resumes. Captured-rat delivery does not receive the pursuit multiplier.

Desktop, mobile, and LAN playtesting remains outstanding as recorded in `README.md`. Implementation does not by itself establish acceptance of this ADR.
