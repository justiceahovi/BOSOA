# Intelligent Quiz & Test Generator — Architecture Blueprint

## 1. Overview
A web app where teachers create quizzes (manually or AI-generated from uploaded materials), students take them online, and multiple-choice/true-false are auto-graded while short answers are AI-graded with teacher override.

## 2. Tech Stack (recommended — simple, free-tier friendly, solo-buildable)

| Layer | Choice | Why |
|---|---|---|
| Framework | Next.js 14+ (App Router, TypeScript) | Single repo for frontend + backend (API routes), easy for agents to scaffold |
| Database | SQLite (dev) → Postgres (optional later) | Zero-config for a school project, Prisma makes swapping trivial |
| ORM | Prisma | Type-safe schema, easy migrations |
| Auth | NextAuth.js (Credentials provider) | Simple username/password, no email service needed |
| AI Provider | Groq API (free tier, e.g. llama-3.1-70b or similar) | Fast, free, good enough for question generation & grading |
| File parsing | `pdf-parse` (PDF), `mammoth` (Word), native (text) | Extract raw text from uploads before sending to AI |
| Styling | Tailwind CSS | Fast to build, agent-friendly |
| Hosting | Vercel (app) — note: SQLite needs a persistent disk (e.g. Vercel + Turso, or Railway) | Free tier suitable for school project |

## 3. Core User Roles
- **Teacher**: create quizzes, upload materials, set generation params, view results/analytics, override AI grades
- **Student**: log in, view assigned quizzes, answer questions, see instant results (for auto-graded parts)

## 4. Data Model (Prisma schema outline)

```
User { id, username, passwordHash, role [TEACHER|STUDENT], createdByTeacherId (nullable, set for students), createdAt }

Material { id, teacherId, filename, fileType, extractedText, uploadedAt }

Quiz {
  id, teacherId, title, subject, topic,
  difficulty [EASY|MEDIUM|HARD],
  numQuestions, sourceMaterialId (nullable),
  timeLimitMinutes (nullable),
  createdAt, isPublished
}

Question {
  id, quizId, type [MCQ|TRUE_FALSE|SHORT_ANSWER],
  text, options (JSON, for MCQ),
  correctAnswer, explanation (nullable),
  difficulty, order
}

QuizAssignment { id, quizId, studentId, accessCode (nullable), dueDate (nullable) }

Attempt {
  id, quizId, studentId, startedAt, submittedAt,
  questionOrder (JSON array of question IDs, randomized at start),
  score, maxScore, status [IN_PROGRESS|SUBMITTED|GRADED]
}

Answer {
  id, attemptId, questionId, studentAnswer,
  isCorrect (nullable — null until graded),
  aiGradeScore (nullable), aiGradeFeedback (nullable),
  teacherOverrideScore (nullable), teacherOverrideNote (nullable)
}
```

## 5. Key Workflows

### A. Teacher creates a quiz
1. Teacher logs in → "Create Quiz"
2. Chooses: manual entry OR AI-generated
3. If AI-generated: selects subject, topic, difficulty, number of questions, question type mix, and (optionally) a previously uploaded Material as source
4. System calls Groq API with a structured prompt → returns JSON array of questions
5. Teacher reviews/edits generated questions, can regenerate individual questions, then publishes

### B. Teacher uploads material
1. Upload PDF/Word/text file
2. Backend extracts text (pdf-parse / mammoth)
3. Store extracted text in `Material` table
4. Material becomes selectable as a source for AI generation

### C. Student takes quiz
1. Student logs in → sees assigned quizzes
2. Starts attempt → questions rendered one by one or as a list
3. Submits → MCQ/True-False graded instantly (string match against `correctAnswer`)
4. Short answers sent to Groq API for AI grading (semantic comparison vs `correctAnswer` + rubric) → score + feedback stored
5. Results page: shows score immediately; short-answer scores marked "AI-graded, pending teacher review" until teacher confirms/overrides

### D. Teacher grades/reviews
1. Teacher views attempt results
2. For short answers, sees AI score + feedback, can override score and leave a note
3. Final score recalculates on override

## 6. API Routes (Next.js App Router)

```
/api/auth/[...nextauth]        — login/session
/api/materials                 — POST upload, GET list
/api/materials/[id]            — GET extracted text
/api/quizzes                   — POST create, GET list
/api/quizzes/[id]              — GET, PATCH, DELETE
/api/quizzes/[id]/generate     — POST → calls Groq, returns questions
/api/quizzes/[id]/publish      — POST
/api/attempts                  — POST start attempt
/api/attempts/[id]/submit      — POST → triggers grading
/api/attempts/[id]             — GET results
/api/answers/[id]/override     — PATCH teacher override
```

## 7. AI Prompt Contracts (for Groq calls)

**Question generation prompt must return strict JSON:**
```json
{
  "questions": [
    {
      "type": "MCQ",
      "text": "...",
      "options": ["A", "B", "C", "D"],
      "correctAnswer": "B",
      "explanation": "..."
    },
    {
      "type": "TRUE_FALSE",
      "text": "...",
      "correctAnswer": "True"
    },
    {
      "type": "SHORT_ANSWER",
      "text": "...",
      "correctAnswer": "model answer / rubric",
      "explanation": "..."
    }
  ]
}
```

**Grading prompt (short answer) must return strict JSON:**
```json
{
  "score": 0.0,
  "maxScore": 1.0,
  "feedback": "short explanation of grading decision"
}
```

## 8. Build Phases (matches progress tracker)
1. Project scaffold + DB schema + auth
2. Teacher: material upload + text extraction
3. Teacher: manual quiz creation (CRUD)
4. AI question generation (Groq integration)
5. Student: login + take quiz flow
6. Auto-grading (MCQ/True-False) + instant results
7. AI grading (short answer) + teacher override UI
8. Polish: dashboards, analytics, styling

## 9. Confirmed Decisions
- **Student accounts**: created by the teacher (teacher account-management UI: add student username/password, assign to class/quiz). No public self-registration.
- **Time limits & randomization**: Quizzes support an optional time limit (minutes, set by teacher per quiz) and randomized question order per student attempt. Add `timeLimitMinutes` (nullable int) to `Quiz` model; randomize order at attempt-start time (store the randomized order on the `Attempt` record, e.g. `questionOrder` JSON array of question IDs, so it's consistent if the student reloads).

## 10. Open Items to Decide During Build
- Exact Groq model name/availability (check current free-tier model list at build time)
