# Design Brief

## Direction

Fence Duel — a warm, toy-like cartoon backyard where a Cat and a Dog lob striped balls over a wooden fence; now with an online PvP wing that keeps the exact same toy-box look.

## Tone

Playful toy-like cartoon: chunky rounded shapes, thick warm outlines, high-saturation daylight colors executed with conviction — a polished mobile mini-game, never a website. Online screens stay on-brand: same cream field, same cocoa bezels, same squishy buttons.

## Differentiation

The playfield is one hand-drawn cartoon diorama framed as a chunky "toy box" bezel. Online play reuses that bezel verbatim; the only new chrome is a sky-blue "online" accent and a big golden room-code plate that reads like a physical ticket.

## Color Palette

| Token      | OKLCH            | Role                                  |
| ---------- | ---------------- | ------------------------------------- |
| background | 0.955 0.028 88   | warm cream page field                 |
| foreground | 0.24 0.045 45    | deep cocoa text                       |
| card       | 0.995 0.012 92   | HUD pills / lobby cards / overlays    |
| primary    | 0.66 0.185 40    | coral-orange throw & Local Practice   |
| accent     | 0.78 0.155 78    | golden sun / power-bar / room code    |
| online     | 0.62 0.15 250    | sky-blue Online PvP actions & cue     |
| success    | 0.62 0.16 145    | HP healthy green                      |
| destructive| 0.6 0.21 20      | HP low / damage / inline errors       |
| code-surface | 0.97 0.02 90   | room-code plate fill                  |

## Typography

- Display: Bricolage Grotesque — title, mode-card labels, room code, winner headline, button labels
- Body: Nunito — HP numbers, wind/power readouts, principal, captions (rounded, friendly)
- Scale: title `text-3xl sm:text-5xl font-extrabold tracking-tight`, section `text-lg font-bold`, label `text-[11px] font-bold uppercase tracking-widest`, body `text-sm`, room code `text-4xl sm:text-5xl font-extrabold`

## Elevation & Depth

Flat cartoon layers with hard offset "sticker" shadows: HUD pills and lobby cards on soft `shadow-subtle`, canvas stage framed by a thick cocoa bezel (`stage-frame`), buttons carry a 3D bottom edge that compresses on press.

## Structural Zones

| Zone        | Background                  | Border                    | Notes                                        |
| ----------- | --------------------------- | ------------------------- | -------------------------------------------- |
| Home        | bg-background               | —                         | centered title + mascot, two stacked mode cards |
| Lobby card  | bg-card rounded-3xl         | border border-border      | three stacked sections, shadow-subtle        |
| Top bar     | bg-card, rounded-b-3xl      | border-b border-border    | centered title, subtle shadow (match)        |
| HUD row     | bg-background               | —                         | opponent pill left, wind center, you right   |
| Stage       | canvas (sky→grass)          | stage-frame cocoa bezel   | aspect 2/1 logical 1000x500, max-h constrained |
| Controls    | bg-background               | —                         | timer + skills + HOLD TO THROW, bottom-anchored |
| Overlay     | bg-foreground/60 backdrop   | —                         | winner card bg-card, centered, pop-in        |

## Spacing & Rhythm

Home and lobby center a single column `max-w-md` on mobile, `max-w-lg` on desktop with generous `gap-4`. Match screen keeps the tight mobile rhythm (`gap-2` HUD, `gap-3` controls) that relaxes on `sm:` (`gap-4`); stage grows, controls stay pinned, no scroll.

## Component Patterns

- Mode cards (Home): full-width `rounded-[1.75rem]` cards, icon + label + one-line hint; Local = coral, Online = sky-blue; press = translateY(4px) + compressed shadow.
- Buttons: `btn-3d` (coral) for primary throw/Local, `btn-3d-online` (sky) for Online actions; `rounded-2xl` secondary buttons for Copy / Cancel.
- Cards: HUD pills `rounded-2xl` bg-card `shadow-subtle`; active player's pill gets primary ring + slight scale.
- Badges: wind pill sky-tinted `rounded-full`; HP bar track `rounded-full` with green→coral fill; timer ring coral, turns destructive under 5s.
- Room code: `code-surface` plate, `room-code` utility (wide tracking), Copy button beside it.
- Errors: inline `text-destructive text-sm` under the offending input, never a toast.

## Motion

- Entrance: mode cards / lobby card `animate-fade-up` stagger; winner card `animate-pop-in`.
- Waiting: queue bar `shimmer-bar` + `animate-shimmer`; idle HOLD button `pulse-soft`.
- Hover: button lifts 2px, `transition-smooth`; press squashes 4px.

## Constraints

- All stage art is canvas-drawn cartoon shapes; no external image URLs, no emoji-as-artwork.
- Mobile-first: no page scrolling, no text selection or touch callout on controls.
- Physics uses fixed logical world 1000x500 scaled to fit; UI chrome uses OKLCH tokens only.
- No wagering, escrow, payouts or admin UI in this step.

## On-Screen Copy

Home: `Fence Duel` · `Local 2P Practice` · `Online PvP` · sign-in pill `Sign in` / principal short form when signed in.
Lobby: `Quick Match` · `Find Random Match` · `Cancel Queue` · `Custom Room` · `Create Room` · `Copy` · `Cancel Room` · `Join Room` · code input placeholder `Enter 6-character code` · errors e.g. `Room not found or expired`.
Match: `WIND` · `POWER` · `GIANT` · `TRIPLE` · `HOLD TO THROW` · turn countdown `30`→`0` · `Claim Timeout Win` · winner `You Win!` / `Opponent Wins!` · overlay `Back to Lobby`.

## Signature Detail

Every surface is a physical toy: the cocoa-bezel stage, the squishy 3D throw button, and the golden room-code plate you could tear off like a ticket.
