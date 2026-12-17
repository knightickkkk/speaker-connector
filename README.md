# Speaker Connector

[Explore the directory](https://knightickkkk.github.io/speaker-connector/) · [Browse the data](speakers.json) · [Request a correction or removal](https://github.com/knightickkkk/speaker-connector/issues/new)

[Commit history and troubleshooting](docs/changes/README.md) · [Build 009](docs/changes/009-shared.md)

## Try the portals

Choose Log in / Sign up. Create either a speaker or organization account. Confirm your email if prompted and return to the directory to log in. An organization can publish an event. A speaker can import a CV, review the details, and share the profile. Organizations can filter for registered speakers. Refresh the portal to see new records. Build 007 browser preview entries remain on the original device and do not migrate.

## Shared hosting

Build 009 connects to a dedicated Mumbai project. Public email registration requires [outgoing mail configuration](https://supabase.com/docs/guides/auth/auth-smtp) and the correct Auth site URL. Run `node test_cloud.mjs` for the offline request test.

For a dedicated Supabase project, apply schema.sql once in the SQL editor. Enable email signups and set the Auth site URL to the Pages address above. Set cloudURL and publicKey in store.js to the project URL and publishable key only. Keep service credentials out of the repository. Check confirmation, login, private drafts, publication, withdrawal and deletion with separate browser sessions. Log in again after session expiry. Accounts are self-registered. Shared profile details can be read by all organization accounts. Withdraw expired events to end API access.

Run `python -m pip install playwright openpyxl python-docx reportlab` and `python -m playwright install chromium` for `python test_portal.py` and `python test_ui.py`. Run `npm install --no-save @electric-sql/pglite` for `node test_db.mjs`. Run `node test.js` for search and directory checks.

The PDF assets are gzip copies of pdfjs-dist 4.10.38 build/pdf.min.mjs and build/pdf.worker.min.mjs in vendor/pdf.bin and vendor/pdf.worker.bin respectively. Regenerate with `gzip -n -c` on each input and retain the license notices. The DOCX and workbook helper uses fflate 0.8.4.

## Public directory

A public discovery tool for Indian seminar and conference organizers. The December 2026 release has 1,000 candidates in 50 primary fields, 20 per field. Each profile has one to six topic labels. A primary field helps distribute the directory across disciplines. Search uses the underlying profile.

## Contact coverage

| Route | Profiles | What to expect |
| --- | ---: | --- |
| Academic | 408 | Institutional email from a university page or brochure |
| Mentor | 49 | LinkedIn destination linked by IIIT Bangalore Innovation Centre |
| Speaker | 543 | One shared SpeakIn booking address for all 543 profiles |

These are prospective speakers. Availability, willingness, residence, citizenship, fees, contact deliverability and current employment have not been independently confirmed. India connections include institutional affiliations, mentorship and India-related professional biographies. Some connections are historical. Check the linked profile before inviting anyone. The booking desk may decline or lack representation. Avoid bulk mail. For corrections, use the person's name and public source in an issue and omit private details.

## Evidence and limitations

Public sources include [IIT Hyderabad profiles](https://iith.ac.in/people/faculty/), its [email directory](https://iith.ac.in/about/directory/), [IIT Guwahati](https://www.iitg.ac.in/), [IIIT Hyderabad](https://www.iiit.ac.in/), [IIITB mentors](https://ic.iiitb.ac.in/mentors/) and [Indian Speaker Bureau](https://www.indianspeakerbureau.com/speakers). Each record links to its source. Where a shared directory opens, search the person's name. Optional contactSource and evidence links document other sources. Some LinkedIn pages require login. No private contact enrichment was used.

Names were normalized for deduplication. Institutional emails were matched by name or within the same directory record. Topics come from listed research interests, roles, directory categories and bios. Some are inferred, so review the source for depth of experience. Role text reflects the source at collection time. Prior roles, reported experience or doctoral training are included where extracted. This is not a full employment history.

## Search

Try “AI + pharma”, “rare earth metals” or a longer seminar brief. The browser normalizes terms and uses a curated synonym list, related concepts, phrase matches, word rarity and a bonus for covering multiple concepts. A match label reflects recognized terms only. Related or partial results may cover fewer requirements. This version does not reason about negation, availability, budgets or travel. Shortlists and optional client IDs stay in this browser. Queries are processed locally.

## Gmail

Edit the invitation and replace bracketed details. Open Gmail passes the draft to Gmail in another tab for review and sending. LinkedIn-only profiles need a recipient address or use Copy message.

For direct sending, enable the Gmail API in a Google Cloud project, configure the OAuth consent screen and create a Web application OAuth client with authorized JavaScript origin `https://knightickkkk.github.io`. Add test users while testing. For wider access review Google's verification requirements for gmail.send. Enter the public client ID under Optional direct sending settings, or set CLIENT_ID in app.js for the whole deployment. Never publish a client secret or access token.

Connect Gmail and choose the account. The app requests gmail.send, holds the access token in memory and sends a single MIME message after confirmation. Disconnect revokes the token when available. See [Google token model](https://developers.google.com/identity/oauth2/web/guides/use-token-model) and [messages.send](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/send).

## Development

Run `python -m http.server 8000` here and visit http://localhost:8000. Run `node test.js` for the release counts, unique names, email format, contact routes and ranking examples. Update the release assertions when extending speakers.json. GitHub Pages serves the root of main.

### Reliability checks

Run `node test.js` to validate all profiles and exact name lookups. To run the browser tests with Python, install Playwright with `python -m pip install playwright`, then run `python -m playwright install chromium` and `python test_ui.py`. Set the optional CHROMIUM environment variable to use an existing Chromium executable. The browser tests intercept requests locally, including the Gmail send endpoint, and require no credentials.

The page skips malformed profiles and offers a retry if loading fails. Shortlists and preferences fall back to memory when storage is unavailable. Edited invitations stay in memory per speaker until the page is reloaded or closed. Gmail Compose opens a separate tab, where you review and send. If the direct send request times out, check Gmail's Sent folder before trying again.
