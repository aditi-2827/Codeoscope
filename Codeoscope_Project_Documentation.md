# Codeoscope — Complete Project Documentation

> Full technical documentation for **Codeoscope**: a multi-language code
> visualization & learning platform with **dry run**, **step-by-step
> visualization**, and **rule-based time/space complexity analysis**.
>
> Companion files:
> - `Codeoscope_Presentation_Doc.md` — 1-min intro script, auth test cases, viva Q&A
> - `code-test-demo.md` — ready-to-copy demo programs (Python / Java / C)
> - `docs/*.puml` — PlantUML diagrams (DFD level 0/1/2, component, package)

---

## Table of Contents

1. Project Overview
2. Problem Statement & Gap Analysis
3. Objectives
4. Scope
5. Features
6. System Architecture
7. Tech Stack & Dependencies
8. Environment Variables
9. API Reference
10. Data Model (Database)
11. Custom Engines (The Core Logic)
    11.1 Trace Engine — how dry run & visualize work
    11.2 Dry Run Engine — the step table
    11.3 Complexity Engine — how complexity is computed
12. Execution & Sandboxing
13. Authentication & Security
14. Frontend Pages & User Flow
15. Setup & Installation Guide
16. Testing & Verification
17. Demo Programs
18. Known Limitations & Future Work
19. Viva / Presentation Quick Reference

---

## 1. Project Overview

**Codeoscope** is a web-based code visualization and learning platform. A user
writes code in one of five languages — **Python, JavaScript, Java, C, or C++** —
and Codeoscope:

1. **Runs** the code and shows output, execution time, and memory usage.
2. **Dry Runs** the code — a row-by-row table where every row is one execution
   step showing the source line, all variables, the call stack, accumulated
   output, and an auto-generated explanation.
3. **Visualizes** the execution — a step player that highlights the current
   line in the code and shows variables, arrays (objects), and output per step.
4. **Analyzes complexity** — automatically computes **time & space
   complexity** (best / average / worst case) with a plain-English explanation.

The most important design decision: **the tracing engine and the complexity
analyzer are 100% rule-based, written from scratch. No AI/LLM is used for the
core features.** Every step shown to the student is a *real* execution state,
so it is always accurate and explainable.

---

## 2. Problem Statement & Gap Analysis

**Problem:** Students learning programming struggle to understand what their
code actually *does* inside the machine — how variables change, how loops
iterate, when functions are called, and how fast/space-hungry their algorithm
is.

**Existing tools and their gaps:**

| Tool | Limits |
|---|---|
| **Python Tutor (pythontutor.com)** | Only **Python and JavaScript**; step viewer only; **no complexity analysis**; cloud-only; limited UI for multidim structures. |
| **Programiz / GeeksforGeeks compilers** | Primarily **online compilers**; languages are on **separate pages**; no step visualization tied to the source. |
| **Online Judges (LeetCode-style)** | Test-based judging; no teaching-focused dry-run table; no in-place visualization. |
| **IDE debuggers** | Require setup/breakpoints; not beginner friendly; not browser-based. |

**Gap we fill:** one single platform that combines, for **five languages**
simultaneously:
- ✅ Multi-language step-by-step execution tracing
- ✅ Dry-run table (like a hand-written exam dry run)
- ✅ Visualize (line highlight + live variables/arrays/output)
- ✅ Rule-based complexity analysis (time + space, best/avg/worst)
- ✅ Self-hostable / offline-capable (frontend + backend + Judge0 in Docker)
- ✅ Transparent — no AI guesswork

---

## 3. Objectives

1. Build a custom **code instrumentation/tracing engine** that captures exact
   execution steps for Python, JavaScript, Java, C, and C++.
2. Provide a **Dry Run** table and a **Visualizer** built on the same trace.
3. Build a **rule-based static analyzer** for time/space complexity with
   explanations (no AI).
4. Secure the app with full **authentication**: email confirmation,
   disposable-email blocking, password/name/email validation, rate limiting.
5. Provide **run history** so users can save, reload, rename, and delete codes.
6. Execute all user code safely in a **sandbox** (Judge0 / Docker).

---

## 4. Scope

