// Tolexars admin — social media logins for the media manager.
// Passwords are stored apart from the account details and are fetched only when someone presses
// Show or Copy. The database refuses to hand one out unless that action has just been logged.
(function () {
    'use strict';
    const A = window.TLXA;
    const { esc, $, $$ } = A;

    const PLATFORMS = {
        instagram: ['Instagram', 'fa-brands fa-instagram'], facebook: ['Facebook', 'fa-brands fa-facebook-f'], tiktok: ['TikTok', 'fa-brands fa-tiktok'],
        youtube: ['YouTube', 'fa-brands fa-youtube'], x: ['X (Twitter)', 'fa-brands fa-x-twitter'], linkedin: ['LinkedIn', 'fa-brands fa-linkedin-in'],
        whatsapp: ['WhatsApp', 'fa-brands fa-whatsapp'], google: ['Gmail / Google', 'fa-brands fa-google'], canva: ['Canva', 'fa-solid fa-palette'],
        website: ['Website / domain', 'fa-solid fa-globe'], other: ['Other', 'fa-solid fa-key']
    };
    const platform = k => PLATFORMS[k] || PLATFORMS.other;
    const accounts = () => A.list(A.data.social).sort((a, b) => String(a.label).localeCompare(String(b.label)));

    // log first, then read: the rules only allow the read straight after its own log entry
    async function secret(account, action, words) {
        await A.commit(action, `${words} of ${account.label} (${platform(account.platform)[0]})`, `socialSecrets/${account.id}`);
        const snap = await A.db.ref(`socialSecrets/${account.id}`).once('value');
        return snap.val() || {};
    }

    function form(account) {
        const a = account || {};
        const m = A.modal({
            title: account ? `Edit ${a.label}` : 'Add a social account',
            body: `<form autocomplete="off">
                <div class="form-grid">
                    <label class="field"><span>Platform</span><select name="platform">${Object.entries(PLATFORMS).map(([k, [name]]) => `<option value="${k}" ${k === (a.platform || 'instagram') ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select></label>
                    <label class="field"><span>Name for this account</span><input name="label" required maxlength="120" value="${esc(a.label || '')}" placeholder="e.g. Tolexars Instagram"></label>
                </div>
                <label class="field"><span>Username or login</span><input name="username" maxlength="300" value="${esc(a.username || '')}" autocomplete="off"></label>
                <label class="field"><span>Password</span><span class="with-btn"><input name="password" type="password" maxlength="500" autocomplete="new-password" placeholder="${a.hasSecret ? 'Leave empty to keep the saved one' : ''}"><button type="button" class="icon-btn" data-eye aria-label="Show what I am typing"><i class="fa-solid fa-eye"></i></button></span></label>
                <div class="form-grid">
                    <label class="field"><span>Email on the account</span><input name="email" type="email" maxlength="300" value="${esc(a.email || '')}" autocomplete="off"></label>
                    <label class="field"><span>Phone on the account</span><input name="phone" maxlength="60" value="${esc(a.phone || '')}" autocomplete="off"></label>
                </div>
                <label class="field"><span>Page link</span><input name="url" type="url" maxlength="600" value="${esc(a.url || '')}" placeholder="https://"></label>
                <label class="field"><span>Recovery codes or two-step notes (kept hidden, like the password)</span><textarea name="recovery" rows="3" maxlength="3000" placeholder="${a.hasSecret ? 'Leave empty to keep what is saved' : ''}"></textarea></label>
                <label class="field"><span>Notes for the media manager</span><textarea name="notes" rows="2" maxlength="3000">${esc(a.notes || '')}</textarea></label>
                <div class="actions end"><button type="button" class="btn" data-close>Cancel</button><button type="submit" class="btn primary">Save</button></div>
            </form>`
        });
        $('[data-eye]', m.el).addEventListener('click', () => { const i = $('[name="password"]', m.el); i.type = i.type === 'password' ? 'text' : 'password'; });
        $('form', m.el).addEventListener('submit', async e => {
            e.preventDefault();
            const f = e.target.elements;
            const v = name => f[name].value.trim();
            const password = f.password.value, recovery = v('recovery');
            if (!v('label')) { A.toast('Give the account a name.', 'error'); return; }
            if (v('url') && !A.safeUrl(v('url'))) { A.toast('The page link must start with https://', 'error'); return; }
            const id = account ? account.id : A.newId('social');
            const record = {
                platform: v('platform'), label: v('label'), username: v('username'), url: v('url'), email: v('email'), phone: v('phone'), notes: v('notes'),
                hasSecret: !!(a.hasSecret || password || recovery), updatedAt: A.TS, updatedBy: A.user.email
            };
            const updates = { [`social/${id}`]: record };
            if (!account) {
                if (password || recovery) updates[`socialSecrets/${id}`] = { password, recovery };
            } else {
                if (password) updates[`socialSecrets/${id}/password`] = password;
                if (recovery) updates[`socialSecrets/${id}/recovery`] = recovery;
            }
            const changed = [password && 'password', recovery && 'recovery notes'].filter(Boolean).join(' and ');
            A.busy(e.submitter, true, 'Saving…');
            try {
                await A.commit(account ? 'social_edit' : 'social_add', `${account ? 'Edited' : 'Added'} the ${record.label} login${changed ? ` (${account ? 'new' : 'with'} ${changed})` : ''}`, `social/${id}`, updates);
                m.close();
                A.ok('Saved');
            } catch (err) { A.busy(e.submitter, false); A.fail(err); }
        });
    }

    function card(a) {
        const [name, icon] = platform(a.platform);
        const url = A.safeUrl(a.url);
        const row = (label, value) => (value ? `<div class="cred"><span>${label}</span><code>${esc(value)}</code><button type="button" class="icon-btn" data-copy="${esc(value)}" aria-label="Copy ${label}"><i class="fa-solid fa-copy"></i></button></div>` : '');
        return `<article class="account card pad" data-id="${esc(a.id)}">
            <header><span class="platform ${esc(a.platform)}"><i class="${icon}"></i></span><span class="grow"><strong>${esc(a.label)}</strong><small>${esc(name)}</small></span>
                <button type="button" class="icon-btn" data-do="edit" aria-label="Edit"><i class="fa-solid fa-pen"></i></button>
                ${A.manages('social') ? '<button type="button" class="icon-btn danger-text" data-do="delete" aria-label="Delete"><i class="fa-solid fa-trash"></i></button>' : ''}</header>
            ${row('Username', a.username)}${row('Email', a.email)}${row('Phone', a.phone)}
            ${a.hasSecret ? `<div class="cred"><span>Password</span><code data-pass>••••••••••</code><button type="button" class="icon-btn" data-do="show" aria-label="Show password"><i class="fa-solid fa-eye"></i></button><button type="button" class="icon-btn" data-do="copy" aria-label="Copy password"><i class="fa-solid fa-copy"></i></button></div>` : '<p class="muted small"><i class="fa-solid fa-circle-info"></i> No password saved yet.</p>'}
            <pre class="recovery" data-recovery hidden></pre>
            ${a.notes ? `<p class="notes">${esc(a.notes)}</p>` : ''}
            <footer>${url ? `<a class="btn sm" href="${esc(url)}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-up-right-from-square"></i> Open page</a>` : '<span></span>'}<small class="muted">Changed ${esc(A.ago(a.updatedAt))} by ${esc(a.updatedBy || 'unknown')}</small></footer>
        </article>`;
    }

    A.register({
        id: 'social', label: 'Social logins', group: 'Content', icon: 'fa-solid fa-key', need: ['social'],
        title: 'Social media logins',
        mount(main) {
            main.innerHTML = `<div class="page-head"><div><h2>Social media logins</h2><p class="muted">For the media manager. Every time a password is shown or copied, it is written in the activity log.</p></div>
                <button type="button" class="btn primary" data-add><i class="fa-solid fa-plus"></i> Add account</button></div><div class="cards" data-list>${A.loading}</div>`;
            const timers = [];
            let held = false; // a password is on screen: do not redraw under the reader
            const paint = () => {
                if (!A.loaded.social) return;
                held = false;
                const list = accounts();
                $('[data-list]', main).innerHTML = list.length ? list.map(card).join('') : A.empty('fa-solid fa-key', 'No accounts saved yet. Add Instagram, Facebook, TikTok and the rest.');
            };
            const hide = host => {
                const pass = $('[data-pass]', host), rec = $('[data-recovery]', host);
                if (pass) pass.textContent = '••••••••••';
                if (rec) { rec.textContent = ''; rec.hidden = true; }
                delete host.dataset.shown;
                if (!$$('[data-shown]', main).length && held) paint();
            };
            const reveal = (host, data) => {
                $('[data-pass]', host).textContent = data.password || '(no password saved)';
                const rec = $('[data-recovery]', host);
                if (data.recovery) { rec.textContent = data.recovery; rec.hidden = false; }
                host.dataset.shown = '1';
                held = true;
                clearTimeout(host.hideTimer);
                host.hideTimer = setTimeout(() => hide(host), 30000);
                timers.push(host.hideTimer);
            };
            $('[data-add]', main).addEventListener('click', () => form(null));
            main.addEventListener('click', async e => {
                const copy = e.target.closest('[data-copy]');
                if (copy) { if (await A.copy(copy.dataset.copy)) A.ok('Copied'); else A.toast('Could not copy. Select the text instead.', 'error'); return; }
                const b = e.target.closest('[data-do]');
                if (!b) return;
                const host = b.closest('[data-id]');
                const account = accounts().find(a => a.id === host.dataset.id);
                if (!account) return;
                const what = b.dataset.do;
                if (what === 'edit') form(account);
                else if (what === 'delete') {
                    if (!await A.confirm(`Delete the saved login for ${account.label}? This cannot be undone.`, { ok: 'Delete', danger: true })) return;
                    try { await A.commit('social_delete', `Deleted the ${account.label} login`, `social/${account.id}`, { [`social/${account.id}`]: null, [`socialSecrets/${account.id}`]: null }); A.ok('Deleted'); } catch (err) { A.fail(err); }
                } else if (what === 'show') {
                    if (host.dataset.shown) { clearTimeout(host.hideTimer); hide(host); return; }
                    b.disabled = true;
                    try { reveal(host, await secret(account, 'password_view', 'Viewed the password')); } catch (err) { A.fail(err); }
                    b.disabled = false;
                } else if (what === 'copy') {
                    b.disabled = true;
                    try {
                        const data = await secret(account, 'password_copy', 'Copied the password');
                        if (data.password && await A.copy(data.password)) A.ok('Password copied');
                        else { reveal(host, data); A.toast('Your browser would not copy it. It is shown on the card instead.'); }
                    } catch (err) { A.fail(err); }
                    b.disabled = false;
                }
            });
            paint();
            return {
                update: keys => { if (keys.has('social') && !held) paint(); },
                destroy: () => timers.forEach(clearTimeout)
            };
        }
    });
})();
