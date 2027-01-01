# Codeoscope

Codeoscope is a browser-based code editor for exploring how programs work.
Run a snippet, step through a dry run, or visualize its execution. The local
complexity engine estimates time and space costs for Python, JavaScript, Java,
and C. Signed-in users can save snippets and revisit them in History.

## Try the complexity engine first

With Node.js installed, run this from the repository root. No package install,
Supabase account, or execution server is needed for these checks.

```sh
node backend/engines/testComplexity.js
```

To try your own example, open `node` in the same directory and paste this
JavaScript into the prompt.

```js
const { analyzeComplexity } = require('./backend/engines/complexityEngine')
const result = analyzeComplexity('for i in range(n):\n    print(i)', 'python')
console.log(result.timeComplexity, result.spaceComplexity)
```

The loop visits each element once and uses constant extra space.
The analyzer estimates complexity from source code without running the snippet.

## Run the web app locally

Use Node.js 22 or newer, npm, and a Supabase project. The Next.js frontend and
Express API have separate lockfiles. Run the commands below in two terminals,
each starting at the repository root.

### 1. Configure Supabase

Create `backend/.env` with the server credentials.

```dotenv
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVER_KEY
PORT=5000
```

Create `frontend/.env.local` with the public settings for the same project.
Keep the service role key exclusively in the backend.

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_KEY
NEXT_PUBLIC_API_URL=http://localhost:5000
```

History requires a Supabase `snippets` table with `id`, `user_id`, `name`,
`language`, `code`, and `created_at`. The [history routes](backend/routes/history.js)
show how the API saves and retrieves each user's snippets.

### 2. Start the API

```sh
cd backend
npm ci
npm run dev
```

Open [the health check](http://localhost:5000/api/health) and look for
`"status":"ok"`. This confirms Express is responding. It does not check
Supabase or Judge0.

### 3. Start the editor

```sh
cd frontend
npm ci
npm run dev
```

Open [Codeoscope](http://localhost:3000) and visit the [editor](http://localhost:3000/editor).
Use port 3000 for the frontend so the origin matches the API's CORS settings.

### 4. Configure execution separately

Running code and generating execution traces require Judge0 at
`http://localhost:2358`. Review the [Judge0 configuration](judge0/docker-compose.yml)
before starting an isolated local instance. The complexity checks above work
even when Judge0 is offline.

## Further reading

- [Project documentation](Codeoscope_Project_Documentation.md)
- [Demo programs](code-test-demo.md)
- [Component diagram source](docs/component-diagram.puml)
