# 008 · Test cloud requests before activation

## Goal

Catch changes to authentication, role lookup or visibility filters before they affect shared accounts.

## Method

test_cloud.mjs runs store.js with synthetic credentials and a fake network. It checks pending confirmation, first login, existing role precedence, upsert headers, private saves, opposite-role queries and deletion. No test requests go to a real account.

## Checks

Run `node test_cloud.mjs`. The test passed locally. It cannot establish live email delivery or production policy enforcement.

## Recovery

If a test fails, compare the failing request to store.js and schema.sql. Check the provider contract before changing assertions. Revert the test and its index entry in a documented follow-up if necessary. This revision changes no runtime behavior.
