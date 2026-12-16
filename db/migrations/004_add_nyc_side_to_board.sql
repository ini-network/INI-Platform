-- 004: NYC side of the Board.
-- Posts now belong to a side: 'cuny' (CUNY members only) or 'nyc' (public).
-- Existing posts become 'cuny', so nothing changes for them.
-- Drops and replaces two policies on collaboration_posts and two on post_comments,
-- post_type check so it also accepts the NYC types.
-- No data is deleted.

alter table public.collaboration_posts
    add column side text not null default 'cuny'
    check (side in ('cuny', 'nyc'));

-- Posts: anyone can read NYC posts, CUNY members can read everything.
drop policy if exists "CUNY members can read posts" on public.collaboration_posts;
create policy "Read NYC posts, or all posts as CUNY member"
    on public.collaboration_posts for select
    to anon, authenticated
    using (
        side = 'nyc'
        or (auth.jwt() ->> 'email') ~* '@([a-z0-9-]+\.)*cuny\.edu$'
    );

-- Posts: any signed-in user can post on NYC, only CUNY members on CUNY.
-- Everyone posts as their own linked contact.
drop policy if exists "CUNY members can post as themselves" on public.collaboration_posts;
create policy "Post as yourself on NYC, or on CUNY as CUNY member"
    on public.collaboration_posts for insert
    to authenticated
    with check (
        author_id in (select linked_contact_id from public.users where id = auth.uid())
        and (
            side = 'nyc'
            or (auth.jwt() ->> 'email') ~* '@([a-z0-9-]+\.)*cuny\.edu$'
        )
    );

-- Comments follow the side of their post.
drop policy if exists "CUNY members can read comments" on public.post_comments;
create policy "Read comments on NYC posts, or all as CUNY member"
    on public.post_comments for select
    to anon, authenticated
    using (
        exists (
            select 1 from public.collaboration_posts p
            where p.id = post_comments.post_id and p.side = 'nyc'
        )
        or (auth.jwt() ->> 'email') ~* '@([a-z0-9-]+\.)*cuny\.edu$'
    );

drop policy if exists "CUNY members can comment as themselves" on public.post_comments;
create policy "Comment as yourself on NYC, or on CUNY as CUNY member"
    on public.post_comments for insert
    to authenticated
    with check (
        author_id in (select linked_contact_id from public.users where id = auth.uid())
        and (
            exists (
                select 1 from public.collaboration_posts p
                where p.id = post_comments.post_id and p.side = 'nyc'
            )
            or (auth.jwt() ->> 'email') ~* '@([a-z0-9-]+\.)*cuny\.edu$'
        )
    );
    -- Post types: CUNY types plus the NYC opportunity types.
-- Research is shared by both sides.
alter table public.collaboration_posts
drop constraint if exists collaboration_posts_post_type_check;

alter table public.collaboration_posts
add constraint collaboration_posts_post_type_check check (
    post_type in (
        'Need',
        'Offer',
        'Research',
        'Participants',
        'Showcase',
        'Internship',
        'Job',
        'Volunteer',
        'Hackathon',
        'Scholarship'
    )
);