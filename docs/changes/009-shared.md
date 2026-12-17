# 009 · Shared accounts and data

## Goal

Allow different devices to exchange opted-in profiles and event notices without committing private records to GitHub.

## Method

Applied schema.sql as speaker_profiles_and_events to the dedicated Mumbai Supabase project. Set the public endpoint and browser publishable key in store.js, with a specific error for restricted mail delivery. Authentication uses email and password. Role selection is self-service at first setup. Subsequent access depends on sc_accounts and database policies. The workbook and details live together in sc_records. Previous local drafts stay on their original device.

## Checks

The hosted database reported both tables protected by row-level security and no security advisor findings. A rolled-back synthetic test confirmed an organizer saw zero private rows and one after sharing. Both tables were empty afterward. Run node test_cloud.mjs for request construction. The local portal suite uses synthetic accounts. Verify public email signup separately after configuring SMTP and the Auth site URL. No external emails were sent during testing.

## Recovery

For missing confirmation emails check Auth logs, SMTP and redirect settings. For visibility problems check sc_accounts.kind, sc_records.shared and the current session. If necessary restore store.js from afb72c1167be16c2f4533cf19fc0535ba14703cc in a documented commit to return to device preview. This leaves hosted data intact.
