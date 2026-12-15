-- 002: The CUNY Board is for the CUNY community.
-- Only signed-in users with a cuny.edu email can read or create posts,
-- and new posts must be authored by the user's own linked profile.
-- Replaces the open read rule and the two open insert rules on collaboration_posts.

drop policy if exists "Allow public selects" on public.collaboration_posts;
drop policy if exists "Allow public inserts" on public.collaboration_posts;
drop policy if exists "Enable insert for authenticated users only" on public.collaboration_posts;

create policy "CUNY members can read posts"
  on public.collaboration_posts for select to authenticated
  using ((auth.jwt() ->> 'email') ~* '@([a-z0-9-]+\.)*cuny\.edu$');

create policy "CUNY members can post as themselves"
  on public.collaboration_posts for insert to authenticated
  with check (
    (auth.jwt() ->> 'email') ~* '@([a-z0-9-]+\.)*cuny\.edu$'
    and author_id in (select linked_contact_id from public.users where id = auth.uid())
  );