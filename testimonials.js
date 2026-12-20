(() => {
    const list = document.getElementById('testimonials');
    const status = document.getElementById('testimonials-status');
    if (!list || !status) return;
    const config = window.SITE_CONFIG;
    if (!config || !config.supabaseUrl || !config.supabaseKey) {
        console.error('Client testimonials are not configured.');
        status.textContent = 'Client testimonials are currently unavailable.';
        return;
    }
    status.textContent = 'Loading client testimonials...';
    const base = config.supabaseUrl.replace(/\/$/, '');
    const photoUrl = path => `${base}/storage/v1/object/public/site-images/${path.split('/').map(encodeURIComponent).join('/')}`;

    async function loadTestimonials() {
        const response = await fetch(`${base}/rest/v1/site_testimonials?select=name,rating,review,photo_path&order=created_at.desc,id.desc&limit=5`, {
            headers: { apikey: config.supabaseKey },
            cache: 'no-store'
        });
        if (!response.ok) throw new Error(`Testimonial request failed (${response.status}).`);
        const reviews = await response.json();
        const cards = reviews.map((review, index) => {
            const card = document.createElement('article');
            card.className = 'testimonial-card';
            const header = document.createElement('div');
            header.className = 'testimonial-header';
            if (review.photo_path) {
                const photo = document.createElement('img');
                photo.src = photoUrl(review.photo_path);
                photo.alt = '';
                photo.loading = 'lazy';
                header.append(photo);
            } else {
                const initial = document.createElement('span');
                initial.className = 'testimonial-initial';
                initial.setAttribute('aria-hidden', 'true');
                initial.textContent = Array.from(review.name.trim())[0]?.toLocaleUpperCase() || '';
                header.append(initial);
            }
            const details = document.createElement('div');
            details.className = 'testimonial-details';
            const name = document.createElement('strong');
            name.textContent = review.name;
            const rating = document.createElement('div');
            rating.className = 'testimonial-rating';
            rating.setAttribute('role', 'img');
            rating.setAttribute('aria-label', `${review.rating} out of 5 stars`);
            for (let star = 1; star <= 5; star++) {
                const icon = document.createElement('span');
                icon.className = star <= review.rating ? 'testimonial-star' : 'testimonial-star testimonial-star-empty';
                icon.textContent = star <= review.rating ? '★' : '☆';
                icon.setAttribute('aria-hidden', 'true');
                rating.append(icon);
            }
            details.append(name, rating);
            header.append(details);
            const text = document.createElement('p');
            text.id = `testimonial-text-${index}`;
            const characters = Array.from(review.review);
            let end = Math.min(characters.length, 220);
            let lines = 1;
            for (let i = 0; i < end; i++) {
                if (characters[i] === '\n' && ++lines > 4) {
                    end = i;
                    break;
                }
            }
            const shortened = end < characters.length;
            if (shortened && end === 220 && !/\s/.test(characters[end])) {
                let lastSpace = end - 1;
                while (lastSpace >= 150 && !/\s/.test(characters[lastSpace])) lastSpace--;
                if (lastSpace >= 150) end = lastSpace;
            }
            const preview = shortened ? `${characters.slice(0, end).join('').trimEnd()}…` : review.review;
            text.textContent = preview;
            card.append(header, text);
            if (shortened) {
                const toggle = document.createElement('button');
                toggle.type = 'button';
                toggle.className = 'testimonial-toggle';
                toggle.textContent = 'Read more';
                toggle.setAttribute('aria-expanded', 'false');
                toggle.setAttribute('aria-controls', text.id);
                let expanded = false;
                toggle.addEventListener('click', () => {
                    expanded = !expanded;
                    text.textContent = expanded ? review.review : preview;
                    toggle.textContent = expanded ? 'Show less' : 'Read more';
                    toggle.setAttribute('aria-expanded', String(expanded));
                });
                card.append(toggle);
            }
            return card;
        });
        list.replaceChildren(...cards);
        status.textContent = cards.length ? '' : 'No client testimonials have been added yet.';
    }

    loadTestimonials().catch(error => {
        console.error('Could not load client testimonials:', error);
        status.textContent = 'Client testimonials are currently unavailable.';
    });
})();
