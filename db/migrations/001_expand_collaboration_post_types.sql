-- 001: Expand collaboration post types.
-- Adds Research, Participants and Showcase. Existing posts are not affected.

alter table public.collaboration_posts
  drop constraint collaboration_posts_post_type_check;

alter table public.collaboration_posts
  add constraint collaboration_posts_post_type_check
  check (post_type in ('Need', 'Offer', 'Research', 'Participants', 'Showcase'));