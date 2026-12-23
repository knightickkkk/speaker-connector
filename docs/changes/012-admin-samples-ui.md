# 012 · Admin, sample profiles, location sort and fixes

## Goal

Add an admin who can create records, 1,000 starter profiles, sorting by location and a cleaner interface, and fix login and paging faults.

## Method

migrations/012_admin_demo.sql adds the admin role and profiles without a login. migrations/012_sample_profiles.sql adds 1,000 fictional profiles marked is_demo. The site keeps the session across reloads and renews it, reads the directory in pages of 1,000, gives bookings and profiles their own tab, adds type buttons and location sorting, and defaults to the native pointer.

To make an account an admin, create it first, then run in the SQL editor:
`insert into public.sc_members(id,kind) select id,'admin' from auth.users where email='you@example.org' on conflict(id) do update set kind='admin';`

## Checks

Run the four suites in README.md. test_ui.py uses a fake backend, so confirm a real login and booking after deploying.

## Recovery

Remove the samples with `delete from public.sc_celebrities where is_demo;`. Reverting the site to build 011 works with the new columns in place.