### In scope
- Web editor with syntax highlighting (Monaco) for Python, JS, Java, C, C++.
- Run code (with optional standard input), show output/time/memory.
- Dry run & visualize for Python, JavaScript, Java, C (+ C++ tracing).
- Complexity analysis for Python, JavaScript, Java, C.
- Authentication (Supabase) + run history (save/load/delete/rename).
- Local execution via self-hosted Judge0.

### Out of scope (current version)
- Full multi-function visualization for C++ `cout` (C++ output shown on the
  final step only).
- GPU/parallel code visualization.
- Multi-user collaborative editing.

---

## 5. Features

| Feature | Description |
|---|---|
| **Monaco editor** | VS Code-style editor with language-specific syntax highlighting, format button, tab-size handling. |
| **Run code** | Executes via Judge0; returns stdout, stderr, compile errors, CPU time, memory, and a success/error status. |
| **Dry Run** | Table of every execution step: step no., line no., source snippet, variables, call stack, output, and auto explanation (with → arrows). |
| **Visualize** | Step player: play/pause/next/prev/slider; highlighted current line; panels for locals, globals, objects (arrays), return values, and per-step stdout. |
| **Complexity analysis** | Time & space, best/average/worst, per-function breakdown, plain-English explanation. Driven by a static rule engine. |
| **Custom input (stdin)** | Text area to provide program input before running. |
| **Sample code loader** | One-click load of a demo program per language. |
| **History** | Save current code, list saved snippets, delete, rename/update, load back into the editor. |
| **Authentication** | Sign up / sign in with email confirmation, resend confirmation, validation with inline errors, guarded actions (visualize/etc. require login). |
| **Responsive dark UI** | Custom CSS modules, no heavy UI framework. |

---

## 6. System Architecture

```
┌───────────────────────────────  BROWSER (Next.js :3000)  ───────────────────────────────┐
│  /login  /register   → Supabase Auth (email/password)                                    │
│  /editor               → Monaco editor + Run + Dry Run + Visualize + Complexity + History│
│  /history              → saved snippets list                                              │
│  /auth/callback        → exchanges auth code for session                                  │
└───────────┬───────────────────────────────┬──────────────────────────────┬───────────────┘
            │ REST (fetch, Bearer JWT)      │                              │
┌───────────▼───────────────────────────────▼──────────────────────────────▼───────────────┐
│                             EXPRESS BACKEND (:5000)                                      │
│  middleware/auth.js   → verifies Supabase JWT → req.user (does not block)                │
│  limiting             → express-rate-limit (30 req/min on execute/visualize/dryrun)      │
│  helmet()             → secure headers       cors → localhost:3000, 5173                 │
│  body limit           → 50 KB JSON                                                        │
│                                                                                          │
│  /api/execute         → Judge0 sandbox (stdout, stderr, compile, time, memory)           │
│  /api/visualize       → traceEngine → { steps }                                          │
│  /api/dryrun          → traceEngine → dryRunEngine → { dryRun }                          │
│  /api/complexity      → complexityEngine (static, rule-based) → { time, space, ... }     │
│  /api/history         → Supabase `snippets` table (CRUD, user-scoped)                    │
│  /api/auth/validate*  → server-side validation endpoints                                 │
│  /api/health          → status check                                                      │
└────────────┬────────────────────────────────────────┬────────────────────────────────────┘
             │ executes instrumented code             │ saves/loads
┌────────────▼───────────────┐            ┌───────────▼─────────────────────────────────────┐
│  JUDGE0 (Docker :2358)     │            │  SUPABASE (PostgreSQL + Auth)                   │
│  - secure sandbox          │            │  - users / sessions                             │
│  - 60+ languages           │            │  - snippets table (id,user_id,name,language,     │
│  - status: Accepted / CE / │            │    code, created_at)  with RLS                │
│    RE / TLE / MLE / etc.   │            │  - email confirmation (Gmail SMTP configured)   │
└────────────────────────────┘            └─────────────────────────────────────────────────┘
```

The PlantUML diagrams in `docs/` (`dfd-level-0/1/2.puml`, `component-diagram.puml`,
`package-diagram.puml`) formalize the data flow and decomposition.

---

## 7. Tech Stack & Dependencies

### Frontend (`frontend/`)
| Package | Purpose |
|---|---|
| `next` 16.x (App Router) | Framework & routing |
| `react` / `react-dom` 19 | UI |
| `@monaco-editor/react` | Code editor |
| `@supabase/supabase-js` | Auth client (anon key) |
| `mermaid` | (installed) diagram rendering support |
| `typescript` / `eslint` / `tailwind` | DX |

