(() => {
    const config = window.SITE_CONFIG;
    const status = document.getElementById('status');
    const login = document.getElementById('login-form');
    const manager = document.getElementById('manager');
    const addForm = document.getElementById('add-form');
    const imageList = document.getElementById('image-list');
    const galleryList = document.getElementById('gallery-list');
    const gallerySelect = document.getElementById('gallery');
    const pages = ['index', 'wedding', 'prewedding', 'mehndi', 'haldi', 'engagement', 'babyshower', 'weddingfilms', 'happyclient', 'puberty', 'privacy-policy', 'terms-of-service'];
    const galleries = pages.slice(0, 10);
    const contentPage = document.getElementById('content-page');
    const bannerPage = document.getElementById('banner-page');
    const bannerImageForm = document.getElementById('banner-image-form');
    const bannerImagePage = document.getElementById('banner-image-page');
    const contentList = document.getElementById('content-list');
    const contactForm = document.getElementById('contact-settings');
    const bannerForm = document.getElementById('banner-form');
    const enquiryList = document.getElementById('enquiry-list');
    const enquiryStatus = document.getElementById('enquiry-status');
    const reviewForm = document.getElementById('review-form');
    const reviewList = document.getElementById('review-list');
    const reviewStatus = document.getElementById('review-status');
    const MAX_BANNER_VIDEO_BYTES = 50 * 1024 * 1024;
    const MAX_IMAGE_BYTES = 50 * 1024 * 1024;
    document.getElementById('enquiry-protection-note').textContent = config?.protectedEnquiries === true && config.turnstileSiteKey
        ? 'Anti-spam is configured in the website. Confirm the protected endpoint and database lockdown are deployed and tested.'
        : 'Anti-spam protection is not enabled or is incomplete. Complete the setup guide before publishing the enquiry form.';
    const base = config?.supabaseUrl?.replace(/\/$/, '');
    const showStatus = message => { status.textContent = message; };

    if (!base || !config.supabaseKey || !window.supabase || !window.SiteImageDuplicates) {
        showStatus('Photo manager is not configured, or a required library could not load. See the setup guide.');
        login.hidden = true;
        return;
    }

    const client = window.supabase.createClient(base, config.supabaseKey);
    const bucket = client.storage.from('site-images');
    const videoBucket = client.storage.from('site-videos');
    const objectUrl = path => bucket.getPublicUrl(path).data.publicUrl;
    let originals = [];
    let rows = [];
    let contentRows = [];
    const contentByPage = new Map();
    const textDrafts = new Map();
    const pageIndexes = { content: 0, images: 0, gallery: 0 };
    const itemsPerPage = 4;
    const enquiriesPerPage = 10;
    let enquiryPage = 0;
    let enquiryRequest = 0;
    let bannerBusy = false;
    let reviewRows = [];
    let reviewsLoaded = false;
    let reviewBusy = false;

    function showSection() {
        const links = Array.from(document.querySelectorAll('.admin-nav a'));
        const selected = links.find(link => link.getAttribute('href') === location.hash) || links[0];
        links.forEach(link => {
            const active = link === selected;
            document.getElementById(link.getAttribute('href').slice(1)).hidden = !active;
            if (active) link.setAttribute('aria-current', 'page');
            else link.removeAttribute('aria-current');
        });
        if (selected.getAttribute('href') === '#enquiries-panel' && !manager.hidden) loadEnquiries();
        if (selected.getAttribute('href') === '#reviews-panel' && !manager.hidden) loadReviews();
    }

    function paginate(items, kind, containerId, renderPage) {
        const container = document.getElementById(containerId);
        container.replaceChildren();
        const total = Math.ceil(items.length / itemsPerPage);
        pageIndexes[kind] = Math.min(pageIndexes[kind], Math.max(total - 1, 0));
        if (total > 1) {
            const previous = makeButton('Previous', () => { pageIndexes[kind]--; renderPage(); });
            previous.disabled = pageIndexes[kind] === 0;
            const next = makeButton('Next', () => { pageIndexes[kind]++; renderPage(); });
            next.disabled = pageIndexes[kind] === total - 1;
            const label = document.createElement('span');
            label.textContent = `Page ${pageIndexes[kind] + 1} of ${total} · ${items.length} items`;
            label.setAttribute('aria-live', 'polite');
            container.append(previous, label, next);
        }
        return items.slice(pageIndexes[kind] * itemsPerPage, (pageIndexes[kind] + 1) * itemsPerPage);
    }

    window.addEventListener('hashchange', showSection);
    showSection();

    galleries.forEach(page => {
        const option = document.createElement('option');
        option.value = page;
        option.textContent = page === 'index' ? 'Home - recent work' : page.replace(/([a-z])([A-Z])/g, '$1 $2');
        gallerySelect.appendChild(option);
        const bannerOption = option.cloneNode(true);
        bannerOption.textContent = page === 'index' ? 'Home' : page;
        bannerPage.appendChild(bannerOption);
        if (page !== 'index') bannerImagePage.appendChild(option.cloneNode(true));
    });
    pages.forEach(page => {
        const option = document.createElement('option');
        option.value = page;
        option.textContent = page === 'index' ? 'Home' : page.replace(/-/g, ' ');
        contentPage.appendChild(option);
    });

    async function discoverImages() {
        const found = new Map();
        await Promise.all(pages.map(async page => {
            const response = await fetch(`${page}.html`);
            if (!response.ok) throw new Error(`Could not read ${page}.html (${response.status}).`);
            const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
            contentByPage.set(page, window.SiteContent.entries(doc, page));
            const add = (path, description) => {
                if (!path || !path.startsWith('pics/')) return;
                if (!found.has(path)) found.set(path, { path, description: description || path, pages: [] });
                if (!found.get(path).pages.includes(page)) found.get(path).pages.push(page);
            };
            doc.querySelectorAll('img[src]').forEach(img => add(img.getAttribute('src'), img.getAttribute('alt')));
            doc.querySelectorAll('[style*="background-image"]').forEach(element => {
                const match = element.style.backgroundImage.match(/url\(["']?(.*?)["']?\)/);
                if (match) add(match[1], `${page} background`);
            });
            doc.querySelectorAll('meta[property="og:image"], meta[property="twitter:image"], link[rel="icon"]').forEach(element => {
                add(element.getAttribute(element.tagName === 'META' ? 'content' : 'href'), `${page} sharing image or icon`);
            });
        }));
        return [...found.values()].sort((a, b) => a.path.localeCompare(b.path));
    }

    async function refresh() {
        const images = [];
        let batch;
        do {
            const { data, error } = await client.from('site_images').select('*').order('id').range(images.length, images.length + 999);
            if (error) throw error;
            batch = data;
            images.push(...batch);
        } while (batch.length === 1000);
        rows = images;
        render();
    }

    async function refreshContent() {
        const result = [];
        let batch;
        do {
            const { data, error } = await client.from('site_content').select('*').order('id').range(result.length, result.length + 999);
            if (error) throw error;
            batch = data;
            result.push(...batch);
        } while (batch.length === 1000);
        contentRows = result;
    }

    function contentValue(id, fallback) {
        return contentRows.find(row => row.id === id)?.value ?? fallback;
    }

    function renderContacts() {
        ['phone', 'whatsapp', 'email'].forEach(field => {
            document.getElementById(`contact-${field}`).value = contentValue(`contact:${field}`, window.SiteContent.defaults[field]);
        });
    }

    function renderBanner() {
        const row = contentRows.find(item => item.id === `banner:${bannerPage.value}`);
        const paths = window.SiteContent.bannerPaths(row?.value);
        document.getElementById('banner-current').textContent = paths.length
            ? `${paths.length} of 3 videos published. Videos play in the order shown.`
            : 'No videos published. This page uses its original banner.';
        bannerPage.disabled = bannerBusy;
        document.getElementById('banner-file').disabled = bannerBusy || paths.length >= 3;
        bannerForm.querySelector('button[type="submit"]').disabled = bannerBusy || paths.length >= 3;
        document.getElementById('remove-banner').disabled = bannerBusy || !paths.length;
        const list = document.getElementById('banner-list');
        list.replaceChildren();
        paths.forEach((path, index) => {
            const item = document.createElement('li');
            const preview = document.createElement('a');
            preview.href = videoBucket.getPublicUrl(path).data.publicUrl;
            preview.target = '_blank';
            preview.rel = 'noopener noreferrer';
            preview.textContent = `Preview video ${index + 1}`;
            const remove = makeButton(`Remove video ${index + 1}`, button => {
                if (!confirm(`Remove video ${index + 1} from this banner?`)) return;
                const id = `banner:${bannerPage.value}`;
                const remaining = paths.filter((_, position) => position !== index);
                performBanner(button, async () => {
                    await saveBanner(id, remaining);
                    await removeVideos([path]);
                }, 'Banner video removed. Refresh the website to see it.');
            });
            remove.className = 'secondary-button';
            remove.disabled = bannerBusy;
            item.append(preview, remove);
            list.appendChild(item);
        });
    }

    function renderContent() {
        const query = document.getElementById('content-search').value.trim().toLowerCase();
        const entries = contentByPage.get(contentPage.value) || [];
        contentList.replaceChildren();
        const matches = entries.filter(entry => {
            const row = contentRows.find(item => item.id === entry.id && item.source_text === entry.source);
            return `${entry.source} ${row?.value || ''} ${textDrafts.get(entry.id) || ''}`.toLowerCase().includes(query);
        });
        if (!matches.length) contentList.textContent = 'No matching editable text on this page.';
        paginate(matches, 'content', 'content-pagination', renderContent).forEach(entry => {
            const current = contentRows.find(row => row.id === entry.id && row.source_text === entry.source);
            const item = document.createElement('div');
            item.className = 'content-item';
            const label = document.createElement('label');
            label.textContent = 'Website text';
            const field = document.createElement('textarea');
            field.maxLength = 2000;
            field.value = textDrafts.get(entry.id) ?? current?.value ?? entry.source;
            field.addEventListener('input', () => textDrafts.set(entry.id, field.value));
            label.appendChild(field);
            const original = document.createElement('small');
            original.textContent = `Original: ${entry.source}`;
            const actions = document.createElement('div');
            actions.className = 'admin-image-actions';
            const save = makeButton('Save text', async button => {
                const value = field.value.trim();
                if (!value) { showStatus('Website text cannot be empty.'); return; }
                button.disabled = true;
                field.disabled = true;
                try {
                    const { error } = await client.from('site_content').upsert({ id: entry.id, source_text: entry.source, value });
                    if (error) throw error;
                    await refreshContent();
                    textDrafts.delete(entry.id);
                    showStatus('Text saved. Refresh the website to see it.');
                } catch (error) {
                    showStatus(`Could not save text: ${error.message}`);
                } finally {
                    button.disabled = false;
                    field.disabled = false;
                }
            });
            const restore = makeButton('Restore original', async button => {
                button.disabled = true;
                field.disabled = true;
                try {
                    const { error } = await client.from('site_content').delete().eq('id', entry.id);
                    if (error) throw error;
                    await refreshContent();
                    textDrafts.delete(entry.id);
                    field.value = entry.source;
                    showStatus('Original text restored.');
                } catch (error) {
                    showStatus(`Could not restore text: ${error.message}`);
                } finally {
                    button.disabled = false;
                    field.disabled = false;
                }
            });
            restore.className = 'secondary-button';
            actions.append(save, restore);
            item.append(label, original, actions);
            contentList.appendChild(item);
        });
    }

    function setContentControlsEnabled(enabled) {
        document.querySelectorAll('#content-panel input, #content-panel select, #content-panel textarea, #content-panel button, #contact-panel input, #contact-panel button, #banner-panel input, #banner-panel select, #banner-panel button')
            .forEach(element => { element.disabled = !enabled; });
    }

    async function performContent(button, operation, success) {
        button.disabled = true;
        showStatus('Working...');
        try {
            await operation();
            await refreshContent();
            renderBanner();
            showStatus(success);
        } catch (error) {
            showStatus(`Error: ${error.message}`);
            try { await refreshContent(); renderBanner(); }
            catch (refreshError) { showStatus(`Error: ${error.message} Refresh also failed: ${refreshError.message}`); }
        } finally {
            button.disabled = false;
            renderBanner();
        }
    }

    async function performBanner(button, operation, success) {
        bannerBusy = true;
        renderBanner();
        try {
            await performContent(button, operation, success);
        } finally {
            bannerBusy = false;
            renderBanner();
        }
    }

    async function saveBanner(id, paths) {
        const result = paths.length
            ? await client.from('site_content').upsert({ id, source_text: '', value: JSON.stringify(paths) })
            : await client.from('site_content').delete().eq('id', id);
        if (result.error) throw result.error;
    }

    async function removeVideos(paths) {
        if (!paths.length) return;
        const { error } = await videoBucket.remove(paths);
        if (error) throw new Error(`The banner was updated, but old videos could not be removed: ${error.message}`);
    }

    function validateVideo(file) {
        if (!file || !['video/mp4', 'video/webm'].includes(file.type) || file.size > MAX_BANNER_VIDEO_BYTES) {
            throw new Error('Choose an MP4 or WebM video no larger than 50 MB.');
        }
        return new Promise((resolve, reject) => {
            const video = document.createElement('video');
            const url = URL.createObjectURL(file);
            const timer = setTimeout(() => finish(new Error('Could not read the video duration.')), 15000);
            function finish(error) {
                clearTimeout(timer);
                video.onloadedmetadata = null;
                video.onerror = null;
                video.removeAttribute('src');
                video.load();
                URL.revokeObjectURL(url);
                if (error) reject(error);
                else resolve();
            }
            video.preload = 'metadata';
            video.onloadedmetadata = () => {
                const duration = video.duration;
                if (!Number.isFinite(duration) || duration <= 0) finish(new Error('Could not read the video duration.'));
                else if (duration > 20) finish(new Error('Banner videos must be 20 seconds or shorter.'));
                else finish();
            };
            video.onerror = () => finish(new Error('Could not read the video. Choose a valid MP4 or WebM.'));
            video.src = url;
        });
    }

    function validateFile(file, maxSizeBytes = MAX_IMAGE_BYTES) {
        if (!file || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
            throw new Error('Choose a JPEG, PNG or WebP image.');
        }
        if (file.size > maxSizeBytes) throw new Error(`Images must be ${maxSizeBytes / (1024 * 1024)} MB or smaller.`);
    }

    async function removeFile(path) {
        if (!path) return;
        const { error } = await bucket.remove([path]);
        if (error) throw new Error(`The image was updated, but the old file could not be removed: ${error.message}`);
    }

    async function saveImage(id, gallery, file, alt, maxSizeBytes = MAX_IMAGE_BYTES) {
        validateFile(file, maxSizeBytes);
        const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file.type];
        const path = `${crypto.randomUUID()}.${extension}`;
        const previous = rows.find(row => row.id === id);
        const upload = await bucket.upload(path, file, { contentType: file.type });
        if (upload.error) throw upload.error;
        const result = await client.from('site_images').upsert({ id, gallery, storage_path: path, alt, hidden: false });
        if (result.error) {
            const cleanup = await bucket.remove([path]);
            throw new Error(`${result.error.message}${cleanup.error ? ` Uploaded file also needs cleanup: ${cleanup.error.message}` : ''}`);
        }
        await removeFile(previous?.storage_path);
    }

    async function perform(button, operation, success) {
        button.disabled = true;
        showStatus('Working...');
        try {
            await operation();
            await refresh();
            showStatus(success);
        } catch (error) {
            showStatus(`Error: ${error.message}`);
            try { await refresh(); } catch (refreshError) { showStatus(`Error: ${error.message} Refresh also failed: ${refreshError.message}`); }
        } finally {
            button.disabled = false;
        }
    }

    function makeButton(text, handler) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = text;
        button.addEventListener('click', () => handler(button));
        return button;
    }

    function card(title, subtitle, imageUrl) {
        const wrapper = document.createElement('div');
        wrapper.className = 'admin-image';
        const image = document.createElement('img');
        image.src = imageUrl;
        image.alt = '';
        const content = document.createElement('div');
        const name = document.createElement('p');
        const detail = document.createElement('p');
        name.textContent = title;
        detail.textContent = subtitle;
        content.append(name, detail);
        wrapper.append(image, content);
        return { wrapper, content };
    }

    function renderExistingImages() {
        const query = document.getElementById('search').value.toLowerCase();
        imageList.replaceChildren();
        const matches = originals.filter(item => `${item.path} ${item.description} ${item.pages.join(' ')}`.toLowerCase().includes(query));
        const imageRows = new Map(rows.filter(row => !row.gallery).map(row => [row.id, row]));
        if (!matches.length) imageList.textContent = 'No matching website images.';
        paginate(matches, 'images', 'image-pagination', renderExistingImages).forEach(item => {
            const current = rows.find(row => row.id === item.path);
            const hiddenBy = window.SiteImageDuplicates.hiddenBy(item.path, imageRows);
            const hiddenStatus = hiddenBy ? (hiddenBy === item.path ? ' | hidden' : ` | hidden: same original as ${hiddenBy}`) : '';
            const itemCard = card(item.description, `${item.path} | ${item.pages.join(', ')}${hiddenStatus}`, current?.storage_path ? objectUrl(current.storage_path) : item.path);
            const label = document.createElement('label');
            label.textContent = 'Choose a replacement';
            const file = document.createElement('input');
            file.type = 'file';
            file.accept = 'image/jpeg,image/png,image/webp';
            label.appendChild(file);
            const actions = document.createElement('div');
            actions.className = 'admin-image-actions';
            actions.appendChild(makeButton('Replace', button => perform(button, () => saveImage(item.path, null, file.files[0], item.description), 'Image updated.')));
            actions.appendChild(makeButton('Hide', button => {
                if (!confirm('Hide this original image and its identical original copies on all pages? Independently replaced photos will remain visible.')) return;
                perform(button, async () => {
                    const result = await client.from('site_images').upsert({ id: item.path, gallery: null, storage_path: null, alt: '', hidden: true });
                    if (result.error) throw result.error;
                    await removeFile(current?.storage_path);
                }, 'Image hidden.');
            }));
            if (current) actions.appendChild(makeButton('Restore original', button => {
                perform(button, async () => {
                    const result = await client.from('site_images').delete().eq('id', item.path);
                    if (result.error) throw result.error;
                    await removeFile(current.storage_path);
                }, 'Original image restored.');
            }));
            itemCard.content.append(label, actions);
            imageList.appendChild(itemCard.wrapper);
        });
    }

    function renderAddedPhotos() {
        galleryList.replaceChildren();
        const added = rows.filter(row => row.gallery);
        if (!added.length) galleryList.textContent = 'No gallery photos added yet.';
        paginate(added, 'gallery', 'gallery-pagination', renderAddedPhotos).forEach(row => {
            const itemCard = card(row.alt || 'Gallery photograph', `Gallery: ${row.gallery}`, objectUrl(row.storage_path));
            itemCard.content.appendChild(makeButton('Delete photo', button => {
                if (!confirm('Delete this gallery photo from the website?')) return;
                perform(button, async () => {
                    const result = await client.from('site_images').delete().eq('id', row.id);
                    if (result.error) throw result.error;
                    await removeFile(row.storage_path);
                }, 'Gallery photo deleted.');
            }));
            galleryList.appendChild(itemCard.wrapper);
        });
    }

    function render() {
        renderExistingImages();
        renderAddedPhotos();
        renderBannerImage();
    }

    function renderBannerImage() {
        const row = rows.find(item => item.id === `banner-image:${bannerImagePage.value}`);
        document.getElementById('banner-image-current').textContent = row?.hidden
            ? 'Banner image removed; the page uses a plain background.'
            : row?.storage_path ? 'A custom banner image is published.' : 'The page uses its original banner.';
        document.getElementById('restore-banner-image').disabled = !row;
    }

    async function performBannerImage(button, operation, success) {
        const controls = bannerImageForm.querySelectorAll('input, select, button');
        controls.forEach(control => { control.disabled = true; });
        try {
            await perform(button, operation, success);
        } finally {
            controls.forEach(control => { control.disabled = false; });
            renderBannerImage();
        }
    }

    async function loadEnquiries() {
        const request = ++enquiryRequest;
        const offset = enquiryPage * enquiriesPerPage;
        enquiryStatus.textContent = 'Loading enquiries...';
        try {
            const { data, error } = await client.from('site_enquiries')
                .select('id,created_at,name,phone,email,details,page,is_read')
                .order('created_at', { ascending: false }).order('id', { ascending: false })
                .range(offset, offset + enquiriesPerPage);
            if (request !== enquiryRequest) return;
            if (error) throw error;
            enquiryList.replaceChildren();
            const pagination = document.getElementById('enquiry-pagination');
            pagination.replaceChildren();
            if (!data.length) enquiryList.textContent = enquiryPage ? 'No enquiries on this page.' : 'No enquiries yet.';
            data.slice(0, enquiriesPerPage).forEach(enquiry => {
                const item = document.createElement('article');
                item.className = 'enquiry-item';
                const title = document.createElement('h3');
                title.textContent = `${enquiry.name} · ${enquiry.is_read ? 'Read' : 'New'}`;
                const date = document.createElement('p');
                date.textContent = `${new Date(enquiry.created_at).toLocaleString()} · ${enquiry.page}`;
                const contact = document.createElement('p');
                contact.textContent = `Phone: ${enquiry.phone}${enquiry.email ? ` · Email: ${enquiry.email}` : ''}`;
                const details = document.createElement('p');
                details.className = 'enquiry-details';
                details.textContent = enquiry.details;
                const actions = document.createElement('div');
                actions.className = 'admin-image-actions';
                actions.appendChild(makeButton(enquiry.is_read ? 'Mark unread' : 'Mark read', button => {
                    updateEnquiry(button, () => client.from('site_enquiries').update({ is_read: !enquiry.is_read }).eq('id', enquiry.id));
                }));
                actions.appendChild(makeButton('Delete', button => {
                    if (!confirm('Permanently delete this enquiry?')) return;
                    updateEnquiry(button, () => client.from('site_enquiries').delete().eq('id', enquiry.id));
                }));
                item.append(title, date, contact, details, actions);
                enquiryList.appendChild(item);
            });
            if (enquiryPage || data.length > enquiriesPerPage) {
                const previous = makeButton('Previous', () => { enquiryPage--; loadEnquiries(); });
                previous.disabled = enquiryPage === 0;
                const next = makeButton('Next', () => { enquiryPage++; loadEnquiries(); });
                next.disabled = data.length <= enquiriesPerPage;
                const label = document.createElement('span');
                label.textContent = `Page ${enquiryPage + 1}`;
                pagination.append(previous, label, next);
            }
            enquiryStatus.textContent = '';
        } catch (error) {
            if (request !== enquiryRequest) return;
            enquiryList.replaceChildren();
            document.getElementById('enquiry-pagination').replaceChildren();
            enquiryStatus.textContent = `Could not load enquiries: ${error.message}. Check that enquiries-setup.sql has been run.`;
        }
    }

    async function updateEnquiry(button, operation) {
        button.disabled = true;
        try {
            const { error } = await operation();
            if (error) throw error;
            await loadEnquiries();
        } catch (error) {
            enquiryStatus.textContent = `Could not update enquiry: ${error.message}`;
        } finally {
            button.disabled = false;
        }
    }

    function renderReviews() {
        reviewList.replaceChildren();
        reviewForm.querySelector('button[type="submit"]').disabled = !reviewsLoaded || reviewBusy || reviewRows.length >= 5;
        if (!reviewRows.length) reviewList.textContent = 'No testimonials added yet.';
        reviewRows.forEach(review => {
            const item = document.createElement('article');
            item.className = 'enquiry-item';
            const heading = document.createElement('h3');
            heading.textContent = `${review.name} · ${review.rating} out of 5 stars`;
            const text = document.createElement('p');
            text.className = 'enquiry-details';
            text.textContent = review.review;
            if (review.photo_path) {
                const photo = document.createElement('img');
                photo.className = 'review-preview';
                photo.src = objectUrl(review.photo_path);
                photo.alt = '';
                item.append(photo);
            }
            const remove = makeButton('Delete testimonial', async button => {
                if (!confirm('Delete this testimonial and its photo from the website?')) return;
                button.disabled = true;
                try {
                    const { data, error } = await client.from('site_testimonials').delete().eq('id', review.id).select('id');
                    if (error) throw error;
                    if (!data.length) throw new Error('The testimonial was not deleted. Refresh and try again.');
                    if (review.photo_path) {
                        const cleanup = await bucket.remove([review.photo_path]);
                        if (cleanup.error) throw new Error(`Testimonial deleted, but its photo could not be removed: ${cleanup.error.message}`);
                    }
                    await refreshReviews();
                    reviewStatus.textContent = 'Testimonial deleted. Refresh the website to see the change.';
                } catch (error) {
                    reviewStatus.textContent = `Could not complete deletion: ${error.message}`;
                    try { await refreshReviews(); }
                    catch (refreshError) { reviewStatus.textContent += ` Refresh also failed: ${refreshError.message}`; }
                } finally {
                    button.disabled = false;
                }
            });
            item.append(heading, text, remove);
            reviewList.append(item);
        });
    }

    async function refreshReviews() {
        const { data, error } = await client.from('site_testimonials')
            .select('id,name,rating,review,photo_path,created_at')
            .order('created_at', { ascending: false }).order('id', { ascending: false });
        if (error) {
            reviewsLoaded = false;
            renderReviews();
            throw error;
        }
        reviewRows = data;
        reviewsLoaded = true;
        renderReviews();
    }

    async function loadReviews() {
        reviewsLoaded = false;
        renderReviews();
        reviewStatus.textContent = 'Loading testimonials...';
        try {
            await refreshReviews();
            reviewStatus.textContent = reviewRows.length >= 5
                ? 'Five testimonials are published. Delete one before adding another.' : '';
        } catch (error) {
            reviewStatus.textContent = `Could not load testimonials: ${error.message}. Check that the testimonials database migration has been applied.`;
        }
    }

    async function openManager() {
        const { data, error } = await client.rpc('is_site_admin');
        if (error) throw error;
        if (!data) throw new Error('This account is not authorized to manage the website.');
        originals = await discoverImages();
        await refresh();
        login.hidden = true;
        manager.hidden = false;
        showStatus('');
        showSection();
        try {
            await refreshContent();
            setContentControlsEnabled(true);
            renderContacts();
            renderContent();
            renderBanner();
        } catch (error) {
            setContentControlsEnabled(false);
            contentList.textContent = 'Content and banner controls are unavailable. Run site-content-setup.sql once in Supabase, then refresh this page.';
            showStatus(`Content setup is incomplete: ${error.message}`);
        }
    }

    login.addEventListener('submit', async event => {
        event.preventDefault();
        const button = login.querySelector('button');
        button.disabled = true;
        try {
            const { error } = await client.auth.signInWithPassword({
                email: document.getElementById('email').value,
                password: document.getElementById('password').value
            });
            if (error) throw error;
            document.getElementById('password').value = '';
            await openManager();
        } catch (error) {
            showStatus(`Sign-in failed: ${error.message}`);
        } finally {
            button.disabled = false;
        }
    });
    const logoutButton = document.getElementById('logout');
    logoutButton.addEventListener('click', async () => {
        logoutButton.disabled = true;
        try {
            const { error } = await client.auth.signOut({ scope: 'local' });
            if (error) throw error;
            manager.hidden = true;
            login.hidden = false;
            textDrafts.clear();
            enquiryRequest++;
            enquiryPage = 0;
            enquiryList.replaceChildren();
            enquiryStatus.textContent = '';
            document.getElementById('enquiry-pagination').replaceChildren();
            reviewRows = [];
            reviewsLoaded = false;
            reviewList.replaceChildren();
            reviewStatus.textContent = '';
            reviewForm.reset();
            showStatus('Signed out.');
        } catch (error) {
            showStatus(`Sign-out failed: ${error.message}`);
        } finally {
            logoutButton.disabled = false;
        }
    });
    document.getElementById('enquiry-refresh').addEventListener('click', () => { enquiryPage = 0; loadEnquiries(); });
    reviewForm.addEventListener('submit', async event => {
        event.preventDefault();
        if (!reviewsLoaded || reviewBusy) return;
        const name = document.getElementById('review-name').value.trim();
        const text = document.getElementById('review-text').value.trim();
        const rating = Number(document.getElementById('review-rating').value);
        const file = document.getElementById('review-photo').files[0];
        const id = [1, 2, 3, 4, 5].find(slot => !reviewRows.some(row => row.id === slot));
        if (!id) { reviewStatus.textContent = 'Delete a testimonial before adding another.'; return; }
        if (!name || !text || !Number.isInteger(rating) || rating < 1 || rating > 5) {
            reviewStatus.textContent = 'Enter a client name, testimonial and rating.';
            return;
        }
        reviewBusy = true;
        renderReviews();
        reviewStatus.textContent = 'Publishing testimonial...';
        let photoPath = null;
        let published = false;
        try {
            if (file) {
                validateFile(file);
                const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file.type];
                const path = `testimonials/${crypto.randomUUID()}.${extension}`;
                const upload = await bucket.upload(path, file, { contentType: file.type });
                if (upload.error) throw upload.error;
                photoPath = path;
            }
            const { error } = await client.from('site_testimonials').insert({ id, name, rating, review: text, photo_path: photoPath });
            if (error) {
                if (photoPath) {
                    const cleanup = await bucket.remove([photoPath]);
                    if (cleanup.error) throw new Error(`${error.message} Uploaded photo also needs cleanup: ${cleanup.error.message}`);
                }
                throw error;
            }
            published = true;
            reviewForm.reset();
            await refreshReviews();
            reviewStatus.textContent = reviewRows.length >= 5
                ? 'Testimonial published. All five slots are full; delete one before adding another.'
                : 'Testimonial published. Refresh the website to see it.';
        } catch (error) {
            reviewStatus.textContent = published
                ? `Testimonial was published, but the list could not be refreshed: ${error.message}`
                : `Could not publish testimonial: ${error.message}`;
            try { await refreshReviews(); }
            catch (refreshError) { reviewStatus.textContent += ` Refresh also failed: ${refreshError.message}`; }
        } finally {
            reviewBusy = false;
            renderReviews();
        }
    });
    document.getElementById('search').addEventListener('input', () => { pageIndexes.images = 0; renderExistingImages(); });
    contentPage.addEventListener('change', () => { pageIndexes.content = 0; renderContent(); });
    document.getElementById('content-search').addEventListener('input', () => { pageIndexes.content = 0; renderContent(); });
    bannerPage.addEventListener('change', renderBanner);
    bannerImagePage.addEventListener('change', renderBannerImage);
    bannerImageForm.addEventListener('submit', event => {
        event.preventDefault();
        const id = `banner-image:${bannerImagePage.value}`;
        const fileInput = document.getElementById('banner-image-file');
        performBannerImage(bannerImageForm.querySelector('button[type="submit"]'), async () => {
            await saveImage(id, null, fileInput.files[0], '');
            fileInput.value = '';
        }, 'Banner image uploaded. Refresh the website to see it.');
    });
    document.getElementById('remove-banner-image').addEventListener('click', event => {
        if (!confirm('Remove the banner image from this service page? The original file remains public.')) return;
        const id = `banner-image:${bannerImagePage.value}`;
        const previous = rows.find(row => row.id === id);
        performBannerImage(event.currentTarget, async () => {
            const result = await client.from('site_images').upsert({ id, gallery: null, storage_path: null, alt: '', hidden: true });
            if (result.error) throw result.error;
            await removeFile(previous?.storage_path);
        }, 'Banner image removed. Refresh the website to see it.');
    });
    document.getElementById('restore-banner-image').addEventListener('click', event => {
        const id = `banner-image:${bannerImagePage.value}`;
        const previous = rows.find(row => row.id === id);
        if (!previous) return;
        performBannerImage(event.currentTarget, async () => {
            const result = await client.from('site_images').delete().eq('id', id);
            if (result.error) throw result.error;
            await removeFile(previous.storage_path);
        }, 'Original banner restored. Refresh the website to see it.');
    });
    contactForm.addEventListener('submit', event => {
        event.preventDefault();
        const values = ['phone', 'whatsapp', 'email'].map(field => ({
            id: `contact:${field}`, source_text: '', value: document.getElementById(`contact-${field}`).value.trim()
        }));
        performContent(contactForm.querySelector('button'), async () => {
            const { error } = await client.from('site_content').upsert(values);
            if (error) throw error;
        }, 'Contact details saved. Refresh the website to see them.');
    });
    bannerForm.addEventListener('submit', event => {
        event.preventDefault();
        const file = document.getElementById('banner-file').files[0];
        const id = `banner:${bannerPage.value}`;
        const previous = contentRows.find(row => row.id === id);
        const paths = window.SiteContent.bannerPaths(previous?.value);
        if (paths.length >= 3) { showStatus('This banner already has 3 videos. Remove one before adding another.'); return; }
        performBanner(bannerForm.querySelector('button[type="submit"]'), async () => {
            await validateVideo(file);
            const path = `${crypto.randomUUID()}.${file.type === 'video/mp4' ? 'mp4' : 'webm'}`;
            const upload = await videoBucket.upload(path, file, { contentType: file.type });
            if (upload.error) throw upload.error;
            try {
                await saveBanner(id, [...paths, path]);
            } catch (error) {
                const cleanup = await videoBucket.remove([path]);
                throw new Error(`${error.message}${cleanup.error ? ` Uploaded file also needs cleanup: ${cleanup.error.message}` : ''}`);
            }
            document.getElementById('banner-file').value = '';
        }, 'Banner video added. Refresh the website to see it.');
    });
    document.getElementById('remove-banner').addEventListener('click', event => {
        const id = `banner:${bannerPage.value}`;
        const previous = contentRows.find(row => row.id === id);
        if (!previous || !confirm('Remove all banner videos and show the original banner?')) return;
        const paths = window.SiteContent.bannerPaths(previous.value);
        performBanner(event.currentTarget, async () => {
            await saveBanner(id, []);
            await removeVideos(paths);
        }, 'Banner videos removed. Refresh the website to see it.');
    });
    addForm.addEventListener('submit', event => {
        event.preventDefault();
        const gallery = gallerySelect.value;
        const file = document.getElementById('gallery-file').files[0];
        const alt = document.getElementById('gallery-alt').value.trim();
        if (!alt) { showStatus('Please describe the photograph.'); return; }
        perform(addForm.querySelector('button'), async () => {
            await saveImage(`gallery:${gallery}:${crypto.randomUUID()}`, gallery, file, alt);
            addForm.reset();
        }, 'Photo added to the gallery.');
    });
    client.auth.getSession().then(async ({ data, error }) => {
        if (error) throw error;
        if (data.session) await openManager();
    }).catch(error => showStatus(`Could not open photo manager: ${error.message}`));
})();
