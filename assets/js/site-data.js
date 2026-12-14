// Reads public information from the Firebase Realtime Database (leadership, blog, shared documents)
// over its web address, so these pages do not need to load the Firebase SDK. Needs configure.js first.
(function () {
    'use strict';
    const base = () => (window.TLX_EMULATOR ? 'http://127.0.0.1:9000' : window.TLX_CONFIG.databaseURL);
    const url = (path, params) => {
        const q = new URLSearchParams(params || {});
        if (window.TLX_EMULATOR) q.set('ns', `${window.TLX_CONFIG.projectId}-default-rtdb`);
        const text = q.toString();
        return `${base()}/${path}.json${text ? `?${text}` : ''}`;
    };
    async function send(path, options, params) {
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), 12000);
        try {
            const res = await fetch(url(path, params), { ...options, signal: ctl.signal });
            if (!res.ok) throw new Error(`database ${res.status}`);
            return await res.json();
        } finally { clearTimeout(timer); }
    }
    window.TLXData = {
        get: path => send(path, { cache: 'no-store' }),
        put: (path, value) => send(path, { method: 'PUT', body: JSON.stringify(value) })
    };

    /* ---------- leadership team (About and Team pages) ---------- */
    const CACHE = 'tlx-leadership';
    const tidy = data => Object.values(data || {})
        .filter(p => p && typeof p.name === 'string' && typeof p.role === 'string')
        .sort((a, b) => (a.order || 0) - (b.order || 0) || a.name.localeCompare(b.name));

    function card(person) {
        const el = document.createElement('article');
        el.className = 'team-card';
        const info = document.createElement('div');
        info.className = 'team-card__info';
        const role = document.createElement('span');
        role.className = 'team-card__role';
        role.textContent = person.role;
        const name = document.createElement('h3');
        name.textContent = person.name;
        info.append(role, name);
        if (person.bio) {
            const bio = document.createElement('p');
            bio.className = 'team-card__bio';
            bio.textContent = person.bio;
            info.appendChild(bio);
        }
        el.appendChild(info);
        return el;
    }

    function leadership() {
        const grid = document.querySelector('[data-leadership]');
        if (!grid) return;
        let shown = '';
        const show = people => {
            const next = JSON.stringify(people);
            if (!people.length || next === shown) return;
            shown = next;
            grid.replaceChildren(...people.map(card));
        };
        const done = () => grid.classList.remove('is-loading');
        try {
            const saved = JSON.parse(localStorage.getItem(CACHE) || '[]');
            if (Array.isArray(saved) && saved.length) { show(saved); done(); }
        } catch (e) { /* no saved copy */ }
        // if the database is slow or unreachable, the people written into the page are shown
        const fallback = setTimeout(done, 3500);
        window.TLXData.get('leadership').then(data => {
            const people = tidy(data);
            show(people);
            try {
                if (people.length) localStorage.setItem(CACHE, JSON.stringify(people));
                else localStorage.removeItem(CACHE);
            } catch (e) { /* storage blocked */ }
        }).catch(err => console.warn('leadership', err)).finally(() => { clearTimeout(fallback); done(); });
    }
    leadership();
})();
