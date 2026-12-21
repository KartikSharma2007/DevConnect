# DevConnect

DevConnect is a developer networking and collaboration platform. Build a profile, find developers by their skills, discover projects, connect with teammates, and communicate in one place.

## Features

- Developer profiles with skills, experience, and portfolio information
- Developer discovery and global search
- Project creation, discovery, invitations, and collaboration
- Connections, posts, notifications, and real-time messaging
- Email/password accounts with email verification, plus Google sign-in
- Responsive interface with profile and account settings

## Tech stack

| Area | Technologies |
| --- | --- |
| Frontend | React, Vite, Redux Toolkit, React Router, Tailwind CSS |
| Backend | Python, Django, Django REST Framework, Django Channels |
| Data | SQLite by default; MySQL can be enabled through configuration |
| Real-time | WebSockets through Django Channels; Redis is supported |

## Getting started

### Prerequisites

- Node.js and npm
- Python 3.12 or newer
- Git
- Optional for production-like development: MySQL and Redis

### 1. Start the backend

```powershell
cd server
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
pip install daphne==4.2.3 django-allauth==65.19.4 django-cors-headers==4.9.0
Copy-Item .env.example .env
python manage.py migrate
python manage.py runserver
```

The API is available at `http://localhost:8000`. The development configuration uses SQLite by default and falls back to an in-memory Channels layer when Redis is unavailable.

For Google sign-in, email delivery, MySQL, or Redis, configure the applicable values in `server/.env`. See [server/README.md](server/README.md) for backend configuration and test instructions.

### 2. Start the frontend

Open another terminal:

```powershell
cd client
npm install
npm run dev
```

Open the Vite URL shown in the terminal (typically `http://localhost:5173`). In development, Vite proxies `/api`, `/media`, and `/ws` requests to the backend on port `8000`.

See [client/README.md](client/README.md) for frontend scripts and optional environment variables.

## Project layout

```text
client/   React and Vite application
server/   Django API, WebSocket consumers, and backend configuration
```

## Verification

Run backend tests from `server/`:

```powershell
python manage.py test
```

Run frontend checks from `client/`:

```powershell
npm run lint
npm run build
```

## Contributing

Issues and pull requests are welcome. For changes, please describe the problem being solved, include relevant testing details, and avoid committing environment files, credentials, or local database/media files.
