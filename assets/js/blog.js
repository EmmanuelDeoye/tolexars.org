// The public blog (blog.html): the list of published posts, and one post at blog.html?post=…
(function () {
    'use strict';
    const data = window.TLXData;
    const MD = window.TLXMarkdown;
    const esc = MD.esc;
    const box = document.querySelector('[data-blog]');
    if (!box) return;
    const slug = new URLSearchParams(location.search).get('post');

    const date = ms => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    const safeImage = src => (/^(assets\/[\w./-]+|https:\/\/[^\s"'<>]+|data:image\/[a-z]+;base64,[A-Za-z0-9+/=]+)$/.test(src || '') ? src : '');
    const link = p => `blog.html?post=${encodeURIComponent(p.slug)}`;
    const meta = p => `${date(p.publishedAt)} · ${Number(p.mins) || 1} min read${p.author ? ` · ${esc(p.author)}` : ''}`;
    const note = (icon, text, extra = '') => { box.innerHTML = `<p class="blog-note"><i class="${icon}"></i> ${esc(text)}</p>${extra}`; };

    const card = p => `<a class="blog-card" href="${link(p)}">
        <span class="blog-card__media" ${p.cover === 'db' ? `data-cover="${esc(p.id)}"` : ''}>${safeImage(p.cover) ? `<img src="${esc(safeImage(p.cover))}" alt="" loading="lazy">` : '<img src="assets/img/web/logo.png" alt="" class="is-logo" loading="lazy">'}</span>
        <span class="blog-card__body">${p.category ? `<span class="blog-card__cat">${esc(p.category)}</span>` : ''}<strong>${esc(p.title)}</strong><span class="blog-card__text">${esc(p.excerpt || '')}</span><small>${meta(p)}</small></span></a>`;

    // uploaded covers live apart from the list, so the list stays quick to load
    async function loadCover(id) {
        try { return safeImage(await data.get(`blog/cover/${id}`)); } catch (e) { return ''; }
    }
    function covers() {
        box.querySelectorAll('[data-cover]').forEach(async holder => {
            const src = await loadCover(holder.dataset.cover);
            if (src) { const img = holder.querySelector('img'); img.classList.remove('is-logo'); img.src = src; }
        });
    }

    function list(posts) {
        if (!posts.length) { note('fa-regular fa-newspaper', 'Our first stories are coming soon.', '<div class="btn-row" style="justify-content:center"><a class="btn" href="index.html">Back to the home page</a></div>'); return; }
        const categories = [...new Set(posts.map(p => p.category).filter(Boolean))];
        const draw = chosen => {
            const shown = posts.filter(p => !chosen || p.category === chosen);
            box.querySelector('[data-grid]').innerHTML = shown.map(card).join('');
            covers();
        };
        box.innerHTML = `${categories.length > 1 ? `<div class="filters" role="group" aria-label="Category"><button type="button" class="filter-btn is-active" data-cat="">All</button>${categories.map(c => `<button type="button" class="filter-btn" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}<div class="blog-grid" data-grid></div>`;
        box.addEventListener('click', e => {
            const b = e.target.closest('[data-cat]');
            if (!b) return;
            box.querySelectorAll('[data-cat]').forEach(x => x.classList.toggle('is-active', x === b));
            draw(b.dataset.cat);
        });
        draw('');
    }

    async function article(posts) {
        const post = posts.find(p => p.slug === slug);
        const missing = () => note('fa-regular fa-face-frown', 'We could not find that post. It may have been removed.', '<div class="btn-row" style="justify-content:center"><a class="btn" href="blog.html">All posts</a></div>');
        if (!post) { missing(); return; }
        const body = await data.get(`blog/body/${post.id}`);
        if (!body || !body.body) { missing(); return; }

        document.title = `${post.title} | Tolexars Foundation`;
        const canonical = document.querySelector('link[rel="canonical"]');
        if (canonical) canonical.href = `https://www.tolexars.com.ng/${link(post)}`;
        const description = document.querySelector('meta[name="description"]');
        if (description && post.excerpt) description.setAttribute('content', post.excerpt);
        const title = document.querySelector('[data-blog-title]');
        title.textContent = post.title;
        title.classList.add('is-post');
        document.querySelector('[data-blog-lede]').innerHTML = meta(post);

        const share = encodeURIComponent(location.href);
        const text = encodeURIComponent(post.title);
        const more = posts.filter(p => p.id !== post.id).slice(0, 3);
        const cover = post.cover === 'db' ? await loadCover(post.id) : safeImage(post.cover);
        box.innerHTML = `<article class="blog-post">
                ${cover ? `<img class="blog-post__cover" src="${esc(cover)}" alt="">` : ''}
                <div class="blog-post__body">${MD.render(body.body)}</div>
                <div class="blog-post__share"><span>Share this</span>
                    <a href="https://wa.me/?text=${text}%20${share}" target="_blank" rel="noopener" aria-label="Share on WhatsApp"><i class="fa-brands fa-whatsapp"></i></a>
                    <a href="https://www.facebook.com/sharer/sharer.php?u=${share}" target="_blank" rel="noopener" aria-label="Share on Facebook"><i class="fa-brands fa-facebook-f"></i></a>
                    <a href="https://twitter.com/intent/tweet?url=${share}&text=${text}" target="_blank" rel="noopener" aria-label="Share on X"><i class="fa-brands fa-x-twitter"></i></a>
                    <button type="button" data-copy aria-label="Copy the link"><i class="fa-solid fa-link"></i></button>
                </div>
            </article>
            ${more.length ? `<h2 class="blog-more">More from the <em>blog</em></h2><div class="blog-grid">${more.map(card).join('')}</div>` : ''}`;
        covers();
        box.querySelector('[data-copy]').addEventListener('click', async e => {
            const b = e.currentTarget;
            try { await navigator.clipboard.writeText(location.href); b.innerHTML = '<i class="fa-solid fa-check"></i>'; setTimeout(() => { b.innerHTML = '<i class="fa-solid fa-link"></i>'; }, 2000); } catch (err) { /* clipboard blocked */ }
        });

        // count one read per visit
        const seen = `tlx-read-${post.id}`;
        try {
            if (!sessionStorage.getItem(seen)) {
                sessionStorage.setItem(seen, '1');
                data.put(`blogViews/${post.id}`, { '.sv': { increment: 1 } }).catch(() => {});
            }
        } catch (e) { /* storage blocked: not counted */ }
    }

    (async () => {
        try {
            const raw = await data.get('blog/list');
            const posts = Object.entries(raw || {})
                .filter(([, p]) => p && p.title && p.slug)
                .map(([id, p]) => ({ ...p, id }))
                .sort((a, b) => b.publishedAt - a.publishedAt);
            if (slug) await article(posts); else list(posts);
        } catch (e) {
            console.warn('blog', e);
            note('fa-solid fa-wifi', 'The blog could not load. Check your connection and try again.', '<div class="btn-row" style="justify-content:center"><a class="btn" href="">Try again</a></div>');
        }
    })();
})();
