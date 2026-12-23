# 013 · Profile details and popularity

## Goal
Fuller profiles (description, accomplishments, past events, languages) and sorting by popularity.

## Method
`migrations/013_profile_details.sql` adds the columns and a database-calculated `popularity` score out of 100: followers on a log scale (up to 50), past events (5 each, up to 30) and accomplishments (5 each, up to 20). Followers and achievements are self-reported. The untouched sample profiles get fictional details, with events marked "(sample)". The site shows the details on cards and profiles, adds a "Most popular" sort and lets owners and the admin edit the fields.

## Checks
`node test.js`, `node test_cloud.mjs`, `node test_db.mjs` and `python3 test_ui.py` passed.

## Recovery
Revert the commit. The new columns can stay, or drop `popularity` first, then `accomplishments`, `past_events`, `languages` and `followers`. The earlier sample text is in `migrations/012_sample_profiles.sql`.
