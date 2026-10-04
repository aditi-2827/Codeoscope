# Codeoscope — Presentation & Viva Documentation

> A complete guide for your 1-minute presentation + external-examiner interview.
> Covers: intro conversation, tools & technologies, authentication test cases,
> the main logic (rule-based tracing + complexity), gap analysis, and a viva
> Q&A bank — everything an examiner may ask for.

---

## 1. Delivery Plan (stage wise)

| Stage | Time | What you do |
|---|---|---|
| Greeting + intro | ~30 sec | Greet ma'am, introduce yourself, name the project |
| Why + tools | ~30 sec | One line problem, one line solution, tech stack |
| Live demo (optional) | 1-2 min | Run the C program → **Dry Run**, then **Visualize** |
| Integration flow | quick | Log in → editor → history → complexity (rule-based) |
| Viva answers | as asked | Use Section 5-7 |

---

## 2. Intro as a Conversation (You ↔ Ma'am)

**Mam:** Good morning. Please go ahead.

**You:** Good morning ma'am. First of all, thank you for giving me this
opportunity. My name is **_______** and I am from _______. Today I am going to
present my final-year / mini project, which I have created myself.

**Mam:** Okay, so what is your project about?

**You:** Ma'am, I have created a project called **Codeoscope**. It is a
**code visualization and learning platform**. A student writes code — in
Python, JavaScript, Java, C, or C++ — and instead of just getting the output,
Codeoscope lets them **step through the program line by line** and watch how
variables, arrays, loops, and even 2D arrays change at every single step. It
also gives a **Dry Run** — a table where each row is one step — and shows the
**time and space complexity** of the code automatically.

**Mam:** Interesting. So why did you build this? Isn't there already something
like Python Tutor or Programiz?

**You:** Ma'am, that's a very good question. There ARE tools like Python Tutor.
But the gap is — **Python Tutor supports only Python and JavaScript**, and it
is a **single-tool** — you cannot get complexity analysis from it. Programiz is
mainly an **online compiler**, and every language is on a **separate page**.
None of them give you **dry run + visualization + complexity analysis together
in one place, for five languages**. And almost all of them are **cloud-only** —
you cannot run them fully on your own machine when there is no internet. So I
created Codeoscope as an **all-in-one, rule-based, self-hostable** solution.

**Mam:** What technologies did you use, and why?

**You:** Ma'am, the frontend is built with **Next.js and React with
TypeScript** — it gives a fast, modern single-page experience. The backend is
**Node.js with Express**. For **authentication** I used **Supabase** with
**email confirmation**, disposable-email blocking, and rate limiting, and the
confirmation emails are sent through Gmail's SMTP. For **actually executing
and running the user's code**, I used **Judge0**, which runs on **Docker** —
it is a secure sandbox, so even if the user submits dangerous code, it cannot
harm our system. The most important part — the **tracing engine** and the
**complexity analyzer** — are my **own custom engines**, written from scratch
in JavaScript, and they are **100% rule-based**. There is **no AI involved**, so
every step it produces is accurate and explainable.

**Mam:** Let me see it. Run something.

**You:** Sure ma'am. [Open editor → paste the C program from `code-test-demo.md`
→ click **Run** to show normal output, then **Dry Run** to show the step table,
then **Visualize** to step line-by-line with variables and output.]

**Mam:** How does it show code execution step by step? You are not using AI?

**You:** No ma'am, it is my own rule-based tracer. My engine **injects small
trace statements into the source code before every important statement**,
keeping the original line numbers intact. For Python it uses Python's own
`sys.settrace` hook; for Java, C and C++ it injects print-based trace calls;
for JavaScript too. The instrumented code is executed inside Judge0, the trace
messages come back, and my backend parses and rebuilds every step — the line
number, the variables, the arrays, and the output — in the correct order.
That's why the line highlighting and variable values are exact, not guessed.

**Mam:** And the complexity — how is that working?

**You:** That is also a custom **static, rule-based analyzer**. It first builds
a simple structure tree of the code — loops, functions, recursion. Then, based
on rules, it computes complexity. For example — **one loop that runs n times
and explores n elements = O(n)**, **two nested loops = O(n²)**. If it detects a
**binary search pattern, it directly gives O(log n)**. If a function calls
itself, it uses the **Master Theorem** to find the recurrence's answer. It also
keeps a **database of 70+ library operations** — like `sort()` = O(n log n),
`math.sqrt` — and a library of **12+ algorithm patterns**. Finally it produces
a human-readable **explanation** telling you *why* the answer is O(n²), say.

