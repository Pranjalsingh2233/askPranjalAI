# AskPranjal

Full-stack AI chat workspace built with **React 19 + Vite** (frontend) and **Express 5 + MongoDB** (backend), featuring JWT cookie authentication, user-scoped conversation threads, bounded 5-message chat memory, **image + text/code attachments** (metadata-only storage), automatic **OpenAI → Gemini** fallback, and a clean **Warm Cream** UI.

## Project Structure

```text
.
├── backend/
│   ├── controllers/
│   │   └── authController.js   # Signup, Login, Logout + HTTP-only JWT cookie handling
│   ├── middlewares/
│   │   ├── authMiddleware.js   # Soft cookie check for POST /api/ ({ status, user })
│   │   └── verifyUser.js       # Route guard (401 if missing/invalid token or deleted user)
│   ├── models/
│   │   ├── thread.js           # Thread, message & attachment metadata schema
│   │   └── user.js             # User schema with bcrypt password hashing pre-save hook
│   ├── routes/
│   │   ├── authRoute.js        # /api/signup, /api/login, /api/logout, /api/
│   │   └── chat.js             # /api/thread, /api/thread/:id, /api/chat, /api/test
│   ├── utils/
│   │   ├── openAi.js           # OpenAI call with automatic Gemini fallback
│   │   └── secretToken.js      # JWT creation (3-day expiry)
│   ├── server.js               # Express app (8mb JSON limit), CORS, cookie-parser, MongoDB
│   └── package.json
└── frontend/
    ├── public/
    │   ├── _redirects           # Netlify SPA fallback rule
    │   └── askpranjal-mark.svg  # Terracotta dialogue & spark logo / favicon
    ├── src/
    │   ├── App.css              # Warm Cream tokens, base layout, toast styling
    │   ├── App.jsx              # Shared React Context state & routes
    │   ├── Chat.jsx             # Welcome hero, starter cards, markdown, copy, auto-scroll
    │   ├── ChatWindow.jsx       # Header, auth check, logout, optimistic send, composer
    │   ├── Login.jsx            # Sign-in form
    │   ├── MyContext.jsx        # Shared context object
    │   ├── NotFound.jsx         # 404 page
    │   ├── Sidebar.jsx          # Thread list, New chat, delete thread, mobile drawer
    │   ├── Signup.jsx           # Account registration form
    │   ├── auth.css             # Warm Cream styling for Login & Signup
    │   ├── config.js            # Exports API_URL from VITE_API_URL (with fallback)
    │   ├── index.css            # Chat layout, code blocks, tables, responsive rules
    │   └── main.jsx             # CookiesProvider + BrowserRouter entry point
    ├── .env                     # Local VITE_API_URL (gitignored)
    ├── index.html               # Title, favicon, Google Fonts, Font Awesome 7
    └── package.json
```

## End-to-End Flow

```mermaid
flowchart TD
    User["User Browser"] --> App["React App (App.jsx)\n/login · /signup · / · *"]

    App -->|"POST /api/login or /api/signup\n(withCredentials)"| AuthCtrl["authController.js"]
    AuthCtrl -->|"bcrypt hash / compare"| UsersDB[("MongoDB: Users")]
    AuthCtrl -->|"Set httpOnly JWT cookie (token)"| User

    App -->|"On / mount: POST /api/"| SoftAuth["authMiddleware.js"]
    SoftAuth -->|"status: false → logout & /login"| App
    SoftAuth -->|"status: true"| Sidebar["Sidebar: GET /api/thread"]

    Sidebar -->|"Select thread"| LoadThread["GET /api/thread/:id"]
    Sidebar -->|"Delete thread"| DelThread["DELETE /api/thread/:id"]

    App -->|"Enter / Send / Starter card"| Optimistic["Show user message immediately\nClear input & show Thinking..."]
    Optimistic --> SendChat["POST /api/chat { id, message, attachment? }"]
    SendChat --> Guard["verifyUser.js\n(401 if invalid / deleted user)"]
    LoadThread --> Guard
    DelThread --> Guard

    Guard -->|"Owner-checked ({ _id, user })"| ChatRoute["routes/chat.js"]
    ChatRoute -->|"id !== 'new'"| History["buildHistoryMessages()\nLast 5 msgs · 1000 chars/msg · 4000 chars max"]
    ChatRoute -->|"id === 'new'"| EmptyHist["Empty history"]
    History --> AI["getOpenAIApiRes(messages)"]
    EmptyHist --> AI

    AI --> OpenAI["OpenAI (gpt-4o-mini)"]
    OpenAI -->|"Success"| Save["Save text + attachment metadata only"]
    OpenAI -->|"Error / missing key"| Gemini["Gemini Fallback\n(gemini-3.5-flash-lite)"]
    Gemini -->|"Success"| Save
    Gemini -->|"Both fail"| Err["500 → Rollback optimistic message\n& restore prompt with toast"]

    Save --> ThreadsDB[("MongoDB: Threads")]
    Save -->|"data + threadId"| Render["Render reply (typing effect + markdown)\nUpdate currThreadId if 'new'"]
```

## Key Features

