# Design

Look: **Match shirt** (club kit). Chosen by the user on 2027-01-01. Tokens live in `src/app/globals.css`.

## Idea
The number that matters most, sessions left, is worn on a shirt (`src/components/ui/shirt.tsx`). Filled claret means usable sessions; an outlined shirt with 0 means none. A package waiting for payment, expired or frozen counts as 0. Never use the shirt for a number without a visible label.

## Colors
| Token | Value | Use |
|---|---|---|
| `primary` | `#6d1231` claret | header, main buttons, key figures |
| `sky` | `#a5d8f3` | top band of a page, screen label, active state on claret |
| `bg` | `#ffffff` | page |
| `fg` / `muted` | `#2b0613` / `#674450` | text |
| `success`, `warning`, `danger`, `info` | see tokens | status only, always with a text label |

The ground is light because the coach uses the app outdoors.

## Typography
- **Karantina 700** (`font-display`): page and section headings, shirt numbers. Never below 30px. Never for times or dates: its 8 and 0 look alike, so 18:45 reads as 10:45.
- **Assistant**: everything else, including times and dates (bold, large). Body 16px.

Both cover Hebrew and Latin.

## Layout
- Claret top bar with the business name and the screen label (coach or player) on every page. Bottom bar on phones.
- Home and player pages open with a full-width sky band (`band` utility). Other pages open with a large heading on white.
- Lists are ruled rows with the action at the end of the row. Avoid grids of boxed cards.
- Radius 5px for controls, 8px for panels. No shadows, gradients or blur.
- Logical properties only, so Hebrew and English share markup.

## Components
- **Button / ButtonLink** (`src/components/ui/button.tsx`): `primary` for the one main action, `secondary` outlined, `ghost` for quiet row actions, `danger` for cancel. Heights 36, 44, 48px.
- **Shirt** (`src/components/ui/shirt.tsx`): sessions left. Always with a label.
- **Field, Input, Select, Textarea, Toggle** (`src/components/ui/form.tsx`): label above, hint or error below.
- **ActionForm** (`src/components/ui/action-form.tsx`): every form that saves. Shows saving, saved and error states.
- **Badge** (`src/components/ui/badge.tsx`, `src/components/coach/status-badges.tsx`): status words only.
- **PageHeader** (`src/components/ui/page-header.tsx`): large title, one line of help, actions at the end.

## Calendar
- Coach week is a timetable: claret = booked, sky = completed, amber outline = cancellation to approve, white = working hours, pale blue = closed. Open times are dashed and start a booking.
- Seven columns from 1024px. Below that, a seven-day strip and one day, cropped to the hours in use.
- Player booking is day, then time, then a sky panel showing the shirt number after booking. Nothing is booked before its button.

## Behaviour
- Cancel and other destructive actions are outlined, set apart, and need a reason or a second step.
- Unavailable actions say why.
- Forms use `ActionForm`, which keeps typed values after an error.
- Motion is limited to the shirt lifting on hover; reduced-motion is respected.
