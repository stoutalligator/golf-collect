-- The service role (admin scripts: `npm run art:upload`, test-data cleanup) isn't granted new tables by default here.
-- course_art is written only by art:upload; side_matches needs it for cleaning up test groups.
grant select, insert, update, delete on public.course_art to service_role;
grant select, insert, update, delete on public.side_matches to service_role;