Scripts: `npm run dev` (next dev), `npm run build`, `npm start`.

### Backend (`backend/`)
| Package | Purpose |
|---|---|
| `express` 4 | REST API |
| `cors` | CORS for localhost:3000 / 5173 |
| `helmet` | Security headers |
| `express-rate-limit` | Rate limiting on heavy routes |
| `axios` | Judge0 API calls |
| `dotenv` | `.env` config |
| `@supabase/supabase-js` | Supabase admin/SERVICE-ROLE client + token verify |

> Note: `@anthropic-ai/sdk` appears in `package.json` but is **not used** by any
> backend code — the tracing and complexity engines are fully self-contained
> and rule-based.

---

## 8. Environment Variables

### Backend `.env` (`backend/.env`)
```
PORT=5000
SUPABASE_URL=https://<project>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<service_role_key>   # NEVER expose to the browser
```

### Frontend `.env.local` (`frontend/.env.local`)
```
NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon_key>
NEXT_PUBLIC_API_URL=http://localhost:5000
```

### Supabase dashboard configuration
- **Auth providers:** Email enabled.
- **Emails:** Confirmations sent via **Gmail SMTP** (custom SMTP configured on
  the Supabase dashboard).
- **Email templates:** confirm signup, reset password.

---

## 9. API Reference

Base URL: `http://localhost:5000/api`

| Method | Endpoint | Auth | Body | Response |
|---|---|---|---|---|
| POST | `/execute` | — | `{ language, code, stdin? }` | `{ status, errorType, stdout, stderr, time, memory }` |
| POST | `/visualize` | — | `{ code, language, stdin? }` | `{ steps: [{ step, line, event, func, globals, locals, objects, stdout, returnValue?, error? }] }` |
| POST | `/dryrun` | — | `{ code, language, stdin? }` | `{ dryRun: [{ step, line, event, code, variables, callStack, output, explanation, returnValue?, error? }] }` |
| POST | `/complexity` | — | `{ code, language }` | `{ timeComplexity, spaceComplexity, bestCase, averageCase, worstCase, explanation, breakdown[] }` |
| GET | `/history` | Bearer JWT | — | array of `{ id, name, language, code, created_at }` |
| POST | `/history/save` | Bearer JWT | `{ name, language, code }` | saved snippet (201) |
| DELETE | `/history/:id` | Bearer JWT | — | `{ success: true }` |
| PATCH | `/history/:id` | Bearer JWT | `{ name?, code? }` | updated snippet |
| POST | `/auth/validate-email` | — | `{ email }` | `{ valid, reason? }` |
| POST | `/auth/validate-signup` | — | `{ firstName, lastName, email, password }` | `{ valid, errors, clean }` |
| GET | `/health` | — | — | `{ status: 'ok' }` |

### Common guards
- Missing `code`/`language` → **400**.
- Unsupported language → **400**.
- Code > 10,000 chars → **413**.
- Judge0 down → **503** (`docker-compose up -d`).
- Timeout 30s → **504**.
- Rate limit exceeded (30 req/min on execute/visualize/dryrun) → **429**.
- Not authenticated on history routes → **401**.

### Language IDs (Judge0)
`python` = 71 (Python 3.8.1) · `javascript` = 63 (Node 12.14.0) ·
`java` = 62 (OpenJDK 14) · `c` = 50 (GCC 9.2.0) · `cpp` = 54 (GCC 9.2.0 C++).

---

## 10. Data Model (Database)

### Users
Managed by **Supabase Auth** (`auth.users`). Custom user metadata:
```js
{ "first_name": "Aarav", "last_name": "Sharma" }
```

### `snippets` table
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | auto |
| `user_id` | uuid FK | references auth.users(id) |
| `name` | text | snippet title |
| `language` | text | python / javascript / java / c / cpp |
| `code` | text | source code |
| `created_at` | timestamptz | default now() |

**Row Level Security (RLS):** snippets are only readable/deletable by their
owner; every query filters `.eq('user_id', req.user.id)` as a second check.

---

## 11. Custom Engines (The Core Logic)

### 11.1 Trace Engine — `backend/engines/traceEngine.js`

This is the heart of the dry-run and visualizer. It executes the user's *real*
code and captures every step. Flow:

**Step 1 — Instrument.** The code is rewritten so each meaningful statement is
preceded by a trace call:
- **Python:** uses the built-in **`sys.settrace`** debugger hook — Python itself
  calls our trace function on every line, giving accurate line numbers,
  locals, call/return events, and exceptions. Output is captured and attached
  per step.
- **JavaScript:** injects a `__trace(<line>, ...)` call **before each
  statement**, and a final flush trace after the last statement so the last
  `console.log` is captured too.
- **Java:** a scope tracker computes the variables in scope at each line; a
  `__trace(line, "var", value, ...)` call emits a JSON step. Arrays are
  stringified (nested arrays via `Arrays.deepToString`). `System.out` is
  redirected into a buffer so each step carries the **output so far**.
- **C / C++:** same scope-tracker approach; helpers are emitted as a preamble
  **before `main()`** so the user's line numbers never shift. In C,
  `printf`/`puts`/`putchar`/`fprintf(stdout,…)` are intercepted via macros into
  a cumulative buffer → per-step output is accurate. C++ `cout` is not
  intercepted, so C++ output is attached to the final step only.
- Line numbers are preserved by **never prepending to the user source** and by
  injecting helpers inside the function/class at the right brace.

**Step 2 — Execute in a sandbox.** The instrumented code runs in Judge0 and
prints:
```
===__CODEOSCOPE_TRACE_START__===
[{"step":1,"line":13,"locals":{...},"stdout":""}, ...]
===__CODEOSCOPE_TRACE_END__===
```

**Step 3 — Parse.** The backend extracts the JSON between the markers, maps it
through post-processing (array strings like `"[5, 3, 9, 1]"` are converted back
into real arrays), and clamps to a cap of **MAX_STEPS = 60**.

**Step 4 — Serve.** Each step has `step, line, event, func, globals, locals,
objects, stdout, returnValue, error`. `/api/visualize` returns these directly;
`/api/dryrun` feeds them to the dry-run engine.

Design choice: **rule-based injection, zero AI.** Every value shown is a real
runtime value — nothing is predicted.

### 11.2 Dry Run Engine — `backend/engines/dryRunEngine.js`

Takes the raw trace steps and builds the user-facing table (the classic 8-step
dry-run method):
1. Initialize variables
2. Step through line by line
3. Track control flow (loops, conditionals, calls)
4. Maintain a **call stack** (supports recursion, backtracking, DP)
5. Note intermediate results
6. Accumulate stdout output
7. Highlight variable changes per step (diff vs previous step)
8. Auto-generate an **explanation** with `→` arrows, e.g.:
   - loop/condition lines → `"Check: for i in range(n) · i → 2"`
   - output lines → `"Output → sum=18"`
   - calls → `"→ Enter sumArray(arr=[...], n=4)"`
   - returns → `"← sumArray() returns 54"`

Values are serialized smartly: 2D arrays show as rows, long arrays truncate
with `…`, nested objects are limited by depth.

### 11.3 Complexity Engine — `backend/engines/complexityEngine.js`

A **static, rule-based** analyzer with 5 layers (no execution, no AI):

| Layer | Purpose |
|---|---|
| **1. Structural parser** | Builds a Control-Flow Tree (functions, `for`/`while`/`do-while`, conditionals, calls) for Python (indent-based) & C/Java/JS (brace-based). |
| **2. Library database** | 70+ known operation costs — e.g. `list.append` O(1), `list.sort`/`sorted` O(n log n), `min`/`max`/`sum` O(n), dict get/set O(1), `heapq.heappush` O(log n), `bisect` O(log n), Java `containsKey` O(1), `substring` O(n), C `qsort` O(n log n). |
| **3. Pattern recognition** | 12+ algorithm patterns with known complexity: Binary Search O(log n), Two-Pointer O(n), Sliding Window O(n), BFS O(V+E), DFS O(V+E), Backtracking O(n!), Merge Sort/Divide-Conquer O(n log n), Quick Sort O(n log n) avg, Topological Sort O(V+E), Matrix traversal O(n×m), library sorting O(n log n). |
| **4. Recursion + Master Theorem** | Detects self-calls, applies **T(n) = a·T(n/b) + O(n^d)** — e.g. merge sort `T(n)=2T(n/2)+O(n)` → **O(n log n)**; outputs which Master-Theorem case fired. |
| **5. Explanation generator** | Plain-English *why*, e.g. `"2 nested loops over n items → O(n²)"`. |

