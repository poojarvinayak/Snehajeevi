
// Professional Photography Website - Enhanced Script

// Global Variables
let isScrolling = false;
let preloaderHidden = false;

const pricingSection = document.querySelector('.pricing-badge');
if (pricingSection && !document.getElementById('pricing')) pricingSection.id = 'pricing';
const gallerySection = document.querySelector('section.gallery');
if (gallerySection && !document.getElementById('gallery')) gallerySection.id = 'gallery';
['services', 'about'].forEach(id => {
    if (!document.getElementById(id)) {
        document.querySelectorAll(`a[href="#${id}"]`).forEach(link => link.setAttribute('href', `index.html#${id}`));
    }
});

// =====================
// Robust Preloader with Fallback
// =====================
function hidePreloader() {
    if (preloaderHidden) return;
    const preloader = document.querySelector('.preloader');
    if (!preloader) return;
    
    preloader.classList.add('hidden');
    preloaderHidden = true;
    setTimeout(() => preloader.remove(), 500);
}

// Primary: On full load (keeps original)
window.addEventListener('load', hidePreloader);

// Fallback: DOM ready + timeout (fixes infinite loading)
document.addEventListener('DOMContentLoaded', () => {
    setTimeout(hidePreloader, 2000); // Hide after 2s max
});


const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// =====================
// Navbar Effects
// =====================
window.addEventListener('scroll', () => {
    const header = document.querySelector('header');
    const backToTop = document.querySelector('.back-to-top');
    
    if (window.scrollY > 30) {
        if (header) header.style.background = 'rgba(26,26,26,0.98)';
        backToTop?.classList.add('show');
    } else {
        if (header) header.style.background = 'rgba(26,26,26,0.95)';
        backToTop?.classList.remove('show');
    }
    
    // Active nav link highlighting
    setActiveNavLink();
});

// Active nav link detection
function setActiveNavLink() {
    const sections = document.querySelectorAll('section[id]');
    const navLinks = document.querySelectorAll('.nav-link[href^="#"]');
    
    let current = '';
    sections.forEach(section => {
        const sectionTop = section.offsetTop;
        if (scrollY >= sectionTop - 200) {
            current = section.getAttribute('id');
        }
    });
    
    navLinks.forEach(link => {
        link.classList.remove('active');
        if (link.getAttribute('href') === `#${current}`) {
            link.classList.add('active');
        }
    });
}

// =====================
// Mobile Menu
// =====================
document.addEventListener('DOMContentLoaded', () => {
    const mobileBtn = document.querySelector('.mobile-menu-btn');
    const nav = document.querySelector('nav');
    const menu = nav?.querySelector(':scope > ul');
    mobileBtn?.setAttribute('aria-label', 'Open navigation menu');
    mobileBtn?.setAttribute('aria-expanded', 'false');
    if (mobileBtn && menu) {
        menu.id = 'primary-navigation';
        mobileBtn.setAttribute('aria-controls', menu.id);
    }

    function closeMenu() {
        nav?.classList.remove('active');
        if (mobileBtn) {
            mobileBtn.textContent = '☰';
            mobileBtn.setAttribute('aria-expanded', 'false');
            mobileBtn.setAttribute('aria-label', 'Open navigation menu');
        }
        nav?.querySelectorAll('li.dropdown-open').forEach(li => {
            li.classList.remove('dropdown-open');
            li.querySelector(':scope > a')?.setAttribute('aria-expanded', 'false');
        });
    }
    
    mobileBtn?.addEventListener('click', () => {
        nav?.classList.toggle('active');
        if (mobileBtn && nav) {
            mobileBtn.textContent = nav.classList.contains('active') ? '✕' : '☰';
            mobileBtn.setAttribute('aria-expanded', String(nav.classList.contains('active')));
            mobileBtn.setAttribute('aria-label', nav.classList.contains('active') ? 'Close navigation menu' : 'Open navigation menu');
        }
    });
    
    document.querySelectorAll('nav a').forEach(link => {
        link.addEventListener('click', (e) => {
            if (window.innerWidth > 768) return;
            const parentLi = link.closest('li');
            const dropdown = link.nextElementSibling;
            if (dropdown?.classList.contains('dropdown')) {
                e.preventDefault();
                parentLi?.classList.toggle('dropdown-open');
                link.setAttribute('aria-expanded', String(parentLi?.classList.contains('dropdown-open')));
                return;
            }
            closeMenu();
        });
    });

    nav?.addEventListener('keydown', event => {
        if (event.key === 'Escape' && nav.classList.contains('active')) {
            closeMenu();
            mobileBtn?.focus();
        }
    });
    nav?.classList.add('js-nav');
    document.body.classList.add('js-enabled');
});

