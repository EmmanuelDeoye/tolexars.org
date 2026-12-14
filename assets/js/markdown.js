// A small, safe Markdown renderer for blog posts (used by the public blog and the admin preview).
// Everything is escaped first, so a post can never inject HTML or scripts into the page.
(function () {
    'use strict';
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const SAFE_LINK = /^(https?:\/\/|mailto:|tel:|[a-z0-9_-]+\.html(?:[?#]|$))/i;

    function inline(text) {
        const kept = [];
        const keep = html => `\u0001${kept.push(html) - 1}\u0001`;
        let s = esc(String(text).replace(/\u0001/g, ''));
        s = s.replace(/`([^`]+)`/g, (m, code) => keep(`<code>${code}</code>`));
        s = s.replace(/\[([^\]]+)\]\(([^()\s]+)\)/g, (m, label, url) => {
            if (!SAFE_LINK.test(url)) return label;
            const out = /^https?:/i.test(url) ? ' target="_blank" rel="noopener nofollow"' : '';
            return keep(`<a href="${url}"${out}>${emphasis(label)}</a>`);
        });
        s = emphasis(s);
        let prev;
        do { prev = s; s = s.replace(/\u0001(\d+)\u0001/g, (m, i) => kept[Number(i)]); } while (s !== prev);
        return s;
    }
    const emphasis = s => s
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/__([^_]+)__/g, '<strong>$1</strong>')
        .replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?![*\w])/g, '$1<em>$2</em>');

    function render(source) {
        const lines = String(source || '').replace(/\r\n?/g, '\n').split('\n');
        const out = [];
        let para = [], list = null, quote = [];
        const flushPara = () => { if (para.length) out.push(`<p>${para.map(inline).join(' ')}</p>`); para = []; };
        const flushList = () => { if (list) out.push(`<${list.tag}>${list.items.map(i => `<li>${inline(i)}</li>`).join('')}</${list.tag}>`); list = null; };
        const flushQuote = () => { if (quote.length) out.push(`<blockquote><p>${quote.map(inline).join(' ')}</p></blockquote>`); quote = []; };
        const flush = () => { flushPara(); flushList(); flushQuote(); };

        for (const raw of lines) {
            const line = raw.trim();
            let m;
            if (!line) { flush(); continue; }
            if ((m = line.match(/^(#{1,4})\s+(.*)$/))) {
                flush();
                const level = Math.min(4, Math.max(2, m[1].length));
                out.push(`<h${level}>${inline(m[2].replace(/\s+#+$/, ''))}</h${level}>`);
            } else if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
                flush(); out.push('<hr>');
            } else if ((m = line.match(/^>\s?(.*)$/))) {
                flushPara(); flushList(); quote.push(m[1]);
            } else if ((m = line.match(/^([-*•])\s+(.*)$/)) || (m = line.match(/^(\d{1,3}[.)])\s+(.*)$/))) {
                const tag = /^\d/.test(m[1]) ? 'ol' : 'ul';
                flushPara(); flushQuote();
                if (!list || list.tag !== tag) { flushList(); list = { tag, items: [] }; }
                list.items.push(m[2]);
            } else {
                flushList(); flushQuote(); para.push(line);
            }
        }
        flush();
        return out.join('\n');
    }

    const plain = source => String(source || '')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/^\s*(#{1,4}|>|[-*•]|\d{1,3}[.)])\s+/gm, '')
        .replace(/(\*\*|__|`|\*)/g, '')
        .replace(/\s+/g, ' ').trim();

    const api = { render, plain, esc, minutes: source => Math.max(1, Math.round(plain(source).split(' ').filter(Boolean).length / 200)) };
    if (typeof window !== 'undefined') window.TLXMarkdown = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
