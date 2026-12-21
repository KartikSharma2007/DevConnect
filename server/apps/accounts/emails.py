"""
Transactional emails for DevConnect, delivered through Brevo.

Delivery
--------
* If BREVO_API_KEY is set, mail goes out through Brevo's transactional email API
  (HTTPS, so it works on hosts that block SMTP ports).
* If it is not set (local development), the message falls back to Django's
  configured EMAIL_BACKEND, which prints the email to the runserver console.

Sending never blocks a request and never raises: a mail provider problem must not
break signup, login, password change and so on. Failures are logged instead.

Emails sent
-----------
welcome, verify email, forgot password, password changed, account deactivated,
account deleted and the new-login alert.
"""
import logging
import re
import threading

import requests
from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.core import signing
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string
from django.utils import timezone
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode

logger = logging.getLogger(__name__)

BREVO_SEND_URL = 'https://api.brevo.com/v3/smtp/email'

VERIFY_SALT = 'devconnect.email-verification'
VERIFY_MAX_AGE_SECONDS = 3 * 24 * 60 * 60  # verification links last 3 days
VERIFY_RESEND_COOLDOWN_SECONDS = 60


# --------------------------------------------------------------------------- #
# helpers
# --------------------------------------------------------------------------- #

def _site_url(path=''):
    return getattr(settings, 'FRONTEND_URL', 'http://localhost:5173').rstrip('/') + path


def _name(user):
    return (getattr(user, 'full_name', '') or user.username or 'there').strip()


def _first_name(user):
    return _name(user).split(' ')[0]


_EMAIL_RE = re.compile(r'[A-Za-z0-9._%+\-]+@[A-Za-z0-9\-]+(?:\.[A-Za-z0-9\-]+)+')


def clean_email(value):
    """
    Pull a plain address out of whatever was typed into .env.

    Handles the usual slips: wrapping quotes, spaces, "Name <me@example.com>",
    a "mailto:" prefix and trailing "# comments". Returns '' if no address is found.
    """
    value = (value or '').strip().strip('\'"').strip()
    value = value.split(' #')[0]
    match = _EMAIL_RE.search(value)
    return match.group(0).lower() if match else ''


def _sender():
    email = clean_email(getattr(settings, 'BREVO_SENDER_EMAIL', ''))
    if not email:
        email = clean_email(settings.DEFAULT_FROM_EMAIL)
    name = (getattr(settings, 'BREVO_SENDER_NAME', '') or 'DevConnect').strip().strip('\'"') or 'DevConnect'
    return name, email


def _build(*, preheader, heading, paragraphs, button=None, details=None, note=None, to_email=''):
    """Render the shared HTML layout and a matching plain-text body."""
    html = render_to_string('emails/base.html', {
        'preheader': preheader,
        'heading': heading,
        'paragraphs': paragraphs,
        'button': button,
        'details': details or [],
        'note': note,
        'to_email': to_email,
        'site_url': _site_url(),
        'year': timezone.now().year,
    })

    lines = [heading, '']
    for paragraph in paragraphs:
        lines += [paragraph, '']
    if details:
        lines += [f'{label}: {value}' for label, value in details] + ['']
    if button:
        lines += [f"{button['text']}:", button['url'], '']
    if note:
        lines += [note, '']
    lines += ['- The DevConnect team', _site_url()]
    return html, '\n'.join(lines)


def _brevo_hint(status_code, body):
    """Plain-English advice for the Brevo errors people hit most when setting up."""
    body = (body or '').lower()
    if status_code in (401, 403) and 'ip' in body and 'unrecognised' in body:
        return 'Your API key only allows certain IP addresses. In Brevo go to Security -> Authorised IPs and deactivate blocking (or add this server\'s IP).'
    if status_code in (401, 403):
        return ('Brevo does not accept this key for sending email. Use an API key that starts with "xkeysib-" '
                '(SMTP & API -> API Keys tab). A key starting with "xsmtpsib-" is an SMTP key and only works over SMTP. '
                'If the key is right, your Brevo account may still need activating: Brevo support can enable transactional email.')
    if status_code == 400 and 'valid sender' in body:
        return ('Brevo got an empty or malformed sender address. Set BREVO_SENDER_EMAIL=you@example.com in Server/.env '
                '(just the address: no quotes, no "Name <...>", no comment after it) and restart the server. '
                'Also make sure the .env file sits in the Server folder.')
    if status_code == 400 and 'sender' in body:
        return 'BREVO_SENDER_EMAIL must be a sender you have verified in Brevo (Senders, Domains & Dedicated IPs -> Senders).'
    return ''


