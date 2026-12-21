# Project Guidance

## User Preferences

- Fence Duel: cute 2D cartoon canvas art, mobile-first, no external image URLs.
- All gameplay tuning values live in one GAME_CONFIG object; match state stays separate from rendering.
- Cute cartoon canvas art with literal colors, mobile-first layout, no external image URLs.
- Keep the single GAME_CONFIG tuning object and the turn-based hot-seat structure.
- Wind must stay hidden: no numeric wind readout, only visual cues (fence flag/ribbons, drifting clouds and streaks).
- The aim arrow shows only the starting launch angle, never a predicted landing trajectory.
- Keep the exact wind number hidden; show only direction and rough strength.
- Keep all visuals drawn on an HTML5 Canvas with cartoon shapes and no external image URLs.
- Keep the single GAME_CONFIG tuning object and the local 2-player hot-seat structure; no AI opponent or difficulty levels.
- Keep the calibrated throw physics, mobile no-scroll layout and clean GAME_CONFIG structure when adding features.
- All game art is drawn procedurally on the canvas; no external image URLs.
- Keep the existing v4 cartoon visuals, animations, wind indicator and the two special skills intact in both local and online play.
- Online PvP requires Internet Identity sign-in; Local 2P Practice stays fully offline.
- Keep the frontend modular so wagers, an admin panel, UI tweaks and new skills are easy to add.
- Do not change gameplay behavior, login flow or visual layout when refactoring.

## Accepted Requirements

[Filled after each deployed build — what the user asked for and the build delivered]

## Verified Commands

- **typecheck**: `pnpm typecheck`
- **fix**: `pnpm fix`
- **build**: `pnpm build`

## Learnings

- Biome's useExponentiationOperator is an unsafe fix: pnpm fix will not rewrite Math.pow, so write a ** b by hand.
- The stage frame uses an aspect ratio matching the logical canvas (1200x1000 -> aspect-[6/5]) inside a flex-1 wrapper so no beige vertical gaps appear above or below the canvas.
- Charge release: keep the throw button enabled while charging and own release on window pointerup/pointercancel; a disabled button swallows pointerup.
- Window pointerup release must call releaseCharge() unconditionally; a React-state mirror is stale before re-render and drops the throw.
- Never setPointerCapture on a hold-to-charge button; let window pointerup/pointercancel own release so a drag-off still throws.
- Triple Spread turn-end must gate on survivors.length === 0 after anyResolved, not on the first collision.
- Wind chevron apex must sit ahead of the arms along dir (bx + dir*7) to match the arrow tip direction.
- Giant shake weight lives in HitReaction.magnitude (14 vs 6) consumed by renderStage's translate.
- Projectile radius must be per-projectile (not the module constant) so Giant scaling flows through physics collision and render.
- Generated backend enums (SkillId, MatchStatus) are value enums: import them from @/backend and compare with SkillId.giant, never string literals.
- Do not redeclare backend binding types in frontend files; import them from @/backend or the bindings check fails.
- The rAF game loop effect must depend on the canvas element (callback ref into state), not an empty dependency array, or the loop never starts.
- Backend physics and the frontend replay must share identical integer fixed-point constants (SCALE, COS_TABLE, MIN/MAX_SPEED, collision boxes) for deterministic online throws.
- Room code generation must derive its modulo base from the alphabet size; a hardcoded %36 over a 32-char alphabet traps with 'Array index out of bounds'.
- Lobby room state must be read back with getRoom(code) on each poll; hard-coding room: null leaves the room panel unmounted.
- Frontend layout: src/game/{config,types,physics,renderer,state,useGameLoop}.ts, src/screens/{HomeScreen,OnlineLobby,GameScreen}.tsx, src/components/ (GameStage, HpBar, PlayerPill, LocalGame, online/*), src/hooks/, src/lib/.
- All gameplay tuning lives in src/game/config.ts (world 1000x500, gravity, wind, damage, skill multipliers, colors, animation timings); src/lib/replay.ts keeps its own fixed-point constants because they mirror the Motoko simulation.
- src/game/types.ts is a leaf module importing only @/backend; a value enum re-exported from it needs a value import, not `import type`.
- OnlineLobby keeps a reserved wager/balance slot so wager tiers and a balance display can be added without restructuring.
- A lobby poll reading a room via `public query func` can return a stale pre-cancel room; declaring the read as `public shared func` makes it observe the committed update.
- Backend modules: src/backend/Types.mo (shared types), Physics.mo (deterministic projectile/wind/collision/damage), Matchmaking.mo (queue, 6-char rooms, turn/timeout), main.mo (state + mixin includes + OQL Expose only).
- The public Candid interface in src/backend/dist/backend.did is the contract: 18 methods, and getRoom must stay an update (public shared func) so lobby polling sees just-committed changes.
- Match's Candid shape is frozen; wager/payout data must live in a separate escrow store keyed by match id rather than new Match fields.
- Migration files under src/backend/migrations redeclare their own OldActor/NewActor types and are not imported by main.mo, so type module refactors do not touch them.
- After any backend change run mops check, mops build, pnpm bindgen, then pnpm typecheck so the frontend bindings stay in sync.
