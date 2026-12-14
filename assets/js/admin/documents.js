// Tolexars admin — certificates and letters: write, preview, save, download, print and send.
// The pictures come from assets/js/doc-render.js, so what you see is exactly what is downloaded.
(function () {
    'use strict';
    const A = window.TLXA;
    const { esc, $, $$ } = A;
    const D = window.TLXDoc;

    // id: [title, number prefix, standard wording]
    const TYPES = {
        partnership: ['Certificate of Partnership', 'TTF-PTN', 'in recognition of a valued partnership with {org} in widening access to therapy, early assessment and inclusion for people living with disabilities.'],
        appreciation: ['Certificate of Appreciation', 'TTF-APR', 'with heartfelt thanks for generous support and kindness towards the work of {org} and the families we serve.'],
        volunteering: ['Certificate of Volunteering', 'VOL', 'in recognition of outstanding dedication, selfless service and invaluable contribution to the mission of {org}.'],
        recognition: ['Certificate of Recognition', 'TTF-REC', 'in recognition of exceptional commitment to disability inclusion and of the difference made in the lives of those we serve.'],
        participation: ['Certificate of Participation', 'TTF-PAR', 'for taking an active part in a programme organised by {org}.'],
        completion: ['Certificate of Completion', 'TTF-TRN', 'for successfully completing a training programme organised by {org}.'],
        sponsorship: ['Certificate of Sponsorship', 'TTF-SPN', 'in grateful recognition of sponsorship that helps {org} bring therapy and support to those who need it most.'],
        honour: ['Certificate of Honour', 'TTF-HON', 'in honour of distinguished service to people living with disabilities and their families.']
    };
    const PURPOSES = ['Partnership proposal', 'Sponsorship or funding request', 'Appreciation and thank you', 'Invitation to an event', 'Introduction of the Foundation', 'Request for permission or a venue', 'Recommendation or reference', 'Acknowledgement of a donation', 'Offer or appointment', 'Volunteer acceptance', 'Follow-up', 'Other'];

    let query = '';
    let handoff = null; // a new document that arrives already filled in

    const org = () => D.org(A.data.letterhead);
    const signature = () => (typeof A.data.signature === 'string' ? A.data.signature : '');
    const wording = type => TYPES[type][2].replace(/\{org\}/g, org().name);
    const today = () => new Date(new Date().setHours(12, 0, 0, 0)).getTime();
    const toInput = ms => { const d = new Date(ms || Date.now()); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const fromInput = v => (v ? new Date(`${v}T12:00:00`).getTime() : today());

    // the next number after the highest one already used this year
    function nextNumber(prefix, used, sep = '-') {
        const year = new Date().getFullYear();
        const safe = `${prefix}${sep}${year}${sep}`.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
        const taken = used.map(n => String(n || '').match(new RegExp(`^${safe}(\\d+)$`))).filter(Boolean).map(m => Number(m[1]));
        return `${prefix}${sep}${year}${sep}${String((taken.length ? Math.max(...taken) : 0) + 1).padStart(3, '0')}`;
    }
    const certificateNumbers = () => A.list(A.data.certificates).map(c => c.number).concat(A.list(A.data.applications).map(a => (a.certificate || {}).number));
    const letterRefs = () => A.list(A.data.letters).map(l => l.ref);

    const newId = () => {
        const bytes = new Uint8Array(24);
        crypto.getRandomValues(bytes);
        return Array.from(bytes, b => 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'[b % 62]).join('');
    };

    /* ================================================================== */
    /* Kinds of document                                                   */
    /* ================================================================== */
    const KINDS = {
        certificate: {
            node: 'certificates', word: 'certificate', plural: 'certificates',
            fields: ['type', 'title', 'recipient', 'intro', 'citation', 'number', 'date', 'signerName', 'signerTitle', 'orientation', 'showSignature', 'email', 'phone'],
            name: d => d.recipient || 'Recipient',
            label: d => `${d.title || 'Certificate'} for ${d.recipient || 'someone'}`,
            fresh(extra) {
                const o = org();
                const type = (extra && extra.type) || 'partnership';
                return {
                    type, title: TYPES[type][0], recipient: '', intro: 'This certificate is proudly presented to', citation: wording(type), number: nextNumber(TYPES[type][1], certificateNumbers()),
                    date: today(), signerName: o.signerName, signerTitle: o.signerTitle, orientation: 'landscape', showSignature: true, email: '', phone: '', ...extra
                };
            },
            render: d => D.certificate(d, { org: org(), signature: signature() }),
            missing: d => (!String(d.recipient).trim() ? 'Enter who the certificate is for.' : !String(d.number).trim() ? 'Enter a certificate number.' : ''),
            message: (d, link) => `Dear ${d.recipient},\n\nPlease find your ${d.title} from ${org().name}${link ? ` here:\n${link}` : '. It is attached.'}\n\nCertificate No: ${d.number}\n\nWarm regards,\n${org().name}`,
            subject: d => `${d.title} from ${org().name}`
        },
        letter: {
            node: 'letters', word: 'letter', plural: 'letters',
            fields: ['purpose', 'recipientName', 'recipientTitle', 'organisation', 'address', 'email', 'phone', 'date', 'ref', 'salutation', 'subject', 'body', 'closing', 'signerName', 'signerTitle', 'showSignature'],
            name: d => d.recipientName || d.organisation || 'Recipient',
            label: d => `letter to ${d.recipientName || d.organisation || 'someone'}${d.subject ? ` about ${d.subject}` : ''}`,
            fresh(extra) {
                const o = org();
                return {
                    purpose: PURPOSES[0], recipientName: '', recipientTitle: '', organisation: '', address: '', email: '', phone: '', date: today(), ref: nextNumber('TTF', letterRefs(), '/'),
                    salutation: 'Dear Sir or Madam,', subject: '', body: '', closing: 'Yours faithfully,', signerName: o.signerName, signerTitle: o.signerTitle, showSignature: true, ...extra
                };
            },
            render: d => D.letter(d, { org: org(), signature: signature() }),
            missing: d => (!String(d.body).trim() ? 'Write the letter first.' : ''),
            message: (d, link) => `Dear ${d.recipientName || 'Sir or Madam'},\n\nPlease find our letter${d.subject ? ` about "${d.subject}"` : ''}${link ? ` here:\n${link}` : ' attached.'}\n\nWarm regards,\n${org().name}`,
            subject: d => d.subject || `A letter from ${org().name}`
        }
    };
    const blanks = d => [...new Set(Object.values(d).filter(v => typeof v === 'string').join('\n').match(/\[[^\[\]\n]{1,60}\](?!\()/g) || [])];
    const pick = (kind, d) => Object.fromEntries(KINDS[kind].fields.map(k => [k, d[k] === undefined || d[k] === null ? '' : d[k]]));

    /* ================================================================== */
    /* AI                                                                  */
    /* ================================================================== */
    function needAI() {
        if (A.ai.hasText()) return false;
        A.toast(A.isOwner() ? 'Add your DeepSeek key in Settings to use the AI writer.' : 'The AI writer is not set up yet. Ask the owner to add the key.', 'error');
        return true;
    }
    const logAI = summary => A.commit('ai_use', summary, 'ai').catch(err => console.warn(err));

    function letterDialog(current, use) {
        if (needAI()) return;
        const c = current || {};
        const opts = list => list.map(o => `<option>${esc(o)}</option>`).join('');
        const m = A.modal({
            title: 'Draft a letter with AI', wide: true,
            body: `<form>
                <div class="form-grid">
                    <label class="field"><span>To (person)</span><input name="name" maxlength="200" value="${esc(c.recipientName || '')}" placeholder="e.g. Mrs Adaeze Okonkwo"></label>
                    <label class="field"><span>Organisation</span><input name="organisation" maxlength="300" value="${esc(c.organisation || '')}"></label>
                    <label class="field"><span>Purpose</span><select name="purpose">${PURPOSES.map(p => `<option ${p === c.purpose ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></label>
                </div>
                <label class="field"><span>What should the letter say? (your main points)</span><textarea name="points" rows="4" maxlength="3000" required placeholder="e.g. We would like to run a free screening day at their school in February and need permission."></textarea></label>
                <div class="form-grid">
                    <label class="field"><span>Tone</span><select name="tone">${opts(['Formal and courteous', 'Warm and friendly', 'Persuasive'])}</select></label>
                    <label class="field"><span>Length</span><select name="words"><option value="150">Short (about 150 words)</option><option value="250" selected>Medium (about 250 words)</option><option value="400">Long (about 400 words)</option></select></label>
                </div>
                <p class="muted small">Anything the AI does not know is left in [square brackets] for you to fill in.</p>
                <div class="actions end"><button type="button" class="btn" data-close>Cancel</button><button type="submit" class="btn primary"><i class="fa-solid fa-wand-magic-sparkles"></i> Draft letter</button></div>
            </form>`
        });
        $('form', m.el).addEventListener('submit', async e => {
            e.preventDefault();
            const f = e.target.elements;
            const points = f.points.value.trim();
            if (!points) return;
            const btn = $('[type=submit]', m.el);
            A.busy(btn, true, 'Writing… this can take a minute');
            try {
                const name = f.name.value.trim(), organisation = f.organisation.value.trim(), purpose = f.purpose.value;
                const out = await A.ai.complete(`Write a letter from ${org().name} (refer to the Foundation by exactly this name).
To: ${name || '(name not given)'}${organisation ? `, ${organisation}` : ''}
Purpose: ${purpose}
Main points from the sender: ${points}
Tone: ${f.tone.value}
Length of the body: about ${f.words.value} words.
The date, the recipient's address, the signature and the signer's name are added automatically, so leave them out.
If a fact is needed but was not given (a date, amount, venue or name), write it in square brackets, for example [date].
Return JSON with: "subject" (short, no "Subject:" label), "salutation" (for example "Dear Mrs Okonkwo,"), "body" (Markdown paragraphs separated by blank lines, bullet lists only where they help, no headings, no sign-off), "closing" (for example "Yours sincerely,").`, { json: true, temperature: 0.5, maxTokens: 4000 });
                if (!out.body) throw new Error('The AI draft came back incomplete. Please try again.');
                if (!m.el.open) return;
                logAI(`Used AI to draft a letter (${purpose}) to ${name || organisation || 'a recipient'}`);
                m.close();
                use({
                    purpose, recipientName: name || c.recipientName || '', organisation,
                    subject: String(out.subject || '').slice(0, 300), salutation: String(out.salutation || 'Dear Sir or Madam,').slice(0, 200),
                    body: String(out.body).slice(0, 12000), closing: String(out.closing || 'Yours faithfully,').slice(0, 100)
                });
            } catch (err) { A.busy(btn, false); A.fail(err); }
        });
    }

    function citationDialog(data, use) {
        if (needAI()) return;
        const m = A.modal({
            title: 'Write the certificate wording with AI',
            body: `<form><label class="field"><span>What is it for?</span><textarea name="about" rows="3" required maxlength="800" placeholder="e.g. They hosted our free screening day and gave us their hall for three weekends."></textarea></label>
                <div class="actions end"><button type="button" class="btn" data-close>Cancel</button><button type="submit" class="btn primary"><i class="fa-solid fa-wand-magic-sparkles"></i> Write wording</button></div></form>`
        });
        $('form', m.el).addEventListener('submit', async e => {
            e.preventDefault();
            const btn = $('[type=submit]', m.el);
            A.busy(btn, true, 'Writing…');
            try {
                const out = await A.ai.complete(`Write the wording for a "${data.title}" given by ${org().name} to ${data.recipient || 'the recipient'}.
What it is for: ${e.target.elements.about.value.trim()}
It follows the line "${data.intro}" and the recipient's name, so it must read on from the name (start with words like "in recognition of" or "for"). One sentence, at most 45 words. Do not repeat the name. Add no facts.
Return JSON: {"citation":""}`, { json: true, temperature: 0.6, maxTokens: 600 });
                if (!out.citation) throw new Error('Nothing came back. Please try again.');
                if (!m.el.open) return;
                logAI(`Used AI to word a ${data.title}`);
                m.close();
                use(String(out.citation).slice(0, 2000));
            } catch (err) { A.busy(btn, false); A.fail(err); }
        });
    }

    /* ================================================================== */
    /* Lists                                                               */
    /* ================================================================== */
    function listView(main, tab) {
        const kind = tab === 'letters' ? 'letter' : 'certificate';
        const K = KINDS[kind];
        main.innerHTML = `<div class="page-head"><div><h2>Certificates &amp; letters</h2><p class="muted">On your own letterhead, signed by the founder. Download, print or send.</p></div>
                <div class="actions">${kind === 'letter'
                    ? '<button type="button" class="btn" data-blank><i class="fa-solid fa-file"></i> Blank letterhead</button><button type="button" class="btn" data-ai><i class="fa-solid fa-wand-magic-sparkles"></i> Draft with AI</button><a class="btn primary" href="#/documents/letter-new"><i class="fa-solid fa-plus"></i> New letter</a>'
                    : '<a class="btn primary" href="#/documents/certificate-new"><i class="fa-solid fa-plus"></i> New certificate</a>'}</div></div>
            <div class="toolbar">
                <div class="seg" role="group" aria-label="Kind"><a href="#/documents/certificates" aria-pressed="${kind === 'certificate'}"><i class="fa-solid fa-award"></i> Certificates <b data-n="certificates"></b></a><a href="#/documents/letters" aria-pressed="${kind === 'letter'}"><i class="fa-solid fa-envelope-open-text"></i> Letters <b data-n="letters"></b></a></div>
                <label class="search"><i class="fa-solid fa-magnifying-glass"></i><input type="search" placeholder="Search by name, number or subject" value="${esc(query)}" data-search aria-label="Search"></label>
            </div>
            <div class="cards" data-list>${A.loading}</div>`;
        const paint = () => {
            if (!A.loaded[K.node]) return;
            $('[data-n="certificates"]', main).textContent = A.list(A.data.certificates).length;
            $('[data-n="letters"]', main).textContent = A.list(A.data.letters).length;
            const q = query.trim().toLowerCase();
            const list = A.list(A.data[K.node])
                .filter(d => !q || [d.recipient, d.recipientName, d.organisation, d.subject, d.number, d.ref, d.title].some(v => String(v || '').toLowerCase().includes(q)))
                .sort((a, b) => A.ts(b.updatedAt) - A.ts(a.updatedAt));
            $('[data-list]', main).innerHTML = list.length ? list.map(d => `<article class="doc card ${kind}">
                    <div class="doc-top"><span class="doc-ico"><i class="fa-solid ${kind === 'letter' ? 'fa-envelope-open-text' : 'fa-award'}"></i></span><span class="badge">${esc((kind === 'letter' ? d.ref : d.number) || 'No number')}</span></div>
                    <h3>${esc(K.name(d))}</h3>
                    <p>${esc(kind === 'letter' ? d.subject || d.purpose || 'No subject' : d.title || '')}</p>
                    <p class="muted small">${esc(A.date(d.date))} · saved by ${esc(d.updatedBy || d.createdBy || 'unknown')}${d.shareId ? ' · <i class="fa-solid fa-link"></i> link shared' : ''}</p>
                    <div class="actions"><a class="btn sm primary" href="#/documents/${kind}-${esc(d.id)}"><i class="fa-solid fa-folder-open"></i> Open</a></div>
                </article>`).join('')
                : A.empty(kind === 'letter' ? 'fa-solid fa-envelope-open-text' : 'fa-solid fa-award', q ? 'Nothing matches your search.' : `No ${K.plural} yet.`);
        };
        $('[data-search]', main).addEventListener('input', e => { query = e.target.value; paint(); });
        const ai = $('[data-ai]', main);
        if (ai) ai.addEventListener('click', () => letterDialog(null, draft => { handoff = { kind: 'letter', data: { ...draft, aiAssisted: true } }; A.go('#/documents/letter-new'); }));
        const blank = $('[data-blank]', main);
        if (blank) blank.addEventListener('click', async () => {
            A.busy(blank, true, 'Preparing…');
            try {
                const pages = await D.letter({ blank: true }, { org: org() });
                const file = await D.pdfBlob(pages);
                await A.commit('letter_blank', 'Downloaded the blank letterhead', 'export');
                D.save(file, `${D.fileName(org().name)}_letterhead.pdf`);
            } catch (err) { A.fail(err); }
            A.busy(blank, false);
        });
        paint();
        return { update: keys => { if (keys.has('certificates') || keys.has('letters')) paint(); } };
    }

    /* ================================================================== */
    /* Editor                                                              */
    /* ================================================================== */
    const field = (name, label, attrs = '') => `<label class="field"><span>${label}</span><input data-f="${name}" ${attrs}></label>`;
    const forms = {
        certificate: () => `
            <section class="card pad"><h3>Certificate</h3>
                <label class="field"><span>Kind</span><select data-f="type">${Object.entries(TYPES).map(([k, t]) => `<option value="${k}">${esc(t[0].replace('Certificate of ', ''))}</option>`).join('')}</select></label>
                ${field('title', 'Heading', 'maxlength="120"')}
                ${field('recipient', 'Presented to (person or organisation)', 'maxlength="200"')}
                ${field('intro', 'Line above the name', 'maxlength="200"')}
                <label class="field"><span>Wording</span><textarea data-f="citation" rows="4" maxlength="600"></textarea></label>
                <button type="button" class="btn sm" data-ai="citation"><i class="fa-solid fa-wand-magic-sparkles"></i> Write wording with AI</button>
            </section>
            <section class="card pad"><h3>Details</h3>
                <div class="form-grid">${field('date', 'Date', 'type="date"')}${field('number', 'Certificate number', 'maxlength="60"')}
                <label class="field"><span>Shape</span><select data-f="orientation"><option value="landscape">Landscape</option><option value="portrait">Portrait</option></select></label></div>
                <div class="form-grid">${field('signerName', 'Signed by', 'maxlength="120"')}${field('signerTitle', 'Their title', 'maxlength="120"')}</div>
                <label class="check"><input type="checkbox" data-f="showSignature"> Include the founder's signature</label>
                <div class="form-grid">${field('email', 'Their email (for sending)', 'type="email" maxlength="300"')}${field('phone', 'Their WhatsApp number', 'maxlength="60"')}</div>
            </section>`,
        letter: () => `
            <section class="card pad"><h3>Who it is to</h3>
                <label class="field"><span>Purpose</span><select data-f="purpose">${PURPOSES.map(p => `<option>${esc(p)}</option>`).join('')}</select></label>
                <div class="form-grid">${field('recipientName', 'Name', 'maxlength="200"')}${field('recipientTitle', 'Position', 'maxlength="200"')}</div>
                ${field('organisation', 'Organisation', 'maxlength="300"')}
                <label class="field"><span>Address</span><textarea data-f="address" rows="2" maxlength="600"></textarea></label>
                <div class="form-grid">${field('email', 'Their email', 'type="email" maxlength="300"')}${field('phone', 'Their WhatsApp number', 'maxlength="60"')}</div>
            </section>
            <section class="card pad"><h3>The letter</h3>
                <button type="button" class="btn primary" data-ai="letter"><i class="fa-solid fa-wand-magic-sparkles"></i> Draft with AI</button>
                <div class="form-grid" style="margin-top:14px">${field('date', 'Date', 'type="date"')}${field('ref', 'Our reference', 'maxlength="60"')}</div>
                ${field('salutation', 'Greeting', 'maxlength="200"')}
                ${field('subject', 'Subject', 'maxlength="300"')}
                <label class="field"><span>Body (blank line between paragraphs, **bold**, - lists)</span><textarea data-f="body" rows="14" maxlength="12000"></textarea></label>
                <div class="send-row"><button type="button" class="btn sm" data-ai="improve">Improve with AI</button><button type="button" class="btn sm" data-ai="formal">More formal</button><button type="button" class="btn sm" data-ai="shorter">Shorter</button><button type="button" class="btn sm" data-ai="undo" hidden><i class="fa-solid fa-rotate-left"></i> Undo AI change</button></div>
                <div class="form-grid" style="margin-top:14px">${field('closing', 'Closing', 'maxlength="100"')}${field('signerName', 'Signed by', 'maxlength="120"')}${field('signerTitle', 'Their title', 'maxlength="120"')}</div>
                <label class="check"><input type="checkbox" data-f="showSignature"> Include the founder's signature</label>
            </section>`
    };

    function editorView(main, kind, key) {
        const K = KINDS[kind];
        const isNew = key === 'new';
        const id = isNew ? A.newId(K.node) : key;
        const path = `${K.node}/${id}`;
        let base = null, doc = null, built = false, snapshot = '', busy = false, drawing = 0, pages = [], timer = null, undo = null;

        const needed = () => A.loaded[K.node] && A.loaded.signature && A.loaded.letterhead && (kind !== 'certificate' || !A.can('volunteers') || A.loaded.applications);
        const state = () => JSON.stringify(pick(kind, doc));
        const dirty = () => built && state() !== snapshot;
        const read = () => {
            $$('[data-f]', main).forEach(el => {
                const k = el.dataset.f;
                doc[k] = el.type === 'checkbox' ? el.checked : k === 'date' ? fromInput(el.value) : el.value;
            });
            return doc;
        };
        const write = () => {
            $$('[data-f]', main).forEach(el => {
                const k = el.dataset.f, v = doc[k];
                if (el.type === 'checkbox') el.checked = v !== false;
                else if (k === 'date') el.value = toInput(v);
                else el.value = v == null ? '' : v;
            });
        };

        function start() {
            if (built || !needed()) return;
            const stored = (A.data[K.node] || {})[id];
            if (!isNew && !stored) { main.innerHTML = A.empty('fa-solid fa-file', `This ${K.word} no longer exists.`, `<a class="btn" href="#/documents/${K.plural}">Back</a>`); return; }
            const given = isNew && handoff && handoff.kind === kind ? handoff.data : null;
            handoff = null;
            base = stored ? { ...stored } : null;
            doc = stored ? { ...stored } : K.fresh(given || {});
            build();
            built = true;
            snapshot = given ? '' : state();
        }

        function build() {
            main.innerHTML = `<div class="page-head"><a class="btn sm" href="#/documents/${K.plural}"><i class="fa-solid fa-arrow-left"></i> All ${K.plural}</a><span class="muted small" data-saved></span></div>
                <div class="studio">
                    <div class="studio-form">${forms[kind]()}</div>
                    <div class="studio-preview">
                        <section class="card pad">
                            <div class="send-row">
                                <button type="button" class="btn primary" data-do="save"><i class="fa-solid fa-floppy-disk"></i> Save</button>
                                <button type="button" class="btn good" data-do="send"><i class="fa-solid fa-paper-plane"></i> Send</button>
                                <button type="button" class="btn" data-do="pdf"><i class="fa-solid fa-file-pdf"></i> PDF</button>
                                <button type="button" class="btn" data-do="png"><i class="fa-solid fa-image"></i> Picture</button>
                                <button type="button" class="btn" data-do="print"><i class="fa-solid fa-print"></i> Print</button>
                                <button type="button" class="btn danger-text" data-do="delete"><i class="fa-solid fa-trash"></i> Delete</button>
                            </div>
                            ${signature() ? '' : `<p class="notice warn" style="margin:14px 0 0"><i class="fa-solid fa-signature"></i> No signature has been uploaded yet.${A.isOwner() ? ' <a class="link" href="#/settings">Upload it in Settings</a>' : ' Ask the owner to upload it in Settings.'}</p>`}
                        </section>
                        <div class="paper-stack" data-paper aria-label="Preview"><span style="color:#fff"><i class="fa-solid fa-spinner fa-spin"></i> Drawing…</span></div>
                    </div>
                </div>`;
            write();
            footer();
            draw();
        }

        function footer() {
            $('[data-saved]', main).textContent = base ? `Saved ${A.ago(base.updatedAt)} by ${base.updatedBy || 'unknown'}` : 'Not saved yet';
            $('[data-do="delete"]', main).hidden = !base;
        }

        async function draw() {
            const mine = ++drawing;
            try {
                const made = await K.render({ ...doc });
                if (mine !== drawing || !main.isConnected) return;
                pages = made;
                made.forEach(c => c.classList.toggle('wide', c.width > c.height));
                $('[data-paper]', main).replaceChildren(...made);
            } catch (err) { console.error(err); }
        }
        const redraw = () => { clearTimeout(timer); timer = setTimeout(draw, 300); };

        // one saved copy, with its log entry; the shared link (if any) is brought up to date too
        async function save(quiet) {
            read();
            const problem = K.missing(doc);
            if (problem) { A.toast(problem, 'error'); return false; }
            if (kind === 'certificate') {
                const number = doc.number.trim();
                const clash = A.list(A.data.certificates).find(c => c.id !== id && c.number === number);
                if (clash) { A.toast(`Number ${number} was already given to ${clash.recipient}.`, 'error'); return false; }
            }
            if (base && !dirty()) return true;
            const stored = (A.data[K.node] || {})[id];
            if (base && stored && stored.updatedBy !== A.user.email && A.ts(stored.updatedAt) > A.ts(base.updatedAt)) {
                if (!await A.confirm(`${stored.updatedBy} changed this while you were editing. Replace their version with yours?`, { ok: 'Replace', danger: true })) return false;
            }
            const record = {
                ...pick(kind, doc),
                createdAt: (base && base.createdAt) || A.TS, createdBy: (base && base.createdBy) || A.user.email,
                updatedAt: A.TS, updatedBy: A.user.email
            };
            const shareId = (stored && stored.shareId) || (base && base.shareId);
            if (shareId) record.shareId = shareId;
            if ((base && base.aiAssisted) || doc.aiAssisted) record.aiAssisted = true;
            const updates = { [path]: record };
            let target = path;
            if (kind === 'certificate' && doc.applicationId) {
                record.applicationId = doc.applicationId;
                const app = A.can('volunteers') && (A.data.applications || {})[doc.applicationId];
                if (app) {
                    target = `applications/${doc.applicationId}`;
                    updates[`applications/${doc.applicationId}/certificate`] = { number: record.number, issuedAt: (app.certificate && app.certificate.issuedAt) || A.TS, by: (app.certificate && app.certificate.by) || A.user.email, id };
                }
            }
            const verb = base ? 'Updated' : kind === 'certificate' ? 'Issued' : 'Wrote';
            await A.commit(`${kind}_${base ? 'edit' : kind === 'certificate' ? 'award' : 'write'}`, `${verb} the ${K.label(record)}${kind === 'certificate' ? ` (${record.number})` : ''}`, target, updates);
            base = (await A.db.ref(path).once('value')).val();
            doc = { ...doc, ...base };
            snapshot = state();
            if (isNew) A.replaceHash(`#/documents/${kind}-${id}`);
            if (shareId) await A.commit('share_update', `Updated the shared copy of the ${K.label(doc)}`, path, { [`shared/${shareId}`]: sharedCopy() });
            footer();
            if (!quiet) A.ok('Saved');
            return true;
        }

        const sharedCopy = () => {
            const copy = { kind, source: path, createdAt: A.TS, data: pick(kind, doc), org: org() };
            delete copy.data.email;
            delete copy.data.phone;
            if (doc.showSignature !== false && signature()) copy.signature = signature();
            return copy;
        };

        async function ready() {
            read();
            const left = blanks(pick(kind, doc));
            if (left.length && !await A.confirm(`These still need filling in: ${left.join(', ')}. Continue anyway?`, { ok: 'Continue' })) return false;
            if (!await save(true)) return false;
            pages = await K.render({ ...doc });
            return true;
        }
        const fileBase = () => D.fileName(`${K.word}_${K.name(doc)}_${kind === 'certificate' ? doc.number : doc.ref}`);
        const note = (action, words) => A.commit(`${kind}_${action}`, `${words} the ${K.label(doc)}`, path);

        async function sendDialog() {
            const file = new File([await D.pdfBlob(pages)], `${fileBase()}.pdf`, { type: 'application/pdf' });
            const canShare = !!(navigator.canShare && navigator.canShare({ files: [file] }));
            const linkFor = shareId => new URL(`document.html?id=${shareId}`, location.href.split('#')[0]).href;
            let link = base && base.shareId ? linkFor(base.shareId) : '';
            const m = A.modal({
                title: `Send to ${K.name(doc)}`,
                body: `<div class="form-grid"><label class="field"><span>WhatsApp number</span><input data-s="phone" value="${esc(doc.phone || '')}" inputmode="tel"></label><label class="field"><span>Email</span><input data-s="email" type="email" value="${esc(doc.email || '')}"></label></div>
                    <label class="field"><span>Message</span><textarea data-s="text" rows="8"></textarea></label>
                    <div data-linked></div>
                    <h4>Or send the file itself</h4>
                    <div class="send-row">${canShare ? '<button type="button" class="btn" data-share><i class="fa-solid fa-share-nodes"></i> Share the PDF</button>' : ''}<button type="button" class="btn" data-get><i class="fa-solid fa-download"></i> Download PDF to attach</button></div>`
            });
            const text = $('[data-s="text"]', m.el);
            let mine = false; // the admin edited the message: keep their words
            text.addEventListener('input', () => { mine = true; sync(); });
            const sync = () => {
                const wa = A.waNumber($('[data-s="phone"]', m.el).value);
                const mail = $('[data-s="email"]', m.el).value.trim();
                const w = $('[data-go="whatsapp"]', m.el), e = $('[data-go="email"]', m.el);
                if (w) w.href = `https://wa.me/${wa}?text=${encodeURIComponent(text.value)}`;
                if (e) e.href = `mailto:${encodeURIComponent(mail).replace('%40', '@')}?subject=${encodeURIComponent(K.subject(doc))}&body=${encodeURIComponent(text.value)}`;
            };
            const paint = () => {
                if (!mine) text.value = K.message(doc, link);
                $('[data-linked]', m.el).innerHTML = link
                    ? `<p class="notice good"><i class="fa-solid fa-link"></i> <span style="overflow-wrap:anywhere">${esc(link)}</span></p>
                        <div class="send-row"><a class="btn good" data-go="whatsapp" target="_blank" rel="noopener"><i class="fa-brands fa-whatsapp"></i> Send on WhatsApp</a><a class="btn primary" data-go="email"><i class="fa-solid fa-envelope"></i> Send by email</a><button type="button" class="btn" data-copy><i class="fa-solid fa-copy"></i> Copy link</button><button type="button" class="btn danger-text" data-unshare><i class="fa-solid fa-link-slash"></i> Stop sharing</button></div>`
                    : `<p class="notice warn"><i class="fa-solid fa-circle-info"></i> <span>WhatsApp and email open from here with a private link to this ${K.word}. Anyone who has the link can open it, and you can stop sharing at any time.</span></p>
                        <button type="button" class="btn good" data-link><i class="fa-solid fa-link"></i> Create the link</button>`;
                sync();
            };
            $$('[data-s="phone"],[data-s="email"]', m.el).forEach(i => i.addEventListener('input', sync));
            m.el.addEventListener('click', async e => {
                const b = e.target.closest('button, a[data-go]');
                if (!b) return;
                try {
                    if (b.hasAttribute('data-link')) {
                        A.busy(b, true, 'Creating…');
                        const shareId = newId();
                        await A.commit('share_create', `Created a share link for the ${K.label(doc)}`, path, { [`${path}/shareId`]: shareId, [`shared/${shareId}`]: sharedCopy() });
                        base = { ...base, shareId };
                        doc.shareId = shareId;
                        link = linkFor(shareId);
                        mine = false;
                        paint();
                    } else if (b.hasAttribute('data-unshare')) {
                        const shareId = base.shareId;
                        await A.commit('share_stop', `Stopped sharing the ${K.label(doc)}`, path, { [`${path}/shareId`]: null, [`shared/${shareId}`]: null });
                        delete base.shareId;
                        delete doc.shareId;
                        link = '';
                        mine = false;
                        paint();
                        A.ok('The link no longer works.');
                    } else if (b.dataset.go) {
                        if (b.dataset.go === 'whatsapp' && !A.waNumber($('[data-s="phone"]', m.el).value)) A.toast('No number entered: WhatsApp will ask you to choose a chat.');
                        note('send', `Sent by ${b.dataset.go === 'whatsapp' ? 'WhatsApp' : 'email'}`).catch(A.fail);
                    } else if (b.hasAttribute('data-copy')) {
                        if (await A.copy(link)) A.ok('Link copied');
                    } else if (b.hasAttribute('data-get')) {
                        await note('download', 'Downloaded');
                        D.save(file, file.name);
                    } else if (b.hasAttribute('data-share')) {
                        await navigator.share({ files: [file], title: K.subject(doc), text: mine ? text.value : K.message(doc, '') });
                        await note('send', 'Shared the file of');
                    }
                } catch (err) { A.busy(b, false); if (!err || err.name !== 'AbortError') A.fail(err); }
            });
            paint();
        }

        async function act(what, btn) {
            if (busy) return;
            busy = true;
            A.busy(btn, true, what === 'save' ? 'Saving…' : 'Preparing…');
            try {
                if (what === 'save') await save(false);
                else if (what === 'delete') {
                    if (await A.confirm(`Delete this ${K.word}? ${base.shareId ? 'Its shared link will stop working. ' : ''}This cannot be undone.`, { ok: 'Delete', danger: true })) {
                        const updates = { [path]: null };
                        if (base.shareId) updates[`shared/${base.shareId}`] = null;
                        const appId = base.applicationId;
                        const app = appId && A.can('volunteers') && (A.data.applications || {})[appId];
                        await A.commit(`${kind}_delete`, `Deleted the ${K.label(base)}`, path, updates);
                        if (app && app.certificate && app.certificate.id === id) await A.commit('certificate_delete', `Removed the certificate from the application of ${app.fullName}`, `applications/${appId}`, { [`applications/${appId}/certificate`]: null });
                        snapshot = state();
                        A.ok('Deleted');
                        busy = false;
                        A.go(`#/documents/${K.plural}`);
                        return;
                    }
                } else if (await ready()) {
                    if (what === 'pdf') { const blob = await D.pdfBlob(pages); await note('download', 'Downloaded'); D.save(blob, `${fileBase()}.pdf`); }
                    else if (what === 'png') {
                        const blobs = [];
                        for (const page of pages) blobs.push(await D.pngBlob(page));
                        await note('download', 'Downloaded');
                        blobs.forEach((blob, i) => D.save(blob, `${fileBase()}${blobs.length > 1 ? `_page${i + 1}` : ''}.png`));
                    } else if (what === 'print') { await note('print', 'Printed'); await D.print(pages); }
                    else if (what === 'send') await sendDialog();
                }
            } catch (err) { A.fail(err); }
            busy = false;
            A.busy(btn, false);
        }

        async function aiEdit(what, btn) {
            read();
            const box = $('[data-f="body"]', main), undoButton = $('[data-ai="undo"]', main);
            if (what === 'undo') { if (undo !== null) { box.value = undo; undo = null; undoButton.hidden = true; read(); redraw(); } return; }
            if (needAI()) return;
            if (!doc.body.trim()) { A.toast('Write or draft the letter first.', 'error'); return; }
            const how = { improve: 'Improve the clarity and flow.', formal: 'Make it more formal and courteous.', shorter: 'Make it about one third shorter.' }[what];
            A.busy(btn, true, 'Working…');
            try {
                const text = await A.ai.complete(`${how} This is the body of a letter from ${org().name}. Keep every fact, name, number and anything in [square brackets]. Keep the Markdown. Reply with the body only.\n\n${doc.body}`, { temperature: 0.4, maxTokens: 6000 });
                if (main.isConnected) { undo = box.value; box.value = text.slice(0, 12000); undoButton.hidden = false; doc.aiAssisted = true; read(); redraw(); logAI(`Used AI to edit the ${K.label(doc)}`); }
            } catch (err) { A.fail(err); }
            A.busy(btn, false);
        }

        main.addEventListener('input', e => {
            if (!e.target.matches('[data-f]') || !built) return;
            read();
            redraw();
        });
        main.addEventListener('change', e => {
            if (!e.target.matches('[data-f]') || !built) return;
            if (e.target.dataset.f === 'type') {
                // change heading, wording and number together, unless the admin rewrote them
                const before = doc.type, type = e.target.value;
                read();
                if (doc.title === TYPES[before][0]) doc.title = TYPES[type][0];
                if (doc.citation === wording(before)) doc.citation = wording(type);
                if (!base) doc.number = nextNumber(TYPES[type][1], certificateNumbers());
                write();
            } else read();
            redraw();
        });
        main.addEventListener('click', e => {
            const b = e.target.closest('button');
            if (!b || !built) return;
            if (b.dataset.do) act(b.dataset.do, b);
            else if (b.dataset.ai === 'citation') citationDialog(read(), text => { doc.citation = text; doc.aiAssisted = true; write(); redraw(); });
            else if (b.dataset.ai === 'letter') letterDialog(read(), draft => { Object.assign(doc, draft, { aiAssisted: true }); write(); redraw(); A.ok('Draft ready. Read it carefully and fill in anything in [brackets].'); });
            else if (b.dataset.ai) aiEdit(b.dataset.ai, b);
        });

        main.innerHTML = A.loading;
        start();
        return {
            update: keys => {
                if (!built) { start(); return; }
                if (keys.has('signature') || keys.has('letterhead')) redraw();
            },
            dirty,
            canLeave: () => (dirty() ? A.confirm('You have changes that are not saved. Leave anyway?', { ok: 'Leave', danger: true }) : Promise.resolve(true)),
            destroy: () => clearTimeout(timer)
        };
    }

    // from the Volunteers page: open this person's certificate, or start one already filled in
    A.volunteerCertificate = app => {
        const made = app.certificate && app.certificate.id && (A.data.certificates || {})[app.certificate.id];
        if (made) { A.go(`#/documents/certificate-${app.certificate.id}`); return; }
        const extra = { type: 'volunteering', recipient: app.fullName, email: app.email || '', phone: app.phone || '', applicationId: app.id };
        if (app.certificate) { extra.number = app.certificate.number; extra.date = app.certificate.issuedAt; }
        handoff = { kind: 'certificate', data: extra };
        A.go('#/documents/certificate-new');
    };

    A.register({
        id: 'documents', label: 'Certificates & letters', group: 'Content', icon: 'fa-solid fa-award', need: ['documents'],
        mount(main, param) {
            const m = String(param || '').match(/^(certificate|letter)-(.+)$/);
            return m ? editorView(main, m[1], m[2]) : listView(main, param);
        }
    });
})();