// =====================
// Back to Top
// =====================
document.querySelector('.back-to-top')?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
});

// =====================
// FAQ Accordion
// =====================
document.querySelectorAll('.faq-item h4').forEach((heading, index) => {
    const answer = heading.nextElementSibling;
    if (!answer?.classList.contains('faq-answer')) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'faq-toggle';
    while (heading.firstChild) button.appendChild(heading.firstChild);
    let icon = button.querySelector('span');
    if (!icon) {
        icon = document.createElement('span');
        icon.textContent = '+';
        button.appendChild(icon);
    }
    icon.setAttribute('aria-hidden', 'true');
    answer.id = `faq-answer-${index + 1}`;
    answer.hidden = true;
    button.setAttribute('aria-controls', answer.id);
    button.setAttribute('aria-expanded', 'false');
    button.addEventListener('click', () => {
        answer.hidden = !answer.hidden;
        button.setAttribute('aria-expanded', String(!answer.hidden));
        icon.textContent = answer.hidden ? '+' : '−';
    });
    heading.classList.add('faq-heading-enhanced');
    heading.appendChild(button);
});

// =====================
// Gallery lightbox (desktop + touch swipe)
// =====================
class Lightbox {
    constructor() {
        this.startX = 0;
        this.endX = 0;
        this.init();
    }

    init() {
        this.lightbox = document.createElement('div');
        this.lightbox.className = 'lightbox enhanced';
        this.lightbox.hidden = true;
        this.lightbox.setAttribute('role', 'dialog');
        this.lightbox.setAttribute('aria-modal', 'true');
        this.lightbox.setAttribute('aria-label', 'Photo viewer');
        this.lightbox.innerHTML = `
                <button type="button" class="lightbox-close" aria-label="Close">&times;</button>
                <button type="button" class="lightbox-prev" aria-label="Previous">‹</button>
                <button type="button" class="lightbox-next" aria-label="Next">›</button>
                <div class="lightbox-caption"></div>
                <img src="" alt="">
            `;
        document.body.appendChild(this.lightbox);

        this.lightboxImg = this.lightbox.querySelector('img');
        this.caption = this.lightbox.querySelector('.lightbox-caption');
        this.prevBtn = this.lightbox.querySelector('.lightbox-prev');
        this.nextBtn = this.lightbox.querySelector('.lightbox-next');
        this.closeBtn = this.lightbox.querySelector('.lightbox-close');

        this.currentIndex = 0;
        this.images = [];

        this.bindEvents();
    }

