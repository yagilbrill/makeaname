# Design

Look: **Match shirt** (club kit). Chosen by the user on 2027-01-01. Tokens live in `src/app/globals.css`.

## Idea
The number that matters most, sessions left, is worn on a shirt (`src/components/ui/shirt.tsx`). Filled claret means usable sessions; an outlined shirt with 0 means none. A package waiting for payment, expired or frozen counts as 0. Never use the shirt for a number without a visible label.

## Colour
| Token | Value | Use |
|---|---|---|
| `primary` | `#6d1231` claret | header, main buttons, key figures |
| `sky` | `#a5d8f3` | top band of a page, screen label, active state on claret |
| `bg` | `#ffffff` | page |
| `fg` / `muted` | `#2b0613` / `#674450` | text |
| `success`, `warning`, `danger`, `info` | see tokens | status only, always with a text label |

The ground is light because the coach uses the app outdoors.

## Type
- **Karantina 700** (`font-display`): page and section headings, session times, shirt numbers. Never below 30px.
- **Assistant**: everything else. Body 16px.

Both cover Hebrew and Latin.

## Layout
- Claret top bar with the business name and the screen label (coach or player) on every page. Bottom bar on phones.
- Home and player pages open with a full-width sky band (`band` utility). Other pages open with a large heading on white.
- Lists are ruled rows with the action at the end of the row. Avoid grids of boxed cards.
- Radius 5px for controls, 8px for panels. No shadows, gradients or blur.
- Logical properties only, so Hebrew and English share markup.

## Behaviour
- Cancel and other destructive actions are outlined, set apart, and need a reason or a second step.
- Unavailable actions say why.
- Forms use `ActionForm`, which keeps typed values after an error.
- Motion is limited to the shirt lifting on hover; reduced-motion is respected.
