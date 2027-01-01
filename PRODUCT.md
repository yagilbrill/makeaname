# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- **Coach (manager):** an independent soccer coach running a private coaching business. Uses the coach screens equally on a phone (between sessions) and on a computer (planning, payments, player records).
- **Players:** a mix of ages: kids, teens and adults. Parents may be the ones booking and paying for younger players.

## Product Purpose
Runs a private soccer coaching business: session packages, booking, cancellations, payments and player development. The coach handles the exceptions; routine work is automated.

## Positioning
Every session is tied to a package balance and a development program, so the coach and player share one record of what was paid for, played and learned.

## Operating Context
Two portals in one app: coach and player. In development they can run side by side, coach on port 3001 and player on port 3002. Users must always be able to tell whose screen they are on.

## Capabilities and Constraints
- Hebrew (RTL) by default, switchable to English (LTR) per user. Both must work on every screen.
- Israeli formatting: ILS, DD.MM.YYYY, Asia/Jerusalem, Sunday-first weeks.
- Payments are manual and confirmed by the coach until Grow is integrated.
- Build order after the redesign: players and packages, then booking and calendar, then training content, then the remaining roadmap in docs/implementation-status.md.

## Brand Commitments
- The product name (currently MakeAName) is not final and stays configurable, as does each coach's business name.
- The user asked for an innovative, top-quality interface that does not look dated.

## Evidence on Hand
Demo data only (supabase/seed.sql). There are no testimonials, customer figures or photographs; do not invent any.

## Product Principles
1. Always make it obvious whose screen this is.
2. Put what needs attention today first.
3. Explain why an action is unavailable.
4. Phone and computer are equally important for the coach.
5. A child, a parent and an adult should all understand the player screen.