**Mam:** What about security and authentication?

**You:** For authentication, ma'am, every email is validated with proper rules —
it must contain `@` and a valid domain, disposable emails are rejected, names
must be only letters, and passwords need 8+ characters with a letter and a
number. Sign-up requires **email confirmation**, so fake accounts can't be
created. And because code execution is the most dangerous part, all code runs
in the **Docker sandbox** of Judge0 with a time limit and step limit, so even
malicious code can't affect anything.

**Mam:** Very nice. Any limitations or future work?

**You:** Currently the visualizer mainly traces the `main` flow and the step
limit is 60 to keep it fast. As future work I plan to add **graph-based
visualizations for data structures**, **more languages**, **offline desktop
build**, and a **study-progress dashboard** for teachers.

**Mam:** Thank you. Good work.

**You:** Thank you so much ma'am.

---

## 3. Tools & Technologies Used

| Layer | Technology | Why it was chosen |
|---|---|---|
| Frontend | **Next.js 14+ (App Router), React, TypeScript, CSS Modules** | Fast single-page app, type safety, easy styling |
| Backend | **Node.js + Express** | Same language as frontend, lightweight REST API |
| Auth | **Supabase (Auth)** | Free email/password auth, JWT sessions, built-in email confirmation |
| Emails | **Gmail SMTP (Nodemailer)** | Free transactional email for confirmation links |
| Code execution | **Judge0 (Docker container)** | Secure sandbox — supports 60+ languages, isolated execution |
| Languages supported | Python, JavaScript, Java, C, C++ | Covers the main languages taught in colleges |
| Custom engines | **traceEngine.js, dryRunEngine.js, complexityEngine.js** | Written from scratch — rule-based, zero external AI/API |
| Database (optional) | PostgreSQL (via Supabase) | Stores users, run history |

**Why these?** Everything except the browser is **self-hostable**, so the
project works fully offline on a local machine (frontend + backend + Judge0 in
Docker). No paid API is called for the core features.

---

## 4. Authentication Test Cases (Wrong & Right Inputs)

### 4.1 Sign Up

| Input | What you type | Expected result |
|---|---|---|
| First name | `J` (1 char), `123`, `@bcd`, empty | ❌ Inline error: *"Enter a valid first name (letters only, 2+ chars)."* |
| First name | `John`, `Aarav`, `Priya` | ✅ Accepted |
| Last name | empty, `1`, `$%$` | ❌ *"Enter a valid last name (letters only, 2+ chars)."* |
| Last name | `Sharma`, `Francisco` | ✅ Accepted |
| Email (no @) | `john.gmail.com` | ❌ *"must contain @ and a domain"* |
| Email (@ only) | `john@` | ❌ invalid — nothing after @ |
| Email (nothing before @) | `@gmail.com` | ❌ invalid |
| Email (valid format) | `john@gmail.com` | ✅ Format accepted |
| Email (disposable) | `name@mailinator.com`, `x@yopmail.com`, `a@tempmail.net` | ❌ *"Disposable or temporary email addresses are not allowed."* |
| Password | `abc` (short) | ❌ *"Password must be 8-72 chars with at least one letter and one number."* |
| Password (no number) | `password` | ❌ same message |
| Password (no letter) | `12345678` | ❌ same message |
| Password | `Codeoscope2025` | ✅ Accepted |
| Confirm password | different from password | ❌ *"Passwords do not match."* |
| Confirm password | same as password | ✅ Accepted |
| **All fields valid** | `Aarav`, `Sharma`, `aarav@gmail.com`, `Codeoscope2025` x2 | ✅ Account created → confirmation email sent |
| Already-registered email | an existing email | ✅/❌ *"An account with this email already exists."* |

### 4.2 Sign In

| Input | What you type | Expected result |
|---|---|---|
| Email empty | (blank) | ❌ Inline: *"Please enter your email address."* |
| Email no @ | `aarav.gmail.com` | ❌ *"must contain @ and a domain"* |
| Email @ only | `aarav@` | ❌ invalid |
| Password empty | (blank) | ❌ *"Please enter your password."* |
| Password short | `abc123` | ❌ *"Password must be at least 8 characters."* |
| Valid email + wrong password | `aarav@gmail.com` / `WrongPass1` | ❌ *"Incorrect email or password."* |
| Unconfirmed email | a fresh sign-up, not yet confirmed | ❌ *"Please confirm your email first…"* + **Resend link** button |
| Valid + confirmed | `aarav@gmail.com` / `Codeoscope2025` | ✅ Redirect to editor `/editor` |