**Combination algebra:** worst-case = max across functions; calling a function
inside a loop **multiplies** costs (`O(n) × O(n log n) = O(n² log n)`); nested
loop depth maps `d=1→O(n), d=2→O(n²), d=3→O(n³)`.

**Output:** `timeComplexity, spaceComplexity, bestCase, averageCase, worstCase,
explanation, breakdown[]` (per-function).

**Why rule-based and not AI?** Deterministic, repeatable, verifiable answers,
and it can always explain *which rule produced the result* — ideal for teaching.

---

## 12. Execution & Sandboxing

- All user code is compiled/run by **Judge0**, deployed locally via
  `docker-compose` in `judge0/` (`judge0-server`, `judge0-workers`, `db`,
  `redis`). API: `http://localhost:2358/submissions`.
- Judge0 executes inside **isolates** (sandboxed processes with memory/CPU/FS
  restrictions), so malicious or crashing code cannot harm the host.
- The backend maps Judge0 statuses to friendly messages: status 3 = Accepted;
  4 = Wrong Answer; 5 = Time Limit Exceeded; 6 = Compilation Error; 7–12 =
  Runtime Error variants; 13/14 = Internal/Exec-Format error. Non-empty
  `stderr` is also treated as an error (catches Python/JS runtime tracebacks).
- Guards: 10 KB code size limit, 50 KB request body, 30-second timeout,
  **30 requests/min** rate limit on the three execution routes, 60-step trace
  cap. Of note: this Judge0 instance does not always return `compile_output`,
  so compile failures are detected by submission status.

---

## 13. Authentication & Security

### Flow
1. **Sign up** (`/register`) → validate client-side → double-check with the
   backend `/api/auth/validate-signup` → create the Supabase user →
   confirmation email sent (Gmail SMTP via Supabase config) →
   `auth/callback` exchanges the code into a session.
2. **Sign in** (`/login`) → validate email format (must have `@` and a domain)
   + password rules → `signInWithPassword` → redirect to `/editor`.
3. **Middleware** (`backend/middleware/auth.js`) verifies the `Bearer` JWT with
   `supabase.auth.getUser(token)` and attaches `req.user`; history routes then
   enforce ownership.

### Validation rules (mirrored client-side `authValidation.ts` & server-side `validators.js`)
| Field | Rule |
|---|---|
| Email | `@` required; something must exist **before and after** `@`; domain needs ≥ 2 labels separated by dots; valid TLD (≥ 2 letters); max 254 chars; disposable/temporary domains rejected (block-list of 200+ domains). |
| Name | 2–60 characters, letters only (Unicode) with spaces/`'`/`.`/`-` separators; whitespace collapsed. |
| Password | 8–72 characters, must contain at least one letter and one number. |
| Confirm password | must equal password. |

### Security measures
- **Helmet** security headers, **CORS** restricted to localhost origins.
- **Rate limiting** (express-rate-limit) on execution + a `50kb` body limit.
- **Passwords never stored in our code** — hashed by Supabase.
- **Email confirmation required**; unconfirmed users get a clear message +
  "Resend confirmation link".
- **Disposable-email blocking** prevents spam signups.
- **RLS + user_id filters** on the snippets table.
- **Service-role key used only server-side** (`backend/lib/supabase.js`);
  frontend uses only the anon key.

---

## 14. Frontend Pages & User Flow

| Route | Purpose |
|---|---|
| `/` | Redirects/landing to the editor flow. |
| `/login` | Sign-in form with inline validation errors, resend-confirmation flow. |
| `/register` | Sign-up form: first/last name, email, password, confirm; inline field errors; disposable-email block; success message + resend link. |
| `/editor` | Main workspace: language selector, Monaco editor, Run / Dry Run / Visualize buttons, stdin box, OUTPUT & COMPLEXITY tabs, sample code loader, history sidebar (save/list/delete/load). |
| `/history` | Full saved-snippets list → click to load into the editor. |
| `/auth/callback` | Exchanges the auth code for a session, redirects to `next` or `/editor`. |

**Editor tabs**
- **OUTPUT** — status, `Successfully executed` or error type, stdout, stderr,
  time (`secs`), memory (`Mb`).