    bindEvents() {
        document.addEventListener('click', (e) => {
            const t = e.target;
            if (t.tagName === 'IMG' && t.matches('[data-lightbox-image]')) {
                e.preventDefault();
                this.open(t);
            }
        });
        document.addEventListener('keydown', e => {
            if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-lightbox-image]')) {
                e.preventDefault();
                this.open(e.target);
            }
        });

        this.closeBtn.addEventListener('click', () => this.close());
        this.prevBtn.addEventListener('click', () => this.prev());
        this.nextBtn.addEventListener('click', () => this.next());

        this.lightbox.addEventListener('click', (e) => {
            if (e.target === this.lightbox) this.close();
        });

        this.lightbox.addEventListener('touchstart', (e) => {
            this.startX = e.touches[0].clientX;
        }, { passive: true });

        this.lightbox.addEventListener('touchend', (e) => {
            this.endX = e.changedTouches[0].clientX;
            this.handleSwipe();
        });

        document.addEventListener('keydown', (e) => {
            if (!this.lightbox.classList.contains('active')) return;
            switch (e.key) {
                case 'Escape': this.close(); break;
                case 'ArrowLeft': this.prev(); break;
                case 'ArrowRight': this.next(); break;
                case 'Tab': {
                    const buttons = [this.closeBtn, this.prevBtn, this.nextBtn].filter(button => !button.hidden);
                    const index = buttons.indexOf(document.activeElement);
                    if (e.shiftKey && index <= 0) {
                        e.preventDefault();
                        buttons[buttons.length - 1].focus();
                    } else if (!e.shiftKey && (index === -1 || index === buttons.length - 1)) {
                        e.preventDefault();
                        buttons[0].focus();
                    }
                    break;
                }
                default: break;
            }
        });
    }

    handleSwipe() {
        const diffX = this.startX - this.endX;
        const minSwipeDistance = 50;

        if (Math.abs(diffX) > minSwipeDistance) {
            if (diffX > 0) this.next();
            else this.prev();
        }
    }

    open(img) {
        const container = img.closest('.gallery-masonry, .gallery-grid');
        this.images = Array.from(container?.querySelectorAll('img[data-lightbox-image]:not([hidden])') || [img]);
        this.currentIndex = Math.max(0, this.images.indexOf(img));
        this.showImage();

        this.returnFocus = img;
        this.bodyOverflow = document.body.style.overflow;
        this.rootOverflow = document.documentElement.style.overflow;
        document.body.style.overflow = 'hidden';
        document.documentElement.style.overflow = 'hidden';

        this.lightbox.hidden = false;
        this.lightbox.classList.add('active');
        this.closeBtn.focus();
    }

    showImage() {
        const img = this.images[this.currentIndex];
        if (!img) return;
        this.lightboxImg.src = img.currentSrc || img.src;
        this.lightboxImg.alt = img.alt || 'Photo';
        this.caption.textContent = img.alt || 'Photo';
        this.updateNavButtons();
    }

    prev() {
        if (this.images.length === 0) return;
        this.currentIndex = (this.currentIndex - 1 + this.images.length) % this.images.length;
        this.showImage();
    }

    next() {
        if (this.images.length === 0) return;
        this.currentIndex = (this.currentIndex + 1) % this.images.length;
        this.showImage();
    }

    updateNavButtons() {
        const multi = this.images.length > 1;
        this.prevBtn.hidden = !multi;
        this.nextBtn.hidden = !multi;
    }

    close() {
        this.lightbox.classList.remove('active');
        this.lightbox.hidden = true;
        document.body.style.overflow = this.bodyOverflow;
        document.documentElement.style.overflow = this.rootOverflow;
        this.returnFocus?.focus();
    }
}

new Lightbox();

function prepareGalleryImages() {
    document.querySelectorAll('.gallery-masonry img, .gallery-grid img').forEach(img => {
        if (img.closest('a')) return;
        img.dataset.lightboxImage = '';
        img.tabIndex = 0;
        img.setAttribute('role', 'button');
        img.setAttribute('aria-label', `View photo: ${img.alt || 'Gallery photograph'}`);
    });
}
prepareGalleryImages();
document.addEventListener('site-images-updated', prepareGalleryImages);

// Optional: reduce iOS input zoom when font-size is below 16px (keep viewport accessible)
document.addEventListener('DOMContentLoaded', () => {
    if (/iPad|iPhone|iPod/i.test(navigator.userAgent)) {
        document.querySelectorAll('.contact-form input, .contact-form textarea, .contact-form select').forEach(el => {
            const fs = parseFloat(getComputedStyle(el).fontSize);
            if (fs < 16) el.style.fontSize = '16px';
        });
    }
});

