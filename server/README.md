# DevConnect Backend

The backend is a Django REST API with Django Channels for WebSocket features such as chat and notifications.

## Requirements

- Python 3.12 or newer
- pip
- SQLite for the default local setup
- Optional: MySQL and Redis for a production-like setup

## Setup

From the repository root, create and activate a virtual environment:

```powershell
cd server
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
```

On macOS/Linux, activate it with:

```bash
source .venv/bin/activate
```

The current Django settings also import packages not yet listed in `requirements.txt`. Install those for the backend to start:

```powershell
pip install daphne==4.2.3 django-allauth==65.19.4 django-cors-headers==4.9.0
```

Copy the example configuration and run the migrations:

```powershell
Copy-Item .env.example .env
python manage.py migrate
python manage.py runserver
```

The API is served at `http://localhost:8000`. The default database is SQLite (`db.sqlite3`); no database server is needed for local development.
The public Contact page submits messages to `POST /api/contact/`, which is limited to five submissions per IP per hour.

## Configuration

Set values in `.env` as needed. Do not commit `.env` or real credentials.

| Variable(s) | Purpose |
| --- | --- |
| `SECRET_KEY`, `DEBUG`, `ALLOWED_HOSTS` | Django configuration |
| `USE_MYSQL`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` | Switch to and configure MySQL |
| `REDIS_HOST`, `REDIS_PORT` | Redis channel layer configuration |
| `EMAIL_BACKEND`, `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USE_TLS`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `DEFAULT_FROM_EMAIL` | SMTP or development email configuration |
| `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME`, `BREVO_REPLY_TO` | Optional Brevo transactional email delivery |
| `CONTACT_EMAIL` | Inbox for Contact page submissions; defaults to `swaptttt@gmail.com` |
| `FRONTEND_URL` | Frontend origin used when constructing email links |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google OAuth configuration |

Emails use Django's console backend by default, so verification and password-reset links are printed in the backend terminal during local development. To deliver email through Brevo, configure its API key and a verified sender.

MySQL is selected only when `USE_MYSQL=True`; `mysqlclient` is already listed in `requirements.txt`. Redis is optional for local use: when no Redis server is available, the project uses an in-memory Channels layer. For Redis-backed WebSockets, install `channels-redis` and configure `REDIS_HOST` / `REDIS_PORT`.

## Tests

Run the backend test suite from this directory:

```powershell
python manage.py test
```

The project also includes focused tests under each app, which can be run by passing a Django test label, for example:

```powershell
python manage.py test apps.accounts
```
