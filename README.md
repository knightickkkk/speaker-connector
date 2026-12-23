# Celebrity Connector

[Explore the directory](https://knightickkkk.github.io/speaker-connector/) · [Report a problem](https://github.com/knightickkkk/speaker-connector/issues/new)

[Change history](docs/changes/README.md) · [Build 013](docs/changes/013-profile-details.md)

Places find celebrities and request either a 1-to-1 session or an event at a location.

## How it works

There are two account types, Celebrity and Place. A celebrity picks one or more types (Speaker, Motivational speaker, Singer, Dancer, Actor, Comedian, Athlete, Influencer) and publishes a profile. Anyone can browse published profiles. A place logs in to send a booking request, and the celebrity accepts or declines it. The celebrity's email and phone are shown to that place only while a booking is accepted. Places can also post open calls for celebrities. The site takes no payments.

Profiles are self-reported and accounts are not verified.

## Setup

Run schema.sql, then the files in migrations/ in number order, once in the Supabase SQL editor. It deletes the tables of the earlier Speaker Connector and keeps login accounts. Enable email signups, set the Auth site URL to the Pages address above and configure [outgoing mail](https://supabase.com/docs/guides/auth/auth-smtp). Set cloudURL and publicKey in store.js to the project URL and publishable key only. Keep service credentials out of the repository.

## Gmail

After a celebrity accepts a booking, the place can write to them. Open Gmail passes the draft to Gmail in another tab for review and sending.

For direct sending, enable the Gmail API in a Google Cloud project, configure the OAuth consent screen and create a Web application OAuth client with authorized JavaScript origin `https://knightickkkk.github.io`. Add test users while testing. For wider access review Google's verification requirements for gmail.send. Enter the public client ID under Optional direct sending settings, or set CLIENT_ID in app.js for the whole deployment. Never publish a client secret or access token.

Connect Gmail and choose the account. The app requests gmail.send, holds the access token in memory and sends a single MIME message after confirmation. Disconnect revokes the token when available. See [Google token model](https://developers.google.com/identity/oauth2/web/guides/use-token-model) and [messages.send](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/send).

## Development

Run `python -m http.server 8000` and visit http://localhost:8000. Tests:

- `node test.js` for search and celebrity types
- `node test_cloud.mjs` for request construction
- `npm install --no-save @electric-sql/pglite` then `node test_db.mjs` for database access and booking rules
- `python -m pip install playwright`, `python -m playwright install chromium`, then `python test_ui.py` for the browser walk-through with a fake backend

The PDF assets are gzip copies of pdfjs-dist 4.10.38 build/pdf.min.mjs and build/pdf.worker.min.mjs in vendor/pdf.bin and vendor/pdf.worker.bin respectively. Regenerate with `gzip -n -c` on each input and retain the license notices. The DOCX and workbook helper uses fflate 0.8.4.
