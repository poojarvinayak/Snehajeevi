# Photo manager and hosting setup

The website can be hosted as static files, for example on Cloudflare Pages with a custom domain. The owner-only photo manager uses Supabase Authentication, Database and Storage. Supabase's free plan currently includes 1 GB of file storage; check [current pricing](https://supabase.com/pricing), bandwidth limits and inactivity rules before relying on it. Hosting and a domain may have separate charges.

The existing photographs remain in the website files as the initial images. Once configured, the owner can replace or hide them without editing code and add or delete gallery photos. A replacement applies everywhere that original image is used. The dashboard can also edit supported page text, prices and contact details, and upload banner videos. Uploaded media and published content are **public**, not private client delivery; do not upload photographs or videos without permission.

## One-time setup

Database changes are versioned in `supabase/migrations/` and should be deployed with the Supabase CLI. Add future database changes as new timestamped migration files; do not edit migrations after they have been applied. The root-level SQL setup files are retained for manual setup and older deployments; do not run those scripts as well as the migrations on the same project.

1. Install the Supabase CLI using the [official instructions](https://supabase.com/docs/guides/local-development/cli/getting-started), sign in with `supabase login`, then link this folder to the intended project with `supabase link --project-ref <project-ref>`. Check the project reference carefully before any remote command.
2. For a **new, empty project**, configure and deploy the `submit-enquiry` function and its secrets as described under **Enquiry spam protection**. Prepare the website with `protectedEnquiries: true`, but do not direct public traffic to it yet. Review `supabase db push --dry-run --remote` and run `supabase db push --remote` to apply the ordered migrations, including the final enquiry protection migration. Then test the configured website and function before accepting real enquiries.
3. For an **existing project already set up with the root SQL files**, do not run `supabase db push` yet. The remote schema has no migration history for these files, so push could try to recreate existing policies. Compare the live tables, database function, grants, RLS policies and storage buckets with the first four migrations first. If those four migrations match the live schema, use `supabase migration repair` to mark their versions as already applied, then confirm `supabase migration list --remote` and review `supabase db push --dry-run --remote`. The new media upload limits migration should remain pending and can be applied with `supabase db push --remote`. If direct visitor inserts have not yet been revoked, mark only the first three versions as applied, deploy and test the protected function and website, then review and push the pending protection and media upload limits migrations; re-test both the protected form and denied direct inserts:

   - `20261129191100`
   - `20261129191200`
   - `20261129191300`
   - `20261129191400`
   - `20261220132200`

   Follow the [migration repair CLI reference](https://supabase.com/docs/reference/cli/supabase-migration-repair). Repair changes migration history, not the database schema; do not mark a migration applied unless the corresponding live schema change is already present. If the live schema differs, stop and create a corrective migration instead of baselining blindly.

4. In Authentication, disable public sign-ups. Create the owner's email/password user in the Supabase dashboard, then copy that user's UUID. In the SQL editor, run the following with the actual UUID:

   ```sql
   insert into public.site_admins (user_id) values ('OWNER-USER-UUID');
   ```

5. In `site-config.js`, enter the project URL and its **publishable or anon public key**, available in the Supabase project settings. Never put the service-role key or a password in this file. Deploy the site files including `admin.html`, `admin.js`, `admin.css`, `site-config.js`, `site-content.js`, `image-duplicates.js` and `site-images.js` to a static host. Exclude `reference.html`, `service_template.html`, the SQL files, `supabase/` and `tests/` from the public site; they are not production pages.
6. Open `/admin.html` on the deployed HTTPS site, sign in with the owner's account, and test replacing and restoring a photo and adding and deleting a gallery photo. The admin page must be served over HTTP(S), not opened as a local file.
7. Connect your purchased domain to your host following its instructions. Review all business claims, prices, testimonials, contact details, videos and policies before publishing.
8. The published pages use `https://sjphotography.co.in` as their canonical and social-sharing origin. Configure the host to serve that HTTPS domain and redirect `www` and HTTP to it. Verify the domain, sharing image URLs and social previews after deployment. The manager's Supabase browser SDK is pinned with an integrity hash; update the version and hash together when maintaining it.
9. The `site_enquiries` table and owner-only inbox are created by migration `20261129191300`. Migration `20261129191400` revokes direct visitor inserts. For a new project, the protected Edge Function must be configured and deployed before applying migrations; test with a disposable enquiry, confirm it appears in the dashboard, then delete it. Review the privacy policy and retention practices before accepting real enquiries.
10. Migration `20261220154000_client_testimonials.sql` creates the public-read, owner-managed testimonials table with five slots. For an existing linked project, check migration history and review `supabase db push --dry-run --remote` before applying pending migrations. Deploy `testimonials.js` and the updated website and dashboard files, then add and delete a disposable testimonial and optional photo to verify the feature. Uploaded photos use the existing public `site-images` bucket and count toward Supabase limits.

For an existing project that already ran `enquiries-setup.sql` before the `service_role` insert grant was added, run this grant separately so the protected Edge Function can save enquiries:

```sql
grant insert (name, phone, email, details, page) on public.site_enquiries to service_role;
```

## Enquiry spam protection

The existing form remains operational but **unprotected** until these steps are complete. The dashboard shows a reminder. Turnstile reduces automated abuse but does not replace rate limiting, monitoring or a retention policy.

1. Create a Cloudflare Turnstile widget for the website hostnames and any staging hostname you plan to use. Obtain its public site key and secret key. Keep the secret key out of website files, chat and version control.
2. Deploy the `submit-enquiry` Supabase Edge Function using the Supabase CLI. Link the CLI to the correct project and run `supabase functions deploy submit-enquiry --no-verify-jwt` from the project directory. Public invocation is required; the function verifies Turnstile on the server before inserting an enquiry.
3. In the Supabase dashboard's Edge Function secrets, set `TURNSTILE_SECRET_KEY` to the widget's secret and `ENQUIRY_ALLOWED_ORIGINS` to a comma-separated list of exact allowed origins, for example `https://example.com,https://www.example.com`. Include a staging origin only while needed. `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are provided by Supabase. Never add either service-role or Turnstile secret to `site-config.js`.
4. Set `turnstileSiteKey` in `site-config.js` to the public site key and set `protectedEnquiries` to `true`. Test the updated site on an allowed hostname with a disposable enquiry. Verify it appears in the owner inbox and delete it. Also check that a failed or incomplete verification does not create an enquiry and that WhatsApp remains available.
5. Migration `20261129191400_protect_enquiry_submissions.sql` revokes direct visitor inserts. For a new project, it is applied by `supabase db push`; ensure the protected function is deployed and configured and the website is prepared with `protectedEnquiries: true` before pushing, and do not send public traffic until the live test passes. For a project still using manual SQL setup, run `enquiries-protection-setup.sql` only after the protected form and function work, then mark migration `20261129191400` applied in migration history after confirming the live grants and policy match. Do not run both the migration and its legacy SQL script on the same project.
6. Confirm anonymous direct inserts are denied, review Cloudflare and Supabase usage limits, and set up appropriate monitoring and rate limiting. Do not treat client-side configuration alone as proof that protection is active.

The SQL editor is privileged; do not make `site_admins` publicly writable or change the storage policies to allow public uploads. The admin page being publicly reachable is normal: database policies, not the page URL, protect uploads. Use a strong password and secure the Supabase account. Back up the website and uploaded photos separately.

## Usage and limitations

- All uploaded images, including service banner photos, gallery photos and replacements, can be up to 50 MB. Banner videos can be up to 50 MB and 20 seconds. Supabase's global Storage file-size limit must also be set to at least 50 MB; the Free plan is capped at 50 MB. See [Supabase upload limits](https://supabase.com/docs/guides/storage/uploads/file-limits).
- For full-width banners and service-page banner images, use 1920 x 1080 pixels (16:9). The banner uses `cover`, so it may crop differently on mobile; keep the subject near the center. For service gallery photos, use 1200 x 900 pixels (4:3).
- Use the dashboard navigation to switch between content, contact, banner video and photo views. Long lists have Previous and Next buttons; save each text change or image replacement before leaving it.
- Search existing images by name or page, choose a JPEG, PNG or WebP (up to 50 MB), then select **Replace**. **Hide** removes that original and byte-identical bundled copies from the visible site. A separately replaced copy remains visible. **Restore original** removes that entry's change, but another hidden identical original can still keep it hidden.
- For a replacement header logo, use a wide image with little empty space, approximately 2:1 (for example 600 x 300 pixels). It is contained against a white background in a 96 x 48 pixel box on desktop and a 76 x 40 pixel box on small screens.
- After changing bundled files in `pics`, run `node generate-image-duplicates.js` and deploy the updated `image-duplicates.js` with the site. This map identifies identical bundled files; it does not compare uploaded photos or visually similar files.
- Hiding is not a privacy or deletion feature: bundled files remain publicly accessible by their URLs. Public pages hide images until the manager's settings have loaded; if the service fails, photos stay hidden and a notice is displayed. To withdraw an original photo, remove all copies from the site files and redeploy.
- For a new gallery photo, choose the gallery, describe the photo for accessibility, and upload it. Delete added photos in the section below. The manager is usable on mobile as well as desktop.
- In **Service banner images**, select a service page to upload an image, remove it for a plain background, or restore the original. Use a JPEG, PNG or WebP up to 50 MB. Removing an uploaded banner also deletes its Storage file; original bundled files remain publicly accessible. Any banner video plays over the image. The original may still be affected by changes made under **Existing website images**.
- The page-content editor saves one text field at a time. Review every occurrence of a price; prices repeated on different pages are edited separately. It does not edit layout, navigation, image descriptions, metadata or every possible element. Editing the HTML structure or original text later can cause existing text overrides to stop applying; review the dashboard after a code deployment.
- Contact settings update the existing phone, WhatsApp and email links and the WhatsApp enquiry form in the browser. Search-engine metadata and no-JavaScript content remain static and must be updated in the site files if contact details change.
- Each banner can have up to 3 MP4 or WebM videos, added one at a time in playback order. Each new video must be no larger than 50 MB and no longer than 20 seconds; duration is checked by the browser before upload. Existing videos remain in place, including any uploaded before this limit. Videos count toward Supabase storage and bandwidth. Videos play muted in sequence and loop without an on-page pause control; this may not meet accessibility requirements for moving content. The original banner remains visible when reduced motion or data saving is enabled, or video cannot play.
- If Supabase image settings are unavailable or not configured, public images and original banner backgrounds stay hidden instead of falling back to bundled photos. Images also remain hidden without JavaScript. Changes require an internet connection and can take time to appear due to browser or CDN caching.
- Managed text and contact details also fall back to the original website files when the content service is unavailable. Do not rely on the dashboard alone to permanently withdraw outdated contact details or sensitive text: update the website files and redeploy as well.
- Social-sharing previews are read by crawlers before JavaScript runs. Replacing an image in the manager changes the browser page, but does not update the image shown by social networks; update the static metadata and redeploy if needed.
- Contact-form submissions are stored in Supabase and are readable only by approved owners. The optional WhatsApp link opens a prepared message; the visitor must send it separately. The inbox has a manual refresh button, read/unread controls and deletion. Delete enquiries when no longer needed, and protect the owner and Supabase accounts.
- The original enquiry SQL restricts fields and sizes but does not provide CAPTCHA, rate limiting, notifications or automatic deletion. Complete the protection setup above and arrange monitoring before relying on the form publicly.
- JavaScript is needed for photos, the enquiry form and the gallery viewer. With JavaScript disabled, visitors can still read the pages and use the direct phone and WhatsApp links.