// --vh fallback for older browsers (safe-area friendly hero height)
if (typeof CSS === 'undefined' || !CSS.supports?.('height', '100dvh')) {
    const setVh = () => {
        document.documentElement.style.setProperty('--vh', `${window.innerHeight * 0.01}px`);
    };
    setVh();
    window.addEventListener('resize', setVh);
}

// =====================
// Contact enquiries
// =====================
let turnstileScript;
function loadTurnstile() {
    if (!turnstileScript) {
        turnstileScript = new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
            script.async = true;
            script.onload = () => typeof window.turnstile?.render === 'function'
                ? resolve()
                : reject(new Error('Verification service did not initialize.'));
            script.onerror = () => reject(new Error('Verification service could not be loaded.'));
            document.head.appendChild(script);
        });
    }
    return turnstileScript;
}

function initializeContactForm(form) {
    const formButton = form.querySelector('button[type="submit"]');
    if (formButton) formButton.textContent = 'Send enquiry';
    const header = document.createElement('div');
    header.className = 'contact-form-header';
    const eyebrow = document.createElement('p');
    eyebrow.className = 'contact-form-eyebrow';
    eyebrow.textContent = 'LET’S CREATE SOMETHING BEAUTIFUL';
    const heading = document.createElement('h3');
    heading.className = 'contact-form-heading';
    heading.textContent = 'Tell us about your event';
    const introduction = document.createElement('p');
    introduction.className = 'contact-form-intro';
    introduction.textContent = 'Share a few details and we’ll get back to you.';
    header.append(eyebrow, heading, introduction);
    form.prepend(header);
    form.querySelectorAll('input, textarea').forEach(field => {
        const labels = { text: 'Name', tel: 'Phone number', email: 'Email address', textarea: 'Event details' };
        const label = document.createElement('label');
        label.className = 'contact-field';
        label.textContent = `${labels[field.type] || labels[field.tagName.toLowerCase()] || field.placeholder}${field.required ? '' : ' (optional)'}`;
        if (field.type === 'text') field.autocomplete = 'name';
        if (field.type === 'tel') field.autocomplete = 'tel';
        if (field.type === 'email') field.autocomplete = 'email';
        field.maxLength = field.type === 'text' ? 100 : field.type === 'tel' ? 30 : field.type === 'email' ? 254 : 2000;
        field.before(label);
        label.appendChild(field);
    });
    const notice = document.createElement('p');
    notice.className = 'contact-notice';
    notice.append('Your details will be used to respond to your enquiry. ', Object.assign(document.createElement('a'), {
        href: 'privacy-policy.html', textContent: 'Privacy policy'
    }), '.');
    form.appendChild(notice);
    const result = document.createElement('div');
    result.className = 'contact-result';
    result.setAttribute('role', 'status');
    result.setAttribute('aria-live', 'polite');
    form.appendChild(result);
    const fields = document.createElement('div');
    fields.className = 'contact-form-fields';
    Array.from(form.children).filter(child => child !== header).forEach(child => fields.appendChild(child));
    form.appendChild(fields);
    const config = window.SITE_CONFIG;
    const protectedEnquiries = config?.protectedEnquiries === true;
    let verificationToken = '';
    let verificationUnavailable = false;
    let widgetId;
    if (protectedEnquiries) {
        const verification = document.createElement('div');
        verification.className = 'contact-verification';
        formButton.before(verification);
        if (!config.turnstileSiteKey) {
            verificationUnavailable = true;
            result.textContent = 'Verification is unavailable. Please contact us by phone or WhatsApp.';
            console.error('Enquiry verification is enabled without a site key.');
        } else {
            loadTurnstile().then(() => {
                widgetId = window.turnstile.render(verification, {
                    sitekey: config.turnstileSiteKey,
                    action: 'contact',
                    size: 'compact',
                    callback: token => { verificationToken = token; verificationUnavailable = false; },
                    'expired-callback': () => { verificationToken = ''; },
                    'timeout-callback': () => { verificationToken = ''; },
                    'error-callback': () => {
                        verificationToken = '';
                        verificationUnavailable = true;
                        result.textContent = 'Verification is unavailable. Please try again or contact us by phone or WhatsApp.';
                        return true;
                    }
                });
            }).catch(error => {
                console.error('Unable to initialize enquiry verification:', error);
                verificationUnavailable = true;
                result.textContent = 'Verification is unavailable. Please try again or contact us by phone or WhatsApp.';
            });
        }
    }
    form.addEventListener('input', () => { if (!formButton.disabled) result.replaceChildren(); });
    const submitBtn = form.querySelector('.get-quote-btn');
    if (submitBtn) {
        submitBtn.addEventListener('click', function(e) {
            const ripple = document.createElement('span');
            const rect = this.getBoundingClientRect();
            const size = Math.max(rect.width, rect.height);
            const x = e.clientX - rect.left - size / 2;
            const y = e.clientY - rect.top - size / 2;
            ripple.style.width = ripple.style.height = size + 'px';
            ripple.style.left = x + 'px';
            ripple.style.top = y + 'px';
            ripple.classList.add('ripple');
            this.appendChild(ripple);
            setTimeout(() => ripple.remove(), 600);
        });
    }
    
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = form.querySelector('input[type="text"]')?.value.trim() || '';
        const phone = form.querySelector('input[type="tel"]')?.value.trim() || '';
        const email = form.querySelector('input[type="email"]')?.value.trim() || '';
        const details = form.querySelector('textarea')?.value.trim() || '';
        if (!name || !phone || !details) {
            result.textContent = 'Please enter your name, phone number and event details.';
            return;
        }
        const message = `Hello, I'd like to enquire about ${document.title.split(' - ')[0]}.\nName: ${name}\nPhone: ${phone}\nEmail: ${email || 'Not provided'}\nEvent details: ${details}`;
        const whatsapp = document.createElement('a');
        whatsapp.className = 'contact-whatsapp-link';
        whatsapp.href = `https://wa.me/${window.SITE_CONTACT?.whatsapp || '919731094659'}?text=${encodeURIComponent(message)}`;
        whatsapp.target = '_blank';
        whatsapp.rel = 'noopener noreferrer';
        const showFailure = () => {
            whatsapp.textContent = 'Send via WhatsApp instead';
            result.replaceChildren('We could not confirm your enquiry was saved. Please try again or send it via WhatsApp instead.', whatsapp);
        };
        if (!config?.supabaseUrl || !config.supabaseKey) {
            showFailure();
            return;
        }
        if (protectedEnquiries && !verificationToken) {
            whatsapp.textContent = 'Send via WhatsApp instead';
            result.replaceChildren(verificationUnavailable
                ? 'Verification is unavailable. Please try again or contact us by phone. '
                : 'Please complete the verification before sending your enquiry. ', whatsapp);
            return;
        }
        const page = location.pathname.split('/').pop().replace(/\.html$/, '') || 'index';
        formButton.disabled = true;
        result.textContent = 'Sending your enquiry...';
        try {
            const endpoint = protectedEnquiries ? '/functions/v1/submit-enquiry' : '/rest/v1/site_enquiries';
            const payload = { name, phone, email: email || null, details, page };
            if (protectedEnquiries) payload.token = verificationToken;
            const response = await fetch(`${config.supabaseUrl.replace(/\/$/, '')}${endpoint}`, {
                method: 'POST',
                headers: {
                    apikey: config.supabaseKey,
                    'Content-Type': 'application/json',
                    ...(protectedEnquiries ? {} : { Prefer: 'return=minimal' })
                },
                body: JSON.stringify(payload)
            });
            if (!response.ok) throw new Error(`Enquiry request failed (${response.status})`);
            whatsapp.textContent = 'Also send via WhatsApp (optional)';
            result.replaceChildren('Your enquiry has been sent. We’ll get back to you soon.', whatsapp);
            form.reset();
        } catch (error) {
            console.error('Unable to send enquiry:', error);
            showFailure();
        } finally {
            formButton.disabled = false;
            if (protectedEnquiries && widgetId !== undefined) {
                verificationToken = '';
                try { window.turnstile.reset(widgetId); }
                catch (error) { console.error('Unable to reset enquiry verification:', error); }
            }
        }
    });
    form.classList.add('is-ready');
}

