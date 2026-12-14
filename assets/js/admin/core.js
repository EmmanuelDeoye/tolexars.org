// Tolexars admin — core: helpers, Google sign-in, access levels, activity logging, live data, navigation.
// The real protection is in the database rules (tolexars/firebase). This file only decides what to show.
(function () {
    'use strict';

    const OWNER_EMAIL = 'tolexars@gmail.com';
    const $ = (s, c = document) => c.querySelector(s);
    const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
    const esc = window.TLXMarkdown.esc;
    const A = window.TLXA = { OWNER_EMAIL, $, $$, esc, data: {}, loaded: {}, errors: {}, sections: [] };

    /* ================================================================== */
    /* Formatting                                                          */
    /* ================================================================== */
    A.ts = v => (typeof v === 'number' ? v : Date.parse(v) || 0);
    A.date = v => (A.ts(v) ? new Date(A.ts(v)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
    A.dateTime = v => (A.ts(v) ? new Date(A.ts(v)).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
    A.ago = v => {
        const t = A.ts(v);
        if (!t) return '—';
        const s = Math.max(0, (Date.now() - t) / 1000);
        if (s < 60) return 'just now';
        if (s < 3600) return `${Math.floor(s / 60)} min ago`;
        if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
        if (s < 604800) return `${Math.floor(s / 86400)} d ago`;
        return A.date(t);
    };
    A.list = obj => Object.entries(obj || {}).filter(([, v]) => v && typeof v === 'object').map(([id, v]) => ({ ...v, id }));
    A.initials = name => {
        const parts = String(name || '').replace(/\b(mr|mrs|ms|miss|dr|prof|pastor|rev)\.?\s+/gi, '').trim().split(/\s+/).filter(w => /^\p{L}/u.test(w));
        if (!parts.length) return '?';
        return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
    };
    const LABELS = {
        supporting: 'Supporting people with special needs', assisting: 'Assisting in sessions or classes', community: 'Community outreach',
        office: 'Office and admin support', media: 'Media and content', socialMedia: 'Social media support', fundraising: 'Fundraising and events', notSure: 'Open to learning',
        pro_bono_sessions: 'Pro bono therapy sessions', assessments: 'Assessments and screenings', training_mentoring: 'Training and mentoring interns',
        admin_support: 'Admin and clinical documentation', community_outreach: 'Professional community outreach', other_skill: 'Other skill',
        occupational_therapist: 'Occupational Therapist', speech_therapist: 'Speech Therapist', physiotherapist: 'Physiotherapist', psychologist: 'Psychologist',
        student_in_training: 'Student in training', licensed_professional: 'Licensed professional',
        phoneCall: 'Phone call', whatsapp: 'WhatsApp', email: 'Email',
        volunteer: 'General volunteer', professional_volunteer: 'Professional volunteer'
    };
    A.pretty = v => {
        const s = String(v == null ? '' : v).trim();
        if (!s) return '—';
        if (LABELS[s]) return LABELS[s];
        const t = s.replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2');
        return t.charAt(0).toUpperCase() + t.slice(1);
    };
    A.safeUrl = u => {
        const s = String(u || '').trim();
        return /^https?:\/\/[^\s"'<>]+$/i.test(s) ? s : '';
    };
    // Nigerian numbers are typed many ways; WhatsApp needs 234XXXXXXXXXX with digits only
    A.waNumber = phone => {
        let d = String(phone || '').replace(/\D/g, '');
        if (d.startsWith('00')) d = d.slice(2);
        if (d.startsWith('2340')) d = '234' + d.slice(4);
        else if (d.startsWith('0')) d = '234' + d.slice(1);
        else if (d.length === 10) d = '234' + d;
        return d.length >= 8 ? d : '';
    };

    /* ================================================================== */
    /* UI helpers                                                          */
    /* ================================================================== */
    A.toast = (message, type = 'info', ms = 4200) => {
        const host = $$('dialog[open]').pop() || document.body;
        let box = $(':scope > .toasts', host);
        if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('aria-live', 'polite'); host.appendChild(box); }
        const t = document.createElement('div');
        t.className = `toast ${type}`;
        const icon = type === 'success' ? 'fa-circle-check' : type === 'error' ? 'fa-triangle-exclamation' : 'fa-circle-info';
        t.innerHTML = `<i class="fa-solid ${icon}"></i><span>${esc(message)}</span>`;
        box.appendChild(t);
        setTimeout(() => t.remove(), type === 'error' ? Math.max(ms, 7000) : ms);
    };
    A.ok = m => A.toast(m, 'success');
    A.errorMessage = err => {
        const code = String((err && (err.code || err.message)) || '');
        if (/permission[_ -]denied/i.test(code)) return 'The database refused this change. Your access may have changed. Reload and try again.';
        if (/network|unavailable|disconnected/i.test(code)) return 'No connection. Check your internet and try again.';
        return (err && err.message) || 'Something went wrong. Please try again.';
    };
    A.fail = err => { console.error(err); A.toast(A.errorMessage(err), 'error'); };

    A.modal = ({ title, body = '', wide = false, onClose }) => {
        const dlg = document.createElement('dialog');
        dlg.className = `modal${wide ? ' wide' : ''}`;
        dlg.innerHTML = `<div class="modal-box"><header class="modal-head"><h2>${esc(title)}</h2><button type="button" class="icon-btn" data-close aria-label="Close"><i class="fa-solid fa-xmark"></i></button></header><div class="modal-body">${body}</div></div>`;
        document.body.appendChild(dlg);
        const close = () => { if (dlg.open) dlg.close(); };
        dlg.addEventListener('close', () => { dlg.remove(); if (onClose) onClose(); });
        dlg.addEventListener('mousedown', e => { if (e.target === dlg) dlg.dataset.downOutside = '1'; else delete dlg.dataset.downOutside; });
        dlg.addEventListener('click', e => { if ((e.target === dlg && dlg.dataset.downOutside) || e.target.closest('[data-close]')) close(); });
        dlg.showModal();
        return { el: dlg, body: $('.modal-body', dlg), close };
    };
    A.confirm = (message, { ok = 'Yes, continue', danger = false, title = 'Please confirm' } = {}) => new Promise(resolve => {
        let answer = false;
        const m = A.modal({ title, body: `<p>${esc(message)}</p><div class="actions end"><button type="button" class="btn" data-close>Cancel</button><button type="button" class="btn ${danger ? 'danger' : 'primary'}" data-yes>${esc(ok)}</button></div>`, onClose: () => resolve(answer) });
        $('[data-yes]', m.el).addEventListener('click', () => { answer = true; m.close(); });
    });
    A.busy = (btn, on, label = 'Working…') => {
        if (!btn) return;
        if (on) { btn.dataset.html = btn.innerHTML; btn.disabled = true; btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> ${esc(label)}`; }
        else { btn.disabled = false; if (btn.dataset.html) btn.innerHTML = btn.dataset.html; }
    };
    A.copy = async text => {
        try { await navigator.clipboard.writeText(text); return true; } catch (e) { return false; }
    };
    A.csv = (filename, header, rows) => {
        // a cell that starts like a formula would be run by Excel, so it is turned into plain text
        const cell = v => {
            let s = String(v == null ? '' : v);
            if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
            return `"${s.replace(/"/g, '""')}"`;
        };
        const blob = new Blob(['﻿' + [header, ...rows].map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    };
    A.empty = (icon, text, extra = '') => `<div class="empty"><i class="${icon}"></i><p>${esc(text)}</p>${extra}</div>`;
    A.loading = '<div class="empty"><i class="fa-solid fa-spinner fa-spin"></i><p>Loading…</p></div>';

    /* ================================================================== */
    /* Firebase, roles, activity log                                       */
    /* ================================================================== */
    const auth = firebase.auth();
    const db = firebase.database();
    A.db = db;
    A.TS = firebase.database.ServerValue.TIMESTAMP;
    A.newId = path => db.ref(path).push().key;
    A.emailKey = email => String(email || '').trim().toLowerCase().replace(/\./g, ',');
    A.user = null;
    A.role = null; // 'owner' | 'admin' | 'media'
    A.access = {}; // the sections the owner ticked for this person
    A.SECTIONS = [
        ['volunteers', 'Volunteers', 'See, approve and remove volunteer applications'],
        ['leadership', 'Leadership', 'Edit the leadership team on the website'],
        ['blog', 'Blog', 'Write and publish blog posts'],
        ['social', 'Social logins', 'See and use social media passwords'],
        ['documents', 'Certificates & letters', 'Issue certificates and letters with the founder’s signature'],
        ['logs', 'Activity logs', 'See who did what']
    ];
    A.PRESETS = {
        admin: { volunteers: true, leadership: true, blog: true, social: true, documents: true, logs: true },
        media: { volunteers: false, leadership: false, blog: true, social: true, documents: false, logs: false }
    };
    A.isOwner = () => A.role === 'owner';
    A.can = section => A.role === 'owner' || A.access[section] === true;
    // may open the section and also delete in it
    A.manages = section => A.role === 'owner' || (A.role === 'admin' && A.can(section));
    A.roleName = r => ({ owner: 'Owner', admin: 'Admin', media: 'Media manager' })[r] || r;

    // Every change goes through here: the change and its log entry are saved together, or not at all.
    A.commit = async (action, summary, target, updates = {}) => {
        const id = A.newId('activityLogs');
        const u = A.user;
        const all = {
            ...updates,
            [`activityLogs/${id}`]: { uid: u.uid, email: u.email, name: String(u.displayName || u.email).slice(0, 200), role: A.role, action, summary: String(summary).slice(0, 600) || action, target: String(target).slice(0, 200), at: A.TS },
            [`logPointer/${u.uid}`]: id
        };
        await db.ref().update(all);
        return id;
    };

    /* ---------- live data ---------- */
    // need: the sections that open this information (any one of them is enough)
    const SOURCES = [
        { key: 'leadership', path: 'leadership' },
        { key: 'posts', path: 'posts', need: ['blog'] },
        { key: 'blogViews', path: 'blogViews', need: ['blog'] },
        { key: 'social', path: 'social', need: ['social'] },
        { key: 'applications', path: 'applications', need: ['volunteers'] },
        { key: 'certificates', path: 'certificates', need: ['documents'] },
        { key: 'letters', path: 'letters', need: ['documents'] },
        { key: 'signature', path: 'brand/signature', need: ['documents'] },
        { key: 'letterhead', path: 'brand/details', need: ['documents'] },
        { key: 'aiDeepseek', path: 'tokens/deepseek', need: ['blog', 'documents'] },
        { key: 'aiOpenai', path: 'tokens/openai', need: ['blog', 'documents'] },
        { key: 'logs', path: 'activityLogs', need: ['logs'], query: ref => ref.orderByChild('at').limitToLast(A.logLimit) },
        { key: 'seen', path: 'adminSeen', need: ['logs'] },
        { key: 'admins', path: 'admins', ownerOnly: true }
    ];
    const opened = item => (item.ownerOnly ? A.isOwner() : !item.need || item.need.some(A.can));
    A.logLimit = 500;
    let offs = [];
    function listen(src) {
        const ref = src.query ? src.query(db.ref(src.path)) : db.ref(src.path);
        const onValue = snap => { const v = snap.val(); A.data[src.key] = v === null ? {} : v; A.loaded[src.key] = true; delete A.errors[src.key]; changed(src.key); };
        const onError = err => { console.warn(src.path, err); A.data[src.key] = {}; A.loaded[src.key] = true; A.errors[src.key] = err; changed(src.key); };
        ref.on('value', onValue, onError);
        const off = () => ref.off('value', onValue);
        off.key = src.key;
        offs.push(off);
    }
    const subscribe = () => SOURCES.filter(opened).forEach(listen);
    const unsubscribe = () => { offs.forEach(off => off()); offs = []; A.data = {}; A.loaded = {}; A.errors = {}; };
    A.moreLogs = () => {
        A.logLimit += 500;
        offs.filter(o => o.key === 'logs').forEach(o => o());
        offs = offs.filter(o => o.key !== 'logs');
        listen(SOURCES.find(s => s.key === 'logs'));
    };

    // Is the database closed to the public? (It is once the security rules are published.)
    A.publicLock = 'unknown';
    async function checkLock() {
        const url = window.TLX_EMULATOR
            ? 'http://127.0.0.1:9000/applications.json?ns=tolexars-foundation-default-rtdb&shallow=true'
            : `${window.TLX_CONFIG.databaseURL}/applications.json?shallow=true`;
        try {
            const res = await fetch(url, { cache: 'no-store' });
            A.publicLock = res.status === 401 || res.status === 403 ? 'locked' : res.ok ? 'open' : 'unknown';
        } catch (e) { A.publicLock = 'unknown'; }
        changed('lock');
    }

    /* ================================================================== */
    /* Sections and navigation                                             */
    /* ================================================================== */
    A.register = def => A.sections.push(def);
    // the menu follows the order the owner knows, whatever order the files loaded in
    const ORDER = ['dashboard', 'volunteers', 'leadership', 'documents', 'blog', 'social', 'access', 'logs', 'settings'];
    const allowed = () => A.sections.filter(opened).sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
    let view = null, viewHash = '', waiting = null;

    // Several listeners can answer at once: collect what changed and redraw once
    // (a timer, not animation frames, so a tab in the background still stays current).
    function changed(key) {
        if (!A.role) return;
        if (waiting) { waiting.add(key); return; }
        waiting = new Set([key]);
        setTimeout(() => {
            const keys = waiting;
            waiting = null;
            if (!A.role) return;
            paintBadges();
            if (view && view.update) { try { view.update(keys); } catch (err) { console.error(err); } }
        }, 40);
    }

    function paintNav() {
        let group = '';
        $('#nav').innerHTML = allowed().map(s => {
            const head = s.group !== group ? `<span class="nav-group">${esc(s.group)}</span>` : '';
            group = s.group;
            return `${head}<a href="#/${s.id}" data-nav="${s.id}"><i class="${s.icon}"></i><span>${esc(s.label)}</span><b class="count" data-badge="${s.id}" hidden></b></a>`;
        }).join('');
    }
    function paintBadges() {
        allowed().forEach(s => {
            const el = $(`[data-badge="${s.id}"]`);
            if (!el) return;
            const n = s.badge ? s.badge() : 0;
            el.hidden = !n;
            el.textContent = n || '';
        });
    }
    const parseHash = () => {
        const [, id = '', param = ''] = location.hash.split('/');
        return { id, param: decodeURIComponent(param) };
    };
    A.go = hash => { if (location.hash === hash) route(); else location.hash = hash; };
    // change the address without redrawing (a new post gets its own address after the first save)
    A.replaceHash = hash => { history.replaceState(null, '', hash); viewHash = hash; };

    async function route() {
        if (!A.role) return;
        if (view && view.canLeave && location.hash !== viewHash) {
            const ok = await view.canLeave();
            if (!ok) { history.replaceState(null, '', viewHash); return; }
        }
        const { id, param } = parseHash();
        const def = allowed().find(s => s.id === id) || allowed()[0];
        if (view && view.destroy) view.destroy();
        $$('dialog[open]').forEach(d => d.close());
        const old = $('#main');
        const main = old.cloneNode(false); // a fresh element, so old listeners go away
        old.replaceWith(main);
        viewHash = location.hash;
        $('#page-title').textContent = def.title || def.label;
        document.title = `${def.title || def.label} | Tolexars Admin`;
        $$('[data-nav]').forEach(a => a.setAttribute('aria-current', a.dataset.nav === def.id ? 'page' : 'false'));
        document.body.classList.remove('nav-open');
        view = def.mount(main, param) || {};
        // like the website's headings: the last word in italic
        const heading = $('.page-head h2', main);
        if (heading && !heading.querySelector('em')) {
            const words = heading.textContent.trim().split(' ');
            if (words.length > 1) { const last = words.pop(); heading.innerHTML = `${esc(words.join(' '))} <em>${esc(last)}</em>`; }
        }
        paintBadges();
        window.scrollTo(0, 0);
    }

    /* ================================================================== */
    /* Sign-in gate                                                        */
    /* ================================================================== */
    const gate = () => $('#gate');
    function showGate(html) {
        $('#app').hidden = true;
        gate().hidden = false;
        gate().innerHTML = `<div class="gate-card"><img src="assets/img/web/logo.png" alt="Tolexars Foundation" width="76" height="76">${html}<a class="gate-back" href="index.html"><i class="fa-solid fa-arrow-left"></i> Back to the website</a></div>`;
    }
    const signInError = err => {
        const code = err && err.code;
        if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return '';
        if (code === 'auth/popup-blocked') return 'Your browser blocked the Google window. Allow pop-ups for this site, then try again.';
        if (code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found') return 'Google sign-in is not switched on yet. In the Firebase console open Authentication, then Sign-in method, and enable Google.';
        if (code === 'auth/unauthorized-domain') return `This web address is not allowed yet. In the Firebase console open Authentication, then Settings, then Authorised domains, and add ${location.hostname}.`;
        if (code === 'auth/network-request-failed') return 'No connection. Check your internet and try again.';
        return (err && err.message) || 'Sign-in failed. Please try again.';
    };
    function showSignIn(note = '') {
        showGate(`<h1>Tolexars Admin</h1><p class="muted">Sign in with an approved Google account.</p>
            <button type="button" class="btn google" data-google><svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.9 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.9c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 7.1-10.3 7.1-17.7z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.5-.8-3.1-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C1 16.5 0 20.1 0 24s1 7.5 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.1 1.4-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-10l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg> Continue with Google</button>
            <p class="error" data-error ${note ? '' : 'hidden'}>${esc(note)}</p>`);
        $('[data-google]').addEventListener('click', async e => {
            const btn = e.currentTarget, msg = $('[data-error]');
            msg.hidden = true;
            A.busy(btn, true, 'Waiting for Google…');
            try {
                const provider = new firebase.auth.GoogleAuthProvider();
                provider.setCustomParameters({ prompt: 'select_account' });
                await auth.signInWithPopup(provider);
            } catch (err) {
                A.busy(btn, false);
                const text = signInError(err);
                if (text) { msg.textContent = text; msg.hidden = false; }
            }
        });
    }
    function showNoAccess(email, why) {
        showGate(`<h1>No access</h1><p class="muted">${why || `<strong>${esc(email)}</strong> has not been given access. Ask the owner (${esc(OWNER_EMAIL)}) to add this Google account under Team access.`}</p>
            <button type="button" class="btn primary" data-out>Use another account</button>`);
        $('[data-out]').addEventListener('click', () => auth.signOut());
    }

    let mineRef = null, mineCb = null;
    const dropMine = () => { if (mineRef) mineRef.off('value', mineCb); mineRef = null; };
    const accessKey = access => A.SECTIONS.map(([k]) => (access && access[k] ? '1' : '0')).join('');

    function leaveApp() {
        unsubscribe();
        A.role = null;
        A.access = {};
        if (view && view.destroy) view.destroy();
        view = null;
        $$('dialog[open]').forEach(d => d.close());
    }

    function enter(role, access) {
        if (A.role) {
            // the owner changed this person's level or sections: start again with the new ones
            if (A.role !== role || accessKey(A.access) !== accessKey(access)) { view = null; location.reload(); }
            return;
        }
        A.role = role;
        A.access = access || {};
        const u = A.user;
        gate().hidden = true;
        $('#app').hidden = false;
        $('#me').innerHTML = `${u.photoURL ? `<img src="${esc(u.photoURL)}" alt="" referrerpolicy="no-referrer">` : `<span class="avatar">${esc(A.initials(u.displayName || u.email))}</span>`}
            <span><strong>${esc(u.displayName || u.email)}</strong><small>${esc(A.roleName(role))}</small></span>`;
        $('#me').title = u.email;
        paintNav();
        subscribe();
        route();
        checkLock();
        db.ref(`adminSeen/${A.emailKey(u.email)}`).set({ email: u.email, name: String(u.displayName || u.email).slice(0, 200), photo: String(u.photoURL || '').slice(0, 800), at: A.TS }).catch(err => console.warn('last seen', err));
        const flag = `tlx-signed-${u.uid}`;
        let logged = false;
        try { logged = sessionStorage.getItem(flag) === '1'; } catch (e) { /* storage blocked */ }
        if (!logged) {
            A.commit('sign_in', 'Signed in to the admin page', 'session').then(() => { try { sessionStorage.setItem(flag, '1'); } catch (e) { /* ignore */ } }).catch(err => console.warn('sign-in log', err));
        }
    }

    function onUser(user) {
        dropMine();
        if (A.role) leaveApp();
        A.user = user;
        if (!user) { showSignIn(); return; }
        if (!user.emailVerified) { showNoAccess(user.email, 'This account has not verified its email address. Please use Google to sign in.'); return; }
        const email = String(user.email || '').toLowerCase();
        if (email === OWNER_EMAIL) { enter('owner', A.PRESETS.admin); return; }
        showGate('<h1>Checking your access…</h1><p><i class="fa-solid fa-spinner fa-spin"></i></p>');
        mineRef = db.ref(`admins/${A.emailKey(email)}`);
        mineCb = mineRef.on('value', snap => {
            const mine = snap.val() || {};
            if (mine.role === 'admin' || mine.role === 'media') { enter(mine.role, mine.access || {}); return; }
            if (A.role) leaveApp();
            showNoAccess(user.email);
        }, () => showNoAccess(user.email));
    }

    /* ================================================================== */
    /* Start                                                               */
    /* ================================================================== */
    document.addEventListener('DOMContentLoaded', () => {
        $('#menu-btn').addEventListener('click', () => document.body.classList.toggle('nav-open'));
        $('#scrim').addEventListener('click', () => document.body.classList.remove('nav-open'));
        $('#signout-btn').addEventListener('click', async () => {
            if (view && view.canLeave && !(await view.canLeave())) return;
            view = null;
            try { await A.commit('sign_out', 'Signed out', 'session'); } catch (e) { console.warn(e); }
            try { sessionStorage.removeItem(`tlx-signed-${A.user.uid}`); } catch (e) { /* ignore */ }
            auth.signOut();
        });
        window.addEventListener('hashchange', route);
        window.addEventListener('beforeunload', e => { if (view && view.dirty && view.dirty()) { e.preventDefault(); e.returnValue = ''; } });
        document.addEventListener('keydown', e => { if (e.key === 'Escape') document.body.classList.remove('nav-open'); });
        showGate('<h1>Tolexars Admin</h1><p><i class="fa-solid fa-spinner fa-spin"></i></p>');
        auth.onAuthStateChanged(onUser);
    });
})();
