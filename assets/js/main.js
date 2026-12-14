/* ==========================================================================
   ASHWAMEDH — interactions & motion (vanilla JS, no dependencies)
   ========================================================================== */
(function () {
    'use strict';

    const doc = document;
    const root = doc.documentElement;
    const body = doc.body;
    const $ = (sel, ctx = doc) => ctx.querySelector(sel);
    const $$ = (sel, ctx = doc) => Array.from(ctx.querySelectorAll(sel));
    const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
    const easeOut = (t) => 1 - Math.pow(1 - t, 3);

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const motionOK = !reduceMotion;
    const isHome = body.classList.contains('page-home');

    let vh = window.innerHeight;
    let vw = window.innerWidth;

    /* ---------------------------------------------------------------
       Scroll lock helpers (menu, lightbox)
       --------------------------------------------------------------- */
    let lockCount = 0;
    const lockScroll = () => { lockCount += 1; body.classList.add('is-locked'); };
    const unlockScroll = () => {
        lockCount = Math.max(0, lockCount - 1);
        if (!lockCount) body.classList.remove('is-locked');
    };

    const trapFocus = (container, e) => {
        if (e.key !== 'Tab') return;
        const focusables = $$('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])', container)
            .filter((el) => el.offsetParent !== null || el === doc.activeElement);
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
    };

    /* ---------------------------------------------------------------
       Header, progress bar, quick-contact visibility
       --------------------------------------------------------------- */
    const header = $('#siteHeader');
    const progress = $('.progress');
    const fab = $('.fab-wa');
    const mobileBar = $('.mobile-bar');
    let lastY = window.scrollY;
    let menuOpen = false;

    function updateChrome(y) {
        if (header) {
            header.classList.toggle('is-scrolled', y > 40 || !isHome);
            if (!menuOpen) {
                if (y > vh * 0.7 && y > lastY + 6) header.classList.add('is-hidden');
                else if (y < lastY - 6 || y < vh * 0.5) header.classList.remove('is-hidden');
            }
        }
        if (progress) {
            const max = Math.max(1, root.scrollHeight - vh);
            progress.style.setProperty('--p', clamp(y / max, 0, 1).toFixed(4));
        }
        const showQuick = !isHome || y > vh * 0.75;
        if (fab) fab.classList.toggle('is-visible', showQuick);
        if (mobileBar) mobileBar.classList.toggle('is-visible', showQuick);
        lastY = y;
    }

    /* Active section in primary nav */
    const navLinks = $$('.nav__link');
    if (navLinks.length && 'IntersectionObserver' in window) {
        const map = new Map();
        navLinks.forEach((link) => {
            const id = link.getAttribute('href').replace(/^.*#/, '');
            const section = doc.getElementById(id);
            if (section) map.set(section, link);
        });
        const navObserver = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                const link = map.get(entry.target);
                if (!link) return;
                if (entry.isIntersecting) {
                    navLinks.forEach((l) => { l.classList.remove('is-active'); l.removeAttribute('aria-current'); });
                    link.classList.add('is-active');
                    link.setAttribute('aria-current', 'true');
                }
            });
        }, { rootMargin: '-45% 0px -50% 0px' });
        map.forEach((_, section) => navObserver.observe(section));
    }

    /* ---------------------------------------------------------------
       Full-screen menu
       --------------------------------------------------------------- */
    const menu = $('#siteMenu');
    const menuToggle = $('#menuToggle');
    const menuClose = $('#menuClose');
    let menuReturnFocus = null;

    if (menu && menuToggle) {
        $$('.menu__link', menu).forEach((link, i) => link.style.setProperty('--i', i));

        const openMenu = () => {
            menuOpen = true;
            menuReturnFocus = doc.activeElement;
            menu.classList.add('is-open');
            menuToggle.setAttribute('aria-expanded', 'true');
            root.classList.add('menu-open');
            lockScroll();
            setTimeout(() => { const first = $('.menu__link', menu); if (first) first.focus({ preventScroll: true }); }, 350);
        };
        const closeMenu = (restoreFocus = true) => {
            if (!menuOpen) return;
            menuOpen = false;
            menu.classList.remove('is-open');
            menuToggle.setAttribute('aria-expanded', 'false');
            root.classList.remove('menu-open');
            unlockScroll();
            if (restoreFocus && menuReturnFocus) menuReturnFocus.focus({ preventScroll: true });
        };

        menuToggle.addEventListener('click', openMenu);
        if (menuClose) menuClose.addEventListener('click', () => closeMenu());
        $$('a', menu).forEach((a) => a.addEventListener('click', () => closeMenu(false)));
        menu.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') closeMenu();
            trapFocus(menu, e);
        });
        window.addEventListener('resize', () => { if (window.innerWidth >= 1200 && menuOpen) closeMenu(false); });
    }

    /* ---------------------------------------------------------------
       Reveal on scroll, staggered groups, counters
       --------------------------------------------------------------- */
    $$('[data-stagger]').forEach((group) => {
        $$('[data-reveal]', group).forEach((el, i) => el.style.setProperty('--delay', (i * 0.09).toFixed(2) + 's'));
    });

    const animateCount = (el) => {
        const target = parseFloat(el.dataset.count);
        const decimals = parseInt(el.dataset.decimals || '0', 10);
        const pad = parseInt(el.dataset.pad || '0', 10);
        const format = (v) => {
            const s = v.toFixed(decimals);
            return pad ? s.padStart(pad, '0') : s;
        };
        if (!motionOK) { el.textContent = format(target); return; }
        const start = performance.now();
        const dur = 1600;
        const tick = (now) => {
            const t = clamp((now - start) / dur, 0, 1);
            el.textContent = format(t === 1 ? target : target * (1 - Math.pow(2, -10 * t)));
            if (t < 1) requestAnimationFrame(tick);
            else el.textContent = format(target);
        };
        requestAnimationFrame(tick);
    };

    const revealTargets = $$('[data-reveal], .map, .dist-list:not([hidden]), [data-count]');
    if ('IntersectionObserver' in window && motionOK) {
        const revealObserver = new IntersectionObserver((entries, obs) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                const el = entry.target;
                if (el.hasAttribute('data-count')) animateCount(el);
                else el.classList.add('is-in');
                obs.unobserve(el);
            });
        }, { threshold: 0, rootMargin: '0px 0px -9% 0px' });
        revealTargets.forEach((el) => revealObserver.observe(el));
    } else {
        revealTargets.forEach((el) => el.classList.add('is-in'));
    }

    /* ---------------------------------------------------------------
       Manifesto: words light up as you read
       --------------------------------------------------------------- */
    const manifesto = $('[data-scrub-words]');
    let manifestoWords = [];
    let manifestoLit = -1;
    if (manifesto && motionOK) {
        const words = manifesto.textContent.trim().split(/\s+/);
        manifesto.textContent = '';
        words.forEach((word, i) => {
            const span = doc.createElement('span');
            span.className = 'w';
            span.textContent = word;
            manifesto.appendChild(span);
            if (i < words.length - 1) manifesto.appendChild(doc.createTextNode(' '));
        });
        manifestoWords = $$('.w', manifesto);
    }
    function updateManifesto() {
        if (!manifestoWords.length) return;
        const r = manifesto.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) return;
        const p = clamp((vh * 0.86 - r.top) / (r.height + vh * 0.32), 0, 1);
        const lit = Math.round(p * manifestoWords.length);
        if (lit === manifestoLit) return;
        manifestoLit = lit;
        manifestoWords.forEach((w, i) => w.classList.toggle('is-lit', i < lit));
    }

    /* ---------------------------------------------------------------
       Parallax
       --------------------------------------------------------------- */
    const heroMedia = $('[data-hero-parallax]');
    const heroContent = $('.hero__content');
    const parallaxItems = motionOK
        ? $$('[data-parallax]').map((el) => ({ el, speed: parseFloat(el.dataset.parallax) || 0.1, box: el.parentElement }))
        : [];

    function updateParallax(y) {
        if (heroMedia && motionOK && y < vh * 1.2) {
            heroMedia.style.transform = `translate3d(0, ${(y * 0.3).toFixed(1)}px, 0)`;
            if (heroContent) {
                heroContent.style.transform = `translate3d(0, ${(y * 0.12).toFixed(1)}px, 0)`;
                heroContent.style.opacity = clamp(1 - y / (vh * 0.75), 0, 1).toFixed(3);
            }
        }
        for (const item of parallaxItems) {
            const r = item.box.getBoundingClientRect();
            if (r.bottom < -150 || r.top > vh + 150) continue;
            const offset = (r.top + r.height / 2 - vh / 2) * -item.speed;
            item.el.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
        }
    }

    /* ---------------------------------------------------------------
       Window: arch-shaped image that expands to full bleed
       --------------------------------------------------------------- */
    const windowSection = $('.window');
    const windowMedia = $('[data-window-media]');
    if (windowSection && windowMedia && motionOK) windowSection.classList.add('is-scrub');

    function updateWindow() {
        if (!windowSection || !windowSection.classList.contains('is-scrub')) return;
        const r = windowSection.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) return;
        const total = Math.max(1, r.height - vh);
        const p = clamp(-r.top / total, 0, 1);
        const e = easeOut(clamp((p + 0.18) / 0.72, 0, 1));
        const W = windowMedia.clientWidth;
        const H = windowMedia.clientHeight;
        const side = (vw < 768 ? 0.09 : 0.25) * (1 - e);
        const top = 0.12 * (1 - e);
        const bottom = 0.06 * (1 - e);
        const radius = (W * (1 - side * 2) / 2) * (1 - e);
        windowMedia.style.clipPath = `inset(${(top * H).toFixed(1)}px ${(side * W).toFixed(1)}px ${(bottom * H).toFixed(1)}px ${(side * W).toFixed(1)}px round ${radius.toFixed(1)}px ${radius.toFixed(1)}px 0 0)`;
        windowSection.style.setProperty('--img-s', (1.16 - 0.16 * e).toFixed(4));
        windowSection.style.setProperty('--shade', e.toFixed(3));
        windowSection.style.setProperty('--tx', clamp((p - 0.42) / 0.28, 0, 1).toFixed(3));
    }

    /* ---------------------------------------------------------------
       Interiors: vertical scroll drives a horizontal journey (desktop)
       --------------------------------------------------------------- */
    const hs = $('[data-hscroll]');
    const hsTrack = $('[data-hscroll-track]');
    const hsSticky = hs ? $('.interiors__sticky', hs) : null;
    const desktopMQ = window.matchMedia('(min-width: 1024px)');
    let hsDistance = 0;

    function setupHScroll() {
        if (!hs || !hsTrack) return;
        const enable = motionOK && desktopMQ.matches;
        hs.classList.toggle('is-hscroll', enable);
        if (!enable) {
            hs.style.height = '';
            hsTrack.style.removeProperty('--x');
            hsDistance = 0;
            return;
        }
        $$('img[loading="lazy"]', hsTrack).forEach((img) => { img.loading = 'eager'; });
        hsDistance = Math.max(0, hsTrack.scrollWidth - vw);
        hs.style.height = (hsDistance + vh) + 'px';
    }
    function updateHScroll() {
        if (!hs || !hs.classList.contains('is-hscroll')) return;
        const r = hs.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) return;
        const p = clamp(-r.top / Math.max(1, r.height - vh), 0, 1);
        hsTrack.style.setProperty('--x', (-p * hsDistance).toFixed(1) + 'px');
        hs.style.setProperty('--p', p.toFixed(4));
    }
    if (hs && hsSticky) {
        /* Keep keyboard focus inside the horizontal track visible */
        hs.addEventListener('focusin', (e) => {
            if (!hs.classList.contains('is-hscroll')) return;
            hsSticky.scrollLeft = 0;
            const el = e.target;
            const left = el.getBoundingClientRect().left - hsTrack.getBoundingClientRect().left;
            const p = clamp((left - vw * 0.3) / Math.max(1, hsDistance), 0, 1);
            const sectionTop = hs.getBoundingClientRect().top + window.scrollY;
            window.scrollTo({ top: sectionTop + p * (hs.offsetHeight - vh), behavior: 'auto' });
        });
    }

    /* ---------------------------------------------------------------
       Scroll / resize loop
       --------------------------------------------------------------- */
    let ticking = false;
    function onFrame() {
        ticking = false;
        const y = window.scrollY;
        updateChrome(y);
        updateParallax(y);
        updateManifesto();
        updateWindow();
        updateHScroll();
    }
    const requestFrame = () => {
        if (!ticking) { ticking = true; requestAnimationFrame(onFrame); }
    };
    window.addEventListener('scroll', requestFrame, { passive: true });

    let resizeTimer;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
            vh = window.innerHeight;
            vw = window.innerWidth;
            setupHScroll();
            positionIndicators();
            requestFrame();
        }, 120);
    });

    /* ---------------------------------------------------------------
       Accessible tabs (floor plans, connectivity)
       --------------------------------------------------------------- */
    const indicatorUpdaters = [];
    function positionIndicators() { indicatorUpdaters.forEach((fn) => fn()); }

    function initTabs(tablist, onSelect) {
        if (!tablist) return;
        const tabs = $$('[role="tab"]', tablist);
        const indicator = $('.plan-tabs__indicator', tablist);

        const moveIndicator = () => {
            if (!indicator) return;
            const active = tabs.find((t) => t.getAttribute('aria-selected') === 'true') || tabs[0];
            const parts = $$('span', active);
            const width = parts.length ? Math.max(...parts.map((s) => s.offsetWidth)) : active.offsetWidth;
            indicator.style.setProperty('--x', active.offsetLeft + 'px');
            indicator.style.setProperty('--w', width + 'px');
        };
        indicatorUpdaters.push(moveIndicator);

        const select = (tab, focus) => {
            tabs.forEach((t) => {
                const selected = t === tab;
                t.setAttribute('aria-selected', String(selected));
                t.tabIndex = selected ? 0 : -1;
                const panel = doc.getElementById(t.getAttribute('aria-controls'));
                if (panel) panel.hidden = !selected;
            });
            moveIndicator();
            if (focus) tab.focus();
            if (tablist.scrollWidth > tablist.clientWidth) {
                tablist.scrollTo({ left: tab.offsetLeft - 24, behavior: motionOK ? 'smooth' : 'auto' });
            }
            if (onSelect) onSelect(tab);
        };

        tabs.forEach((tab, i) => {
            tab.addEventListener('click', () => select(tab, false));
            tab.addEventListener('keydown', (e) => {
                let next = null;
                if (e.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
                else if (e.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length];
                else if (e.key === 'Home') next = tabs[0];
                else if (e.key === 'End') next = tabs[tabs.length - 1];
                if (next) { e.preventDefault(); select(next, true); }
            });
        });
        tabs.forEach((t) => {
            const panel = doc.getElementById(t.getAttribute('aria-controls'));
            if (panel) panel.hidden = t.getAttribute('aria-selected') !== 'true';
        });
        moveIndicator();
        if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(moveIndicator);
    }

    initTabs($('.plan-tabs'));
    initTabs($('.dist-tabs'), (tab) => {
        const list = doc.getElementById(tab.getAttribute('aria-controls'));
        if (!list) return;
        list.classList.remove('is-in');
        void list.offsetWidth;
        list.classList.add('is-in');
    });

    /* Pre-select residence type when requesting pricing */
    $$('[data-interest]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const select = $('#interest');
            if (select) select.value = btn.dataset.interest;
        });
    });

    /* ---------------------------------------------------------------
       Specifications accordion + image swap
       --------------------------------------------------------------- */
    const accItems = $$('.acc');
    const specImgs = $$('[data-spec-img]');
    const specLabel = $('[data-spec-label]');

    const showSpec = (key, label) => {
        specImgs.forEach((img) => img.classList.toggle('is-active', img.dataset.specImg === key));
        if (specLabel && label) specLabel.textContent = label;
    };
    const openSpec = () => {
        const open = accItems.find((a) => a.classList.contains('is-open'));
        if (open) {
            const btn = $('.acc__btn', open);
            showSpec(btn.dataset.spec, $('.acc__title', btn).textContent);
        }
    };
    const setAcc = (acc, open) => {
        const btn = $('.acc__btn', acc);
        btn.setAttribute('aria-expanded', String(open));
        acc.classList.toggle('is-open', open);
    };

    accItems.forEach((acc) => {
        const btn = $('.acc__btn', acc);
        const panel = $('.acc__panel', acc);
        panel.hidden = false;
        acc.classList.toggle('is-open', btn.getAttribute('aria-expanded') === 'true');
        btn.addEventListener('click', () => {
            const willOpen = btn.getAttribute('aria-expanded') !== 'true';
            accItems.forEach((a) => setAcc(a, a === acc ? willOpen : false));
            if (willOpen) showSpec(btn.dataset.spec, $('.acc__title', btn).textContent);
        });
        if (finePointer) btn.addEventListener('mouseenter', () => showSpec(btn.dataset.spec, $('.acc__title', btn).textContent));
    });
    const specList = $('[data-accordion]');
    if (specList && finePointer) specList.addEventListener('mouseleave', openSpec);

    /* ---------------------------------------------------------------
       Map — on narrow screens the map scrolls sideways; start on the site
       --------------------------------------------------------------- */
    const mapView = $('.map__view');
    if (mapView) {
        const swipe = $('.map__swipe');
        let mapW = 0;
        const showSite = () => {
            if (mapView.clientWidth === mapW) return; // ignore height-only resizes (mobile URL bar)
            mapW = mapView.clientWidth;
            const max = mapView.scrollWidth - mapW;
            if (max > 0) mapView.scrollLeft = max;
        };
        showSite();
        window.addEventListener('resize', showSite, { passive: true });
        if (swipe) {
            const hide = () => { swipe.style.opacity = '0'; };
            mapView.addEventListener('touchstart', hide, { once: true, passive: true });
            mapView.addEventListener('pointerdown', hide, { once: true, passive: true });
        }
    }

    /* ---------------------------------------------------------------
       Gallery filters
       --------------------------------------------------------------- */
    const filters = $$('[data-filter]');
    const gItems = $$('.g-item');
    filters.forEach((f) => {
        const key = f.dataset.filter;
        const count = key === 'all' ? gItems.length : gItems.filter((g) => g.dataset.cat === key).length;
        const sup = $('[data-filter-count]', f);
        if (sup) sup.textContent = String(count).padStart(2, '0');
        f.addEventListener('click', () => {
            filters.forEach((b) => {
                const on = b === f;
                b.classList.toggle('is-active', on);
                b.setAttribute('aria-pressed', String(on));
            });
            let i = 0;
            gItems.forEach((g) => {
                const show = key === 'all' || g.dataset.cat === key;
                g.classList.toggle('is-hidden', !show);
                g.classList.remove('is-entering');
                if (show && motionOK) {
                    g.style.setProperty('--i', i++);
                    void g.offsetWidth;
                    g.classList.add('is-entering');
                }
            });
        });
    });
    gItems.forEach((g) => g.addEventListener('animationend', () => g.classList.remove('is-entering')));

    /* ---------------------------------------------------------------
       Lightbox
       --------------------------------------------------------------- */
    const lb = $('#lightbox');
    const lbImg = $('#lbImg');
    const lbCaption = $('#lbCaption');
    const lbCount = $('#lbCount');
    const lbClose = $('#lbClose');
    const lbPrev = $('#lbPrev');
    const lbNext = $('#lbNext');
    let lbItems = [];
    let lbIndex = 0;
    let lbReturnFocus = null;

    function renderLightbox(index) {
        if (!lbItems.length) return;
        lbIndex = (index + lbItems.length) % lbItems.length;
        const item = lbItems[lbIndex];
        const thumb = $('img', item);
        lb.classList.toggle('is-plan', item.dataset.kind === 'plan');
        lbImg.classList.remove('is-loaded');
        lbImg.onload = () => lbImg.classList.add('is-loaded');
        lbImg.src = item.dataset.full;
        lbImg.alt = thumb ? thumb.alt : (item.dataset.title || '');
        if (lbImg.complete && lbImg.naturalWidth) requestAnimationFrame(() => lbImg.classList.add('is-loaded'));

        lbCaption.textContent = '';
        const strong = doc.createElement('strong');
        strong.textContent = item.dataset.title || '';
        lbCaption.appendChild(strong);
        if (item.dataset.caption) lbCaption.appendChild(doc.createTextNode(item.dataset.caption));
        lbCount.textContent = `${String(lbIndex + 1).padStart(2, '0')} / ${String(lbItems.length).padStart(2, '0')}`;

        const single = lbItems.length < 2;
        lbPrev.hidden = single;
        lbNext.hidden = single;
        [lbIndex + 1, lbIndex - 1].forEach((n) => {
            const next = lbItems[(n + lbItems.length) % lbItems.length];
            if (next) { const pre = new Image(); pre.src = next.dataset.full; }
        });
    }

    function openLightbox(trigger) {
        if (!lb) return;
        const group = trigger.dataset.lightbox;
        lbItems = $$(`[data-lightbox="${group}"]`).filter((el) => {
            if (group === 'plans') return true;
            const item = el.closest('.g-item');
            return !item || !item.classList.contains('is-hidden');
        });
        lbReturnFocus = trigger;
        lb.hidden = false;
        lockScroll();
        renderLightbox(Math.max(0, lbItems.indexOf(trigger)));
        requestAnimationFrame(() => lb.classList.add('is-open'));
        lbClose.focus({ preventScroll: true });
    }

    function closeLightbox() {
        if (!lb || lb.hidden) return;
        lb.classList.remove('is-open');
        unlockScroll();
        setTimeout(() => { lb.hidden = true; lbImg.removeAttribute('src'); }, motionOK ? 450 : 0);
        if (lbReturnFocus) lbReturnFocus.focus({ preventScroll: true });
    }

    if (lb) {
        $$('[data-lightbox]').forEach((el) => el.addEventListener('click', () => openLightbox(el)));
        lbClose.addEventListener('click', closeLightbox);
        lbPrev.addEventListener('click', () => renderLightbox(lbIndex - 1));
        lbNext.addEventListener('click', () => renderLightbox(lbIndex + 1));
        lb.addEventListener('click', (e) => {
            if (e.target === lb || e.target.classList.contains('lightbox__stage')) closeLightbox();
        });
        lb.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') closeLightbox();
            else if (e.key === 'ArrowLeft') renderLightbox(lbIndex - 1);
            else if (e.key === 'ArrowRight') renderLightbox(lbIndex + 1);
            trapFocus(lb, e);
        });
        let touchX = null;
        lb.addEventListener('touchstart', (e) => { touchX = e.changedTouches[0].clientX; }, { passive: true });
        lb.addEventListener('touchend', (e) => {
            if (touchX === null) return;
            const dx = e.changedTouches[0].clientX - touchX;
            if (Math.abs(dx) > 50) renderLightbox(lbIndex + (dx < 0 ? 1 : -1));
            touchX = null;
        }, { passive: true });
    }

    /* ---------------------------------------------------------------
       Enquiry form — validation, mode switch, WhatsApp / email hand-off
       --------------------------------------------------------------- */
    const form = $('#enquiryForm');
    if (form) {
        const seg = $('.seg', form);
        const typeInput = $('#enquiryType');
        const visitField = $('#visitField');
        const visitDate = $('#visitDate');
        const submitLabel = $('#submitLabel');
        const feedback = $('#formFeedback');

        if (visitDate) {
            const now = new Date();
            const pad = (n) => String(n).padStart(2, '0');
            visitDate.min = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
        }

        const setMode = (mode) => {
            const isVisit = mode === 'Site Visit';
            typeInput.value = mode;
            if (seg) seg.classList.toggle('is-second', isVisit);
            if (visitField) visitField.hidden = !isVisit;
            if (submitLabel) submitLabel.textContent = isVisit ? 'Request Site Visit' : 'Send Enquiry';
        };
        $$('input[name="mode"]', form).forEach((radio) => radio.addEventListener('change', () => setMode(radio.value)));

        const markInvalid = (input, invalid) => {
            const field = input.closest('.field');
            if (field) field.classList.toggle('is-invalid', invalid);
            input.setAttribute('aria-invalid', String(invalid));
        };
        $$('input, textarea', form).forEach((input) => input.addEventListener('input', () => markInvalid(input, false)));

        form.addEventListener('submit', (e) => {
            e.preventDefault();
            feedback.className = 'form__feedback';
            feedback.textContent = '';

            const data = new FormData(form);
            const name = String(data.get('full_name') || '').trim();
            const mobileRaw = String(data.get('mobile') || '').trim();
            const digits = mobileRaw.replace(/\D+/g, '');
            const mobileOk = digits.length === 10 || (digits.length === 12 && digits.startsWith('91'));
            const email = String(data.get('email') || '').trim();
            const emailOk = !email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
            const interest = String(data.get('interested_in') || '2 BHK');
            const mode = String(data.get('enquiry_type') || 'Enquiry');
            const visit = String(data.get('visit_date') || '').trim();
            const message = String(data.get('message') || '').trim();

            const nameInput = $('#fullName');
            const mobileInput = $('#mobile');
            const emailInput = $('#email');
            markInvalid(nameInput, name.length < 2);
            markInvalid(mobileInput, !mobileOk);
            markInvalid(emailInput, !emailOk);

            if (name.length < 2 || !mobileOk || !emailOk) {
                feedback.classList.add('is-error');
                const problems = [];
                if (name.length < 2) problems.push('your full name');
                if (!mobileOk) problems.push('a valid 10-digit mobile number');
                if (!emailOk) problems.push('a valid email address');
                feedback.textContent = `Please enter ${problems.join(', ')}.`;
                const firstBad = name.length < 2 ? nameInput : (!mobileOk ? mobileInput : emailInput);
                firstBad.focus();
                return;
            }

            const ref = 'ASH-' + Date.now().toString(36).slice(-5).toUpperCase();
            const isVisit = mode === 'Site Visit';
            let visitText = '';
            if (visit) {
                const d = new Date(visit + 'T00:00:00');
                visitText = isNaN(d) ? visit : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
            }
            const lines = [
                'Namaskar Aryak Associates,',
                isVisit ? 'I would like to book a site visit at Ashwamedh, Sawantwadi.' : 'I would like to know more about Ashwamedh, Sawantwadi.',
                '',
                `Ref: ${ref}`,
                `Name: ${name}`,
                `Mobile: ${mobileRaw}`,
                email ? `Email: ${email}` : null,
                `Interested in: ${interest}`,
                visitText ? `Preferred visit date: ${visitText}` : null,
                message ? `Message: ${message}` : null,
            ].filter((l) => l !== null).join('\n');

            const waUrl = `https://wa.me/918828861166?text=${encodeURIComponent(lines)}`;
            const mailUrl = `mailto:sales@aryakashwamedh.com?subject=${encodeURIComponent(`Ashwamedh ${isVisit ? 'site visit' : 'enquiry'} — ${interest} (${ref})`)}&body=${encodeURIComponent(lines)}`;

            feedback.classList.add('is-success');
            const p = doc.createElement('p');
            p.style.margin = '0';
            p.textContent = `Thank you, ${name}. Your ${isVisit ? 'site visit request' : 'enquiry'} (${ref}) is ready — send it to our sales team on WhatsApp or by email, or call +91 882 886 1166.`;
            const actions = doc.createElement('div');
            actions.className = 'feedback__actions';
            const wa = doc.createElement('a');
            wa.href = waUrl;
            wa.target = '_blank';
            wa.rel = 'noopener';
            wa.className = 'btn btn--navy btn--sm';
            wa.textContent = 'Send on WhatsApp';
            const mail = doc.createElement('a');
            mail.href = mailUrl;
            mail.className = 'btn btn--outline btn--sm';
            mail.textContent = 'Send by Email';
            actions.append(wa, mail);
            feedback.append(p, actions);
            wa.focus();

            form.reset();
            // keep the visitor's chosen mode so the form matches the confirmation above
            $$('input[name="mode"]', form).forEach((radio) => { radio.checked = radio.value === mode; });
            setMode(mode);
            $$('input, textarea', form).forEach((i) => i.removeAttribute('aria-invalid'));
        });
    }

    /* ---------------------------------------------------------------
       Custom cursor & magnetic buttons (fine pointers only)
       --------------------------------------------------------------- */
    if (finePointer && motionOK) {
        const cursor = $('.cursor');
        const dot = cursor && $('.cursor__dot', cursor);
        const ring = cursor && $('.cursor__ring', cursor);
        const label = cursor && $('.cursor__label', cursor);
        if (cursor && dot && ring) {
            root.classList.add('has-cursor');
            cursor.classList.add('is-hidden');
            let mx = -100, my = -100, rx = -100, ry = -100;
            let raf = null;
            const loop = () => {
                rx += (mx - rx) * 0.18;
                ry += (my - ry) * 0.18;
                dot.style.transform = `translate3d(${mx}px, ${my}px, 0)`;
                ring.style.transform = `translate3d(${rx.toFixed(1)}px, ${ry.toFixed(1)}px, 0)`;
                raf = (Math.abs(mx - rx) > 0.1 || Math.abs(my - ry) > 0.1) ? requestAnimationFrame(loop) : null;
            };
            window.addEventListener('mousemove', (e) => {
                mx = e.clientX; my = e.clientY;
                cursor.classList.remove('is-hidden');
                if (!raf) raf = requestAnimationFrame(loop);
            }, { passive: true });
            doc.addEventListener('mouseleave', () => cursor.classList.add('is-hidden'));
            doc.addEventListener('mouseover', (e) => {
                const labelled = e.target.closest('[data-cursor]');
                const interactive = e.target.closest('a, button, summary, label, select, input, textarea, [role="tab"]');
                cursor.classList.toggle('is-label', !!labelled);
                cursor.classList.toggle('is-link', !labelled && !!interactive);
                if (label) label.textContent = labelled ? labelled.dataset.cursor : '';
            });
        }

        $$('[data-magnetic]').forEach((el) => {
            el.addEventListener('mousemove', (e) => {
                const r = el.getBoundingClientRect();
                const x = e.clientX - (r.left + r.width / 2);
                const y = e.clientY - (r.top + r.height / 2);
                el.style.transform = `translate(${(x * 0.16).toFixed(1)}px, ${(y * 0.26).toFixed(1)}px)`;
            });
            el.addEventListener('mouseleave', () => { el.style.transform = ''; });
        });
    }

    /* ---------------------------------------------------------------
       Init
       --------------------------------------------------------------- */
    setupHScroll();
    onFrame();
    window.addEventListener('load', () => {
        vh = window.innerHeight;
        vw = window.innerWidth;
        setupHScroll();
        positionIndicators();
        requestFrame();
    });
})();
