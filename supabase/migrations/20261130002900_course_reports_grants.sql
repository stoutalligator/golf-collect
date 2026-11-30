-- Table privileges for course_reports (20261130002800): row-level security decides which rows; these let the roles in.
-- Players insert and read (their own, per the policies); the service role reviews and resolves (npm run db:reports).
grant select, insert on public.course_reports to authenticated;
grant all on public.course_reports to service_role;
