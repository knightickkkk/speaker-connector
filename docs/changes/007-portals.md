# 007 · Combined expertise search and two portals

## Goal

Find speakers who bridge fields without scrolling through the entire taxonomy. Let organizers publish opportunities and speakers share reviewed profiles. Start a reproducible change record.

## Method

- topics.js, search.js, index.html, app.js and style.css replace the single-field filter with eight branches, multi-select, coverage modes and sorting. Check speakers.json for research evidence added to the existing Giri and Mitra profiles.
- portals.js switches between organizer discovery and a speaker opportunity board. Authors can edit, export, withdraw or delete entries. A Gmail draft starts a conversation. No booking is automatically confirmed.
- cv.js and vendor parse text PDFs (first ten pages), DOCX and TXT up to 5 MB locally. Review extracted details, especially names, roles and numbers. Scanned pages require manual entry. Saving writes structured details and an Excel workbook together. Raw CVs are discarded.
- store.js defaults to a same-browser IndexedDB preview. Private rows are encrypted with a password-derived key. Shared previews are readable on this device. Use synthetic data only. The optional Supabase adapter uses schema.sql for owner writes and cross-role reads of shared records. Self-registration does not verify an institution.
- docs/changes indexes earlier revisions. The optional .githooks/pre-commit checks for a new note locally.

## Checks

Run the four suites in README.md. Confirm “chemical engineers and AI” ranks Lopamudra Giri and Kishalay Mitra first. Test both roles in one browser, save privately, publish, refresh the opposite portal, compare downloads and withdraw. PostgreSQL policy tests use PGlite with simulated identities. Hosted email confirmation and remote synchronization require a configured project.

## Recovery

If fields disappear inspect topics.js and search.js first. For an empty board check the browser, sharing flag and event date. For missing imports check vendor paths and selectable text. For cloud permission errors check the authenticated role and policies without disabling row security. To restore build 006, restore app files from 329546d4231490fd8fd8bdf6e98a08fbbe411e69 in a new documented commit. Preserve history and back up private data separately. Reverting the site does not delete database rows.
