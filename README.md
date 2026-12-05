# AI Chatbot Frontend

Next.js App Router + Tailwind CSS frontend for the AI Chatbot application.

## Environment variables
Create `.env.local` for local development:

```env
NEXT_PUBLIC_API_URL=http://localhost:5000
```

On Vercel, set `NEXT_PUBLIC_API_URL` to the deployed Render backend URL (no trailing slash).

## Run locally
```bash
npm install
npm run dev
```

## Features
- JWT registration and login
- Gemini-powered chat through authenticated Socket.IO
- General, Professional, Creative and Technical conversation styles
- MongoDB-backed conversation history
- User personalization and response feedback
- Admin analytics for accounts listed in backend `ADMIN_EMAILS`

The frontend uses the same API origin for REST and Socket.IO. The backend must allow the frontend origin through `CLIENT_URL`.