const contactForms = Array.from(document.querySelectorAll('.contact-form'));
const popupForm = contactForms[0]?.cloneNode(true);
contactForms.forEach(initializeContactForm);

if (popupForm && typeof HTMLDialogElement !== 'undefined' && HTMLDialogElement.prototype.showModal) {
    const dialog = document.createElement('dialog');
    dialog.className = 'enquiry-popup';
    dialog.setAttribute('aria-label', 'Send us an enquiry');
    const closeButton = document.createElement('button');
    closeButton.type = 'button';
    closeButton.className = 'enquiry-popup-close';
    closeButton.setAttribute('aria-label', 'Close enquiry popup');
    closeButton.textContent = 'Not now \u00d7';
    closeButton.autofocus = true;
    dialog.append(closeButton, popupForm);
    document.body.appendChild(dialog);

    let popupInitialized = false;
    const delay = 30000;
    function showEnquiryPopup() {
        const active = document.activeElement;
        const inlineFormInUse = contactForms.some(form => {
            const rect = form.getBoundingClientRect();
            const visible = rect.bottom > 0 && rect.top < window.innerHeight &&
                rect.right > 0 && rect.left < window.innerWidth;
            const hasDraft = Array.from(form.querySelectorAll('input:not([type="hidden"]), textarea, select'))
                .some(field => field.value.trim());
            return visible || form.contains(active) || hasDraft || form.querySelector('button[type="submit"]:disabled');
        });
        if (document.hidden || inlineFormInUse ||
            document.querySelector('.lightbox.active, dialog[open], nav.active') ||
            active?.matches('input, textarea, select, [contenteditable="true"]')) {
            setTimeout(showEnquiryPopup, 5000);
            return;
        }
        dialog.showModal();
        if (!popupInitialized) {
            initializeContactForm(popupForm);
            popupInitialized = true;
        }
        closeButton.focus();
    }

    closeButton.addEventListener('click', () => dialog.close());
    dialog.addEventListener('keydown', event => {
        if (event.key === 'Escape') {
            event.preventDefault();
            dialog.close();
        }
    });
    dialog.addEventListener('close', () => setTimeout(showEnquiryPopup, delay));
    setTimeout(showEnquiryPopup, delay);
}

