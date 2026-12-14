// Shows one shared certificate or letter (document.html?id=…).
(function () {
    'use strict';
    const D = window.TLXDoc;
    const box = document.querySelector('[data-pages]');
    const actions = document.querySelector('[data-actions]');
    const note = (icon, text) => {
        box.innerHTML = '<div class="doc-note"><i></i><p></p></div>';
        box.querySelector('i').className = icon;
        box.querySelector('p').textContent = text;
    };

    (async () => {
        const id = new URLSearchParams(location.search).get('id') || '';
        if (!/^[A-Za-z0-9]{24,64}$/.test(id)) { note('fa-solid fa-link-slash', 'This link is not complete. Please ask the sender for it again.'); return; }
        let shared;
        try { shared = await window.TLXData.get(`shared/${id}`); }
        catch (e) { note('fa-solid fa-wifi', 'We could not open the document. Check your internet connection and reload the page.'); return; }
        if (!shared || !shared.data) { note('fa-solid fa-link-slash', 'This document is no longer shared. Please contact Tolexars Therapy Foundation.'); return; }
        try {
            const options = { org: shared.org, signature: shared.signature };
            const data = { ...shared.data };
            if (!shared.signature) data.showSignature = false;
            const pages = shared.kind === 'letter' ? await D.letter(data, options) : await D.certificate(data, options);
            pages.forEach(c => c.classList.toggle('wide', c.width > c.height));
            box.replaceChildren(...pages);
            actions.hidden = false;
            const name = D.fileName(shared.kind === 'letter' ? `letter_${data.subject || data.ref || ''}` : `${data.title}_${data.recipient}`);
            document.title = `${shared.kind === 'letter' ? data.subject || 'Letter' : data.title || 'Certificate'} | ${D.org(shared.org).name}`;
            document.querySelector('[data-pdf]').addEventListener('click', async () => D.save(await D.pdfBlob(pages), `${name}.pdf`));
            document.querySelector('[data-print]').addEventListener('click', () => D.print(pages));
        } catch (e) {
            console.error(e);
            note('fa-solid fa-triangle-exclamation', 'This document could not be drawn on your device. Please try another browser.');
        }
    })();
})();
