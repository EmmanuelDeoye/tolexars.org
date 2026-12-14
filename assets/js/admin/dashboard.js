// Tolexars admin — dashboard: every important number, what needs attention, and who did what.
// Each block appears only for people who may open that section.
(function () {
    'use strict';
    const A = window.TLXA;
    const { esc, $, $$, charts: C } = A;
    const DAY = 86400000;
    let range = '30';

    const startOfDay = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
    const short = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

    // time buckets for the chosen period, oldest first
    function buckets() {
        const today = startOfDay(Date.now());
        if (range === '365') {
            const now = new Date();
            return Array.from({ length: 12 }, (_, i) => {
                const from = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1).getTime();
                const to = new Date(now.getFullYear(), now.getMonth() - 10 + i, 1).getTime();
                return { from, to, label: new Date(from).toLocaleDateString('en-GB', { month: 'short' }) };
            });
        }
        const step = range === '90' ? 7 : 1;
        const count = range === '90' ? 13 : 30;
        return Array.from({ length: count }, (_, i) => {
            const to = today + DAY - (count - 1 - i) * step * DAY;
            const from = to - step * DAY;
            return { from, to, label: short(from) };
        });
    }
    const within = (list, b) => list.filter(a => A.ts(a.timestamp) >= b.from && A.ts(a.timestamp) < b.to).length;

    function delta(current, previous) {
        if (!current && !previous) return '<span class="delta">no change</span>';
        if (!previous) return '<span class="delta good"><i class="fa-solid fa-arrow-up"></i> new</span>';
        const pct = Math.round(((current - previous) / previous) * 100);
        return `<span class="delta ${pct > 0 ? 'good' : pct < 0 ? 'bad' : ''}"><i class="fa-solid ${pct > 0 ? 'fa-arrow-up' : pct < 0 ? 'fa-arrow-down' : 'fa-minus'}"></i> ${pct > 0 ? '+' : ''}${pct}%</span>`;
    }

    const kpi = ({ href, icon, tone, value, label, sub, extra = '', foot = '' }) => `<a class="kpi card ${tone}" href="${href}">
        <span class="kpi-top"><span class="kpi-ico"><i class="${icon}"></i></span>${extra}</span>
        <strong class="kpi-num" data-count="${value}">0</strong>
        <span class="kpi-label">${esc(label)}<small>${esc(sub)}</small></span>${foot}</a>`;
    const mini = ({ href, icon, value, label }) => `<a class="mini card" href="${href}"><span class="mini-ico"><i class="${icon}"></i></span><span><strong data-count="${value}">0</strong><small>${esc(label)}</small></span></a>`;
    const card = (title, body, extra = '') => `<section class="card pad"><div class="card-head"><h3>${esc(title)}</h3>${extra}</div>${body}</section>`;
    const grid = (cls, items) => (items.length ? `<div class="grid ${items.length === 1 ? '' : cls}">${items.join('')}</div>` : '');

    function attention(items) {
        if (!items.length) return '<div class="allclear"><i class="fa-solid fa-circle-check"></i><strong>All clear</strong><span class="muted">Nothing is waiting for you.</span></div>';
        return `<ul class="queue">${items.map(i => `<li><a class="queue-item ${i.tone || ''}" href="${i.href}"><span class="queue-ico"><i class="${i.icon}"></i></span><span class="queue-text">${esc(i.text)}</span>${i.n ? `<b>${i.n}</b>` : ''}<i class="fa-solid fa-chevron-right"></i></a></li>`).join('')}</ul>`;
    }

    function postStats() {
        const posts = A.list(A.data.posts);
        const views = A.data.blogViews || {};
        const published = posts.filter(p => p.status === 'published');
        const reads = published.reduce((n, p) => n + (Number(views[p.id]) || 0), 0);
        const top = published.map(p => ({ label: p.title, value: Number(views[p.id]) || 0 })).sort((a, b) => b.value - a.value).slice(0, 5);
        return { posts, published, drafts: posts.filter(p => p.status !== 'published'), reads, top };
    }

    function needs() {
        const items = [];
        const now = Date.now();
        if (A.publicLock === 'open') items.push({ icon: 'fa-solid fa-lock-open', tone: 'danger', text: 'Your database is open to anyone on the internet. Publish the new security rules now.', href: A.isOwner() ? '#/settings' : '#/dashboard' });
        if (Object.keys(A.errors).length) items.push({ icon: 'fa-solid fa-triangle-exclamation', tone: 'danger', text: 'Some information could not be loaded. Check the security rules are published.', href: '#/dashboard' });
        if (A.can('volunteers')) {
            const pending = A.list(A.data.applications).filter(a => a.status !== 'approved');
            const old = pending.filter(a => A.ts(a.timestamp) && A.ts(a.timestamp) < now - 7 * DAY).length;
            if (pending.length) items.push({ icon: 'fa-solid fa-user-clock', tone: 'warn', text: 'Volunteer applications waiting for a decision', n: pending.length, href: '#/volunteers/pending' });
            if (old) items.push({ icon: 'fa-solid fa-hourglass-end', tone: 'warn', text: 'Applications waiting more than a week', n: old, href: '#/volunteers/pending' });
        }
        if (A.can('leadership') && A.loaded.leadership && !A.list(A.data.leadership).length) items.push({ icon: 'fa-solid fa-people-group', text: 'Move the leadership team into the database', href: '#/leadership' });
        if (A.isOwner() && A.loaded.signature && typeof A.data.signature !== 'string') items.push({ icon: 'fa-solid fa-signature', text: 'Upload the founder’s signature for certificates and letters', href: '#/settings' });
        if (A.can('blog')) {
            const drafts = postStats().drafts.length;
            if (drafts) items.push({ icon: 'fa-solid fa-pen-nib', text: `Blog ${drafts === 1 ? 'draft' : 'drafts'} waiting to be finished`, n: drafts, href: '#/blog' });
        }
        if (A.can('social')) {
            const missing = A.list(A.data.social).filter(s => !s.hasSecret).length;
            if (missing) items.push({ icon: 'fa-solid fa-key', text: 'Social accounts with no password saved', n: missing, href: '#/social' });
        }
        if ((A.can('blog') || A.can('documents')) && A.loaded.aiDeepseek && !(A.data.aiDeepseek || {}).api_key) {
            items.push({ icon: 'fa-solid fa-wand-magic-sparkles', text: A.isOwner() ? 'Add your AI key to switch on the AI writer' : 'AI writer is off: ask the owner to add the key', href: A.isOwner() ? '#/settings' : '#/dashboard', tone: 'warn' });
        }
        return items;
    }

    function html() {
        const parts = [];
        const minis = [];
        const apps = A.can('volunteers') ? A.list(A.data.applications) : [];
        const series = buckets();
        const pros = apps.filter(a => a.type === 'professional_volunteer');

        if (A.can('volunteers')) {
            const pending = apps.filter(a => a.status !== 'approved');
            const approved = apps.filter(a => a.status === 'approved');
            const days = Number(range), now = Date.now();
            const current = apps.filter(a => A.ts(a.timestamp) > now - days * DAY);
            const previous = apps.filter(a => A.ts(a.timestamp) > now - 2 * days * DAY && A.ts(a.timestamp) <= now - days * DAY);
            const sparkFor = (list, cls) => C.spark(series.map(b => within(list, b)), cls);
            parts.push(`<div class="kpi-row">
                ${kpi({ href: '#/volunteers/pending', icon: 'fa-solid fa-user-clock', tone: 's4', value: pending.length, label: 'Pending applications', sub: 'Waiting for a decision', foot: sparkFor(pending, 's4') })}
                ${kpi({ href: '#/volunteers/approved', icon: 'fa-solid fa-user-check', tone: 's2', value: approved.length, label: 'Approved volunteers', sub: `${apps.length} applications in total`, foot: sparkFor(approved, 's2') })}
                ${kpi({ href: '#/volunteers/all', icon: 'fa-solid fa-user-plus', tone: 's1', value: current.length, label: 'New applications', sub: `Last ${range === '365' ? '12 months' : `${range} days`}`, extra: delta(current.length, previous.length), foot: sparkFor(apps, 's1') })}
                ${kpi({ href: '#/volunteers/all', icon: 'fa-solid fa-user-doctor', tone: 's3', value: pros.length, label: 'Professionals', sub: 'Therapists and clinicians who applied', foot: sparkFor(pros, 's3') })}
            </div>`);
        }

        if (A.can('documents')) {
            minis.push(mini({ href: '#/documents/certificates', icon: 'fa-solid fa-award', value: A.list(A.data.certificates).length, label: 'Certificates issued' }));
            minis.push(mini({ href: '#/documents/letters', icon: 'fa-solid fa-envelope-open-text', value: A.list(A.data.letters).length, label: 'Letters written' }));
        }
        if (A.can('blog')) {
            const p = postStats();
            minis.push(mini({ href: '#/blog', icon: 'fa-solid fa-newspaper', value: p.published.length, label: 'Published posts' }));
            minis.push(mini({ href: '#/blog', icon: 'fa-solid fa-eye', value: p.reads, label: 'Blog reads' }));
        }
        if (A.can('leadership')) minis.push(mini({ href: '#/leadership', icon: 'fa-solid fa-people-group', value: A.list(A.data.leadership).length, label: 'Leaders on the website' }));
        if (A.can('social')) minis.push(mini({ href: '#/social', icon: 'fa-solid fa-share-nodes', value: A.list(A.data.social).length, label: 'Social accounts' }));
        if (A.isOwner()) minis.push(mini({ href: '#/access', icon: 'fa-solid fa-user-shield', value: A.list(A.data.admins).length + 1, label: 'People with access' }));
        if (minis.length) parts.push(`<div class="mini-row">${minis.join('')}</div>`);

        if (A.can('volunteers')) {
            parts.push(`<div class="grid g-2-1">
                ${card('Applications over time', C.area({ labels: series.map(b => b.label), series: [
                    { name: 'General', cls: 's1', values: series.map(b => within(apps.filter(a => a.type !== 'professional_volunteer'), b)) },
                    { name: 'Professional', cls: 's3', values: series.map(b => within(pros, b)) }
                ] }), '<span class="legend-inline"><span><i class="s1"></i>General</span><span><i class="s3"></i>Professional</span></span>')}
                ${card('Needs attention', attention(needs()))}
            </div>`);
            const labelled = (field, limit) => C.tally(apps, a => (a[field] ? A.pretty(a[field]) : null), limit);
            const contact = C.tally(apps, a => (a.contactMethod ? A.pretty(a.contactMethod) : null), 4).map((x, i) => ({ ...x, cls: `s${i + 1}` }));
            parts.push(`<div class="grid g-3">
                ${card('Who is applying', C.donut([{ label: 'General volunteers', value: apps.length - pros.length, cls: 's1' }, { label: 'Professionals', value: pros.length, cls: 's3' }], 'applications'))}
                ${card('How people want to help', C.bars(C.tally(apps, a => [].concat(a.helpOptions || []).map(A.pretty), 7), 's1'))}
                ${card('Where they are', C.bars(C.tally(apps, a => a.location, 7), 's2'))}
            </div>`);
            parts.push(`<div class="grid g-3">
                ${card('Professions', C.bars(labelled('profession'), 's3', 'No professional applications yet.'))}
                ${card('Availability', `<h4>Days</h4>${C.bars(labelled('daysAvailable'), 's1')}<h4>Time of day</h4>${C.bars(labelled('timeAvailable'), 's4')}<h4>How often</h4>${C.bars(labelled('frequency'), 's2')}`)}
                ${card('Preferred contact', C.donut(contact, 'people'))}
            </div>`);
        }

        const lists = [];
        if (A.can('volunteers')) {
            const latest = apps.slice().sort((a, b) => A.ts(b.timestamp) - A.ts(a.timestamp)).slice(0, 5);
            lists.push(card('Latest applications', latest.length ? `<ul class="rows">${latest.map(a => `<li><a href="#/volunteers/${a.status === 'approved' ? 'approved' : 'pending'}"><span class="avatar">${esc(A.initials(a.fullName))}</span><span class="grow"><strong>${esc(a.fullName)}</strong><small>${esc(A.pretty(a.type))} · ${esc(a.location || 'No location')}</small></span><span class="badge ${a.status === 'approved' ? 'good' : 'warn'}">${a.status === 'approved' ? 'Approved' : 'Pending'}</span><time>${esc(A.ago(a.timestamp))}</time></a></li>`).join('')}</ul>` : '<p class="muted none">No applications yet.</p>'));
        } else {
            lists.push(card('Needs attention', attention(needs())));
        }
        if (A.can('logs')) {
            const logs = A.list(A.data.logs).sort((a, b) => b.at - a.at).slice(0, 8);
            lists.push(card('Recent admin activity', logs.length ? `<ul class="rows">${logs.map(l => `<li><span class="row-line"><span class="avatar">${esc(A.initials(l.name || l.email))}</span><span class="grow"><strong>${esc(l.name || l.email)}</strong><small>${esc(l.summary)}</small></span><time title="${esc(A.dateTime(l.at))}">${esc(A.ago(l.at))}</time></span></li>`).join('')}</ul>` : '<p class="muted none">No activity recorded yet.</p>', '<a class="link" href="#/logs">All activity</a>'));
        }
        if (A.can('blog') && !A.can('volunteers')) {
            const recent = postStats().posts.slice().sort((a, b) => A.ts(b.updatedAt) - A.ts(a.updatedAt)).slice(0, 6);
            lists.push(card('Recently edited posts', recent.length ? `<ul class="rows">${recent.map(p => `<li><a href="#/blog/${esc(p.id)}"><span class="grow"><strong>${esc(p.title)}</strong><small>${esc(p.category || 'No category')} · ${esc(A.ago(p.updatedAt))}</small></span><span class="badge ${p.status === 'published' ? 'good' : 'warn'}">${p.status === 'published' ? 'Published' : 'Draft'}</span></a></li>`).join('')}</ul>` : '<p class="muted none">No posts yet. Start one from the Blog page.</p>', '<a class="link" href="#/blog/new">New post</a>'));
        }
        parts.push(grid('g-2', lists));
        if (A.can('blog')) parts.push(card('Most read posts', C.bars(postStats().top, 's1', 'No published posts yet.'), '<a class="link" href="#/blog">Open the blog</a>'));
        return parts.join('');
    }

    A.register({
        id: 'dashboard', label: 'Dashboard', group: 'Overview', icon: 'fa-solid fa-gauge-high',
        mount(main) {
            const h = new Date().getHours();
            const word = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
            const name = String(A.user.displayName || A.user.email.split('@')[0]).split(' ')[0];
            main.innerHTML = `<div class="hero-band page-head"><div><h2>${esc(word)}, <em>${esc(name)}</em></h2><p>${esc(new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))} · Finding independence in every action.</p></div>
                ${A.can('volunteers') ? `<div class="seg" role="group" aria-label="Period">${[['30', '30 days'], ['90', '90 days'], ['365', '12 months']].map(([v, t]) => `<button type="button" data-range="${v}" aria-pressed="${range === v}">${t}</button>`).join('')}</div>` : ''}</div>
                <div class="dash" data-dash>${A.loading}</div>`;
            const box = $('[data-dash]', main);
            let first = true;
            const WATCH = { volunteers: ['applications'], documents: ['certificates', 'letters'], blog: ['posts'], social: ['social'], logs: ['logs'] };
            const ready = () => A.loaded.leadership && Object.entries(WATCH).every(([section, keys]) => !A.can(section) || keys.every(k => A.loaded[k]));
            const paint = () => {
                if (!ready()) return;
                box.innerHTML = html() || A.empty('fa-solid fa-lock', 'No sections are open to you yet. Ask the owner to tick some for you.');
                if (first) C.countUp(box);
                else $$('[data-count]', box).forEach(el => { el.textContent = C.fmt(el.dataset.count); });
                box.classList.toggle('settled', !first);
                first = false;
                C.wire(box);
            };
            main.addEventListener('click', e => {
                const b = e.target.closest('[data-range]');
                if (!b) return;
                range = b.dataset.range;
                $$('[data-range]', main).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
                paint();
            });
            paint();
            return { update: paint };
        }
    });
})();
