# Snehajeevi Photography: Website User Guide

This guide covers the live website, the admin dashboard, deployments and backups.

## 1. Important links

- Website: https://snehajeevi-photography.pages.dev
- Admin dashboard: https://snehajeevi-photography.pages.dev/admin.html
- Cloudflare dashboard: https://dash.cloudflare.com/
- Supabase project: https://supabase.com/dashboard/project/jvzqrqjdfyqpesjzhdja

Cloudflare hosts the website files. Supabase stores the admin account, website settings, enquiries and uploaded photos and videos. The website does not need your laptop to be switched on.

As checked on 29 November 2026, the Pages site includes the service-banner controls and updated header logo. The custom domain `sjphotography.co.in` was not yet serving the website. Check the current domain status before sharing it with customers.

### Google map and client testimonials

The home page includes a Google map and a link to the studio's Google listing. Client testimonials are entered manually in the dashboard; they are not automatically retrieved from Google or independently verified. They do not use the Google Places API or require Google billing. Existing Supabase storage and bandwidth usage limits and charges still apply.

Before the testimonials feature can be used, a website administrator must apply the new database migration and deploy the updated website files. See [Photo manager and hosting setup](PHOTO-MANAGER-SETUP.md).

To publish a testimonial, sign in and select **Client testimonials**. Enter the client's name, rating and words, optionally choose a JPEG, PNG or WebP photo up to 50 MB, and select **Publish testimonial**. Refresh the home page to see it. Obtain the client's permission before publishing their name, words or photo; all published testimonials and photos are public.

Long testimonials show a short preview with a **Read more** button; visitors can expand the complete text.

Up to five testimonials can be published. To replace one, select **Delete testimonial**, confirm, and then add another. Deleting attempts to remove its uploaded photo as well; if the dashboard reports that the photo could not be removed, it needs separate cleanup in Supabase Storage. Only add content you have permission to publish and that you are allowed to use under applicable terms.

### Enquiry popup

On pages with an enquiry form, a popup invites visitors to contact the studio after 30 seconds. Visitors can close it with **Not now** or Escape; it can appear again 30 seconds later. The popup waits while the page's enquiry form is visible or has a draft, or while a photo viewer is open. An unfinished popup message remains available when the popup reopens on the same page. Deploy the updated website files to enable it.

The website footer also displays a separate developer credit and contact links. Changing the developer's phone or email requires updating the website files and redeploying; the dashboard's studio contact settings do not change these links.

When deploying changes to `script.js` or `style.css`, update their version query strings in the HTML pages so browsers fetch the new files instead of using cached copies.

## 2. Sign in to the dashboard

1. Open the **Admin dashboard** link above.
2. Enter the owner account email and password, then select **Sign in**.
3. Use the dashboard navigation to select a section.
4. When finished, select **Sign out**, especially on a shared device.

Use the approved owner account, not your Cloudflare or Supabase dashboard password unless they are the same account by your own choice. Do not share passwords or secret keys. Enable multi-factor authentication on your Cloudflare and Supabase accounts where available.

Most dashboard changes are published as soon as they are saved. Open the website in another tab and refresh the relevant page to check the result. If the dashboard displays an error, read it before retrying; some errors can mean a change was saved but an old file could not be removed.

## 3. Prepare photos

- Use **JPEG, PNG or WebP**. Gallery photos, service banner photos and existing-image replacements can be up to **50 MB**.
- For gallery photos, a landscape **4:3** image such as **1200 x 900 pixels** or **1600 x 1200 pixels** fits the gallery boxes. Other proportions may leave empty space.
- For a replacement header logo, use a wide image with little empty space, approximately **2:1**, such as **600 x 300 pixels**. The header fits replacement logos inside a white box.
- For full-width banners and service-page banner images, use **1920 x 1080 pixels (16:9)**. They use a wide, responsive area and may be cropped on different screens. Keep important subjects near the centre; check both desktop and mobile after uploading.
- Uploaded photos and videos are public. Obtain permission before publishing someone's media, and do not upload private client-delivery files.

## 4. Add or delete gallery photos

### Add a photo

1. Select **Add photo** in the dashboard.
2. Choose the **Gallery**. For the home page's recent work, select **Home - recent work**.
3. Enter a short **Photo description**, for example, "Couple at their wedding ceremony".
4. Choose an image and select **Upload photo**.
5. Wait for the success message, then refresh that gallery on the website.

