// Tolexars admin — volunteer applications: review, approve, contact, certificates, export, remove.
(function () {
    'use strict';
    const A = window.TLXA;
    const { esc, $, $$ } = A;
    let query = '';
    let typeFilter = '';

    const firstName = a => String(a.fullName || '').trim().split(/\s+/)[0] || 'there';
    const find = id => { const a = (A.data.applications || {})[id]; return a ? { ...a, id } : null; };

    const messages = {
        approved: a => `🎉 Hello ${firstName(a)}, congratulations! Your volunteer application with Tolexars Foundation has been APPROVED. We're excited to have you on board. Our team will reach out shortly with orientation details. Welcome to the family! 💙`,
        contact: a => `Hello ${firstName(a)}, this is Tolexars Foundation. Regarding your ${a.status === 'approved' ? 'approved volunteer registration' : 'pending application'}, we'd like to connect with you. Please respond at your earliest convenience. Thank you!`
    };
    const subjects = { approved: 'Volunteer Application Approved', contact: 'Regarding your volunteer application' };

    // A message the admin can edit, then send with one tap (a link, so no pop-up blocker can stop it)
    function composer(app, kind, note = '') {
        const wa = A.waNumber(app.phone);
        const preferred = app.contactMethod || 'whatsapp';
        const m = A.modal({
            title: `Message ${app.fullName}`,
            body: `${note ? `<p class="notice good"><i class="fa-solid fa-circle-check"></i> ${esc(note)}</p>` : ''}
                <p class="muted">Prefers: <strong>${esc(A.pretty(preferred))}</strong></p>
                <label class="field"><span>Message (you can change it)</span><textarea rows="9" data-text>${esc(messages[kind](app))}</textarea></label>
                <div class="actions">
                    ${wa ? `<a class="btn ${preferred === 'whatsapp' ? 'primary' : ''}" data-send="WhatsApp" target="_blank" rel="noopener"><i class="fa-brands fa-whatsapp"></i> WhatsApp</a>` : ''}
                    ${app.email ? `<a class="btn ${preferred === 'email' ? 'primary' : ''}" data-send="email"><i class="fa-solid fa-envelope"></i> Email</a>` : ''}
                    ${app.phone ? `<a class="btn ${preferred === 'phoneCall' ? 'primary' : ''}" data-send="phone call" href="tel:${esc(String(app.phone).replace(/[^\d+]/g, ''))}"><i class="fa-solid fa-phone"></i> Call ${esc(app.phone)}</a>` : ''}
                    <button type="button" class="btn" data-copy><i class="fa-solid fa-copy"></i> Copy</button>
                </div>`
        });
        const text = $('[data-text]', m.el);
        const sync = () => {
            const w = $('[data-send="WhatsApp"]', m.el), e = $('[data-send="email"]', m.el);
            if (w) w.href = `https://wa.me/${wa}?text=${encodeURIComponent(text.value)}`;
            if (e) e.href = `mailto:${encodeURIComponent(app.email).replace('%40', '@')}?subject=${encodeURIComponent(subjects[kind])}&body=${encodeURIComponent(text.value)}`;
        };
        text.addEventListener('input', sync);
        sync();
        $$('[data-send]', m.el).forEach(link => link.addEventListener('click', () => {
            A.commit('volunteer_contact', `Opened ${link.dataset.send} to contact ${app.fullName}`, `applications/${app.id}`).catch(A.fail);
        }));
        $('[data-copy]', m.el).addEventListener('click', async () => { if (await A.copy(text.value)) A.ok('Message copied'); else text.select(); });
    }

    async function approve(app, btn) {
        A.busy(btn, true, 'Approving…');
        try {
            await A.commit('volunteer_approve', `Approved the application of ${app.fullName}`, `applications/${app.id}`, {
                [`applications/${app.id}/status`]: 'approved',
                [`applications/${app.id}/approvedAt`]: A.TS,
                [`applications/${app.id}/approvedBy`]: A.user.email
            });
            A.ok(`${app.fullName} is approved`);
            composer({ ...app, status: 'approved' }, 'approved', 'Application approved. Now let them know.');
        } catch (err) { A.fail(err); }
        A.busy(btn, false);
    }

    async function remove(app) {
        if (!await A.confirm(`Permanently remove the application from ${app.fullName}? This cannot be undone.`, { ok: 'Remove', danger: true })) return;
        try {
            await A.commit('volunteer_remove', `Removed the application of ${app.fullName} (${app.phone || 'no phone'})`, `applications/${app.id}`, { [`applications/${app.id}`]: null });
            A.ok('Application removed');
        } catch (err) { A.fail(err); }
    }

    function details(app) {
        const rows = [
            ['Phone', app.phone], ['Email', app.email], ['City / state', app.location], ['Applied as', A.pretty(app.type)],
            app.profession ? ['Profession', A.pretty(app.profession)] : null,
            app.category ? ['Category', A.pretty(app.category)] : null,
            ['Wants to help with', [].concat(app.helpOptions || []).map(A.pretty).join(', ')],
            ['Days', A.pretty(app.daysAvailable)], ['Time', A.pretty(app.timeAvailable)], ['How often', A.pretty(app.frequency)],
            app.occupation ? ['Occupation', app.occupation] : null,
            app.skills ? ['Skills and interests', app.skills] : null,
            ['Why they want to volunteer', app.motivation],
            ['Preferred contact', A.pretty(app.contactMethod)],
            ['Applied on', A.dateTime(app.timestamp)],
            app.approvedAt ? ['Approved', `${A.dateTime(app.approvedAt)} by ${app.approvedBy || 'unknown'}`] : null,
            app.certificate ? ['Certificate', `${app.certificate.number}, issued ${A.date(app.certificate.issuedAt)} by ${app.certificate.by}`] : null
        ].filter(Boolean);
        const history = A.list(A.data.logs).filter(l => l.target === `applications/${app.id}`).sort((a, b) => b.at - a.at);
        const m = A.modal({
            title: app.fullName, wide: true,
            body: `<p><span class="badge ${app.status === 'approved' ? 'good' : 'warn'}">${app.status === 'approved' ? 'Approved' : 'Pending'}</span></p>
                <dl class="kv">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v || '—')}</dd>`).join('')}</dl>
                <h3>What admins did with this application</h3>
                ${history.length ? `<ul class="rows">${history.map(l => `<li><span class="row-line"><span class="grow"><strong>${esc(l.name || l.email)}</strong><small>${esc(l.summary)}</small></span><time>${esc(A.dateTime(l.at))}</time></span></li>`).join('')}</ul>` : '<p class="muted none">Nothing yet.</p>'}
                <div class="actions end">
                    ${app.status !== 'approved' ? '<button type="button" class="btn good" data-do="approve"><i class="fa-solid fa-circle-check"></i> Approve</button>' : certificateButton(app, false)}
                    <button type="button" class="btn" data-do="contact"><i class="fa-solid fa-comment"></i> Contact</button>
                    <button type="button" class="btn danger" data-do="remove"><i class="fa-solid fa-trash"></i> Remove</button>
                </div>`
        });
        m.el.addEventListener('click', e => {
            const b = e.target.closest('[data-do]');
            if (!b) return;
            m.close();
            act(b.dataset.do, app, null);
        });
    }

    function act(what, app, btn) {
        if (!app) return;
        if (what === 'view') details(app);
        if (what === 'approve') approve(app, btn);
        if (what === 'contact') composer(app, 'contact');
        if (what === 'remove') remove(app);
        // certificates are made on the Certificates & letters page, already filled in for this person
        if (what === 'certificate') A.volunteerCertificate(app);
    }
    const certificateButton = (a, small) => (A.can('documents') ? `<button type="button" class="btn ${small ? 'sm ' : ''}primary" data-do="certificate"><i class="fa-solid fa-award"></i> ${a.certificate ? 'Open certificate' : 'Certificate'}</button>` : '');

    const card = a => `<article class="person card" data-id="${esc(a.id)}">
        <button type="button" class="person-head" data-do="view">
            <span class="avatar big">${esc(A.initials(a.fullName))}</span>
            <span class="grow"><strong>${esc(a.fullName)}</strong><small>${esc(A.pretty(a.type))}${a.profession ? ` · ${esc(A.pretty(a.profession))}` : ''}</small></span>
            <span class="badge ${a.status === 'approved' ? 'good' : 'warn'}">${a.status === 'approved' ? 'Approved' : 'Pending'}</span>
        </button>
        <ul class="facts">
            <li><i class="fa-solid fa-phone"></i>${esc(a.phone || '—')}</li>
            <li><i class="fa-solid fa-envelope"></i>${esc(a.email || '—')}</li>
            <li><i class="fa-solid fa-location-dot"></i>${esc(a.location || '—')}</li>
            <li><i class="fa-solid fa-calendar"></i>${esc(A.date(a.timestamp))}</li>
        </ul>
        <div class="chips">${[].concat(a.helpOptions || []).map(h => `<span class="chip">${esc(A.pretty(h))}</span>`).join('') || '<span class="muted">No interests listed</span>'}</div>
        ${a.certificate ? `<p class="small"><i class="fa-solid fa-award"></i> Certificate ${esc(a.certificate.number)}</p>` : ''}
        <div class="actions">
            <button type="button" class="btn sm" data-do="view"><i class="fa-solid fa-eye"></i> Details</button>
            ${a.status !== 'approved' ? '<button type="button" class="btn sm good" data-do="approve"><i class="fa-solid fa-circle-check"></i> Approve</button>' : certificateButton(a, true)}
            <button type="button" class="btn sm" data-do="contact"><i class="fa-solid fa-comment"></i> Contact</button>
            <button type="button" class="btn sm danger-text" data-do="remove" aria-label="Remove application"><i class="fa-solid fa-trash"></i></button>
        </div>
    </article>`;

    function exportCSV(rows) {
        const head = ['Name', 'Status', 'Applied as', 'Phone', 'Email', 'City/State', 'Profession', 'Category', 'Wants to help with', 'Days', 'Time', 'How often', 'Occupation', 'Skills', 'Motivation', 'Preferred contact', 'Applied on', 'Approved by', 'Certificate'];
        const data = rows.map(a => [a.fullName, a.status, A.pretty(a.type), a.phone, a.email || '', a.location, a.profession ? A.pretty(a.profession) : '', a.category ? A.pretty(a.category) : '',
            [].concat(a.helpOptions || []).map(A.pretty).join('; '), a.daysAvailable, a.timeAvailable, a.frequency, a.occupation || '', a.skills || '', a.motivation || '', A.pretty(a.contactMethod), A.dateTime(a.timestamp), a.approvedBy || '', (a.certificate || {}).number || '']);
        A.commit('volunteer_export', `Downloaded ${rows.length} volunteer records as a spreadsheet`, 'export')
            .then(() => A.csv(`tolexars-volunteers-${new Date().toISOString().slice(0, 10)}.csv`, head, data))
            .catch(A.fail);
    }

    A.register({
        id: 'volunteers', label: 'Volunteers', group: 'People', icon: 'fa-solid fa-hand-holding-heart', need: ['volunteers'],
        title: 'Volunteers',
        badge: () => A.list(A.data.applications).filter(a => a.status !== 'approved').length,
        mount(main, param) {
            const tab = ['pending', 'approved', 'all'].includes(param) ? param : 'pending';
            main.innerHTML = `<div class="page-head"><div><h2>Volunteer applications</h2><p class="muted">Everyone who has applied through the website.</p></div>
                    <button type="button" class="btn" data-export><i class="fa-solid fa-file-arrow-down"></i> Download spreadsheet</button></div>
                <div class="toolbar">
                    <div class="seg" role="group" aria-label="Status">${[['pending', 'Pending'], ['approved', 'Approved'], ['all', 'All']].map(([v, t]) => `<a href="#/volunteers/${v}" aria-pressed="${tab === v}">${t} <b data-n="${v}"></b></a>`).join('')}</div>
                    <label class="search"><i class="fa-solid fa-magnifying-glass"></i><input type="search" placeholder="Search name, phone, email or place" value="${esc(query)}" data-search aria-label="Search applications"></label>
                    <select data-type aria-label="Applied as"><option value="">Everyone</option><option value="volunteer">General volunteers</option><option value="professional_volunteer">Professionals</option></select>
                </div>
                <div class="cards" data-list>${A.loading}</div>`;
            $('[data-type]', main).value = typeFilter;
            let shown = [];
            const paint = () => {
                if (!A.loaded.applications) return;
                const all = A.list(A.data.applications).sort((a, b) => A.ts(b.timestamp) - A.ts(a.timestamp));
                $('[data-n="pending"]', main).textContent = all.filter(a => a.status !== 'approved').length;
                $('[data-n="approved"]', main).textContent = all.filter(a => a.status === 'approved').length;
                $('[data-n="all"]', main).textContent = all.length;
                const q = query.trim().toLowerCase();
                shown = all.filter(a => (tab === 'all' || (tab === 'approved') === (a.status === 'approved'))
                    && (!typeFilter || a.type === typeFilter)
                    && (!q || [a.fullName, a.phone, a.email, a.location, a.profession].some(v => String(v || '').toLowerCase().includes(q))));
                $('[data-list]', main).innerHTML = shown.length ? shown.map(card).join('')
                    : A.empty('fa-solid fa-inbox', A.errors.applications ? 'Could not load the applications. Check that you still have access.' : q || typeFilter ? 'Nothing matches your search.' : tab === 'pending' ? 'No pending applications. Well done.' : 'No applications here yet.');
            };
            $('[data-search]', main).addEventListener('input', e => { query = e.target.value; paint(); });
            $('[data-type]', main).addEventListener('change', e => { typeFilter = e.target.value; paint(); });
            $('[data-export]', main).addEventListener('click', () => { if (shown.length) exportCSV(shown); else A.toast('There is nothing to download.'); });
            main.addEventListener('click', e => {
                const b = e.target.closest('[data-do]');
                if (!b) return;
                const host = b.closest('[data-id]');
                if (host) act(b.dataset.do, find(host.dataset.id), b);
            });
            paint();
            return { update: keys => { if (keys.has('applications')) paint(); } };
        }
    });
})();
