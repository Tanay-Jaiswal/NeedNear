-- M5: coordinators may add flags to their own organisation's needs
-- (the duplicate / red-flag check runs when they post a need).
-- Moderators still decide; coordinators cannot resolve flags.
create policy "coordinator adds flags to own needs" on public.flags
  for insert to authenticated
  with check (public.is_org_coordinator(public.need_org(need_id)));