### Delete an added photo

1. Select **Added photos**.
2. Use **Previous** and **Next** to find the photo.
3. Select **Delete photo**, then confirm.
4. Refresh the gallery. The manager removes the gallery entry and its uploaded Storage file. If an error reports that the file could not be removed, it needs separate cleanup.

## 5. Replace, hide or restore an existing image

Existing images are the photos originally included in the website files.

1. Select **Existing photos**.
2. Search by page, image name or description. Use **Previous** and **Next** for additional results.
3. To replace an image, choose a file next to it and select **Replace**. Save before changing the search or page.
4. To hide it, select **Hide** and confirm.
5. To undo a replacement or hide, find the same image and select **Restore original**.

A replacement applies everywhere that original image is used. Hiding an original also hides identical original copies; independently replaced copies remain visible. Another hidden identical original can still keep an image hidden after restoration.

**Important:** Hiding does not delete the original file. It can still be accessed using its URL. To permanently withdraw an original photo, remove all copies from the website files and redeploy; do not rely on **Hide** for privacy. Removing or restoring a replacement also attempts to delete its uploaded Storage file.

To replace the logo, search for `logo.jpeg` under **Existing photos**, choose the new image and select **Replace**. Check the result in the header and other places where the logo is used.

## 6. Manage service banner images

1. Select **Service banner images**.
2. Choose a **Service page**, such as wedding or engagement.
3. Choose an image and select **Upload banner image**. Refresh the service page to check it.
4. To remove the visible banner image, select **Remove banner image** and confirm. The page uses a plain background.
5. Select **Restore original** to remove the page-specific change and return to the original banner setting.

These settings are per service page. An existing **Banner video** displays over the image when it plays; remove the video if you want to see the image instead. A separately managed existing image can still affect the restored original. Removing an uploaded banner attempts to delete its Storage file; an original bundled image remains publicly accessible.

## 7. Manage banner videos

1. Select **Banner videos** and choose a page.
2. Choose an **MP4 or WebM** video and select **Add banner video**.
3. Wait for the success message and refresh the website.
4. Use **Preview video** to inspect an uploaded video. Select **Remove video** next to one video, or **Remove all videos**, and confirm.

You can add up to **three videos per page**. Each must be **50 MB or smaller** and **20 seconds or shorter**. Videos play muted, in upload order, and repeat. When reduced motion or data saving is enabled, or video cannot play, the page uses its image or original background instead.

## 8. Update page text and prices

1. Select **Page content**.
2. Choose the page and use **Find text** or the pagination buttons to locate the text.
3. Edit the text in the box and select **Save text** for that item.
4. Repeat for each item that needs changing, then refresh the page.
5. Select **Restore original** on an item to undo its dashboard change.

Save each text item separately. A price may appear more than once or on several pages: update and check every occurrence. The editor supports selected page text, not all layout, navigation or metadata. Website code changes can affect previously saved text overrides, so check important content after a new deployment.

## 9. Update contact details

1. Select **Contact**.
2. Enter the phone and WhatsApp numbers with country code using digits only, for example `919876543210`. Enter the email address.
3. Select **Save contact details**.
4. Refresh the website and test the phone, WhatsApp and email links.

These changes update supported links and text in the browser. Search-engine metadata and content shown without JavaScript may still contain the original details and require a website-file update and redeployment.

## 10. View and manage enquiries

1. Select **Enquiries**.
2. Select **Refresh inbox** to check for new messages.
3. Read the contact details and message. Use **Mark read** or **Mark unread** to track it.
4. Select **Delete** and confirm when an enquiry is no longer needed. Deletion is permanent.
5. Use **Previous** and **Next** to browse the inbox.

Treat customer details as confidential. The inbox does not automatically send email notifications or delete old enquiries. The WhatsApp link opens a prepared message; the visitor must send it separately.

To check the enquiry form after a deployment or domain change, submit a disposable test enquiry, confirm it appears in the inbox, then delete it. Anti-spam configuration and allowed hostnames must be set up for the domain; a successful page load alone does not prove the form works.

## 11. Deploy a new website ZIP to production

You do **not** need to redeploy for normal dashboard photo, text, contact or banner changes. Redeploy when the website files or dashboard code change.

