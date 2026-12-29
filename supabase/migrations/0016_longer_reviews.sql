-- Reviews can be 3000 characters instead of 2000.
alter table public.meetings drop constraint meetings_review_check;
alter table public.meetings add constraint meetings_review_check check (char_length(review) <= 3000);
