---
version: 1
slug: "src-app-coach-programs-page-tsx"
primary_target: "src/app/coach/programs/page.tsx"
related_targets: ["src/app/coach/content/page.tsx","src/app/coach/sessions/[id]/page.tsx","src/app/player/program/page.tsx","src/app/player/content/page.tsx"]
---

Scope: training programs, learning topics, session summaries and the content library, for coach and player. Mode: Operate (player item page: Read). Established world: Match shirt.

## Direction contract
- **THESIS:** Training is a short list of things to work on, not a course catalogue. The coach writes once after a session; the player always sees what to do next. Refuses the thumbnail-card grid.
- **OWN-WORLD:** Claret for progress and action, sky band for the player's own program, ruled lists for everything else. Karantina for headings only; numbers, dates and percentages in Assistant.
- **STORY:** Coach sees who has no program first, then writes, then decides whether to share. Player sees progress, goals, what to do at home, then the coach's words.
- **FIRST VIEWPORT:** Coach: players with progress beside the topic list. Player: sky band with program name, progress and goals.
- **FORM:** Ruled lists and one plain form per task. seed: none (pinned) "Extend the chosen look, do not pick a new direction"
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
