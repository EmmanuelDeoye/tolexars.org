// Tolexars admin — team access (owner only), activity logs, and settings (owner only).
(function () {
    'use strict';
    const A = window.TLXA;
    const { esc, $, $$ } = A;

    /* ================================================================== */
    /* Team access                                                         */
    /* ================================================================== */
    const ticks = access => `<fieldset class="perm"><legend class="muted small">Sections they can open (the Dashboard is always open)</legend>${A.SECTIONS.map(([key, name, what]) => `<label><input type="checkbox" data-perm="${key}" ${access && access[key] ? 'checked' : ''}><span><strong>${esc(name)}</strong><small>${esc(what)}</small></span></label>`).join('')}</fieldset>`;
    const readTicks = root => Object.fromEntries(A.SECTIONS.map(([key]) => [key, $(`[data-perm="${key}"]`, root).checked]));
    const levelName = r => (r === 'admin' ? 'Admin' : 'Media manager');
    const levelOptions = role => `<option value="media" ${role === 'media' ? 'selected' : ''}>Media manager</option><option value="admin" ${role === 'admin' ? 'selected' : ''}>Admin</option>`;

    A.register({
        id: 'access', label: 'Team access', group: 'System', icon: 'fa-solid fa-user-shield', ownerOnly: true,
        mount(main) {
            main.innerHTML = `<div class="page-head"><div><h2>Team access</h2><p class="muted">Only you (${esc(A.OWNER_EMAIL)}) can give, limit or take away access. People sign in with their Google account.</p></div></div>
                <section class="card pad"><h3>Give someone access</h3>
                    <form data-add>
                        <div class="form-grid">
                            <label class="field"><span>Their Google email</span><input name="email" type="email" required maxlength="200" placeholder="name@gmail.com" autocomplete="off"></label>
                            <label class="field"><span>Their name</span><input name="name" maxlength="120" autocomplete="off"></label>
                            <label class="field"><span>Start from</span><select name="role">${levelOptions('media')}</select></label>
                        </div>
                        <div data-new-ticks>${ticks(A.PRESETS.media)}</div>
                        <p class="muted small">Untick anything they should not open. Only an Admin can delete saved social logins.</p>
                        <div class="actions end"><button type="submit" class="btn primary"><i class="fa-solid fa-user-plus"></i> Give access</button></div>
                    </form>
                </section>
                <section class="card pad"><h3>Who has access</h3><div data-list></div></section>`;
            const form = $('[data-add]', main);
            form.elements.role.addEventListener('change', e => { $('[data-new-ticks]', main).innerHTML = ticks(A.PRESETS[e.target.value]); });
            const seenText = email => {
                if (!A.can('logs')) return '';
                const s = (A.data.seen || {})[A.emailKey(email)];
                return s ? `Last opened ${A.ago(s.at)}` : 'Has not signed in yet';
            };
            const paint = () => {
                if (!A.loaded.admins) return;
                const people = A.list(A.data.admins).sort((a, b) => String(a.email).localeCompare(String(b.email)));
                $('[data-list]', main).innerHTML = `<div class="member"><span class="row-line"><span class="avatar">T</span><span class="grow"><strong>${esc(A.OWNER_EMAIL)}</strong><small>Full access to everything · ${esc(seenText(A.OWNER_EMAIL))}</small></span><span class="badge good">Owner</span></span></div>`
                    + people.map(p => `<div class="member" data-id="${esc(p.id)}"><span class="row-line"><span class="avatar">${esc(A.initials(p.name || p.email))}</span>
                        <span class="grow"><strong>${esc(p.name || p.email)}</strong><small>${esc(p.email)} · added ${esc(A.date(p.addedAt))} · ${esc(seenText(p.email))}</small></span>
                        <select data-role aria-label="Level for ${esc(p.email)}">${levelOptions(p.role)}</select>
                        <button type="button" class="btn sm danger-text" data-remove><i class="fa-solid fa-user-minus"></i> Remove</button></span>${ticks(p.access)}</div>`).join('');
            };
            form.addEventListener('submit', async e => {
                e.preventDefault();
                const f = form.elements;
                const email = f.email.value.trim().toLowerCase();
                const name = f.name.value.trim();
                const role = f.role.value;
                if (!/^[^\s@#$/\[\]]+@[^\s@#$/\[\]]+\.[^\s@#$/\[\]]+$/.test(email)) { A.toast('Enter a full email address.', 'error'); return; }
                if (email === A.OWNER_EMAIL) { A.toast('That is the owner account. It already has full access.'); return; }
                const key = A.emailKey(email);
                if ((A.data.admins || {})[key]) { A.toast('That person already has access. Change their ticks in the list below.', 'error'); return; }
                const access = readTicks(form);
                const names = A.SECTIONS.filter(([k]) => access[k]).map(([, n]) => n);
                const btn = $('[type=submit]', form);
                A.busy(btn, true, 'Adding…');
                try {
                    await A.commit('access_give', `Gave ${email} access as ${levelName(role)}: ${names.join(', ') || 'Dashboard only'}`, `admins/${key}`, { [`admins/${key}`]: { email, name, role, access, addedAt: A.TS, addedBy: A.user.email } });
                    form.reset();
                    $('[data-new-ticks]', main).innerHTML = ticks(A.PRESETS.media);
                    A.ok(`${email} can now sign in at this page.`);
                } catch (err) { A.fail(err); }
                A.busy(btn, false);
            });
            $('[data-list]', main).addEventListener('change', async e => {
                const host = e.target.closest('[data-id]');
                if (!host) return;
                const key = host.dataset.id;
                const person = A.data.admins[key];
                if (!person) return;
                const section = e.target.dataset.perm;
                try {
                    if (section) {
                        const on = e.target.checked;
                        const name = A.SECTIONS.find(s => s[0] === section)[1];
                        await A.commit('access_change', `${on ? 'Opened' : 'Closed'} ${name} ${on ? 'to' : 'for'} ${person.email}`, `admins/${key}`, { [`admins/${key}/access/${section}`]: on });
                        A.ok(`${name} ${on ? 'opened' : 'closed'} for ${person.name || person.email}`);
                    } else if (e.target.matches('[data-role]')) {
                        const role = e.target.value;
                        if (!await A.confirm(`Make ${person.email} a ${levelName(role)}? Their ticked sections will be reset to the usual ones for that level.`, { ok: 'Change level' })) { paint(); return; }
                        await A.commit('access_change', `Changed ${person.email} to ${levelName(role)}`, `admins/${key}`, { [`admins/${key}/role`]: role, [`admins/${key}/access`]: A.PRESETS[role] });
                        A.ok('Level changed');
                    }
                } catch (err) { A.fail(err); paint(); }
            });
            $('[data-list]', main).addEventListener('click', async e => {
                if (!e.target.closest('[data-remove]')) return;
                const key = e.target.closest('[data-id]').dataset.id;
                const person = A.data.admins[key];
                if (!await A.confirm(`Remove access for ${person.email}? They are signed out of the admin page at once. Change any social media passwords they have seen.`, { ok: 'Remove access', danger: true })) return;
                try { await A.commit('access_remove', `Removed access for ${person.email}`, `admins/${key}`, { [`admins/${key}`]: null }); A.ok('Access removed'); } catch (err) { A.fail(err); }
            });
            paint();
            return { update: keys => { if (keys.has('admins') || keys.has('seen')) paint(); } };
        }
    });

    /* ================================================================== */
    /* Activity logs                                                       */
    /* ================================================================== */
    const AREAS = [
        ['volunteers', 'Volunteers', /^volunteer_/, 'fa-hand-holding-heart'],
        ['documents', 'Certificates & letters', /^(certificate_|letter_|share_)/, 'fa-award'],
        ['blog', 'Blog', /^(post_|ai_)/, 'fa-newspaper'],
        ['leadership', 'Leadership', /^leader_/, 'fa-people-group'],
        ['social', 'Social logins', /^(social_|password_)/, 'fa-key'],
        ['access', 'Team access', /^access_/, 'fa-user-shield'],
        ['session', 'Sign in and out', /^sign_/, 'fa-right-to-bracket'],
        ['settings', 'Settings', /^(settings_|log_)/, 'fa-gear']
    ];
    const areaOf = action => AREAS.find(a => a[2].test(String(action))) || ['other', 'Other', null, 'fa-circle'];
    const logFilter = { who: '', area: '', q: '', from: '', to: '' };

    A.register({
        id: 'logs', label: 'Activity logs', group: 'System', icon: 'fa-solid fa-clock-rotate-left', need: ['logs'],
        mount(main) {
            let limit = 100, shown = [];
            main.innerHTML = `<div class="page-head"><div><h2>Activity logs</h2><p class="muted">Who did what, and when. Entries cannot be edited or deleted.</p></div>
                    <button type="button" class="btn" data-export><i class="fa-solid fa-file-arrow-down"></i> Download spreadsheet</button></div>
                <div class="toolbar">
                    <select data-l="who" aria-label="Person"><option value="">Everyone</option></select>
                    <select data-l="area" aria-label="Area"><option value="">All areas</option>${AREAS.map(a => `<option value="${a[0]}" ${logFilter.area === a[0] ? 'selected' : ''}>${a[1]}</option>`).join('')}</select>
                    <label class="search"><i class="fa-solid fa-magnifying-glass"></i><input type="search" data-l="q" placeholder="Search the log" value="${esc(logFilter.q)}" aria-label="Search the log"></label>
                    <label class="date">From <input type="date" data-l="from" value="${esc(logFilter.from)}"></label>
                    <label class="date">To <input type="date" data-l="to" value="${esc(logFilter.to)}"></label>
                </div>
                <section class="card pad"><div class="table-wrap"><table class="table"><thead><tr><th>When</th><th>Who</th><th>Area</th><th>What they did</th></tr></thead><tbody data-rows></tbody></table></div>
                    <div class="actions center" data-more></div></section>`;
            const paint = () => {
                if (!A.loaded.logs) return;
                const all = A.list(A.data.logs).sort((a, b) => b.at - a.at);
                const who = $('[data-l="who"]', main);
                const emails = [...new Set(all.map(l => l.email).concat(logFilter.who || []))].sort();
                who.innerHTML = `<option value="">Everyone</option>${emails.map(e => `<option value="${esc(e)}">${esc(e)}</option>`).join('')}`;
                who.value = logFilter.who;
                const from = logFilter.from ? new Date(`${logFilter.from}T00:00:00`).getTime() : 0;
                const to = logFilter.to ? new Date(`${logFilter.to}T23:59:59.999`).getTime() : Infinity;
                const q = logFilter.q.trim().toLowerCase();
                shown = all.filter(l => (!logFilter.who || l.email === logFilter.who) && (!logFilter.area || areaOf(l.action)[0] === logFilter.area)
                    && l.at >= from && l.at <= to && (!q || [l.summary, l.email, l.name].some(v => String(v || '').toLowerCase().includes(q))));
                $('[data-rows]', main).innerHTML = shown.slice(0, limit).map(l => {
                    const area = areaOf(l.action);
                    return `<tr><td class="nowrap">${esc(A.dateTime(l.at))}</td><td><strong>${esc(l.name || l.email)}</strong><small>${esc(l.email)} · ${esc(A.roleName(l.role))}</small></td><td class="nowrap"><span class="badge"><i class="fa-solid ${area[3]}"></i> ${esc(area[1])}</span></td><td>${esc(l.summary)}</td></tr>`;
                }).join('') || '<tr><td colspan="4" class="muted">Nothing matches.</td></tr>';
                const more = [];
                if (shown.length > limit) more.push(`<button type="button" class="btn" data-show>Show more (${shown.length - limit} left)</button>`);
                if (all.length >= A.logLimit) more.push('<button type="button" class="btn" data-older>Load older entries</button>');
                $('[data-more]', main).innerHTML = more.join('');
            };
            const onFilter = e => { const k = e.target.dataset.l; if (!k) return; logFilter[k] = e.target.value; limit = 100; paint(); };
            $$('[data-l]', main).forEach(el => el.addEventListener(el.type === 'search' ? 'input' : 'change', onFilter));
            main.addEventListener('click', e => {
                if (e.target.closest('[data-show]')) { limit += 200; paint(); }
                if (e.target.closest('[data-older]')) { A.moreLogs(); A.toast('Loading older entries…'); }
                if (e.target.closest('[data-export]')) {
                    if (!shown.length) { A.toast('There is nothing to download.'); return; }
                    const rows = shown.map(l => [A.dateTime(l.at), l.name || '', l.email, A.roleName(l.role), areaOf(l.action)[1], l.summary]);
                    A.commit('log_export', `Downloaded ${rows.length} activity log entries`, 'export')
                        .then(() => A.csv(`tolexars-activity-${new Date().toISOString().slice(0, 10)}.csv`, ['When', 'Name', 'Email', 'Level', 'Area', 'What they did'], rows))
                        .catch(A.fail);
                }
            });
            paint();
            return { update: keys => { if (keys.has('logs')) paint(); } };
        }
    });

    /* ================================================================== */
    /* Settings                                                            */
    /* ================================================================== */
    const PROVIDERS = {
        deepseek: { data: 'aiDeepseek', name: 'DeepSeek', use: 'Writes blog drafts, letters, certificate wording and captions.', where: 'platform.deepseek.com', model: true },
        openai: { data: 'aiOpenai', name: 'OpenAI (optional)', use: 'Makes cover pictures for blog posts. Everything else works without it.', where: 'platform.openai.com', model: false }
    };
    const LETTERHEAD = [
        ['name', 'Organisation name', 120], ['tagline', 'Tagline', 160], ['phone', 'Phone', 60], ['website', 'Website', 200],
        ['footnote', 'Small line at the foot (leave empty to hide)', 160], ['signerName', 'Who signs', 120], ['signerTitle', 'Their title', 120]
    ];

    // A signature picture, trimmed to a sensible size; a white background is made see-through
    async function signatureData(file) {
        let bitmap;
        try { bitmap = await createImageBitmap(file); } catch (e) { throw new Error('Choose a PNG or JPG picture of the signature.'); }
        const scale = Math.min(1, 600 / bitmap.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const d = image.data;
        if (d[3] === 255 && d[0] > 220 && d[1] > 220 && d[2] > 220) { // a scan or photo on white paper
            for (let i = 0; i < d.length; i += 4) {
                const light = (d[i] + d[i + 1] + d[i + 2]) / 3;
                if (light > 205) d[i + 3] = 0;
                else if (light > 150) d[i + 3] = Math.round(((205 - light) / 55) * 255);
            }
            ctx.putImageData(image, 0, 0);
        }
        const url = canvas.toDataURL('image/png');
        if (url.length > 390000) throw new Error('That picture is too large. Crop it closely around the signature.');
        return url;
    }

    A.register({
        id: 'settings', label: 'Settings', group: 'System', icon: 'fa-solid fa-gear', ownerOnly: true,
        mount(main) {
            main.innerHTML = `<div class="page-head"><div><h2>Settings</h2><p class="muted">Signature, letterhead, AI keys and safety checks.</p></div></div>
                <section class="card pad" data-safety></section>
                <div class="grid g-2">
                    <section class="card pad"><h3>Founder's signature</h3><p class="muted">Printed on certificates and letters. It is kept in your database, not in the website files, and only people with Certificates &amp; letters can use it.</p>
                        <div class="cover-box" data-sign></div>
                        <div class="actions"><label class="btn primary"><i class="fa-solid fa-upload"></i> Upload signature<input type="file" accept="image/png,image/jpeg,image/webp" data-sign-file hidden></label></div>
                    </section>
                    <section class="card pad"><h3>Letterhead details</h3>
                        <form data-head>
                            <div class="form-grid">${LETTERHEAD.map(([k, label, max]) => `<label class="field"><span>${esc(label)}</span><input name="${k}" maxlength="${max}"></label>`).join('')}</div>
                            <label class="field"><span>Address (one line per row)</span><textarea name="address" rows="2" maxlength="400"></textarea></label>
                            <div class="actions end"><button type="submit" class="btn primary">Save letterhead</button></div>
                        </form>
                    </section>
                </div>
                <div class="grid g-2">${Object.entries(PROVIDERS).map(([id, p]) => `<section class="card pad" data-provider="${id}">
                    <h3>${p.name}</h3><p class="muted">${p.use}</p><p data-status></p>
                    <form autocomplete="off">
                        <label class="field"><span>API key from ${p.where}</span><input name="key" type="password" maxlength="400" autocomplete="new-password" placeholder="Paste the key"></label>
                        ${p.model ? '<label class="field"><span>Model name (leave empty unless DeepSeek renames it)</span><input name="model" maxlength="60" placeholder="deepseek-flash" autocomplete="off"></label>' : ''}
                        <div class="actions"><button type="submit" class="btn primary">Save key</button>${p.model ? '<button type="button" class="btn" data-test>Test it</button>' : ''}<button type="button" class="btn danger-text" data-clear>Remove key</button></div>
                    </form></section>`).join('')}</div>
                <p class="muted small">The keys are stored in your database. Only signed-in team members who write blogs or documents can use them. Set a spending limit on each account, and replace a key if someone who could see it leaves.</p>`;

            const head = $('[data-head]', main);
            let filled = false;
            const paint = () => {
                const lock = A.publicLock;
                $('[data-safety]', main).innerHTML = `<h3>Safety</h3>
                    <p class="notice ${lock === 'locked' ? 'good' : lock === 'open' ? 'bad' : 'warn'}"><i class="fa-solid ${lock === 'locked' ? 'fa-lock' : lock === 'open' ? 'fa-lock-open' : 'fa-circle-question'}"></i>
                    ${lock === 'locked' ? 'The database is closed to the public. Volunteer details and logins are protected.' : lock === 'open' ? 'Anyone on the internet can read and change your database. Publish the security rules (tolexars/firebase) now.' : 'Could not check the database just now.'}</p>`;
                const sign = typeof A.data.signature === 'string' ? A.data.signature : '';
                $('[data-sign]', main).innerHTML = sign ? `<img src="${esc(sign)}" alt="The saved signature" style="object-fit:contain;padding:14px;background:#fff">` : '<span class="muted">No signature uploaded yet</span>';
                if (!filled && A.loaded.letterhead) {
                    const now = window.TLXDoc.org(A.data.letterhead);
                    [...LETTERHEAD.map(l => l[0]), 'address'].forEach(k => { head.elements[k].value = now[k]; });
                    filled = true;
                }
                Object.entries(PROVIDERS).forEach(([id, p]) => {
                    const box = $(`[data-provider="${id}"]`, main);
                    const saved = A.data[p.data] || {};
                    $('[data-status]', box).innerHTML = saved.api_key ? `<span class="badge good">Key saved, ends in ${esc(String(saved.api_key).slice(-4))}</span>` : '<span class="badge warn">No key yet</span>';
                    const model = $('[name="model"]', box);
                    if (model && document.activeElement !== model) model.value = saved.model || '';
                    $('[data-clear]', box).hidden = !saved.api_key;
                });
            };

            $('[data-sign-file]', main).addEventListener('change', async e => {
                const file = e.target.files[0];
                e.target.value = '';
                if (!file) return;
                try {
                    const data = await signatureData(file);
                    await A.commit('settings_signature', 'Uploaded the founder’s signature', 'brand/signature', { 'brand/signature': data });
                    A.ok('Signature saved');
                } catch (err) { A.fail(err); }
            });
            head.addEventListener('submit', async e => {
                e.preventDefault();
                const record = {};
                [...LETTERHEAD.map(l => l[0]), 'address'].forEach(k => { record[k] = head.elements[k].value.trim(); });
                if (!record.name) { A.toast('The organisation name cannot be empty.', 'error'); return; }
                try { await A.commit('settings_letterhead', 'Changed the letterhead details', 'brand/details', { 'brand/details': record }); A.ok('Letterhead saved'); }
                catch (err) { A.fail(err); }
            });

            $$('[data-provider]', main).forEach(box => {
                const id = box.dataset.provider, p = PROVIDERS[id];
                const label = p.name.replace(' (optional)', '');
                $('form', box).addEventListener('submit', async e => {
                    e.preventDefault();
                    const saved = A.data[p.data] || {};
                    const key = e.target.elements.key.value.trim() || saved.api_key || '';
                    const model = p.model ? e.target.elements.model.value.trim() : '';
                    if (key.length < 8) { A.toast('Paste the API key first.', 'error'); return; }
                    const record = { api_key: key };
                    if (model) record.model = model;
                    try {
                        await A.commit('settings_ai_key', `Saved the ${label} AI settings`, `tokens/${id}`, { [`tokens/${id}`]: record });
                        e.target.elements.key.value = '';
                        A.ok('Saved');
                    } catch (err) { A.fail(err); }
                });
                $('[data-clear]', box).addEventListener('click', async () => {
                    if (!await A.confirm(`Remove the ${label} key? The AI features that use it will stop.`, { ok: 'Remove', danger: true })) return;
                    try { await A.commit('settings_ai_key', `Removed the ${label} AI key`, `tokens/${id}`, { [`tokens/${id}`]: null }); A.ok('Removed'); } catch (err) { A.fail(err); }
                });
                const test = $('[data-test]', box);
                if (test) test.addEventListener('click', async () => {
                    A.busy(test, true, 'Testing…');
                    try { await A.ai.complete('Reply with the single word: Ready', { temperature: 0, maxTokens: 300 }); A.ok('The AI writer is working.'); } catch (err) { A.fail(err); }
                    A.busy(test, false);
                });
            });
            paint();
            return { update: keys => { if (['aiDeepseek', 'aiOpenai', 'signature', 'letterhead', 'lock'].some(k => keys.has(k))) paint(); } };
        }
    });
})();
