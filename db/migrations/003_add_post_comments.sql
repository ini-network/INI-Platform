-- 003: Comments on Board posts.
-- One level of replies: a comment can answer another comment (parent_id),
-- but the page only lets people reply to top-level comments.
-- Same access as the Board: only signed-in CUNY members can read or comment, and only as themselves.

create table public.post_comments (
  id uuid not null default gen_random_uuid(),
  post_id uuid not null references public.collaboration_posts (id) on delete cascade,
  author_id text not null references public.contacts (id) on delete cascade,
  parent_id uuid null references public.post_comments (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  constraint post_comments_pkey primary key (id)
);

-- Comments are always loaded by post, so index that column
create index post_comments_post_id_idx on public.post_comments (post_id);

alter table public.post_comments enable row level security;

create policy "CUNY members can read comments"
  on public.post_comments for select to authenticated
  using ((auth.jwt() ->> 'email') ~* '@([a-z0-9-]+\.)*cuny\.edu$');

create policy "CUNY members can comment as themselves"
  on public.post_comments for insert to authenticated
  with check (
    (auth.jwt() ->> 'email') ~* '@([a-z0-9-]+\.)*cuny\.edu$'
    and author_id in (select linked_contact_id from public.users where id = auth.uid())
  );

create policy "Authors can delete their own comments"
  on public.post_comments for delete to authenticated
  using (author_id in (select linked_contact_id from public.users where id = auth.uid()));

create policy "Post authors can delete comments on their posts"
  on public.post_comments for delete to authenticated
  using (post_id in (
    select p.id from public.collaboration_posts p
    where p.author_id in (select linked_contact_id from public.users where id = auth.uid())
  ));