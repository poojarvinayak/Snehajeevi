(function () {
    const config = window.SITE_CONFIG;
    if (!config || !config.supabaseUrl || !config.supabaseKey) {
        document.dispatchEvent(new CustomEvent('site-images-error', { detail: 'Image manager is not configured.' }));
        return;
    }
    if (!window.SiteImageDuplicates) {
        document.dispatchEvent(new CustomEvent('site-images-error', { detail: 'Duplicate-image settings are missing.' }));
        return;
    }

    const base = config.supabaseUrl.replace(/\/$/, '');
    const objectUrl = path => `${base}/storage/v1/object/public/site-images/${path.split('/').map(encodeURIComponent).join('/')}`;
    const imagePath = value => {
        if (!value) return null;
        if (value.startsWith('pics/')) return value;
        const url = new URL(value, document.baseURI);
        const imageRoot = new URL('pics/', document.baseURI);
        return url.origin === imageRoot.origin && url.pathname.startsWith(imageRoot.pathname)
            ? `pics/${decodeURIComponent(url.pathname.slice(imageRoot.pathname.length))}` : null;
    };

    async function loadImages() {
        const rows = [];
        let batch;
        do {
            const response = await fetch(`${base}/rest/v1/site_images?select=id,storage_path,alt,gallery,hidden&order=id&limit=1000&offset=${rows.length}`, {
                headers: { apikey: config.supabaseKey },
                cache: 'no-store'
            });
            if (!response.ok) throw new Error(`Image list request failed (${response.status})`);
            batch = await response.json();
            rows.push(...batch);
        } while (batch.length === 1000);
        const replacements = new Map(rows.filter(row => !row.gallery).map(row => [row.id, row]));

        document.querySelectorAll('img[src]').forEach(img => {
            const path = imagePath(img.getAttribute('src'));
            const row = replacements.get(path);
            if (window.SiteImageDuplicates.hiddenBy(path, replacements)) {
                img.hidden = true;
                return;
            }
            if (!row) return;
            if (!row.storage_path) return;
            img.src = objectUrl(row.storage_path);
            if (row.alt) img.alt = row.alt;
        });
        document.querySelectorAll('source[srcset]').forEach(source => {
            const first = source.getAttribute('srcset').split(',')[0].trim().split(/\s+/)[0];
            const path = imagePath(first);
            if (replacements.has(path) || window.SiteImageDuplicates.hiddenBy(path, replacements)) source.removeAttribute('srcset');
        });
        document.querySelectorAll('[style*="background-image"]').forEach(element => {
            const match = element.style.backgroundImage.match(/url\(["']?(.*?)["']?\)/);
            const path = match && imagePath(match[1]);
            const row = replacements.get(path);
            if (window.SiteImageDuplicates.hiddenBy(path, replacements)) {
                element.style.backgroundImage = 'none';
                return;
            }
            if (!row) return;
            if (row.storage_path) element.style.backgroundImage = `url("${objectUrl(row.storage_path)}")`;
        });
        document.querySelectorAll('meta[property="og:image"], meta[property="twitter:image"], link[rel="icon"]').forEach(element => {
            const attribute = element.tagName === 'META' ? 'content' : 'href';
            const path = imagePath(element.getAttribute(attribute));
            const row = replacements.get(path);
            if (window.SiteImageDuplicates.hiddenBy(path, replacements)) {
                element.removeAttribute(attribute);
                return;
            }
            if (!row) return;
            if (row.storage_path) element.setAttribute(attribute, objectUrl(row.storage_path));
        });

        const page = location.pathname.split('/').pop().replace(/\.html$/, '') || 'index';
        const bannerImage = replacements.get(`banner-image:${page}`);
        const hero = document.querySelector('.page-hero');
        if (hero && bannerImage) {
            if (bannerImage.hidden) hero.style.backgroundImage = 'none';
            else if (bannerImage.storage_path) hero.style.backgroundImage = `url("${objectUrl(bannerImage.storage_path)}")`;
        }
        const gallery = document.querySelector('.gallery-masonry, .gallery-grid');
        if (gallery) {
            rows.filter(row => row.gallery === page && !row.hidden && row.storage_path).forEach(row => {
                const img = document.createElement('img');
                img.src = objectUrl(row.storage_path);
                img.alt = row.alt || 'Gallery photograph';
                img.loading = 'lazy';
                gallery.appendChild(img);
            });
        }
        document.documentElement.classList.add('managed-images-ready');
        document.dispatchEvent(new CustomEvent('site-images-updated'));
    }

    loadImages().catch(error => document.dispatchEvent(new CustomEvent('site-images-error', { detail: error.message })));
})();
