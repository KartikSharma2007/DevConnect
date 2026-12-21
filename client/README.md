# DevConnect Frontend

The DevConnect web application is built with React and Vite. It includes the developer, project, messaging, profile, search, and account experiences.

## Requirements

- Node.js and npm
- The DevConnect backend running locally for API-backed features

## Setup

From this directory:

```powershell
npm install
npm run dev
```

Vite prints the local URL after startup (normally `http://localhost:5173`). Its development server proxies API, uploaded media, and WebSocket traffic to `http://localhost:8000`; start the backend as described in [server/README.md](../server/README.md).

## Environment variables

Create a local `.env` file in `client/` only if you need to override development defaults:

| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | Override the API base URL |
| `VITE_WS_URL` | Override the WebSocket server URL |
| `VITE_GOOGLE_CLIENT_ID` | Enable Google sign-in with your OAuth client ID |
| `VITE_LOGO_DEV_TOKEN` | Optional token used for enhanced organization logo images |

Do not put private credentials in `VITE_*` variables: Vite exposes them to the browser bundle.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the local Vite development server |
| `npm run build` | Create the production build in `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run Oxlint |