- **COMPLEXITY** — time complexity, space complexity, best/average/worst
  badges, explanation text, per-function breakdown. Analyzing runs
  automatically when you Run.

**Dry Run overlay** — table of rows (step, line, code, variables, call stack,
output, explanation) with Next/Play controls; a Mermaid-based control-flow
summary build from the actual execution trace.

**Visualizer overlay** — step player (play/pause/prev/next/slider) over the
highlighted source (custom regex syntax highlighter), with panels for locals,
globals, objects (arrays), return values, and the growing stdout.

---

## 15. Setup & Installation Guide

Requirements: Node.js 18+, Docker + Docker Compose, a Supabase project.

1. **Start Judge0**
   ```
   cd judge0
   docker compose up -d          # verify http://localhost:2358/about
   ```
   The first boot needs a coupon/config in `judge0.conf`; confirm the license
   file if required (see `judge0.conf` in the repo).

2. **Backend**
   ```
   cd backend
   npm install
   # create .env  (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, PORT=5000)
   npm run dev                   # nodemon on :5000
   ```

3. **Frontend**
   ```
   cd frontend
   npm install
   # create .env.local  (NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, NEXT_PUBLIC_API_URL)
   npm run dev                   # Next.js on :3000
   ```

4. Open **http://localhost:3000** → sign up (confirm email) → write code → Run /
   Dry Run / Visualize / Complexity.

---

## 16. Testing & Verification

Because the project has no formal unit-test suite, verification is done via:

- **Engine-level tests** (Judge0 submissions through `traceCode`) covering:
  - Java / C / C++ / JS / Python bubble-sort and array-sum samples → correct
    line numbers, locals, objects, stdout per step.
  - Longer programs (arrays, loops, strings, 2D grids): Java 53 steps over
    lines, C 54 steps, correct final output `SUM=75 MAX=19 VOWELS=4`.
  - Edge cases: string values, stdin, `while` loops, char rendering, C++ with
    `using namespace std`, single-line Java `main`, for-header variable scope.
- **Manual API checks:** `/api/health`, `/api/execute`, `/api/dryrun`,
  `/api/visualize`, `/api/complexity` all return 200 with the expected payload.
- **Frontend build:** `npm run build` (Next.js) compiles and type-checks clean.
- **Admin SQL / RLS:** snippets isolation verified at the query layer.

---

## 17. Demo Programs

Ready-to-copy, fully traceable programs live in **`code-test-demo.md`**:

1. **Python** — sum/average + Fibonacci loop (52 steps).
2. **Java** — `sumArray` method, find max, count vowels in a string, 2D grid
   accumulation; output `SUM: 75, MAX: 19, VOWELS: 4`.
3. **C** — identical logic in C using `printf` (54 steps).

Expected outputs for each are included. Suggested demo flow: **Run** → **Dry
Run** (scroll the table) → **Visualize** (Play) → **Complexity** tab
(O(n²) explanation for the nested grid loops).

---

## 18. Known Limitations & Future Work

### Current limitations
- C++ `cout` output isn't captured per step (shown on the final step only, via
  `programStdout`).
- C `char` variables render as their ASCII integer value.
- A single-line `public class Main { ... }` in Java compiles but yields no
  per-statement steps (accepted edge case).
- Trace cap of 60 steps; code cap of 10,000 characters.
- Visualizer focuses on `main`-flow tracing for Java/C/C++.

### Future work
- Graph/tree data-structure visualization (BFS/DFS visualizer).
- More languages (Rust, Go, C#).
- Teacher/progress dashboard and shared classrooms.
- Offline desktop build (Electron/Tauri) using the same Docker backend.
- Per-step C++ `cout`/`std::printf` interception.
- A proper unit-test suite (Jest) for the three engines.

---

## 19. Viva / Presentation Quick Reference

See **`Codeoscope_Presentation_Doc.md`** for:
- 1-minute intro script as a conversation with the examiner.
- Tools & technologies table with "why".
- Complete authentication test-case tables (wrong & right inputs, both forms).
- The 5-layer complexity logic and worked examples.
- Gap-analysis comparison vs Python Tutor & Programiz.
- A 15-question viva Q&A bank (tracing accuracy, sandboxing, security,
  complexity rules, hard parts, limitations, future work) and final tips.

---

*Document generated for the Codeoscope project — all details match the current
source of `frontend/`, `backend/`, `judge0/` and `docs/`.*