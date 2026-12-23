# Change history

Historical entries reconstructed from the first six commits. Follow the commit links for changed lines. Checks below explain how to reproduce or investigate a change.

## [e336624b](https://github.com/knightickkkk/speaker-connector/commit/e336624b182fb19cc76a1206038dfc9465cd0988) · Initialize the repository

Created the project README ahead of implementation. No app yet. Check that the repository opens.

Files — README.md

## [1eb4c0bb](https://github.com/knightickkkk/speaker-connector/commit/1eb4c0bb49b8a0c0a14714e6c68a644f1f95862c) · Enable discovery and invitations

Added a sourced JSON directory, ranking, bookmarks and editable Gmail invitations. Check AI + pharma ranking. Shared bureau addresses are indirect. See test.js.

Files — README.md, app.js, index.html, search.js, speakers.json, style.css, test.js

## [89b9355b](https://github.com/knightickkkk/speaker-connector/commit/89b9355b646f907ce668c8d5a2a27e4947bf2539) · Make layout preferences reversible

Added four arrangements and a preview drawer backed by browser settings. Check that Cancel discards previews and Save persists after reload.

Files — app.js, index.html, style.css

## [1a7a1614](https://github.com/knightickkkk/speaker-connector/commit/1a7a161456433aa62c56e1d9ab41a399f1412e23) · Recover from loading and storage errors

Validated records, separated name matching from expertise and retained individual drafts. Run test_ui.py with failed downloads, blocked storage and simulated mail errors.

Files — README.md, app.js, index.html, search.js, speakers.json, style.css, test.js, test_ui.py

## [c318c3eb](https://github.com/knightickkkk/speaker-connector/commit/c318c3eb502bdbfabea76a4ba8b57e1e356be62b) · Replace inconsistent pointer styling

Moved one noninteractive dot across the page and open dialogs, preserving text cursors. Check both modes after reloading. Native remains an explicit preference.

Files — app.js, index.html, style.css, test_ui.py

## [329546d4](https://github.com/knightickkkk/speaker-connector/commit/329546d4231490fd8fd8bdf6e98a08fbbe411e69) · Unblock publication

Added .nojekyll to serve static files directly after a stalled Pages build. Inspect Pages deployment and open the public homepage.

Files — .nojekyll


## Later changes

[007 · Search and two-sided portal](007-portals.md)

Each new commit should add a numbered Markdown entry here with Goal, Method, Checks and Recovery sections. Use the issue symptom and the affected paths to locate regressions. Include the entry number in the commit title. To see the exact commit for any note run `git log --follow -- docs/changes/007-portals.md`. Run `git config core.hooksPath .githooks` once per clone to enable the local check. GitHub web and API edits bypass local hooks, so include a note manually. Never include user records or tokens.

[008 · Cloud request tests](008-cloud-checks.md)

[009 · Shared accounts and data](009-shared.md)

[010 · Cached storage script](010-cache.md)

[011 · Celebrity and place booking](011-celebrity-booking.md)

[012 · Admin, samples, location sort and fixes](012-admin-samples-ui.md)

[013 · Profile details and popularity](013-profile-details.md)