1. Sign in to [Cloudflare](https://dash.cloudflare.com/).
2. Go to **Workers & Pages** and open **snehajeevi-photography**.
3. On **Deployments**, select **Create deployment**.
4. Choose **Upload ZIP** and select the intended, verified website ZIP. If asked for the branch, choose **main** for production.
5. Select **Deploy site** and wait for **Success**.
6. Open https://snehajeevi-photography.pages.dev, refresh, and check the home page, logo and several galleries.
7. Open the admin dashboard, sign in, and verify any new controls. After a significant change, test a disposable gallery upload and deletion, and test the enquiry form.

The package prepared on 29 November 2026 is:

```text
C:\Users\User\.copilot\session-state\decb103f-00c7-482c-addd-6c61eab4c2eb\files\snehajeevi-website-banner-and-logo.zip
```

This session folder may not be permanent. Save a copy of the verified ZIP in a safe location before relying on it for future deployments. Use a newer verified package when later changes are made; an old ZIP can overwrite newer website code. The ZIP must contain the site files and `pics` folder at its root.

Deploying website files does not normally delete photos or settings saved in Supabase, but an older website version may not understand newer settings. Do not include database backups, passwords, secrets or this private operating guide in a public website deployment.

## 12. Custom domain

The Pages URL works independently of the purchased domain. To connect the custom domain:

1. In Cloudflare, open **Workers & Pages** → **snehajeevi-photography** → **Custom domains**.
2. Add the desired hostname and follow Cloudflare's instructions for the DNS records at GoDaddy. Do not guess or replace unrelated DNS records.
3. Wait for Cloudflare to confirm the domain and HTTPS certificate are active. Repeat for `www` if it is also needed.
4. Configure and verify the preferred redirects between `www`, the apex domain and HTTPS.
5. Confirm the hostname is allowed in Cloudflare Turnstile and the enquiry function's allowed origins. Test the live enquiry form with a disposable message.

Previous attempts to add the domain returned **HTTP 422: Unable to check**. If that continues, contact Cloudflare Support and provide the error; avoid repeatedly changing DNS without confirming the required records.

## 13. Backups and recovery

A database backup was made on 29 November 2026 at:

```text
C:\Users\User\Supabase-Backups\snehajeevi-20261129-195006
```

It contains sensitive authentication and enquiry data and is **not encrypted**. Restrict access and keep an encrypted copy in a secure location. The restore has **not** been tested. The separate Storage-schema snapshot is for reference; do not blindly restore a managed Supabase schema into another project.

The database dump does **not** contain the actual uploaded photos or videos, project settings, secrets or Edge Functions. Back up these separately:

1. Keep a safe copy of the website files and the current deployment ZIP.
2. In the Supabase project's **Storage**, back up the actual files from both `site-images` and `site-videos`. Check that downloaded copies open correctly.
3. Record the project settings and deployment procedure securely. Keep secrets in a secure password manager, never in this guide or a public ZIP.
4. Make new database and media backups regularly and before major changes. The backup above is only a snapshot, not an automatic ongoing backup.
5. Have a qualified administrator test a restore to a separate, non-production project before relying on the backup.

For database migrations and technical setup, see [Photo manager and hosting setup](PHOTO-MANAGER-SETUP.md). Do not rerun old SQL setup scripts against production or mark migrations applied without verifying the actual schema.

## 14. Troubleshooting

- **Changes do not appear:** Confirm the save succeeded, open the correct page and refresh. Browser or CDN caching may delay changes.
- **Images do not load:** Check your internet connection and Supabase project status. The site intentionally hides managed images when image settings cannot be loaded. If original image URLs show a web page instead of an image, check that the deployed ZIP contains the `pics` folder with its directory structure intact.
- **Cannot sign in:** Check the owner email and password. If the account is not authorized, a Supabase administrator must verify the owner account and permissions. Do not make admin tables or Storage uploads publicly writable.
- **An upload fails:** Check the file format and size limits, the displayed error, your connection and Supabase Storage availability and quota.
- **Banner image does not show:** Check the selected service page and remove any banner video that is playing over it. Refresh the page.
- **The service-banner controls are missing:** Verify the latest website ZIP was deployed to the production branch and refresh the dashboard.
- **The custom domain shows a parking page or HTTPS error:** Use the Pages URL while the domain and certificate are being configured.

If a problem persists, keep the exact error message and note the page and time before asking for help. Do not share passwords, secret keys, private enquiry details or the database backup.