// =====================
// Toast Notification
// =====================
function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    document.body.appendChild(toast);
    
    setTimeout(() => {
        toast.classList.add('show');
    }, 100);
    
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

// =====================
// Scroll Reveal Animation
// =====================
const observerOptions = {
    threshold: 0.1,
    rootMargin: '0px 0px -50px 0px'
};

const revealObserver = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.classList.add('reveal-active');
            revealObserver.unobserve(entry.target);
        }
    });
}, observerOptions) : null;

// Observe reveal elements
document.addEventListener('DOMContentLoaded', () => {
    if (revealObserver && !reducedMotion.matches) {
        document.body.classList.add('has-reveal');
        document.querySelectorAll('section, [class*="reveal"]').forEach(el => {
            if (el.classList.contains('hero') || el.classList.contains('page-hero')) return;
            if (!el.classList.contains('reveal')) el.classList.add('reveal');
            revealObserver.observe(el);
        });
    }

    const imagesUnavailable = message => {
        console.error('Unable to load managed images:', message);
        const notice = document.createElement('p');
        notice.className = 'image-load-notice';
        notice.setAttribute('role', 'status');
        notice.textContent = 'Photos are temporarily unavailable. Please refresh the page or try again later.';
        (document.querySelector('main') || document.body).prepend(notice);
    };
    document.addEventListener('site-images-error', event => imagesUnavailable(event.detail), { once: true });

    const imageConfigScript = document.createElement('script');
    imageConfigScript.src = 'site-config.js';
    imageConfigScript.onload = () => {
        const duplicatesScript = document.createElement('script');
        duplicatesScript.src = 'image-duplicates.js';
        duplicatesScript.onload = () => {
            const imageScript = document.createElement('script');
            imageScript.src = 'site-images.js';
            imageScript.onerror = () => imagesUnavailable('Image manager script could not be loaded.');
            document.body.appendChild(imageScript);
        };
        duplicatesScript.onerror = () => imagesUnavailable('Duplicate-image settings could not be loaded.');
        document.body.appendChild(duplicatesScript);
    };
    imageConfigScript.onerror = () => imagesUnavailable('Image manager configuration could not be loaded.');
    document.body.appendChild(imageConfigScript);
});

