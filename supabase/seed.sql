-- Demo data: two users, so isolation can be shown by logging in as each.
-- Both passwords: verbatim-demo (test accounts only).
-- Lerato owns the Brightwater call, the accessibility talk and a design crit
-- whose analysis failed (to show Retry). Thandi owns Sprint 24 planning.
-- Results are the hand-labelled answers from the sample transcripts.

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token)
values
  ('00000000-0000-0000-0000-000000000000', '11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated', 'lerato@verbatim.test',
   extensions.crypt('verbatim-demo', extensions.gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{"display_name":"Lerato Mokoena"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated', 'thandi@verbatim.test',
   extensions.crypt('verbatim-demo', extensions.gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{"display_name":"Thandi Nkosi"}', now(), now(), '', '', '', '');

insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select id::text, id, jsonb_build_object('sub', id::text, 'email', email, 'email_verified', true), 'email', now(), now(), now()
from auth.users where id in ('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222');

-- Brightwater Logistics onboarding check-in
insert into public.sessions (id, user_id, title, kind, session_date, transcript, summary, created_at) values
  ('aaaaaaaa-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Brightwater Logistics onboarding check-in', 'call', '2026-11-20', $q$WEBVTT
Kind: captions
Language: en

NOTE Auto-generated captions. Brightwater Logistics onboarding check-in, recorded Friday 2026-11-20.

00:00:01.200 --> 00:00:04.900
<v Speaker 1>ok can everyone hear me? I think Peter's still um

00:00:05.100 --> 00:00:07.300
<v Peter Daniels>yeah I'm here sorry, sorry, train

00:00:07.400 --> 00:00:12.800
<v Lerato M>cool cool. so um quick one today, invoices, the go-live, and the uh the user list

00:00:13.000 --> 00:00:21.400
<v Peter Daniels>right so the invoice thing, the totals are wrong when there's a credit note, they show the the gross not the net. finance is not happy

00:00:21.500 --> 00:00:24.100
<v Lerato M>Sip hoe can you look at that

00:00:24.200 --> 00:00:29.600
<v Sipho>yeah I'll - yeah. I'll look at it. early next week probably

00:00:29.700 --> 00:00:33.000
<v Unknown>[crosstalk] [inaudible] ...the credit notes from October too

00:00:33.100 --> 00:00:41.900
<v Lerato M>ok and then go-live. we said first of December but honestly with the invoice thing I'd rather push

00:00:42.000 --> 00:00:50.300
<v Peter Daniels>I mean I'm fine with the eighth. I'd have to check with my CFO but I think the eighth is fine

00:00:50.400 --> 00:00:54.700
<v Lerato M>ok so tentatively go-live moves to the eighth of December, pending your CFO

00:00:54.800 --> 00:00:57.000
<v Peter Daniels>yep, tentatively

00:00:57.200 --> 00:01:05.600
<v Peter Daniels>and Lerato can you send me the revised quote with the extra seats by Thursday - actually no, Wednesday, the board meets Thursday morning

00:01:05.700 --> 00:01:07.900
<v lerato m>Wednesday, no problem

00:01:08.000 --> 00:01:15.400
<v Lerato M>and Peter will you send us the user list for the import? names and emails

00:01:15.500 --> 00:01:23.800
<v Peter Daniels>actually Naledi on my team has that, she'll send it through. I'll ask her today

00:01:23.900 --> 00:01:30.200
<v Sipho>oh also the onboarding doc is still the old version with the old screenshots, someone should update that

00:01:30.300 --> 00:01:33.100
<v Lerato M>yeah definitely, someone should

00:01:33.200 --> 00:01:36.800
<v Speaker 1>[inaudible] ...training session maybe in the new year?

00:01:36.900 --> 00:01:41.000
<v Peter Daniels>let's not commit to that yet, we'll see after go-live

00:01:41.100 --> 00:01:44.600
<v Lerato M>cool. ok thanks everyone, chat soon, bye bye

00:01:44.700 --> 00:01:45.900
<v Peter Daniels>cheers
$q$,
   $q$Check-in with Brightwater on three things. Invoice totals show gross instead of net when a credit note applies, which finance has flagged. Go-live tentatively moves from 1 to 8 December, pending Peter’s CFO. Naledi will send the user list for the import.$q$, '2026-11-20T10:05:00Z');
insert into public.analysis_runs (session_id, user_id, status, stage, model, error, started_at, finished_at) values
  ('aaaaaaaa-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'succeeded', 'done', 'free-model', null, '2026-11-20T10:05:30Z', '2026-11-20T10:05:30Z');
insert into public.decisions (session_id, user_id, text, quote, tentative) values
  ('aaaaaaaa-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Go-live moves from 1 to 8 December', 'ok so tentatively go-live moves to the eighth of December, pending your CFO', true);
insert into public.tasks (session_id, user_id, text, owner, due_date, due_phrase, quote, status, review_reasons, origin) values
  ('aaaaaaaa-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Look into invoice totals showing gross instead of net on credit notes', 'Sipho', null, 'early next week probably', 'I''ll look at it. early next week probably', 'todo', array['vague_date'], 'ai'),
  ('aaaaaaaa-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Send Peter the revised quote with the extra seats', 'Lerato', '2026-11-25', 'Wednesday', 'actually no, Wednesday, the board meets Thursday morning', 'todo', '{}', 'ai'),
  ('aaaaaaaa-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Send the user list (names and emails) for the import', 'Naledi', null, null, 'Naledi on my team has that, she''ll send it through', 'todo', '{}', 'ai'),
  ('aaaaaaaa-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Ask Naledi to send the user list', 'Peter Daniels', '2026-11-20', 'today', 'I''ll ask her today', 'done', '{}', 'ai'),
  ('aaaaaaaa-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Confirm the 8 December go-live with the CFO', 'Peter Daniels', null, null, 'I''d have to check with my CFO', 'in_progress', '{}', 'ai'),
  ('aaaaaaaa-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Update the onboarding doc with new screenshots', null, null, null, 'someone should update that', 'todo', array['no_owner'], 'ai');

-- Design crit: onboarding flow
insert into public.sessions (id, user_id, title, kind, session_date, transcript, summary, created_at) values
  ('aaaaaaaa-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'Design crit: onboarding flow', 'meeting', '2026-11-26', $q$Kim: Let’s look at the onboarding flow.
Leo: The second step feels too long.
Kim: Agreed, let’s split it. Leo can you mock that up by Friday?
Leo: Sure.$q$,
   null, '2026-11-26T14:30:00Z');
insert into public.analysis_runs (session_id, user_id, status, stage, model, error, started_at, finished_at) values
  ('aaaaaaaa-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'failed', 'items', 'free-model', 'The AI service is busy (rate limited).', '2026-11-26T14:30:10Z', '2026-11-26T14:30:10Z');

-- Lunch and learn: accessibility basics
insert into public.sessions (id, user_id, title, kind, session_date, transcript, summary, created_at) values
  ('aaaaaaaa-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'Lunch and learn: accessibility basics', 'talk', '2026-11-19', $q$# Lunch & Learn: Accessibility Basics

**Date:** 2026-11-19
**Presenter:** Naomi Botha (Design)
**Attendees:** about 14 people from Design, Engineering and Product

---

**Naomi Botha:** Thanks for joining. Today is just a knowledge share, no decisions or homework. I want to cover three things: colour contrast, keyboard navigation, and screen readers.

**Naomi Botha:** First, contrast. WCAG AA asks for a contrast ratio of 4.5 to 1 for body text and 3 to 1 for large text. A lot of the light grey placeholder text we see around the web fails this.

**Kabelo Dlamini:** Does that apply to disabled buttons too?

**Naomi Botha:** Good question. Disabled controls are exempt under WCAG, but it's still kind to make them readable.

**Naomi Botha:** Second, keyboard navigation. Everything you can click should be reachable with Tab, and focus should always be visible. Removing the focus outline without replacing it is one of the most common mistakes.

**Fatima Patel:** What about modals?

**Naomi Botha:** Modals should trap focus while open and return focus to the button that opened them when they close.

**Naomi Botha:** Third, screen readers. Use real buttons and links instead of clickable divs, label your form inputs, and give images meaningful alt text, or empty alt text if they're decorative.

**Kabelo Dlamini:** It would be nice to audit our app one day.

**Naomi Botha:** Maybe! But that's a conversation for planning, not today. Nobody is signing up for anything here.

**Naomi Botha:** That's it from me. The slides are in the shared design folder if you want to revisit them. Thanks everyone.
$q$,
   $q$Knowledge share from Naomi on colour contrast (WCAG AA 4.5:1 for body text), keyboard navigation with visible focus and focus-trapping modals, and screen-reader basics. No decisions or actions; an app audit was mentioned as an idea for future planning.$q$, '2026-11-19T12:40:00Z');
insert into public.analysis_runs (session_id, user_id, status, stage, model, error, started_at, finished_at) values
  ('aaaaaaaa-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'succeeded', 'done', 'free-model', null, '2026-11-19T12:40:20Z', '2026-11-19T12:40:20Z');

-- Sprint 24 planning
insert into public.sessions (id, user_id, title, kind, session_date, transcript, summary, created_at) values
  ('aaaaaaaa-0000-4000-8000-000000000004', '22222222-2222-4222-8222-222222222222', 'Sprint 24 planning', 'meeting', '2026-11-18', $q$Title: Sprint 24 Planning - Help Desk Platform
Date: 2026-11-18
Attendees: Thandi Nkosi (Product Lead), Ruben Pillay (Backend), Aisha Mohamed (Frontend), Johan van Wyk (QA)

[09:00] Thandi Nkosi: Morning everyone. Three things today: login rate limiting, the ticket export feature, and our release date.
[09:01] Ruben Pillay: On rate limiting - we saw about 4,000 failed login attempts from one IP range over the weekend. I'd like to limit it to five attempts per minute per account.
[09:02] Johan van Wyk: Five feels right. Are we going to lock accounts?
[09:02] Ruben Pillay: No lockouts, just an exponential back-off. Lockouts let attackers lock real users out.
[09:03] Thandi Nkosi: Agreed. Decision: five attempts per minute, exponential back-off, no account lockouts. Ruben, can you have that done by Monday the 23rd of November?
[09:03] Ruben Pillay: Yes, Monday the 23rd works.
[09:04] Thandi Nkosi: Johan, please write the test cases for the rate limiting by Tuesday the 24th.
[09:04] Johan van Wyk: Will do.
[09:05] Thandi Nkosi: Next, export. Customers keep asking for a way to get their tickets out.
[09:06] Aisha Mohamed: I can build the export button and the download flow for CSV. PDF is a lot more work - different library, layout, page breaks.
[09:07] Thandi Nkosi: Then CSV only for this sprint, and PDF goes to the backlog. That's a decision.
[09:07] Thandi Nkosi: Aisha, CSV export UI by Friday 27 November?
[09:08] Aisha Mohamed: Yes, that works.
[09:08] Ruben Pillay: I'll need to build the export endpoint first. I'll get that to Aisha by Wednesday the 25th.
[09:09] Thandi Nkosi: Great. Last thing - release. We'll target Tuesday 1 December for v2.4.
[09:10] Johan van Wyk: I'll prepare the release checklist and share it by Monday 30 November.
[09:10] Thandi Nkosi: And I'll send the customer release notes on 1 December, the same day as the release. Thanks all.
$q$,
   $q$Planning for the help desk platform. Login rate limiting will use five attempts per minute with exponential back-off and no lockouts. Export ships as CSV only this sprint, with PDF moved to the backlog. Release v2.4 is targeted for Tuesday 1 December.$q$, '2026-11-18T09:15:00Z');
insert into public.analysis_runs (session_id, user_id, status, stage, model, error, started_at, finished_at) values
  ('aaaaaaaa-0000-4000-8000-000000000004', '22222222-2222-4222-8222-222222222222', 'succeeded', 'done', 'free-model', null, '2026-11-18T09:15:40Z', '2026-11-18T09:15:40Z');
insert into public.decisions (session_id, user_id, text, quote, tentative) values
  ('aaaaaaaa-0000-4000-8000-000000000004', '22222222-2222-4222-8222-222222222222', 'Rate limit logins to five attempts per minute with exponential back-off and no lockouts', 'Decision: five attempts per minute, exponential back-off, no account lockouts.', false),
  ('aaaaaaaa-0000-4000-8000-000000000004', '22222222-2222-4222-8222-222222222222', 'Export is CSV only this sprint; PDF goes to the backlog', 'Then CSV only for this sprint, and PDF goes to the backlog.', false),
  ('aaaaaaaa-0000-4000-8000-000000000004', '22222222-2222-4222-8222-222222222222', 'Target release of v2.4 on Tuesday 1 December', 'We''ll target Tuesday 1 December for v2.4.', false);
insert into public.tasks (session_id, user_id, text, owner, due_date, due_phrase, quote, status, review_reasons, origin) values
  ('aaaaaaaa-0000-4000-8000-000000000004', '22222222-2222-4222-8222-222222222222', 'Implement login rate limiting', 'Ruben Pillay', '2026-11-23', 'Monday the 23rd of November', 'Ruben, can you have that done by Monday the 23rd of November?', 'done', '{}', 'ai'),
  ('aaaaaaaa-0000-4000-8000-000000000004', '22222222-2222-4222-8222-222222222222', 'Write test cases for rate limiting', 'Johan van Wyk', '2026-11-24', 'Tuesday the 24th', 'Johan, please write the test cases for the rate limiting by Tuesday the 24th.', 'done', '{}', 'ai'),
  ('aaaaaaaa-0000-4000-8000-000000000004', '22222222-2222-4222-8222-222222222222', 'Build the export endpoint for Aisha', 'Ruben Pillay', '2026-11-25', 'Wednesday the 25th', 'I''ll get that to Aisha by Wednesday the 25th', 'done', '{}', 'ai'),
  ('aaaaaaaa-0000-4000-8000-000000000004', '22222222-2222-4222-8222-222222222222', 'Build the CSV export button and download flow', 'Aisha Mohamed', '2026-11-27', 'Friday 27 November', 'Aisha, CSV export UI by Friday 27 November?', 'in_progress', '{}', 'ai'),
  ('aaaaaaaa-0000-4000-8000-000000000004', '22222222-2222-4222-8222-222222222222', 'Prepare and share the release checklist', 'Johan van Wyk', '2026-11-30', 'Monday 30 November', 'I''ll prepare the release checklist and share it by Monday 30 November.', 'todo', '{}', 'ai'),
  ('aaaaaaaa-0000-4000-8000-000000000004', '22222222-2222-4222-8222-222222222222', 'Send the customer release notes', 'Thandi Nkosi', '2026-12-01', '1 December', 'I''ll send the customer release notes on 1 December', 'todo', '{}', 'ai');
