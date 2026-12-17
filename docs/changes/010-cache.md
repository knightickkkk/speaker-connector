# 010 · Prevent stale local mode

## Goal

Keep returning visitors from entering data in the old local preview after the hosted rollout.

## Method

Changed the store.js query version in index.html from 7 to 9 so a cached preview script cannot satisfy the new request. Increment asset versions on future changes to cached scripts.

## Checks

During deployment the live modal showed Local preview until reload, then Shared portal. Run node test_cloud.mjs, then confirm the dialog shows Shared portal on the production site. Public signup still requires email delivery setup.

## Recovery

Check the script version and Pages deployment first. If rolling back to local mode, use a fresh version with the restored script and warn users about the different data store.