> Note: Sign-In uses the same shared email validator as Sign-Up, so the `@`
> and *"something must exist after @ (a domain)"* rules apply to both forms.
> These rules are defined once in `frontend/lib/authValidation.ts` and double-
> checked server-side in `backend/lib/validators.js`.

---

## 5. Main Logic — How the Tracing Works (Rule-Based, No AI)

The whole "magic" is that we never guess anything. Every step is a **real
execution state** produced by running the actual code.

### 5.1 Step 1 — Instrument the code
The custom engine `traceEngine.js` rewrites the user's source:

- **Python** → uses Python's built-in **`sys.settrace`** debugger hook. Python
  itself calls our trace function on every line, giving perfect line numbers
  and local variables.
- **JavaScript** → injects a `__trace(...)` call **before every statement**,
  plus a final flush call, so even the last `console.log` is captured.
- **Java / C / C++** → injects `__trace(...)` calls before statements in
  `main` using a scope tracker that knows which variables exist at that exact
  point (arrays are converted to strings like `"[5,3,9,1]"`).
- **C** additionally **captures `printf` output** into a buffer — so the
  "output" column only appears on the steps where output is actually printed.

### 5.2 Step 2 — Execute in a sandbox
The instrumented code is sent to **Judge0** (a Docker sandbox). The program
prints a special marker line, then all steps as a JSON array, then a closing
marker:

```
===__CODEOSCOPE_TRACE_START__===
[{"step":1,"line":13,"locals":{...},"stdout":""}, ...]
===__CODEOSCOPE_TRACE_END__===
```

### 5.3 Step 3 — Parse & rebuild
The backend finds the markers, parses the JSON, and rebuilds each step with:
`step number`, `original line number`, `variables (locals)`, `arrays (objects)`,
`stdout so far`, and `function name`. A cap of **60 steps** keeps responses
fast.

### 5.4 Step 4 — Dry Run vs Visualize
- **Dry Run** (`dryRunEngine.js`) builds a **table** — one row per step with
  line, variable dump, and output — exactly like a hand-written dry run.
- **Visualize** shows the same steps in a **player** — the current line is
  highlighted in the editor, and variables/arrays/output update per step.

---

## 6. Main Logic — How the Complexity Analyzer Works (Rule-Based)

`complexityEngine.js` — 5 layers, zero external calls.

| Layer | What it does | Example |
|---|---|---|
| **1. Structural parser** | Builds a Control-Flow Tree: functions, loops (`for`/`while`/`do-while`), conditions, function calls | Finds `for i in range(n)` inside `for j in range(n)` → nesting depth 2 |
| **2. Library database** | 70+ known operations with known cost | `sort()` → O(n log n), `lookup HashMap` → O(1), `pop from end` → O(1) |
| **3. Pattern recognition** | 12+ known algorithm/DS patterns | Two-Pointer → O(n); Binary Search → O(log n); BFS/DFS → O(V+E); Backtracking → O(n!); Matrix traversal → O(n×m); Merge/Quick Sort → O(n log n) |
| **4. Recursion** | Detects self-calls and applies the **Master Theorem**  T(n) = a·T(n/b) + O(n^d) | Merge sort: T(n)=2T(n/2)+O(n) → **O(n log n)** |
| **5. Explanation generator** | Produces plain-English *why* for the answer | "2 nested loops over n items give O(n²)" |

### Worked examples (use these in the demo)
1. Single `for` loop over `n` → **O(n)**.
2. Loop inside a loop → **O(n²)**.
3. Binary search pattern while halving the range → **O(log n)**.
4. `sort()` inside one loop → **O(n log n)**.
5. Recursive function with `T(n)=2T(n/2)+O(n)` → **O(n log n)**.

### Combination rules
- Worst case = **max** complexity across all functions.
- If function A calls function B inside a loop → complexity is **multiplied**
  (`O(n) × O(n log n)` = `O(n² log n)`).
- Output includes `best / average / worst` case and a **breakdown per function**.

**Why rule-based and not AI?** An AI (LLM) can *guess* or hallucinate the
answer. A rule-based engine produces the same deterministic answer every time
and can explain exactly which rule it applied — which is far more appropriate
for teaching students.

---

## 7. Viva Preparation — Question & Answer Bank (Most Likely Questions)