// =====================
// Stats Counter Animation
// =====================
const statsObserver = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            const stats = entry.target.querySelectorAll('.stat-number');
            stats.forEach(stat => animateCounter(stat));
            statsObserver.unobserve(entry.target);
        }
    });
}, { threshold: 0.7 }) : null;

function animateCounter(el) {
    const target = parseInt(el.dataset.target, 10);
    if (Number.isNaN(target)) return;
    let current = 0;
    const increment = target / 60;
    const timer = setInterval(() => {
        current += increment;
        if (current >= target) {
            el.textContent = target.toLocaleString();
            clearInterval(timer);
        } else {
            el.textContent = Math.floor(current).toLocaleString();
        }
    }, 20);
}

// =====================
// Slideshow Auto Play
// =====================
let slideIndex = 0;
function showSlides() {
    const slides = document.querySelectorAll('.mySlides');
    const dots = document.querySelectorAll('.dot');
    
    slides.forEach(slide => slide.style.display = 'none');
    dots.forEach(dot => dot.classList.remove('active'));
    
    slideIndex = (slideIndex + 1) % slides.length;
    slides[slideIndex].style.display = 'block';
    dots[slideIndex].classList.add('active');
}

if (document.querySelector('.slideshow-container')) {
    showSlides();
    setInterval(showSlides, 5000);
}

// =====================
// Lazy Loading Images
// =====================
if ('IntersectionObserver' in window) {
    const imageObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const img = entry.target;
                img.src = img.dataset.src || img.src;
                img.classList.remove('lazy');
                observer.unobserve(img);
            }
        });
    });
    
    document.querySelectorAll('img[loading="lazy"]').forEach(img => {
        imageObserver.observe(img);
    });
}

// =====================
// WhatsApp Link Personalization
// =====================
document.querySelectorAll('a[href^="https://wa.me"]').forEach(link => {
    if (link.hostname === 'wa.me' && link.pathname === '/9731094659') link.pathname = '/919731094659';
    const urlParams = new URLSearchParams(link.search);
    if (!urlParams.has('text')) {
        const service = document.title.split(' - ')[0].toLowerCase();
        link.search = new URLSearchParams({ text: `Hi, I'm interested in ${service} photography services.` }).toString();
    }
});

// Initialize on DOM load
document.addEventListener('DOMContentLoaded', () => {
    // Trigger initial scroll events
    setActiveNavLink();
    
    // Stats sections
    document.querySelectorAll('.stats')?.forEach(section => {
        if (statsObserver && !reducedMotion.matches) statsObserver.observe(section);
    });
    
    // Service page specific
    if (document.querySelector('.service-faq')) {
        document.querySelector('.service-faq').classList.add('reveal');
    }
});

