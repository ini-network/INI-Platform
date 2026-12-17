-- Limits how often one person can post or comment on the Civic Feed board.
-- 5 posts and 20 comments per hour, per author.

-- Posts: block the insert if the author already made 5 in the last hour
create or replace function public.limit_post_rate()
returns trigger
language plpgsql
security definer          -- lets the count see all of the author's posts
set search_path = public
as $$
begin
  if (select count(*) from public.collaboration_posts
      where author_id = new.author_id
        and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'rate_limit: too many posts in the last hour';
  end if;
  return new;
end;
$$;

drop trigger if exists collaboration_posts_rate_limit on public.collaboration_posts;
create trigger collaboration_posts_rate_limit
  before insert on public.collaboration_posts
  for each row execute function public.limit_post_rate();

-- Comments: same idea, limit is 20 per hour
create or replace function public.limit_comment_rate()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.post_comments
      where author_id = new.author_id
        and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'rate_limit: too many comments in the last hour';
  end if;
  return new;
end;
$$;

drop trigger if exists post_comments_rate_limit on public.post_comments;
create trigger post_comments_rate_limit
  before insert on public.post_comments
  for each row execute function public.limit_comment_rate();