def _deliver(to_email, to_name, subject, html, text, tag):
    """Send one message and report whether the configured provider accepted it."""
    api_key = getattr(settings, 'BREVO_API_KEY', '')
    try:
        if api_key:
            sender_name, sender_email = _sender()
            payload = {
                'sender': {'name': sender_name, 'email': sender_email},
                'to': [{'email': to_email, 'name': to_name or to_email}],
                'subject': subject,
                'htmlContent': html,
                'textContent': text,
                'tags': [tag],
            }
            reply_to = getattr(settings, 'BREVO_REPLY_TO', '')
            if reply_to:
                payload['replyTo'] = {'email': reply_to}
            resp = requests.post(
                BREVO_SEND_URL,
                json=payload,
                headers={'api-key': api_key, 'accept': 'application/json'},
                timeout=10,
            )
            if resp.status_code >= 300:
                logger.error('Brevo rejected %s email to %s (sender %r): %s %s', tag, to_email, sender_email, resp.status_code, resp.text[:300])
                hint = _brevo_hint(resp.status_code, resp.text)
                if hint:
                    logger.error('Brevo hint: %s', hint)
                return False
            else:
                logger.info('Sent %s email to %s via Brevo', tag, to_email)
                return True
        else:
            msg = EmailMultiAlternatives(subject, text, settings.DEFAULT_FROM_EMAIL, [to_email])
            msg.attach_alternative(html, 'text/html')
            msg.send(fail_silently=False)  # errors are caught below and logged
            logger.info('BREVO_API_KEY not set; sent %s email to %s with the default email backend', tag, to_email)
            return True
    except Exception:
        logger.exception('Failed to send %s email to %s', tag, to_email)
        return False


def _send(to_email, to_name, subject, html, text, tag):
    if not to_email:
        return
    if getattr(settings, 'EMAIL_SEND_SYNC', False):  # used by tests
        _deliver(to_email, to_name, subject, html, text, tag)
        return
    threading.Thread(
        target=_deliver, args=(to_email, to_name, subject, html, text, tag), daemon=True
    ).start()


# --------------------------------------------------------------------------- #
# email verification tokens (stateless: signed, expiring, tied to the address)
# --------------------------------------------------------------------------- #

def make_verification_token(user):
    target_email = user.pending_email or user.email
    return signing.dumps({'uid': user.pk, 'email': target_email}, salt=VERIFY_SALT)


def read_verification_token(token):
    """Return (user, error). error is None, 'expired' or 'invalid'."""
    from django.contrib.auth import get_user_model
    try:
        data = signing.loads(token, salt=VERIFY_SALT, max_age=VERIFY_MAX_AGE_SECONDS)
    except signing.SignatureExpired:
        return None, 'expired'
    except signing.BadSignature:
        return None, 'invalid'

    user = get_user_model().objects.filter(pk=data.get('uid')).first()
    # If the active or pending email changed after sending, the link is no longer valid.
    target_email = (user.pending_email or user.email) if user else ''
    if not user or (target_email or '').lower() != (data.get('email') or '').lower():
        return None, 'invalid'
    return user, None


def seconds_until_resend(user):
    sent = getattr(user, 'email_verification_sent_at', None)
    if not sent:
        return 0
    wait = VERIFY_RESEND_COOLDOWN_SECONDS - (timezone.now() - sent).total_seconds()
    return max(0, int(wait))


# --------------------------------------------------------------------------- #
# the emails
# --------------------------------------------------------------------------- #

def send_welcome_email(user):
    if not user.email:
        return
    subject = 'Welcome to DevConnect'
    html, text = _build(
        preheader='Your account is ready. Here is how to get started.',
        heading=f'Welcome to DevConnect, {_first_name(user)}!',
        paragraphs=[
            'Your account is ready. DevConnect is where developers share their work, '
            'find teammates and build projects together.',
            'A great first step: complete your profile with a photo, a short headline and your skills, '
            'so other developers can find you.',
        ],
        button={'text': 'Complete your profile', 'url': _site_url('/profile')},
        note=f'Your username is {user.username}.',
        to_email=user.email,
    )
    _send(user.email, _name(user), subject, html, text, 'welcome')


def send_verification_email(user):
    """Email a verification link. Returns False if there is nothing to do."""
    target_email = user.pending_email or user.email
    if not target_email or (user.email_verified and not user.pending_email):
        return False
    token = make_verification_token(user)
    user.email_verification_sent_at = timezone.now()
    user.save(update_fields=['email_verification_sent_at'])

    subject = 'Verify your email address'
    html, text = _build(
        preheader='Confirm this is your email address to finish setting up DevConnect.',
        heading='Verify your email address',
        paragraphs=[
            f'Hi {_first_name(user)}, please confirm that {target_email} is your email address.',
            'This link works for 3 days.',
        ],
        button={'text': 'Verify email', 'url': _site_url(f'/verify-email?token={token}')},
        note="If you didn't create a DevConnect account, you can safely ignore this email.",
        to_email=target_email,
    )
    _send(target_email, _name(user), subject, html, text, 'verify-email')
    return True


