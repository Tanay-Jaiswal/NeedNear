-- Run this ONCE in the Supabase SQL editor after the three demo accounts have signed up.
-- Replace the e-mails with the ones you used. All accounts are for the demo only.

update public.profiles set role = 'coordinator', name = 'Demo Coordinator'
where id = (select id from auth.users where email = 'coordinator@example.com');

update public.profiles set role = 'moderator', name = 'Demo Moderator'
where id = (select id from auth.users where email = 'moderator@example.com');

-- Demo shortcut: the one coordinator account runs every fictional organisation.
update public.organizations
set coordinator_id = (select id from auth.users where email = 'coordinator@example.com');
