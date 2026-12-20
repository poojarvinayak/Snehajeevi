-- Run only after the protected form and Edge Function have been deployed and tested.
-- The Edge Function uses the server-only service role to insert verified enquiries.
revoke insert on public.site_enquiries from public, anon, authenticated;
revoke insert (name, phone, email, details, page) on public.site_enquiries from public, anon, authenticated;
drop policy if exists "Visitors can submit enquiries" on public.site_enquiries;
