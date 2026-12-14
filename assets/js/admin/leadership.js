// Tolexars admin — the leadership team shown on the website (About and Team pages).
(function () {
    'use strict';
    const A = window.TLXA;
    const { esc, $ } = A;

    // the people written into the website before it was connected to the database
    const CURRENT = [
        { name: 'Tolulope Emmanuel Adeoye', role: 'Founder' },
        { name: 'Kehinde Samuel Olamilekan', role: 'Clinical Director' },
        { name: 'Farayola Daniel', role: 'Program Director' },
        { name: 'Adetola Oluwadarasimi', role: 'Public Relations Officer' }
    ];
    const ordered = () => A.list(A.data.leadership).sort((a, b) => (a.order || 0) - (b.order || 0) || String(a.name).localeCompare(String(b.name)));

    function form(person) {
        const p = person || {};
        const m = A.modal({
            title: person ? `Edit ${p.name}` : 'Add a leader',
            body: `<form>
                <label class="field"><span>Full name</span><input name="name" required maxlength="120" value="${esc(p.name || '')}"></label>
                <label class="field"><span>Position</span><input name="role" required maxlength="120" value="${esc(p.role || '')}" placeholder="e.g. Clinical Director"></label>
                <label class="field"><span>Short note (optional)</span><textarea name="bio" rows="3" maxlength="300" placeholder="One or two sentences shown on the card">${esc(p.bio || '')}</textarea></label>
                <div class="actions end"><button type="button" class="btn" data-close>Cancel</button><button type="submit" class="btn primary">Save</button></div>
            </form>`
        });
        $('form', m.el).addEventListener('submit', async e => {
            e.preventDefault();
            const f = e.target.elements;
            const name = f.name.value.trim(), role = f.role.value.trim(), bio = f.bio.value.trim();
            if (!name || !role) { A.toast('Enter a name and a position.', 'error'); return; }
            const id = person ? person.id : A.newId('leadership');
            const record = { name, role, order: person ? person.order : ordered().reduce((n, x) => Math.max(n, x.order || 0), 0) + 1, updatedAt: A.TS, updatedBy: A.user.email };
            if (bio) record.bio = bio;
            const btn = e.submitter;
            A.busy(btn, true, 'Saving…');
            try {
                await A.commit(person ? 'leader_edit' : 'leader_add', person ? `Edited leadership details of ${name} (${role})` : `Added ${name} to the leadership team as ${role}`, `leadership/${id}`, { [`leadership/${id}`]: record });
                m.close();
                A.ok('Saved. The website now shows the change.');
            } catch (err) { A.busy(btn, false); A.fail(err); }
        });
    }

    async function move(id, by) {
        const list = ordered();
        const i = list.findIndex(p => p.id === id), j = i + by;
        if (i < 0 || j < 0 || j >= list.length) return;
        const [person] = list.splice(i, 1);
        list.splice(j, 0, person);
        const updates = {};
        list.forEach((p, k) => { updates[`leadership/${p.id}/order`] = k + 1; });
        try { await A.commit('leader_order', `Moved ${person.name} ${by < 0 ? 'up' : 'down'} in the leadership list`, 'leadership', updates); } catch (err) { A.fail(err); }
    }

    async function importCurrent(btn) {
        A.busy(btn, true, 'Adding…');
        try {
            // fixed ids: pressing twice (or two admins at once) cannot create the same people twice
            const updates = {};
            CURRENT.forEach((p, i) => { updates[`leadership/leader${i + 1}`] = { ...p, order: i + 1, updatedAt: A.TS, updatedBy: A.user.email }; });
            await A.commit('leader_import', 'Moved the leadership team shown on the website into the database', 'leadership', updates);
            A.ok('Done. You can now edit them here.');
        } catch (err) { A.busy(btn, false); A.fail(err); }
    }

    A.register({
        id: 'leadership', label: 'Leadership', group: 'People', icon: 'fa-solid fa-people-group', need: ['leadership'],
        title: 'Leadership team',
        mount(main) {
            main.innerHTML = `<div class="page-head"><div><h2>Leadership team</h2><p class="muted">What you save here appears on the website's About and Team pages, in this order.</p></div>
                <button type="button" class="btn primary" data-add><i class="fa-solid fa-plus"></i> Add a leader</button></div><div data-list>${A.loading}</div>`;
            const paint = () => {
                if (!A.loaded.leadership) return;
                const list = ordered();
                $('[data-list]', main).innerHTML = list.length
                    ? `<ol class="leaders">${list.map((p, i) => `<li class="card" data-id="${esc(p.id)}">
                        <span class="grow"><strong>${esc(p.name)}</strong><small>${esc(p.role)}</small>${p.bio ? `<em>${esc(p.bio)}</em>` : ''}<em class="muted">Last changed ${esc(A.ago(p.updatedAt))} by ${esc(p.updatedBy || 'unknown')}</em></span>
                        <span class="actions">
                            <button type="button" class="icon-btn" data-do="up" aria-label="Move up" ${i === 0 ? 'disabled' : ''}><i class="fa-solid fa-arrow-up"></i></button>
                            <button type="button" class="icon-btn" data-do="down" aria-label="Move down" ${i === list.length - 1 ? 'disabled' : ''}><i class="fa-solid fa-arrow-down"></i></button>
                            <button type="button" class="icon-btn" data-do="edit" aria-label="Edit"><i class="fa-solid fa-pen"></i></button>
                            <button type="button" class="icon-btn danger-text" data-do="delete" aria-label="Delete"><i class="fa-solid fa-trash"></i></button>
                        </span></li>`).join('')}</ol>`
                    : A.empty('fa-solid fa-people-group', 'The website is still showing the four people written into the page. Move them here to edit them.', '<button type="button" class="btn primary" data-import><i class="fa-solid fa-file-import"></i> Bring in the current team</button>');
            };
            $('[data-add]', main).addEventListener('click', () => form(null));
            main.addEventListener('click', async e => {
                const imp = e.target.closest('[data-import]');
                if (imp) { importCurrent(imp); return; }
                const b = e.target.closest('[data-do]');
                if (!b) return;
                const person = ordered().find(p => p.id === b.closest('[data-id]').dataset.id);
                if (!person) return;
                if (b.dataset.do === 'edit') form(person);
                if (b.dataset.do === 'up') move(person.id, -1);
                if (b.dataset.do === 'down') move(person.id, 1);
                if (b.dataset.do === 'delete' && await A.confirm(`Remove ${person.name} from the leadership team on the website?`, { ok: 'Remove', danger: true })) {
                    try { await A.commit('leader_delete', `Removed ${person.name} (${person.role}) from the leadership team`, `leadership/${person.id}`, { [`leadership/${person.id}`]: null }); A.ok('Removed'); } catch (err) { A.fail(err); }
                }
            });
            paint();
            return { update: keys => { if (keys.has('leadership')) paint(); } };
        }
    });
})();