def send_password_reset_email(user):
    uid = urlsafe_base64_encode(force_bytes(user.pk))
    token = default_token_generator.make_token(user)
    subject = 'Reset your DevConnect password'
    html, text = _build(
        preheader='Use this link to choose a new password.',
        heading='Reset your password',
        paragraphs=[
            f'Hi {_first_name(user)}, we received a request to reset the password for your DevConnect account.',
            'Choose a new password with the button below. The link can only be used once and expires '
            'after a short time.',
        ],
        button={'text': 'Choose a new password', 'url': _site_url(f'/reset-password/{uid}/{token}')},
        note="If you didn't ask for this, you can ignore this email. Your password will stay the same.",
        to_email=user.email,
    )
    _send(user.email, _name(user), subject, html, text, 'password-reset')


def send_password_changed_email(user, ip_address=''):
    subject = 'Your DevConnect password was changed'
    details = [('When', timezone.now().strftime('%d %b %Y, %H:%M UTC'))]
    if ip_address:
        details.append(('IP address', ip_address))
    html, text = _build(
        preheader='Your password was just changed.',
        heading='Your password was changed',
        paragraphs=[
            f'Hi {_first_name(user)}, the password for your DevConnect account was just changed. '
            'For your security you have been signed out on your devices.',
            "If this was you, there's nothing more to do. If it wasn't, reset your password right away.",
        ],
        details=details,
        button={'text': "This wasn't me, reset password", 'url': _site_url('/forgot-password')},
        to_email=user.email,
    )
    _send(user.email, _name(user), subject, html, text, 'password-changed')


def send_account_deactivated_email(user):
    subject = 'Your DevConnect account is deactivated'
    html, text = _build(
        preheader='Your profile is hidden. Sign in any time to reactivate.',
        heading='Your account is deactivated',
        paragraphs=[
            f'Hi {_first_name(user)}, your DevConnect account has been deactivated.',
            'Nothing was deleted. Whenever you want to come back, just sign in and your account '
            'will be reactivated with everything as you left it.',
        ],
        button={'text': 'Sign in to reactivate', 'url': _site_url('/login')},
        note="If you didn't deactivate your account, sign in and change your password straight away.",
        to_email=user.email,
    )
    _send(user.email, _name(user), subject, html, text, 'account-deactivated')


def send_account_deleted_email(email, name):
    """Takes plain values because the user row is gone by the time this runs."""
    subject = 'Your DevConnect account was deleted'
    first = (name or 'there').split(' ')[0]
    html, text = _build(
        preheader='Your account and data have been permanently deleted.',
        heading='Your account was deleted',
        paragraphs=[
            f'Hi {first}, your DevConnect account and its data have been permanently deleted.',
            "We're sorry to see you go. You're always welcome to create a new account.",
        ],
        button={'text': 'Visit DevConnect', 'url': _site_url('/')},
        note="If you didn't delete your account, please contact us as soon as possible.",
        to_email=email,
    )
    _send(email, name, subject, html, text, 'account-deleted')


def send_login_alert_email(user, device_name, location, ip_address, is_new_device=False):
    subject = 'New login to your DevConnect account' if is_new_device else 'Login alert'
    html, text = _build(
        preheader='We noticed a sign-in to your account.',
        heading='New sign-in to your account' if is_new_device else 'Sign-in alert',
        paragraphs=[
            f'Hi {_first_name(user)}, your DevConnect account was just signed in to.',
            "If this was you, no action is needed. If not, change your password now.",
        ],
        details=[
            ('Device', device_name),
            ('Location', location),
            ('IP address', ip_address),
            ('When', timezone.now().strftime('%d %b %Y, %H:%M UTC')),
        ],
        button={'text': 'Secure my account', 'url': _site_url('/forgot-password')},
        to_email=user.email,
    )
    _send(user.email, _name(user), subject, html, text, 'login-alert')


def send_contact_message(name, email, topic, message):
    """Deliver a public contact-form message to the configured support inbox."""
    recipient = getattr(settings, 'CONTACT_EMAIL', 'swaptttt@gmail.com')
    subject = f'DevConnect contact: {topic}'
    html, text = _build(
        preheader='A new message was submitted through the DevConnect contact form.',
        heading='New contact message',
        paragraphs=[
            f'Name: {name}',
            f'Reply-to email: {email}',
            f'Topic: {topic}',
            'Message:',
            message,
        ],
        note='This message was sent through the DevConnect contact form.',
        to_email=recipient,
    )
    return _deliver(recipient, name, subject, html, text, 'contact')