# FACELESS WhatsApp Business Status Monitor

A real status monitor for WhatsApp Business Accounts using signed Meta webhook events. It does not pretend to check arbitrary personal WhatsApp numbers: Meta does not provide a public number-lookup endpoint for that.

## Deploy on Render

- Runtime: Node
- Build command: npm install
- Start command: npm start
- Attach a persistent disk mounted at /opt/render/project/src/data.

Environment variables:
- META_WEBHOOK_VERIFY_TOKEN: a long random token you choose and enter in Meta webhook configuration.
- META_APP_SECRET: App Secret from your Meta developer app. Required to validate webhook signatures.
- DATA_DIR: set to /opt/render/project/src/data when using the persistent disk.
- PORT: supplied automatically by Render.

## Meta webhook setup

1. Create/configure a Meta app with WhatsApp Business Platform and callback URL https://YOUR-SERVICE.onrender.com/webhook.
2. Set the same verify token in Meta and META_WEBHOOK_VERIFY_TOKEN.
3. Subscribe the app/WABA to the account_update webhook field.
4. Set META_APP_SECRET from the Meta app. The server accepts POST notifications only when X-Hub-Signature-256 matches the raw request body.
5. Meta DISABLED_UPDATE ban states are stored: DISABLE, SCHEDULE_FOR_DISABLE, and REINSTATE.

Lookup: GET /api/check?phone=234...

The checker reports only a matching verified event. If no event is available, it returns NO_VERIFIED_RECORD — never a guessed active result. No OTPs, passwords, or WhatsApp login credentials are collected.
