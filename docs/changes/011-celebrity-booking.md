# 011 · Celebrity and place booking

## Goal

Replace speakers and institutes with celebrities and places, with two booking options: a 1-to-1 session or an event at a location.

## Method

schema.sql drops sc_accounts and sc_records and creates separate tables for members, public profiles, private contacts, bookings and open calls. Database policies and a trigger control who may request, accept, decline and cancel. The 1,000-profile directory (speakers.json) and the same-browser preview mode are removed. Search, topics, shortlist, CV autofill, open calls and Gmail remain. Excel and JSON downloads are now generated in the browser. Accounts made before the change map speaker to celebrity and org to place.

## Checks

Run the four suites listed in README.md. test_ui.py uses a fake backend, so confirm one real signup, booking and acceptance after deploying.

## Recovery

Apply schema.sql before deploying the site; the new pages cannot read the old tables and the old pages cannot read the new ones. Reverting the site to build 010 also needs the old tables recreated from that commit's schema.sql. Dropped rows are not recoverable without a database backup.
