(() => {
    const defaults = { phone: '919731094659', whatsapp: '919731094659', email: 'Dineshsnehajeevi@gmail.com' };
    const originalPhone = /\+91[\s-]*97310[\s-]*94659/gi;
    const originalEmail = /Dineshsnehajeevi@gmail\.com/gi;

    function pathFor(element, root) {
        const parts = [];
        while (element !== root) {
            const siblings = Array.from(element.parentElement.children).filter(sibling => sibling.tagName === element.tagName);
            parts.unshift(`${element.tagName.toLowerCase()}:nth-of-type(${siblings.indexOf(element) + 1})`);
            element = element.parentElement;
        }
        return `${root.tagName.toLowerCase()}>${parts.join('>')}`;
    }

    function entries(doc, page) {
        const found = [];
        doc.querySelectorAll('main, footer').forEach(root => {
            const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
            while (walker.nextNode()) {
                const node = walker.currentNode;
                const parent = node.parentElement;
                const text = node.nodeValue.trim();
                if (!text || !/[\p{L}\p{N}₹]/u.test(text)) continue;
                if (!parent.matches('h1,h2,h3,h4,h5,h6,p,a,strong,span,div,li,button')) continue;
                if (parent.closest('form,script,style,.stats .stat-number,[aria-hidden="true"]')) continue;
                if (/\+91[\s-]*97310[\s-]*94659|Dineshsnehajeevi@gmail\.com/i.test(text)) continue;
                const index = Array.from(parent.childNodes).indexOf(node);
                found.push({ id: `${page}:${pathFor(parent, root)}:${index}`, source: text, node });
            }
        });
        return found;
    }

    function bannerPaths(value) {
        if (!value) return [];
        const paths = value.startsWith('[') ? JSON.parse(value) : [value];
        if (!Array.isArray(paths) || paths.length > 3 || paths.some(path => typeof path !== 'string' || !path)) {
            throw new Error('Invalid banner video playlist.');
        }
        return paths;
    }

    window.SiteContent = { entries, defaults, bannerPaths };
    if (document.body.classList.contains('admin-page')) return;
    window.SITE_CONTACT = { ...defaults };
    const config = window.SITE_CONFIG;
    if (!config || !config.supabaseUrl || !config.supabaseKey) return;

    const page = location.pathname.split('/').pop().replace(/\.html$/, '') || 'index';
    const nodes = new Map(entries(document, page).map(entry => [entry.id, entry]));
    const base = config.supabaseUrl.replace(/\/$/, '');

    function showBanner(paths) {
        const hero = document.querySelector('.hero, .page-hero');
        const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
        if (!hero || !paths.length || motion.matches || navigator.connection?.saveData) return;
        let current = 0;
        const videoUrl = path => `${base}/storage/v1/object/public/site-videos/${path.split('/').map(encodeURIComponent).join('/')}`;
        const video = document.createElement('video');
        video.className = 'banner-video';
        video.src = videoUrl(paths[current]);
        video.muted = true;
        video.loop = paths.length === 1;
        video.autoplay = true;
        video.playsInline = true;
        video.preload = 'metadata';
        video.setAttribute('aria-hidden', 'true');
        video.addEventListener('playing', () => video.classList.add('is-playing'));
        video.addEventListener('ended', () => {
            if (paths.length < 2) return;
            current = (current + 1) % paths.length;
            video.classList.remove('is-playing');
            video.src = videoUrl(paths[current]);
            video.play().catch(error => {
                if (!video.isConnected) return;
                video.remove();
                console.error('Unable to play banner video:', error);
            });
        });
        video.addEventListener('error', () => {
            video.remove();
            console.error('Unable to load banner video.');
        });
        motion.addEventListener('change', event => {
            if (event.matches) {
                video.pause();
                video.remove();
            }
        }, { once: true });
        hero.prepend(video);
    }

    async function loadContent() {
        const rows = [];
        let batch;
        do {
            const response = await fetch(`${base}/rest/v1/site_content?select=id,source_text,value&order=id&limit=1000&offset=${rows.length}`, {
                headers: { apikey: config.supabaseKey },
                cache: 'no-store'
            });
            if (!response.ok) throw new Error(`Content request failed (${response.status})`);
            batch = await response.json();
            rows.push(...batch);
        } while (batch.length === 1000);
        rows.forEach(row => {
            const entry = nodes.get(row.id);
            if (entry && entry.source === row.source_text && typeof row.value === 'string') {
                const whitespace = entry.node.nodeValue.match(/^(\s*)[\s\S]*?(\s*)$/);
                entry.node.nodeValue = `${whitespace[1]}${row.value}${whitespace[2]}`;
            }
        });
        const contacts = Object.fromEntries(rows.filter(row => row.id.startsWith('contact:')).map(row => [row.id.slice(8), row.value]));
        const hasPhone = /^\d{8,15}$/.test(contacts.phone || '');
        const hasWhatsapp = /^\d{8,15}$/.test(contacts.whatsapp || '');
        const hasEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contacts.email || '');
        if (hasPhone) window.SITE_CONTACT.phone = contacts.phone;
        if (hasWhatsapp) window.SITE_CONTACT.whatsapp = contacts.whatsapp;
        if (hasEmail) window.SITE_CONTACT.email = contacts.email;
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
            const node = walker.currentNode;
            if (node.parentElement.closest('script,style')) continue;
            if (hasPhone) node.nodeValue = node.nodeValue.replace(originalPhone, `+${window.SITE_CONTACT.phone}`);
            if (hasEmail) node.nodeValue = node.nodeValue.replace(originalEmail, window.SITE_CONTACT.email);
        }
        if (hasPhone) document.querySelectorAll('a[href^="tel:"]').forEach(link => {
            if (link.getAttribute('href').replace(/\D/g, '') === defaults.phone) link.href = `tel:+${window.SITE_CONTACT.phone}`;
        });
        if (hasEmail) document.querySelectorAll('a[href^="mailto:"]').forEach(link => {
            if (link.getAttribute('href').slice(7).toLowerCase() === defaults.email.toLowerCase()) link.href = `mailto:${window.SITE_CONTACT.email}`;
        });
        document.querySelectorAll('a[href^="https://wa.me/"]').forEach(link => {
            const url = new URL(link.href);
            if (hasWhatsapp && [defaults.whatsapp, defaults.whatsapp.slice(2)].includes(url.pathname.slice(1))) {
                url.pathname = `/${window.SITE_CONTACT.whatsapp}`;
                link.href = url.href;
            }
        });
        const banner = rows.find(row => row.id === `banner:${page}`);
        if (banner) showBanner(bannerPaths(banner.value));
    }

    loadContent().catch(error => console.error('Unable to load managed content:', error));
})();
