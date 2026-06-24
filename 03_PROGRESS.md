# Build Progress Tracker

Update this file after every phase. Agents should read it before starting work and update it before finishing.

**Project**: Intelligent Quiz & Test Generator
**Stack**: Next.js (TypeScript) + Prisma/SQLite + NextAuth + Groq API + Tailwind

---

## Status Legend
- [ ] Not started
- [~] In progress
- [x] Done

---

## Phase 1 — Project Scaffold + DB + Auth
- [x] Next.js project scaffolded (App Router, TypeScript, Tailwind)
- [x] Prisma + SQLite configured
- [x] Full data model implemented (Section 4 of architecture doc, incl. timeLimitMinutes, questionOrder, createdByTeacherId)
- [x] Initial migration run
- [x] NextAuth credentials provider working (TEACHER/STUDENT roles)
- [x] Route protection middleware (teacher vs student areas)
- [x] Demo teacher account seeded
- **Notes / blockers:** Downgraded to Prisma 5 to avoid driver adapter complexities with NextAuth on Windows.

## Phase 2 — Teacher: Material Upload + Text Extraction
- [ ] Upload form (PDF, .docx, .txt)
- [ ] Text extraction working (pdf-parse, mammoth)
- [ ] Materials stored in DB
- [ ] Material list view with preview
- [ ] Error handling for failed parses
- **Notes / blockers:**

## Phase 3 — Teacher: Manual Quiz Creation
- [ ] Quiz create form (title, subject, topic, difficulty, time limit)
- [ ] Manual question add/edit/delete (MCQ, TRUE_FALSE, SHORT_ANSWER)
- [ ] Question reordering
- [ ] Draft/Publish state + publish validation
- [ ] Teacher dashboard quiz list
- **Notes / blockers:**

## Phase 4 — AI Question Generation
- [ ] Groq API client set up (env var key)
- [ ] /api/quizzes/[id]/generate implemented
- [ ] JSON contract parsing + validation + retry logic
- [ ] Material used as source context (chunking if needed)
- [ ] Regenerate single question / regenerate batch UI
- [ ] Confirmed current Groq free-tier model name
- **Notes / blockers:**

## Phase 5 — Student: Login + Take Quiz Flow
- [ ] Teacher can create student accounts
- [ ] Teacher can assign quizzes to students
- [ ] Student dashboard (assigned/in-progress/completed)
- [ ] Randomized question order generated + stored per attempt
- [ ] Timer + auto-submit on timeout
- [ ] Answer autosave during attempt
- [ ] Submit flow
- **Notes / blockers:**

## Phase 6 — Auto-Grading + Instant Results
- [ ] MCQ/True-False auto-graded on submit
- [ ] Instant partial score shown to student
- [ ] Short answers marked "pending AI grading"
- **Notes / blockers:**

## Phase 7 — AI Grading + Teacher Override
- [ ] Short answers sent to Groq for grading
- [ ] aiGradeScore / aiGradeFeedback stored
- [ ] Final score updates after AI grading completes
- [ ] Teacher review/override screen
- [ ] Override recalculates final score
- **Notes / blockers:**

## Phase 8 — Polish
- [ ] Teacher analytics (avg score, completion rate, per-question accuracy)
- [ ] Student attempt history
- [ ] Consistent responsive styling
- [ ] Empty/loading/error states
- [ ] Final architecture-vs-build consistency check
- **Notes / blockers:**

---

## Open Questions Log
(Add any new question that comes up mid-build here, with date, instead of guessing.)

| Date | Question | Resolved? | Answer |
|---|---|---|---|
| | | | |

## Decisions Log
| Date | Decision |
|---|---|
| 2026-06-21 | Stack: Next.js + TypeScript + Prisma/SQLite + NextAuth + Groq + Tailwind |
| 2026-06-21 | Student accounts created by teacher, no self-registration |
| 2026-06-21 | Quizzes support optional time limit + randomized question order |
| 2026-06-21 | Short answers AI-graded via Groq, teacher can override |