**Q1. What is Codeoscope in one line?**
A code-visualization and learning platform that lets students run, trace
step-by-step (dry run + visualize), and analyze the complexity of code written
in Python, JavaScript, Java, C, and C++ — all in one place.

**Q2. Why did you choose this problem? (gap)**
Existing free tools are limited: Python Tutor supports only Python/JS and has
no complexity analysis; Programiz is an online compiler with languages on
separate pages; none combine **multi-language + dry run + visualization +
complexity** together, and most require internet. We built an all-in-one,
rule-based, self-hostable solution.

**Q3. How is this different from Python Tutor / Programiz?**
| | Python Tutor | Programiz | **Codeoscope** |
|---|---|---|---|
| Languages | Python + JS | One per page | 5 (Py, JS, Java, C, C++) |
| Step-by-step visualize | ✅ Python | ❌ | ✅ |
| Dry-run table | ❌ | ❌ | ✅ |
| Complexity analysis | ❌ | ❌ | ✅ (rule-based) |
| Offline / local | ❌ | ❌ | ✅ (self-host) |
| Transparent (no AI guess) | partial | ❌ | ✅ |

**Q4. Explain the tracing engine.**
Custom instrumenter that injects trace calls so that executing the user's
actual code produces a JSON step list (line, variables, arrays, output). No AI
guessing — every step is a real runtime snapshot.

**Q5. How do you keep the original line numbers?**
We never prepend to the user's source. Injections are placed *before*
statements inside function bodies, and headers/helpers are emitted right before
`main()` so the user's line numbers are untouched.

**Q6. How do you handle output in traces?**
Python/JS capture stdout in the tracer. Java redirects `System.out` into a
buffer and each step carries the output-so-far. C intercepts `printf`/`puts`
calls to accumulate output, so the output only shows on the steps where it is
actually printed.

**Q7. How is code executed safely?**
Judge0, running as Docker containers, executes the instrumented code in an
isolated sandbox with a compile+run time limit (30s) and our own 60-step cap.

**Q8. How does complexity analysis work internally?**
It is static and rule-based: parse → Control-Flow Tree → loop nesting depth,
library cost DB (70+ ops), algorithm pattern DB (12+), recursion via Master
Theorem, then produce best/average/worst case and a plain-English explanation.

**Q9. Give one complexity example.**
Binary search — the loop halves `n` each iteration, so the number of iterations
is log₂(n) → **O(log n)**. A function calling `sort()` inside a loop → **O(n²
log n)**.

**Q10. How is authentication protected?**
- Email must have `@` and a valid domain (labels + TLD check) — both client and
  server side.
- Disposable/temporary email domains are blocked (block-list).
- Names must be letters only (2-60 chars). Passwords 8-72 chars with a letter
  and a number.
- Email confirmation required before sign-in; rate limiting on auth; Gmail SMTP
  for sending links; forgot/resend flows.

**Q11. What if the trace output is too big?**
We cap at 60 steps; larger programs still trace the first 60 meaningful steps.
This keeps the API and the UI fast.

**Q12. What did you find hardest?**
Making the tracer accurate for multiple languages — Java/C/C++ needed a scope
tracker so variables are correct at each line, and capturing per-step output
required redirecting stdout in Java and intercepting `printf` in C. Also,
keeping the trace output valid JSON was tricky (escaping quotes/newlines).

**Q13. Database — where are users/history stored?**
Authentication is handled by Supabase (PostgreSQL-backed). Run history and user
records are stored there.

**Q14. Future enhancements?**
Graph visualizations (trees/graphs), more languages, a teacher dashboard with
student progress, and an offline desktop build.

**Q15. Can I see a bug/edge case you handled?**
If a user's Java class and `main` are written on one line, or a C `printf` is in
a non-main function — we handle by inserting helpers inside the class and
capturing only the traced (main-flow) output. Also for-loop variables declared
in the header must not leak outside the loop (scope tracking).

---

## 8. Final Answering Tips

1. Always start: *"Good morning ma'am."* — be respectful, keep eye contact.
2. **Speak slowly** — 1 minute is only ~150 words. Practice reading Section 2
   aloud the night before.
3. In the demo, do **one language well** (C or Java): Run → Dry Run → Visualize.
4. When asked "is it AI?" say clearly — **no, it is 100% rule-based**, which
   makes it more accurate and more appropriate for teaching.
5. If you don't know an answer, say: *"Ma'am, currently it is not implemented,
   but it is one of my future enhancements."*
6. Keep `code-test-demo.md` open — it has the ready-to-copy demo programs and
   their expected outputs.