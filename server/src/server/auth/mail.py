"""Sign-in code delivery over SMTP (stdlib ``smtplib``, no extra dependency).

``multi`` mode requires a working relay: email is mandatory and the sign-in
code is the recovery path for a lost passkey device. The email always carries
the typeable code (grouped ``XXXX-XXXX``); when ``WEDGE_AUTH_MAGIC_LINK_URL`` is
configured it additionally carries the ``#verify=<code>`` convenience link.
The code never leaves the server through a response body. Delivery is behind a
callable so tests can capture the outbound mail without a network.
"""

from __future__ import annotations

import smtplib
from collections.abc import Callable
from email.message import EmailMessage

from server.auth.config import AuthSettings, SmtpSettings
from server.auth.tokens import MAGIC_LINK_TTL, format_sign_in_code

SMTP_TIMEOUT_SECONDS = 15
# Port 465 speaks TLS from the first byte; every other port upgrades via
# STARTTLS when the relay offers it (587 is the usual submission port).
SMTP_IMPLICIT_TLS_PORT = 465


class MailDeliveryError(RuntimeError):
    """The sign-in code email could not be handed to the relay."""


def smtp_sender(settings: AuthSettings) -> Callable[[str, str, str | None], None]:
    """Build the delivery callable bound to the resolved SMTP configuration."""

    return lambda recipient, code, link=None: send_magic_link(
        settings.smtp, recipient=recipient, code=code, link=link
    )


def magic_link_message(
    *, sender: str, recipient: str, code: str, link: str | None = None
) -> EmailMessage:
    """The exact email that is sent; split out so tests can inspect it."""

    minutes = int(MAGIC_LINK_TTL.total_seconds() // 60)
    grouped_code = format_sign_in_code(code)
    message = EmailMessage()
    message["Subject"] = "Your Wedge Game sign-in code"
    message["From"] = sender
    message["To"] = recipient

    body = (
        "Use this code to sign in to Wedge Game "
        f"(valid for {minutes} minutes):\n\n{grouped_code}\n\n"
        "Enter the code in the Wedge Game app.\n"
    )
    if link:
        body += f"\nOr open this link on this device:\n{link}\n"
    body += "\nIf you did not request this email, you can ignore it.\n"
    message.set_content(body)
    return message


def send_magic_link(
    smtp: SmtpSettings | None,
    *,
    recipient: str,
    code: str,
    link: str | None = None,
) -> None:
    """Deliver one sign-in code email; raises :class:`MailDeliveryError`."""

    if smtp is None:
        raise MailDeliveryError("SMTP is not configured")

    message = magic_link_message(
        sender=smtp.sender, recipient=recipient, code=code, link=link
    )
    try:
        with _connection(smtp) as connection:
            if smtp.username and smtp.password:
                connection.login(smtp.username, smtp.password)
            connection.send_message(message)
    except (OSError, smtplib.SMTPException) as error:
        raise MailDeliveryError(str(error)) from error


def _connection(smtp: SmtpSettings) -> smtplib.SMTP:
    if smtp.port == SMTP_IMPLICIT_TLS_PORT:
        return smtplib.SMTP_SSL(smtp.host, smtp.port, timeout=SMTP_TIMEOUT_SECONDS)
    connection = smtplib.SMTP(smtp.host, smtp.port, timeout=SMTP_TIMEOUT_SECONDS)
    # The ``smtplib.SMTP`` constructor only reads the greeting; the relay's
    # extensions (STARTTLS, AUTH) arrive in the reply to EHLO. Without that
    # exchange ``has_extn()`` sees an empty feature set, STARTTLS is skipped and
    # a relay that only offers AUTH after the upgrade rejects the login (Gmail:
    # "SMTP AUTH extension not supported by server"). Negotiate ESMTP first.
    connection.ehlo()
    if connection.has_extn("starttls"):
        connection.starttls()
    return connection
