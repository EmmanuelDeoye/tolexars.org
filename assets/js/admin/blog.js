// Tolexars admin — blog: drafts, publishing, cover pictures and the AI writer.
(function () {
    'use strict';
    const A = window.TLXA;
    const { esc, $, $$ } = A;
    const MD = window.TLXMarkdown;

    const SITE = 'https://www.tolexars.com.ng';
    const CATEGORIES = ['News', 'Therapy', 'Parenting', 'Inclusion', 'Outreach', 'Health', 'Stories'];
    const PHOTOS = ['therapy', 'openview', 'inter', 'first', 'blue', 'assess', 'hello', 'ph', 'nta', 'oifn', 'social-ig1', 'social-ig2', 'social-ig3', 'social-tt1', 'social-tt2', 'social-tt3', 'social-oifn']
        .map(n => `assets/img/web/${n}.jpg`);

    let filter = 'all';
    let query = '';
    let handoff = null; // a draft made by the AI, on its way to the editor

    const slugify = t => String(t || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '') || 'post';
    const uniqueSlug = (title, id) => {
        const taken = new Set(A.list(A.data.posts).filter(p => p.id !== id).map(p => p.slug));
        const base = slugify(title);
        let slug = base;
        for (let i = 2; taken.has(slug); i++) slug = `${base}-${i}`;
        return slug;
    };
    const coverSrc = p => (p.cover === 'db' ? p.coverData || '' : p.cover || '');

    // Makes a picture small enough to live in the database
    async function shrink(blob) {
        let bitmap;
        try { bitmap = await createImageBitmap(blob); } catch (e) { throw new Error('That file is not a picture this browser can read. Try a JPG or PNG.'); }
        const canvas = document.createElement('canvas');
        for (const width of [1280, 960, 720, 560]) {
            const scale = Math.min(1, width / bitmap.width);
            canvas.width = Math.max(1, Math.round(bitmap.width * scale));
            canvas.height = Math.max(1, Math.round(bitmap.height * scale));
            const g = canvas.getContext('2d');
            g.fillStyle = '#fff';
            g.fillRect(0, 0, canvas.width, canvas.height);
            g.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
            for (const quality of [0.82, 0.68, 0.55]) {
                let url = canvas.toDataURL('image/webp', quality);
                if (!url.startsWith('data:image/webp')) url = canvas.toDataURL('image/jpeg', quality);
                if (url.length < 420000) return url;
            }
        }
        throw new Error('That picture is too detailed to shrink. Try another one.');
    }

    function needAI() {
        if (A.ai.hasText()) return false;
        A.toast(A.isOwner() ? 'Add your DeepSeek key in Settings to use the AI writer.' : 'The AI writer is not set up yet. Ask the owner to add the key.', 'error');
        return true;
    }
    const logAI = summary => A.commit('ai_use', summary, 'ai').catch(err => console.warn(err));

    /* ---------- write with AI ---------- */
    function writeDialog(prefill = '') {
        if (needAI()) return;
        const opts = list => list.map(o => `<option>${esc(o)}</option>`).join('');
        const m = A.modal({
            title: 'Write a post with AI',
            body: `<form>
                <label class="field"><span>What should it be about?</span><textarea name="topic" rows="3" required maxlength="600" placeholder="e.g. How occupational therapy helps a child learn to dress themselves">${esc(prefill)}</textarea></label>
                <div class="form-grid">
                    <label class="field"><span>Reader</span><select name="reader">${opts(['Parents and caregivers', 'The general public', 'Teachers and schools', 'Partners and donors', 'Volunteers'])}</select></label>
                    <label class="field"><span>Tone</span><select name="tone">${opts(['Warm and encouraging', 'Clear and informative', 'A call for support', 'News announcement'])}</select></label>
                    <label class="field"><span>Length</span><select name="words"><option value="350">Short (about 350 words)</option><option value="600" selected>Medium (about 600 words)</option><option value="900">Long (about 900 words)</option></select></label>
                </div>
                <label class="field"><span>Facts that must be included (optional)</span><textarea name="facts" rows="3" maxlength="2000" placeholder="Dates, places, names you have permission to use…"></textarea></label>
                <p class="muted small">The AI only drafts. Read it, correct it, then publish it yourself.</p>
                <div class="actions end"><button type="button" class="btn" data-close>Cancel</button><button type="submit" class="btn primary"><i class="fa-solid fa-wand-magic-sparkles"></i> Write draft</button></div>
            </form>`
        });
        $('form', m.el).addEventListener('submit', async e => {
            e.preventDefault();
            const f = e.target.elements;
            const topic = f.topic.value.trim();
            if (!topic) return;
            const btn = e.submitter || $('[type=submit]', m.el);
            A.busy(btn, true, 'Writing… this can take a minute');
            try {
                const out = await A.ai.complete(`Write a blog post for the Tolexars Foundation website.
Topic: ${topic}
Reader: ${f.reader.value}
Tone: ${f.tone.value}
Length of the body: about ${f.words.value} words.
${f.facts.value.trim() ? `Facts to include exactly, without adding to them: ${f.facts.value.trim()}` : ''}
Return JSON with these keys: "title" (under 80 characters), "excerpt" (one or two sentences, under 180 characters), "category" (one of: ${CATEGORIES.join(', ')}), "body" (Markdown with ## subheadings; do not repeat the title).`, { json: true, maxTokens: 5000 });
                if (!out.title || !out.body) throw new Error('The AI draft came back incomplete. Please try again.');
                if (!m.el.open) return; // closed while waiting: leave the page as it is
                handoff = { title: String(out.title).slice(0, 200), excerpt: String(out.excerpt || '').slice(0, 300), category: CATEGORIES.includes(out.category) ? out.category : '', body: String(out.body).slice(0, 60000), aiAssisted: true };
                logAI(`Used AI to draft a blog post: ${handoff.title}`);
                m.close();
                A.go('#/blog/new');
                A.ok('Draft ready. Read it carefully before publishing.');
            } catch (err) { A.busy(btn, false); A.fail(err); }
        });
    }

    function ideasDialog() {
        if (needAI()) return;
        const m = A.modal({
            title: 'Post ideas', wide: true,
            body: `<form class="inline-form"><label class="field grow"><span>Theme or season (optional)</span><input name="theme" maxlength="200" placeholder="e.g. Back to school, World Down Syndrome Day"></label><button type="submit" class="btn primary"><i class="fa-solid fa-lightbulb"></i> Suggest</button></form><div data-ideas></div>`
        });
        $('form', m.el).addEventListener('submit', async e => {
            e.preventDefault();
            const btn = $('[type=submit]', m.el);
            A.busy(btn, true, 'Thinking…');
            try {
                const theme = e.target.elements.theme.value.trim();
                const titles = A.list(A.data.posts).map(p => p.title).slice(0, 40).join('; ');
                const out = await A.ai.complete(`Suggest 6 different blog post ideas for Tolexars Foundation.${theme ? ` Theme: ${theme}.` : ''}${titles ? ` Do not repeat these existing posts: ${titles}.` : ''}
Return JSON: {"ideas":[{"title":"","angle":"one sentence on what the post would cover"}]}`, { json: true, maxTokens: 1500 });
                const ideas = (Array.isArray(out.ideas) ? out.ideas : []).filter(i => i && i.title);
                $('[data-ideas]', m.el).innerHTML = ideas.length ? `<ul class="rows">${ideas.map((i, n) => `<li><span class="row-line"><span class="grow"><strong>${esc(i.title)}</strong><small>${esc(i.angle || '')}</small></span><button type="button" class="btn sm" data-use="${n}">Write this</button></span></li>`).join('')}</ul>` : '<p class="muted">No ideas came back. Try again.</p>';
                $$('[data-use]', m.el).forEach(b => b.addEventListener('click', () => { const i = ideas[Number(b.dataset.use)]; m.close(); writeDialog(`${i.title}. ${i.angle || ''}`); }));
                logAI('Asked AI for blog post ideas');
            } catch (err) { A.fail(err); }
            A.busy(btn, false);
        });
    }

    async function captions(post, btn) {
        if (needAI()) return;
        if (!post.title || !post.body) { A.toast('Write the post first.', 'error'); return; }
        A.busy(btn, true, 'Writing captions…');
        try {
            const out = await A.ai.complete(`Write social media captions that share this blog post. Do not include any web link.
Title: ${post.title}
Post: ${MD.plain(post.body).slice(0, 4000)}
Return JSON: {"instagram":"with 4 to 6 hashtags","facebook":"","tiktok":"short, with hashtags","whatsapp":"one or two sentences"}`, { json: true, maxTokens: 1500 });
            const link = post.status === 'published' && post.slug ? `${SITE}/blog.html?post=${post.slug}` : '';
            const items = [['instagram', 'Instagram'], ['facebook', 'Facebook'], ['tiktok', 'TikTok'], ['whatsapp', 'WhatsApp']].filter(([k]) => out[k]);
            const m = A.modal({
                title: 'Social media captions', wide: true,
                body: `${link ? '' : '<p class="notice warn"><i class="fa-solid fa-circle-info"></i> Publish the post to add its link to these captions.</p>'}${items.map(([k, label]) => `<label class="field"><span>${label}</span><textarea rows="5" data-cap="${k}">${esc(link ? `${out[k]}\n\n${link}` : out[k])}</textarea></label><div class="actions end"><button type="button" class="btn sm" data-copy="${k}"><i class="fa-solid fa-copy"></i> Copy ${label}</button></div>`).join('')}`
            });
            $$('[data-copy]', m.el).forEach(b => b.addEventListener('click', async () => {
                const box = $(`[data-cap="${b.dataset.copy}"]`, m.el);
                if (await A.copy(box.value)) A.ok('Copied'); else box.select();
            }));
            logAI(`Used AI to write social captions for: ${post.title}`);
        } catch (err) { A.fail(err); }
        A.busy(btn, false);
    }

    /* ---------- deleting and publishing ---------- */
    async function removePost(post) {
        if (!await A.confirm(`Delete "${post.title}"? ${post.status === 'published' ? 'It will disappear from the website. ' : ''}This cannot be undone.`, { ok: 'Delete', danger: true })) return false;
        const id = post.id;
        try {
            await A.commit('post_delete', `Deleted the blog post: ${post.title}`, `posts/${id}`, {
                [`posts/${id}`]: null, [`blog/list/${id}`]: null, [`blog/body/${id}`]: null, [`blog/cover/${id}`]: null, [`blogViews/${id}`]: null
            });
            A.ok('Post deleted');
            return true;
        } catch (err) { A.fail(err); return false; }
    }

    /* ---------- list ---------- */
    function listView(main) {
        main.innerHTML = `<div class="page-head"><div><h2>Blog</h2><p class="muted">Stories and advice for the website. <a class="link" href="blog.html" target="_blank" rel="noopener">Open the public blog</a></p></div>
                <div class="actions"><button type="button" class="btn" data-ideas><i class="fa-solid fa-lightbulb"></i> Ideas</button><button type="button" class="btn" data-ai><i class="fa-solid fa-wand-magic-sparkles"></i> Write with AI</button><a class="btn primary" href="#/blog/new"><i class="fa-solid fa-plus"></i> New post</a></div></div>
            <div class="toolbar">
                <div class="seg" role="group" aria-label="Show">${[['all', 'All'], ['published', 'Published'], ['draft', 'Drafts']].map(([v, t]) => `<button type="button" data-filter="${v}" aria-pressed="${filter === v}">${t}</button>`).join('')}</div>
                <label class="search"><i class="fa-solid fa-magnifying-glass"></i><input type="search" placeholder="Search posts" value="${esc(query)}" data-search aria-label="Search posts"></label>
            </div>
            <div class="cards" data-list>${A.loading}</div>`;
        const paint = () => {
            if (!A.loaded.posts) return;
            const views = A.data.blogViews || {};
            const q = query.trim().toLowerCase();
            const posts = A.list(A.data.posts)
                .filter(p => (filter === 'all' || p.status === filter) && (!q || [p.title, p.category, p.author, p.excerpt].some(v => String(v || '').toLowerCase().includes(q))))
                .sort((a, b) => A.ts(b.updatedAt) - A.ts(a.updatedAt));
            $('[data-list]', main).innerHTML = posts.length ? posts.map(p => `<article class="post card" data-id="${esc(p.id)}">
                    <a class="post-cover" href="#/blog/${esc(p.id)}" tabindex="-1" aria-hidden="true">${coverSrc(p) ? `<img src="${esc(coverSrc(p))}" alt="" loading="lazy">` : '<i class="fa-solid fa-image"></i>'}</a>
                    <div class="post-info"><span class="badge ${p.status === 'published' ? 'good' : 'warn'}">${p.status === 'published' ? 'Published' : 'Draft'}</span>
                        <h3><a href="#/blog/${esc(p.id)}">${esc(p.title)}</a></h3>
                        <p class="muted small">${esc(p.category || 'No category')} · ${esc(p.author || '')} · edited ${esc(A.ago(p.updatedAt))}${p.status === 'published' ? ` · ${Number(views[p.id]) || 0} reads` : ''}</p>
                        <div class="actions"><a class="btn sm" href="#/blog/${esc(p.id)}"><i class="fa-solid fa-pen"></i> Edit</a>${p.status === 'published' ? `<a class="btn sm" href="blog.html?post=${encodeURIComponent(p.slug)}" target="_blank" rel="noopener"><i class="fa-solid fa-up-right-from-square"></i> View</a>` : ''}<button type="button" class="btn sm danger-text" data-delete aria-label="Delete post"><i class="fa-solid fa-trash"></i></button></div>
                    </div></article>`).join('')
                : A.empty('fa-solid fa-newspaper', q ? 'Nothing matches your search.' : 'No posts here yet. Write the first one.');
        };
        $('[data-search]', main).addEventListener('input', e => { query = e.target.value; paint(); });
        $('[data-ai]', main).addEventListener('click', () => writeDialog());
        $('[data-ideas]', main).addEventListener('click', ideasDialog);
        main.addEventListener('click', e => {
            const f = e.target.closest('[data-filter]');
            if (f) { filter = f.dataset.filter; $$('[data-filter]', main).forEach(x => x.setAttribute('aria-pressed', String(x === f))); paint(); return; }
            if (e.target.closest('[data-delete]')) {
                const id = e.target.closest('[data-id]').dataset.id;
                removePost({ ...A.data.posts[id], id });
            }
        });
        paint();
        return { update: keys => { if (keys.has('posts') || keys.has('blogViews')) paint(); } };
    }

    /* ---------- editor ---------- */
    function editorView(main, param) {
        const isNew = param === 'new';
        const id = isNew ? A.newId('posts') : param;
        let base = null;      // the post as last saved
        let post = null;      // what is on screen
        let built = false, saving = false, snapshot = '', undo = null, warned = 0;

        const field = name => $(`[data-f="${name}"]`, main);
        const read = () => {
            ['title', 'excerpt', 'category', 'author', 'body'].forEach(k => { post[k] = field(k).value; });
            return post;
        };
        const state = () => JSON.stringify([post.title, post.excerpt, post.category, post.author, post.body, post.cover, post.cover === 'db' ? post.coverData : '']);
        const dirty = () => built && state() !== snapshot;

        function start() {
            if (built || !A.loaded.posts) return;
            const stored = (A.data.posts || {})[id];
            if (!isNew && !stored) { main.innerHTML = A.empty('fa-solid fa-newspaper', 'This post no longer exists.', '<a class="btn" href="#/blog">Back to the blog</a>'); return; }
            const me = A.user.displayName || 'Tolexars Foundation';
            const given = isNew ? handoff : null;
            handoff = null;
            base = stored ? { ...stored } : null;
            post = { title: '', excerpt: '', category: '', author: me, body: '', cover: '', coverData: '', status: 'draft', ...(stored || {}) };
            if (given) Object.assign(post, given);
            build();
            built = true;
            snapshot = given ? '' : state(); // an AI draft counts as unsaved work
        }

        function build() {
            main.innerHTML = `<div class="page-head"><a class="btn sm" href="#/blog"><i class="fa-solid fa-arrow-left"></i> All posts</a><span class="muted small" data-saved></span></div>
            <div class="editor">
                <section class="card pad editor-main">
                    <label class="field"><span>Title</span><input data-f="title" maxlength="200" class="big" placeholder="Give it a clear title" value="${esc(post.title)}"></label>
                    <label class="field"><span>Short summary</span><textarea data-f="excerpt" rows="2" maxlength="300" placeholder="Shown on the blog list and when the link is shared">${esc(post.excerpt)}</textarea></label>
                    <div class="form-grid">
                        <label class="field"><span>Category</span><input data-f="category" list="cats" maxlength="60" value="${esc(post.category)}"><datalist id="cats">${CATEGORIES.map(c => `<option value="${c}">`).join('')}</datalist></label>
                        <label class="field"><span>Author shown on the post</span><input data-f="author" maxlength="120" value="${esc(post.author)}"></label>
                    </div>
                    <div class="md-bar">
                        <div class="seg"><button type="button" data-tab="write" aria-pressed="true">Write</button><button type="button" data-tab="preview" aria-pressed="false">Preview</button></div>
                        <div class="md-tools">${[['heading', 'fa-heading', 'Subheading'], ['bold', 'fa-bold', 'Bold'], ['italic', 'fa-italic', 'Italic'], ['ul', 'fa-list-ul', 'Bulleted list'], ['ol', 'fa-list-ol', 'Numbered list'], ['quote', 'fa-quote-left', 'Quote'], ['link', 'fa-link', 'Link']].map(([k, i, t]) => `<button type="button" class="icon-btn" data-md="${k}" title="${t}" aria-label="${t}"><i class="fa-solid ${i}"></i></button>`).join('')}</div>
                    </div>
                    <textarea data-f="body" class="md-body" rows="20" maxlength="60000" placeholder="Write here. Use ## for subheadings and - for lists." aria-label="Post text">${esc(post.body)}</textarea>
                    <article class="md-preview" data-preview hidden></article>
                    <p class="muted small" data-count></p>
                </section>
                <aside class="editor-side">
                    <section class="card pad" data-publish></section>
                    <section class="card pad"><h3>Cover picture</h3><div class="cover-box" data-cover></div>
                        <div class="actions"><button type="button" class="btn sm" data-pic="site"><i class="fa-solid fa-images"></i> Our photos</button>
                            <label class="btn sm"><i class="fa-solid fa-upload"></i> Upload<input type="file" accept="image/*" data-file hidden></label>
                            <button type="button" class="btn sm" data-pic="ai"><i class="fa-solid fa-wand-magic-sparkles"></i> Make with AI</button>
                            <button type="button" class="btn sm danger-text" data-pic="none">Remove</button></div></section>
                    <section class="card pad"><h3><i class="fa-solid fa-wand-magic-sparkles"></i> AI helper</h3>
                        <div class="ai-tools">
                            <button type="button" class="btn sm" data-ai="improve">Improve the writing</button>
                            <button type="button" class="btn sm" data-ai="proofread">Fix grammar and spelling</button>
                            <button type="button" class="btn sm" data-ai="simpler">Make it simpler</button>
                            <button type="button" class="btn sm" data-ai="shorter">Make it shorter</button>
                            <button type="button" class="btn sm" data-ai="longer">Make it longer</button>
                            <button type="button" class="btn sm" data-ai="summary">Write the summary</button>
                            <button type="button" class="btn sm" data-ai="titles">Suggest titles</button>
                            <button type="button" class="btn sm" data-ai="captions">Social media captions</button>
                            <button type="button" class="btn sm" data-ai="undo" hidden><i class="fa-solid fa-rotate-left"></i> Undo AI change</button>
                        </div></section>
                </aside>
            </div>`;
            paintPublish();
            paintCover();
            count();
        }

        function paintPublish() {
            const live = !!(base && base.status === 'published');
            $('[data-publish]', main).innerHTML = `<h3>Publishing</h3>
                <p><span class="badge ${live ? 'good' : 'warn'}">${live ? 'Published' : base ? 'Draft' : 'Not saved yet'}</span></p>
                ${post.aiAssisted ? '<p class="muted small"><i class="fa-solid fa-wand-magic-sparkles"></i> Drafted with AI help. Check the facts.</p>' : ''}
                <div class="stack">
                    ${live ? '<button type="button" class="btn primary" data-save="publish"><i class="fa-solid fa-cloud-arrow-up"></i> Update published post</button><a class="btn" href="blog.html?post=' + encodeURIComponent(base.slug) + '" target="_blank" rel="noopener"><i class="fa-solid fa-up-right-from-square"></i> View on website</a><button type="button" class="btn" data-save="unpublish"><i class="fa-solid fa-eye-slash"></i> Unpublish</button>'
                        : '<button type="button" class="btn primary" data-save="publish"><i class="fa-solid fa-cloud-arrow-up"></i> Publish</button><button type="button" class="btn" data-save="draft"><i class="fa-solid fa-floppy-disk"></i> Save draft</button>'}
                    ${base ? '<button type="button" class="btn danger-text" data-delete><i class="fa-solid fa-trash"></i> Delete post</button>' : ''}
                </div>`;
            $('[data-saved]', main).textContent = base ? `Last saved ${A.ago(base.updatedAt)} by ${base.updatedBy || 'unknown'}` : '';
        }
        function paintCover() {
            const src = coverSrc(post);
            $('[data-cover]', main).innerHTML = src ? `<img src="${esc(src)}" alt="Cover picture">` : '<span class="muted">No picture yet</span>';
        }
        function count() {
            const words = MD.plain(field('body').value).split(' ').filter(Boolean).length;
            $('[data-count]', main).textContent = `${words} words · about ${MD.minutes(field('body').value)} min to read`;
        }

        async function save(kind, btn) {
            if (saving) return;
            read();
            const title = post.title.trim();
            if (!title) { A.toast('Add a title first.', 'error'); field('title').focus(); return; }
            if (kind === 'publish' && !post.body.trim()) { A.toast('Write the post before publishing it.', 'error'); return; }
            const stored = (A.data.posts || {})[id];
            if (base && !stored) { if (!await A.confirm('Someone deleted this post while you were editing. Save it again?', { ok: 'Save it' })) return; }
            else if (base && stored.updatedBy !== A.user.email && A.ts(stored.updatedAt) > A.ts(base.updatedAt)) {
                if (!await A.confirm(`${stored.updatedBy} changed this post while you were editing. Replace their version with yours?`, { ok: 'Replace', danger: true })) return;
            }
            const status = kind === 'publish' ? 'published' : 'draft';
            const first = base && base.publishedAt;
            const slug = first && base.slug ? base.slug : uniqueSlug(title, id);
            const record = {
                title, slug, status,
                excerpt: (post.excerpt.trim() || MD.plain(post.body).slice(0, 180)).slice(0, 300),
                category: post.category.trim().slice(0, 60),
                author: (post.author.trim() || 'Tolexars Foundation').slice(0, 120),
                body: post.body,
                cover: post.cover || '',
                coverData: post.cover === 'db' ? post.coverData : '',
                createdAt: (base && base.createdAt) || A.TS,
                createdBy: (base && base.createdBy) || A.user.email,
                updatedAt: A.TS,
                updatedBy: A.user.email,
                publishedAt: first || (status === 'published' ? A.TS : null),
                aiAssisted: !!post.aiAssisted
            };
            const updates = { [`posts/${id}`]: record };
            const live = status === 'published';
            updates[`blog/list/${id}`] = live ? { title, slug, excerpt: record.excerpt, category: record.category, author: record.author, publishedAt: record.publishedAt, cover: record.cover, mins: MD.minutes(record.body) } : null;
            updates[`blog/body/${id}`] = live ? { body: record.body } : null;
            updates[`blog/cover/${id}`] = live && record.cover === 'db' ? record.coverData : null;

            const [action, words] = kind === 'unpublish' ? ['post_unpublish', 'Unpublished the blog post']
                : live ? (base && base.status === 'published' ? ['post_update', 'Updated the published blog post'] : ['post_publish', 'Published the blog post'])
                    : [base ? 'post_edit' : 'post_create', base ? 'Edited the draft' : 'Created the draft'];
            saving = true;
            const buttons = $$('[data-save],[data-delete]', main);
            buttons.forEach(b => { b.disabled = true; });
            A.busy(btn, true, 'Saving…');
            try {
                await A.commit(action, `${words}: ${title}`, `posts/${id}`, updates);
                base = (await A.db.ref(`posts/${id}`).once('value')).val();
                post = { ...post, ...base, coverData: base.coverData || post.coverData };
                ['title', 'excerpt', 'category', 'author', 'body'].forEach(k => { field(k).value = post[k] || ''; });
                snapshot = state();
                if (isNew) A.replaceHash(`#/blog/${id}`);
                A.ok(kind === 'unpublish' ? 'Taken off the website' : live ? 'Published on the website' : 'Draft saved');
            } catch (err) { A.fail(err); }
            saving = false;
            buttons.forEach(b => { b.disabled = false; });
            A.busy(btn, false);
            paintPublish();
        }

        function markdown(kind) {
            const box = field('body');
            const { selectionStart: a, selectionEnd: b, value } = box;
            const chosen = value.slice(a, b);
            let text;
            if (kind === 'bold') text = `**${chosen || 'bold words'}**`;
            else if (kind === 'italic') text = `*${chosen || 'italic words'}*`;
            else if (kind === 'link') text = `[${chosen || 'link words'}](https://)`;
            else {
                const lines = (chosen || (kind === 'heading' ? 'Subheading' : 'Item')).split('\n');
                const mark = i => ({ heading: '## ', ul: '- ', ol: `${i + 1}. `, quote: '> ' })[kind];
                text = lines.map((l, i) => mark(i) + l).join('\n');
                if (a > 0 && value[a - 1] !== '\n') text = `\n\n${text}`;
            }
            box.setRangeText(text, a, b, 'end');
            box.focus();
            count();
        }

        function sitePhotos() {
            const m = A.modal({ title: 'Choose a photo', wide: true, body: `<div class="photo-grid">${PHOTOS.map(p => `<button type="button" data-photo="${p}"><img src="${p}" alt="Website photo" loading="lazy"></button>`).join('')}</div>` });
            m.el.addEventListener('click', e => {
                const b = e.target.closest('[data-photo]');
                if (!b) return;
                post.cover = b.dataset.photo; post.coverData = '';
                paintCover(); m.close();
            });
        }

        async function aiCover(btn) {
            read();
            if (!A.ai.hasImage()) { A.toast('AI pictures need an OpenAI key. The owner can add it in Settings.', 'error'); return; }
            if (!post.title.trim()) { A.toast('Add a title first, so the picture can match it.', 'error'); return; }
            A.busy(btn, true, 'Painting… up to 2 minutes');
            try {
                const blob = await A.ai.image(`${post.title}. ${post.excerpt || MD.plain(post.body).slice(0, 300)}`);
                post.coverData = await shrink(blob); post.cover = 'db';
                if (main.isConnected) paintCover();
                logAI(`Used AI to make a cover picture for: ${post.title}`);
            } catch (err) { A.fail(err); }
            A.busy(btn, false);
        }

        async function aiTool(kind, btn) {
            read();
            const undoButton = $('[data-ai="undo"]', main);
            if (kind === 'undo') {
                if (undo !== null) { field('body').value = undo; undo = null; undoButton.hidden = true; count(); }
                return;
            }
            if (kind === 'captions') { captions(post, btn); return; }
            if (needAI()) return;
            const body = post.body.trim();
            if (!body) { A.toast('Write something first.', 'error'); return; }
            const rewrite = {
                improve: 'Improve the flow and clarity. Keep every fact and the same length.',
                proofread: 'Correct only spelling, grammar and punctuation. Change nothing else.',
                simpler: 'Rewrite in simpler words that a busy parent can follow. Keep every fact.',
                shorter: 'Make it about one third shorter. Keep the most useful points.',
                longer: 'Expand it by about one third with more helpful explanation. Do not add new facts, figures, names or stories.'
            };
            A.busy(btn, true, 'Working…');
            try {
                if (rewrite[kind]) {
                    const text = await A.ai.complete(`${rewrite[kind]} Keep the Markdown formatting. Reply with the post text only.\n\n${body}`, { temperature: kind === 'proofread' ? 0.1 : 0.6, maxTokens: 8000 });
                    undo = field('body').value;
                    field('body').value = text.slice(0, 60000);
                    undoButton.hidden = false;
                    post.aiAssisted = true;
                    count();
                } else if (kind === 'summary') {
                    field('excerpt').value = (await A.ai.complete(`Write a summary of this post in one or two sentences, under 170 characters. Reply with the summary only.\n\nTitle: ${post.title}\n\n${body.slice(0, 8000)}`, { maxTokens: 300 })).replace(/^"|"$/g, '').slice(0, 300);
                } else if (kind === 'titles') {
                    const out = await A.ai.complete(`Suggest 5 titles under 80 characters for this post. Return JSON: {"titles":["","","","",""]}\n\n${body.slice(0, 8000)}`, { json: true, maxTokens: 500 });
                    const titles = (out.titles || []).filter(Boolean);
                    const m = A.modal({ title: 'Choose a title', body: `<div class="stack">${titles.map((t, i) => `<button type="button" class="btn" data-title="${i}">${esc(t)}</button>`).join('') || '<p class="muted">No titles came back.</p>'}</div>` });
                    $$('[data-title]', m.el).forEach(b => b.addEventListener('click', () => { field('title').value = titles[Number(b.dataset.title)].slice(0, 200); m.close(); }));
                }
                logAI(`Used the AI helper (${kind}) on: ${post.title || 'an untitled post'}`);
            } catch (err) { A.fail(err); }
            A.busy(btn, false);
        }

        main.addEventListener('input', e => { if (e.target.matches('[data-f="body"]')) count(); });
        main.addEventListener('change', async e => {
            if (!e.target.matches('[data-file]')) return;
            const file = e.target.files[0];
            e.target.value = '';
            if (!file) return;
            try { post.coverData = await shrink(file); post.cover = 'db'; paintCover(); } catch (err) { A.fail(err); }
        });
        main.addEventListener('click', async e => {
            const b = e.target.closest('button');
            if (!b || !built) return;
            if (b.dataset.save) save(b.dataset.save, b);
            else if (b.hasAttribute('data-delete')) {
                if (await removePost({ ...base, id })) { snapshot = state(); A.go('#/blog'); }
            } else if (b.dataset.md) markdown(b.dataset.md);
            else if (b.dataset.tab) {
                const preview = b.dataset.tab === 'preview';
                $$('[data-tab]', main).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
                const pane = $('[data-preview]', main);
                pane.hidden = !preview;
                field('body').hidden = preview;
                $('.md-tools', main).hidden = preview;
                if (preview) pane.innerHTML = `<h1>${esc(field('title').value || 'Untitled')}</h1>${MD.render(field('body').value) || '<p class="muted">Nothing to preview yet.</p>'}`;
            } else if (b.dataset.pic === 'site') sitePhotos();
            else if (b.dataset.pic === 'ai') aiCover(b);
            else if (b.dataset.pic === 'none') { post.cover = ''; post.coverData = ''; paintCover(); }
            else if (b.dataset.ai) aiTool(b.dataset.ai, b);
        });

        main.innerHTML = A.loading;
        start();
        return {
            update: keys => {
                if (!keys.has('posts')) return;
                if (!built) { start(); return; }
                const stored = (A.data.posts || {})[id];
                if (stored && base && !saving && stored.updatedBy !== A.user.email && A.ts(stored.updatedAt) > A.ts(base.updatedAt) && warned !== A.ts(stored.updatedAt)) {
                    warned = A.ts(stored.updatedAt);
                    A.toast(`${stored.updatedBy} just saved changes to this post.`, 'error');
                }
            },
            dirty,
            canLeave: () => (dirty() ? A.confirm('You have changes that are not saved. Leave anyway?', { ok: 'Leave', danger: true }) : Promise.resolve(true))
        };
    }

    A.register({
        id: 'blog', label: 'Blog', group: 'Content', icon: 'fa-solid fa-newspaper', need: ['blog'],
        mount: (main, param) => (param ? editorView(main, param) : listView(main))
    });
})();
