---
version: 1
slug: "src-app-coach-calendar-page-tsx"
primary_target: "src/app/coach/calendar/page.tsx"
related_targets: ["src/app/player/calendar/page.tsx","src/app/coach/calendar/hours/page.tsx"]
---

Scope: coach week calendar, working hours, player self-booking. Mode: Operate. Established world: Match shirt.

## Direction contract
- **THESIS:** Time is the playing field. The coach reads a whole week as one timetable; the player spends one shirt number on one time. Refuses the month-grid-with-dots default.
- **OWN-WORLD:** Claret session blocks, sky for what is done or selected, white for open hours, pale blue for closed hours. Karantina for headings only; times and dates in Assistant because Karantina 8 and 0 look alike.
- **STORY:** Coach sees gaps and fills them. Player sees what they have, picks a day, a time, and what it costs, then confirms.
- **FIRST VIEWPORT:** Coach: week title, previous/next, Book session, then the timetable (seven columns on a computer, one day plus a seven-day strip on a phone). Player: sky band with upcoming sessions, then the day strip.
- **FORM:** Timetable and day strip. seed: none (pinned) "Extend the chosen look, do not pick a new direction"
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