### Frontend
- **Warm Cream Theme**: Paper-and-ink design (`#f6f3ee` canvas, `#ede8df` sidebar, `#fdfbf7` surfaces, `#c96442` terracotta accent) with **Newsreader** serif headings, **Inter** sans body text, custom dialogue/spark SVG logo, and matching themed toast notifications.
- **Image & Text/Code Attachments**: Attach **PNG/JPG/WebP/GIF images** (up to **4 MB**, sent as base64 `image_url`) or **text/code files** (up to **1 MB**, read via `file.text()`), previewed in a removable chip above the composer and restored on send failure. Saved messages display lightweight metadata chips only.
- **Optimistic UI & Rollback**: Displays the user's message immediately, prevents duplicate sends while loading, and rolls back the message (restoring the prompt and attachment with a toast) if the API fails.
- **Starter Prompts**: Four clickable starter cards on new conversations.
- **Rich Markdown**: `react-markdown`, `remark-gfm` (tables, task lists, strikethrough, auto-links), and `rehype-highlight` (`github.css` light theme).
- **Copy Buttons & Auto-Scroll**: One-click copy on fenced code blocks and completed assistant replies, plus auto-scroll to the latest message.
- **Multi-line Composer**: Auto-growing `textarea` (`Enter` to send, `Shift+Enter` for newline, capped at `180px`).
- **Responsive Design**: Slide-over sidebar drawer with backdrop overlay below `960px`, stacked starter cards and `16px` textarea below `640px`, and dynamic `--vh` mobile height.
- **Env-based API URL**: `src/config.js` reads `VITE_API_URL` (falling back to `https://chatgpt-se61.onrender.com` if unset).

### Backend
- **Authentication & Ownership Guards**: JWTs signed with `TOKEN_KEY` (3-day expiry) stored in an `httpOnly` cookie (`secure: true`, `sameSite: "none"`). All thread and chat routes enforce `verifyUser.js` and scope queries to `{ _id: id, user: req.user._id }`.
- **Bounded Conversation Memory**: `POST /api/chat` loads the existing thread before calling the AI (returning `404` early if missing) and sends only the last **5 messages**, truncated to **1,000 chars/message** and **4,000 chars total**, stripped to `{ role, content }` (with `[Attached: <name>]` markers when earlier messages had attachments).
- **Metadata-Only Attachments**: Validates optional image (`4 MB` max, PNG/JPG/WebP/GIF) and text/code (`12,000` chars max sent to AI) payloads. `express.json({ limit: "8mb" })` handles base64 requests, while MongoDB stores only `{ name, kind, mimeType, size }` metadata (no raw image data or full file text). Binary documents like `.pdf`/`.docx` are not accepted.
- **OpenAI → Gemini Fallback**: `utils/openAi.js` calls **OpenAI (`gpt-4o-mini`)** first and automatically falls back to **Gemini (`gemini-3.5-flash-lite`)** via its OpenAI-compatible endpoint if OpenAI fails or its key is missing.

## API Endpoints

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Public | Lightweight health check returning `{ status: "ok" }` |
| `POST` | `/api/signup` | Public | Create account and set JWT cookie |
| `POST` | `/api/login` | Public | Verify credentials and set JWT cookie |
| `POST` | `/api/logout` | Public | Clear JWT cookie |
| `POST` | `/api/` | Cookie check | Return `{ status: true, user }` or `{ status: false }` |
| `GET` | `/api/thread` | Required | List current user's threads (newest updated first) |
| `GET` | `/api/thread/:id` | Required | Fetch messages for a thread owned by the user |
| `DELETE` | `/api/thread/:id` | Required | Delete a thread owned by the user |
| `POST` | `/api/chat` | Required | Send `{ id: "new" \| threadId, message, attachment? }`, persist text + metadata & return AI reply |
| `POST` | `/api/test` | Required | Test endpoint calling `getOpenAIApiRes(mssg)` |

## Frontend Routes

| Route | Component | Purpose |
| :--- | :--- | :--- |
| `/` | `Sidebar` + `ChatWindow` | Authenticated chat workspace |
| `/login` | `Login` | Sign-in page |
| `/signup` | `Signup` | Registration page |
| `*` | `NotFound` | 404 page with link back to `/` |

## Environment Variables

**`backend/.env`**
```env
MONGODB_URI=mongodb://127.0.0.1:27017/chatgpt
TOKEN_KEY=your_jwt_secret
OPENAI_API_KEY=your_openai_api_key
GEMINI_API_KEY=your_gemini_api_key
FRONTEND_URL=http://localhost:5173,http://127.0.0.1:5173
```

**`frontend/.env`** *(gitignored)*
```env
VITE_API_URL=http://localhost:8080
```

> `FRONTEND_URL` supports one URL or a comma-separated list of origins (trailing slashes are stripped). For production deployment, set `VITE_API_URL` on Netlify and `MONGODB_URI`, `TOKEN_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, and `FRONTEND_URL` on your backend host.

## Running Locally

Start both apps in separate terminals:

```bash
# Backend (http://localhost:8080)
cd backend
npm install
npm start
```

```bash
# Frontend (http://localhost:5173)
cd frontend
npm install
npm run dev
```

CORS in `backend/server.js` reads `FRONTEND_URL` (comma-separated origins supported); if unset, it defaults to `https://chatgpt-ai-chat.netlify.app`, `http://localhost:5173`, and `http://127.0.0.1:5173`.

### Frontend Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite dev server |
| `npm run build` | Build production bundle to `dist/` |
| `npm run preview` | Preview production build locally |
| `npm run lint` | Run ESLint checks |
