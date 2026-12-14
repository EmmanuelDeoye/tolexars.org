// Tolexars letterhead and certificates, drawn on a canvas so that the screen, the download, the print
// and the shared link are exactly the same picture.
//   TLXDoc.certificate(data, options) -> Promise<[canvas]>
//   TLXDoc.letter(data, options)      -> Promise<[canvas, ...]>   (one per page)
//   TLXDoc.pdfBlob(canvases) / .pngBlob(canvas) / .print(canvases) / .save(blob, name)
// options: { org: {...}, signature: 'data:image/png;base64,...' }
(function () {
    'use strict';

    const ORG = {
        name: 'Tolexars Therapy Foundation',
        tagline: 'Finding independence in every action',
        address: '44 Shonola Street, Ogba,\nLagos, Nigeria',
        phone: '+234 906 503 8786',
        website: 'www.tolexars.com.ng',
        footnote: 'Formerly Tolexars Therapy Services',
        signerName: 'Tolulope Emmanuel Adeoye',
        signerTitle: 'Founder'
    };
    const INK = '#10222b', SOFT = '#4c5d67', FAINT = '#7d8f99', TEAL = '#03b5d0', DEEP = '#056a78', MAROON = '#750006';
    const NIGHT = '#051c24', NIGHT2 = '#0a3b47';
    const DISPLAY = 'Fraunces, Georgia, "Times New Roman", serif';
    const SANS = '"Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';
    const CAPS = 'Cinzel, "Times New Roman", serif';
    const GRACE = '"Cormorant Garamond", Fraunces, Georgia, serif';
    const LOGO = 'assets/img/logo-mark.png';

    const org = o => {
        const out = { ...ORG };
        Object.entries(o || {}).forEach(([k, v]) => { if (typeof v === 'string' && (v.trim() || k === 'footnote')) out[k] = v.trim(); });
        return out;
    };

    let fontsReady = null;
    function fonts() {
        if (fontsReady) return fontsReady;
        fontsReady = new Promise(resolve => {
            const link = document.createElement('link');
            link.rel = 'stylesheet';
            link.href = 'https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&family=Cormorant+Garamond:ital,wght@1,600;1,700&family=Fraunces:ital,opsz,wght@0,9..144,600;1,9..144,500;1,9..144,600&family=Plus+Jakarta+Sans:ital,wght@0,500;0,600;0,700;0,800&display=swap';
            const done = () => resolve();
            link.onload = () => Promise.all([`600 40px ${CAPS}`, `700 40px ${CAPS}`, `italic 600 40px ${GRACE}`, `italic 700 40px ${GRACE}`, `600 40px ${DISPLAY}`, `italic 600 40px ${DISPLAY}`, `italic 500 40px ${DISPLAY}`, `500 20px ${SANS}`, `600 20px ${SANS}`, `700 20px ${SANS}`, `800 20px ${SANS}`].map(f => document.fonts.load(f, 'AaẹọṣẸỌṢ₦'))).then(done, done);
            link.onerror = done;
            document.head.appendChild(link);
            setTimeout(done, 6000); // slow connection: the stand-in fonts still look fine
        });
        return fontsReady;
    }
    const pictures = {};
    const picture = src => {
        if (!src) return Promise.resolve(null);
        return pictures[src] || (pictures[src] = new Promise(resolve => {
            const i = new Image();
            i.onload = () => resolve(i);
            i.onerror = () => { delete pictures[src]; resolve(null); };
            i.src = src;
        }));
    };
    async function assets(options) {
        const signature = /^data:image\//.test((options || {}).signature || '') ? options.signature : '';
        const [logo, sign] = await Promise.all([picture(LOGO), picture(signature), fonts()]);
        return { logo, sign, org: org((options || {}).org) };
    }

    /* ---------- drawing helpers ---------- */
    function sheet(w, h, scale) {
        const canvas = document.createElement('canvas');
        canvas.width = w * scale;
        canvas.height = h * scale;
        const ctx = canvas.getContext('2d');
        ctx.scale(scale, scale);
        ctx.textBaseline = 'alphabetic';
        return { canvas, ctx };
    }
    function spaced(ctx, text, x, y, gap, align = 'center') {
        const chars = [...text];
        const width = chars.reduce((a, c) => a + ctx.measureText(c).width + gap, -gap);
        const was = ctx.textAlign;
        ctx.textAlign = 'left';
        let at = align === 'center' ? x - width / 2 : align === 'right' ? x - width : x;
        chars.forEach(c => { ctx.fillText(c, at, y); at += ctx.measureText(c).width + gap; });
        ctx.textAlign = was;
        return width;
    }
    function fit(ctx, make, text, max, size, min) {
        ctx.font = make(size);
        while (ctx.measureText(text).width > max && size > min) { size -= 2; ctx.font = make(size); }
        return size;
    }
    // the same, for letter-spaced words
    function fitSpaced(ctx, make, text, gap, max, size, min) {
        ctx.font = make(size);
        while (ctx.measureText(text).width + text.length * gap > max && size > min) { size -= 1; ctx.font = make(size); }
        return size;
    }
    function wrap(ctx, text, max) {
        const out = [];
        String(text || '').split('\n').forEach(part => {
            let line = '';
            part.split(/\s+/).filter(Boolean).forEach(word => {
                while (ctx.measureText(word).width > max) { // a very long word is cut
                    let n = word.length;
                    while (n > 1 && ctx.measureText(word.slice(0, n)).width > max) n--;
                    if (line) { out.push(line); line = ''; }
                    out.push(word.slice(0, n));
                    word = word.slice(n);
                }
                const next = line ? `${line} ${word}` : word;
                if (line && ctx.measureText(next).width > max) { out.push(line); line = word; } else line = next;
            });
            if (line) out.push(line);
        });
        return out;
    }
    const contain = (ctx, img, cx, bottom, maxW, maxH) => {
        const k = Math.min(maxW / img.width, maxH / img.height), w = img.width * k, h = img.height * k;
        ctx.drawImage(img, cx - w / 2, bottom - h, w, h);
        return { w, h };
    };
    const shape = (ctx, points, fill) => {
        ctx.beginPath();
        points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
    };
    const run = (ctx, x0, y0, x1, y1, colours) => {
        const g = ctx.createLinearGradient(x0, y0, x1, y1);
        colours.forEach((c, i) => g.addColorStop(i / (colours.length - 1), c));
        return g;
    };

    /* ---------- gold ---------- */
    const FOIL = ['#8a671c', '#e2bc57', '#fff0b3', '#c6972e', '#f3d77a', '#8f6a1d'];
    const FOIL_DEEP = ['#6b4d0e', '#a78127', '#c9a548', '#8f6b1a', '#b8932f', '#6b4d0e']; // readable on pale paper
    const foil = (ctx, x0, y0, x1, y1, colours = FOIL) => run(ctx, x0, y0, x1, y1, colours);
    // brushed metal: light catches the disc from two sides
    function metal(ctx, r, turn) {
        if (!ctx.createConicGradient) return foil(ctx, -r, -r, r, r);
        const g = ctx.createConicGradient(turn, 0, 0);
        const colours = ['#a97f22', '#efd27a', '#fff5c6', '#d3a738', '#9c751c', '#e4bd59', '#fdeca6', '#bd9129', '#a97f22'];
        colours.forEach((c, i) => g.addColorStop(i / (colours.length - 1), c));
        return g;
    }
    const tints = new Map();
    function tint(img, colour) {
        const key = img.src + colour;
        if (!tints.has(key)) {
            const c = document.createElement('canvas');
            c.width = img.width; c.height = img.height;
            const x = c.getContext('2d');
            x.drawImage(img, 0, 0);
            x.globalCompositeOperation = 'source-in';
            x.fillStyle = colour;
            x.fillRect(0, 0, c.width, c.height);
            tints.set(key, c);
        }
        return tints.get(key);
    }
    const circle = (ctx, r, fill) => { ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); };
    const ring = (ctx, r, width, colour) => { ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.lineWidth = width; ctx.strokeStyle = colour; ctx.stroke(); };
    // words pressed into the metal along an arc, over the top or under the bottom
    function arcWords(ctx, text, radius, arcMax, size, under) {
        let s = size, gap, total;
        const chars = [...text];
        const measure = () => {
            ctx.font = `800 ${s}px ${SANS}`;
            gap = s * 0.14;
            total = chars.reduce((a, c) => a + ctx.measureText(c).width + gap, -gap) / radius;
        };
        measure();
        while (total > arcMax && s > 4) { s -= 0.25; measure(); }
        const turn = under ? -1 : 1;
        let angle = under ? Math.PI / 2 + total / 2 : -Math.PI / 2 - total / 2;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        chars.forEach(c => {
            const w = ctx.measureText(c).width;
            ctx.save();
            ctx.rotate(angle + turn * (w / 2 / radius) + turn * Math.PI / 2);
            const y = under ? radius : -radius;
            ctx.fillStyle = 'rgba(255,249,214,.85)'; ctx.fillText(c, s * 0.05, y + s * 0.08);
            ctx.fillStyle = '#573e08'; ctx.fillText(c, 0, y);
            ctx.restore();
            angle += turn * (w + gap) / radius;
        });
        ctx.textBaseline = 'alphabetic';
    }
    function tail(ctx, r, angle) {
        const w = r * 0.56, len = r * 1.8;
        ctx.save();
        ctx.rotate(angle);
        ctx.shadowColor = 'rgba(5,28,36,.28)'; ctx.shadowBlur = r * 0.12; ctx.shadowOffsetY = r * 0.05;
        shape(ctx, [[-w / 2, r * 0.2], [w / 2, r * 0.2], [w / 2, len], [0, len - w * 0.44], [-w / 2, len]], run(ctx, -w / 2, 0, w / 2, 0, ['#4a0004', '#8e0d16', '#6a0006']));
        ctx.shadowColor = 'transparent';
        [-1, 1].forEach(side => {
            ctx.fillStyle = foil(ctx, 0, r, 0, len);
            ctx.fillRect(side * w * 0.34 - r * 0.016, r * 0.4, r * 0.032, len - r * 0.4 - w * 0.36);
        });
        ctx.restore();
    }
    // the foundation's gold seal
    function stamp(ctx, logo, name, x, y, r, ribbons) {
        ctx.save();
        ctx.translate(x, y);
        if (ribbons) { tail(ctx, r, 0.42); tail(ctx, r, -0.42); }

        const teeth = 46;
        ctx.beginPath();
        for (let i = 0; i < teeth; i++) {
            const a = (i / teeth) * Math.PI * 2, b = ((i + 1) / teeth) * Math.PI * 2, m = (a + b) / 2;
            if (!i) ctx.moveTo(Math.cos(a) * r * 0.945, Math.sin(a) * r * 0.945);
            ctx.quadraticCurveTo(Math.cos(m) * r * 1.055, Math.sin(m) * r * 1.055, Math.cos(b) * r * 0.945, Math.sin(b) * r * 0.945);
        }
        ctx.closePath();
        ctx.shadowColor = 'rgba(70,48,4,.38)'; ctx.shadowBlur = r * 0.2; ctx.shadowOffsetY = r * 0.08;
        ctx.fillStyle = metal(ctx, r, 0.6);
        ctx.fill();
        ctx.shadowColor = 'transparent';

        circle(ctx, r * 0.915, run(ctx, -r, -r, r, r, ['#fff6c6', '#c89b32', '#7d5b11']));
        circle(ctx, r * 0.875, metal(ctx, r, 2.4));
        for (let k = 0.59; k < 0.84; k += 0.022) ring(ctx, r * k, r * 0.006, 'rgba(255,255,255,.16)');
        for (let i = 0; i < 90; i++) { // a bead edge
            const a = (i / 90) * Math.PI * 2;
            ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.845, Math.sin(a) * r * 0.845, r * 0.013, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(96,68,8,.55)'; ctx.fill();
        }
        ring(ctx, r * 0.812, r * 0.012, 'rgba(96,68,8,.75)');
        ring(ctx, r * 0.575, r * 0.012, 'rgba(96,68,8,.75)');
        arcWords(ctx, String(name).toUpperCase(), r * 0.694, Math.PI * 1.22, r * 0.135, false);
        arcWords(ctx, 'OFFICIAL SEAL', r * 0.694, Math.PI * 0.46, r * 0.125, true);
        [Math.PI * 0.19, Math.PI * 0.81].forEach(a => { // a star either side
            ctx.save(); ctx.translate(Math.cos(a) * r * 0.694, Math.sin(a) * r * 0.694);
            ctx.beginPath();
            for (let i = 0; i < 10; i++) {
                const t = -Math.PI / 2 + i * Math.PI / 5, q = r * (i % 2 ? 0.022 : 0.054);
                ctx[i ? 'lineTo' : 'moveTo'](Math.cos(t) * q, Math.sin(t) * q);
            }
            ctx.closePath(); ctx.fillStyle = '#634608'; ctx.fill(); ctx.restore();
        });

        const face = ctx.createRadialGradient(-r * 0.2, -r * 0.26, r * 0.05, 0, 0, r * 0.56);
        face.addColorStop(0, '#fff8d4'); face.addColorStop(0.55, '#edca68'); face.addColorStop(1, '#b88d27');
        circle(ctx, r * 0.545, face);
        ring(ctx, r * 0.545, r * 0.02, 'rgba(96,68,8,.6)');
        if (logo) { // the heart, embossed
            const w = r * 0.74, h = w * logo.height / logo.width, d = r * 0.014;
            ctx.drawImage(tint(logo, '#fffbe0'), -w / 2 + d, -h / 2 + d * 1.6, w, h);
            ctx.drawImage(tint(logo, '#6d4c09'), -w / 2, -h / 2, w, h);
        }
        ctx.save(); // one soft glint across the whole seal
        ctx.beginPath(); ctx.arc(0, 0, r * 0.915, 0, Math.PI * 2); ctx.clip();
        const glint = ctx.createLinearGradient(-r, -r, r, r);
        glint.addColorStop(0.18, 'rgba(255,255,255,0)'); glint.addColorStop(0.34, 'rgba(255,255,255,.30)'); glint.addColorStop(0.5, 'rgba(255,255,255,0)');
        ctx.fillStyle = glint; ctx.fillRect(-r, -r, r * 2, r * 2);
        ctx.restore();
        ctx.restore();
    }
    // fine wavy lines, like those on a banknote
    function waves(ctx, x, y, w, h, colour, gap, swing) {
        ctx.save();
        ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
        ctx.strokeStyle = colour; ctx.lineWidth = 1;
        for (let k = -swing; k < w + swing; k += gap) {
            ctx.beginPath();
            for (let t = 0; t <= h + 6; t += 6) {
                const px = x + k + Math.sin(t / 95 + k / 46) * swing;
                ctx[t ? 'lineTo' : 'moveTo'](px, y + t);
            }
            ctx.stroke();
        }
        ctx.restore();
    }
    function rosette(ctx, x, y, radius, depth, lobes, copies, colour) {
        ctx.save();
        ctx.translate(x, y);
        ctx.strokeStyle = colour; ctx.lineWidth = 1;
        for (let k = 0; k < copies; k++) {
            ctx.beginPath();
            for (let i = 0; i <= 720; i++) {
                const t = (i / 720) * Math.PI * 2, q = radius + depth * Math.sin(lobes * t + (k / copies) * Math.PI * 2);
                ctx[i ? 'lineTo' : 'moveTo'](q * Math.cos(t), q * Math.sin(t));
            }
            ctx.stroke();
        }
        ctx.restore();
    }
    const diamond = (ctx, x, y, r, fill) => shape(ctx, [[x, y - r], [x + r, y], [x, y + r], [x - r, y]], fill);
    // a gold line that fades out at both ends, with a diamond in the middle
    function flourish(ctx, x, y, half) {
        ctx.fillStyle = run(ctx, x - half, 0, x + half, 0, ['rgba(167,129,39,0)', '#a78127', '#d9b85c', '#a78127', 'rgba(167,129,39,0)']);
        ctx.fillRect(x - half, y - 1.5, half * 2, 3);
        diamond(ctx, x, y, 13, '#fffdf7');
        diamond(ctx, x, y, 9, foil(ctx, x - 9, y - 9, x + 9, y + 9));
    }

    /* ================================================================== */
    /* Certificate                                                         */
    /* ================================================================== */
    async function certificate(data, options) {
        const { logo, sign, org: o } = await assets(options);
        const tall = data.orientation === 'portrait';
        const W = tall ? 1414 : 2000, H = tall ? 2000 : 1414;
        const B = tall ? 270 : 390, c = (B + W) / 2, room = W - B;
        const { canvas, ctx } = sheet(W, H, 1);
        const P = tall
            ? { org: 282, tag: 332, title: 610, sub: 696, to: 850, name: 1012, rule: 1062, text: 1164, max: 930, lines: 8, sign: 1668, side: 252, foot: 1912, seal: 1612, r: 132, medal: 96 }
            : { org: 150, tag: 196, title: 372, sub: 452, to: 560, name: 708, rule: 752, text: 842, max: 1180, lines: 5, sign: 1196, side: 420, foot: 1340, seal: 1040, r: 162, medal: 128 };

        ctx.fillStyle = '#fdfaf3'; ctx.fillRect(0, 0, W, H);
        rosette(ctx, c, H / 2, room * 0.23, room * 0.05, 18, 16, 'rgba(167,129,39,.13)');
        rosette(ctx, c, H / 2, room * 0.15, room * 0.035, 12, 12, 'rgba(167,129,39,.10)');

        // gold frame
        ctx.strokeStyle = foil(ctx, B, 0, W, H); ctx.lineWidth = 5; ctx.strokeRect(B + 52, 38, room - 90, H - 76);
        ctx.strokeStyle = 'rgba(167,129,39,.55)'; ctx.lineWidth = 1.5; ctx.strokeRect(B + 66, 52, room - 118, H - 104);


        // the deep side panel
        ctx.fillStyle = run(ctx, 0, 0, B * 0.6, H, [NIGHT, NIGHT2, NIGHT]); ctx.fillRect(0, 0, B, H);
        waves(ctx, 0, 0, B, H, 'rgba(233,201,110,.13)', 13, 26);
        ctx.fillStyle = run(ctx, B, 0, B, H, ['#5a0005', '#930f18', '#5a0005']); ctx.fillRect(B, 0, 18, H);
        ctx.fillStyle = foil(ctx, B, 0, B, H); ctx.fillRect(B + 18, 0, 7, H); ctx.fillRect(B - 16, 0, 2, H);

        // the heart in a gold ring at the head of the panel
        const mx = (B - 8) / 2, my = tall ? 205 : 235;
        ctx.save(); ctx.translate(mx, my);
        ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
        circle(ctx, P.medal, metal(ctx, P.medal, 0.8));
        ctx.shadowColor = 'transparent';
        circle(ctx, P.medal - 10, '#fffdf7');
        ring(ctx, P.medal - 20, 2, 'rgba(167,129,39,.7)');
        if (logo) { const w = P.medal * 1.24, h = w * logo.height / logo.width; ctx.drawImage(logo, -w / 2, -h / 2 + 4, w, h); }
        ctx.restore();
        ctx.textAlign = 'center';
        ctx.fillStyle = foil(ctx, 40, 0, B - 40, 0);
        fit(ctx, s => `700 ${s}px ${SANS}`, o.website, B - 80, 22, 12);
        ctx.fillText(o.website, mx, H - 74);

        // who it is from
        ctx.fillStyle = INK;
        const full = o.name.toUpperCase();
        fitSpaced(ctx, s => `700 ${s}px ${CAPS}`, full, 5, room * 0.74, tall ? 40 : 44, 18);
        spaced(ctx, full, c, P.org, 5);
        ctx.fillStyle = DEEP; ctx.font = `italic 600 ${tall ? 33 : 35}px ${GRACE}`; ctx.fillText(o.tagline, c, P.tag);

        // "Certificate of Partnership" sits on two lines; any other wording on one
        const title = String(data.title || 'Certificate of Appreciation').trim();
        const two = title.match(/^certificate\s+(of|in|for)\s+(.+)$/i);
        const gold = w => foil(ctx, c - w / 2, 0, c + w / 2, 0, FOIL_DEEP);
        if (two) {
            fitSpaced(ctx, s => `700 ${s}px ${CAPS}`, 'CERTIFICATE', 12, room * 0.78, tall ? 118 : 138, 50);
            ctx.fillStyle = gold(ctx.measureText('CERTIFICATE').width + 130);
            spaced(ctx, 'CERTIFICATE', c, P.title, 12);
            const sub = `${two[1]} ${two[2]}`.toUpperCase();
            fitSpaced(ctx, s => `700 ${s}px ${SANS}`, sub, 13, room * 0.6, 32, 16);
            ctx.fillStyle = INK;
            const w = spaced(ctx, sub, c, P.sub, 13);
            [-1, 1].forEach(side => {
                const from = c + side * (w / 2 + 32), to = c + side * (w / 2 + 150);
                ctx.fillStyle = foil(ctx, from, 0, to, 0); ctx.fillRect(Math.min(from, to), P.sub - 12, 118, 3);
                diamond(ctx, from, P.sub - 10.5, 7, '#b8932f');
            });
        } else {
            const text = title.toUpperCase();
            fitSpaced(ctx, s => `700 ${s}px ${CAPS}`, text, 4, room * 0.82, 92, 34);
            ctx.fillStyle = gold(ctx.measureText(text).width);
            spaced(ctx, text, c, P.title + 24, 4);
        }

        ctx.fillStyle = FAINT;
        const intro = String(data.intro || 'This is proudly presented to').toUpperCase();
        fitSpaced(ctx, s => `700 ${s}px ${SANS}`, intro, 6, room * 0.78, 21, 12);
        spaced(ctx, intro, c, P.to, 6);
        const name = String(data.recipient || '').trim() || 'Recipient name';
        const script = s => `italic 700 ${s}px ${GRACE}`;
        let nameSize = fit(ctx, script, name, room * 0.82, tall ? 122 : 136, 66);
        let nameLines = [name];
        if (ctx.measureText(name).width > room * 0.82) { // a very long name takes two or three lines
            nameSize = 76;
            do { ctx.font = script(nameSize); nameLines = wrap(ctx, name, room * 0.8); nameSize -= 2; } while (nameLines.length > 2 && nameSize > 40);
            nameSize += 2;
        }
        const nameWidth = Math.max(...nameLines.map(line => ctx.measureText(line).width));
        ctx.fillStyle = MAROON;
        nameLines.forEach((line, i) => ctx.fillText(line, c, P.name - (nameLines.length - 1 - i) * nameSize * 0.98));
        flourish(ctx, c, P.rule, Math.min(room * 0.42, Math.max(330, nameWidth / 2 + 90)));

        let ts = 30, rows;
        const text = String(data.citation || '').trim();
        do { ctx.font = `500 ${ts}px ${SANS}`; rows = wrap(ctx, text, P.max); ts -= 1; } while (rows.length > P.lines && ts > 17);
        ctx.fillStyle = SOFT;
        rows.slice(0, P.lines + 1).forEach((line, i) => ctx.fillText(line, c, P.text + i * (ts + 1) * 1.62));

        // foot: date and signature, with the seal across the panel's edge
        const date = new Date(Number(data.date) || Date.now()).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
        const rule = x => { ctx.fillStyle = foil(ctx, x - 160, 0, x + 160, 0, FOIL_DEEP); ctx.fillRect(x - 160, P.sign, 320, 2.5); };
        const left = c - P.side, right = c + P.side;
        ctx.fillStyle = INK; ctx.font = `700 27px ${SANS}`; ctx.fillText(date, left, P.sign - 18);
        rule(left);
        ctx.fillStyle = FAINT; ctx.font = `700 17px ${SANS}`; spaced(ctx, 'DATE OF ISSUE', left, P.sign + 38, 4);
        if (sign && data.showSignature !== false) contain(ctx, sign, right, P.sign + 8, 260, 172);
        rule(right);
        ctx.fillStyle = INK;
        const signer = String(data.signerName == null ? o.signerName : data.signerName).trim();
        if (signer) { fit(ctx, s => `700 ${s}px ${SANS}`, signer, 360, 25, 15); ctx.fillText(signer, right, P.sign + 40); }
        ctx.fillStyle = SOFT; ctx.font = `600 19px ${SANS}`;
        ctx.fillText(String(data.signerTitle == null ? o.signerTitle : data.signerTitle), right, P.sign + (signer ? 70 : 40));

        ctx.fillStyle = FAINT; ctx.font = `600 18px ${SANS}`;
        ctx.fillText(`Certificate No. ${data.number || ''}`, c, P.foot);

        stamp(ctx, logo, o.name, B + 6, P.seal, P.r, true);
        return [canvas];
    }

    /* ================================================================== */
    /* Letter on the letterhead (A4, 150 dpi grid drawn at double size)    */
    /* ================================================================== */
    const LW = 1240, LH = 1754, LEFT = 122, RIGHT = 1124, BOTTOM = 1572, BODY = 22.5, LEADING = 36;

    // the top edge, and the rule that closes the head of each page
    function headRule(ctx, y) {
        ctx.fillStyle = run(ctx, 0, 0, LW, 0, [NIGHT, NIGHT2, NIGHT]); ctx.fillRect(0, 0, LW, 14);
        ctx.fillStyle = foil(ctx, 0, 0, LW, 0); ctx.fillRect(0, 14, LW, 4);
        ctx.fillStyle = foil(ctx, 80, 0, LW - 76, 0, FOIL_DEEP); ctx.fillRect(80, y, LW - 156, 1.5);
        ctx.fillStyle = MAROON; ctx.fillRect(80, y - 2, 112, 5.5);
        ctx.fillStyle = TEAL; ctx.fillRect(198, y - 2, 36, 5.5);
    }

    function letterhead(ctx, logo, o, page) {
        ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, LW, LH);
        if (logo) { ctx.save(); ctx.globalAlpha = 0.035; contain(ctx, logo, LW / 2, LH / 2 + 350, 700, 700); ctx.restore(); }

        const words = o.name.split(' ');
        const first = words[0].toUpperCase(), rest = words.slice(1).join(' ').toUpperCase();
        ctx.textAlign = 'left';
        if (page === 1) {
            if (logo) contain(ctx, logo, 138, 196, 128, 126);
            fitSpaced(ctx, s => `700 ${s}px ${CAPS}`, first, 2, 350, 52, 24);
            ctx.fillStyle = INK; spaced(ctx, first, 220, 134, 2, 'left');
            ctx.fillStyle = foil(ctx, 220, 0, 560, 0, FOIL_DEEP); ctx.fillRect(222, 150, 340, 2.5);
            fitSpaced(ctx, s => `800 ${s}px ${SANS}`, rest, 4.5, 380, 18, 10);
            ctx.fillStyle = MAROON; spaced(ctx, rest, 222, 183, 4.5, 'left');

            // contacts as a quiet right-hand column: a small gold heading over each, one fine line beside them
            const X = 1142;
            const address = o.address.split('\n').map(l => l.trim().replace(/,+$/, '')).filter(Boolean).join(', ');
            const groups = [['VISIT', address], ['CALL', o.phone], ['ONLINE', o.website]].filter(g => g[1]).map(([label, value]) => {
                ctx.font = `600 17px ${SANS}`;
                return [label, wrap(ctx, value, 430).slice(0, 3)];
            });
            const height = groups.reduce((a, g) => a + 19 + g[1].length * 23, 0) + (groups.length - 1) * 15;
            const top = 132 - height / 2;
            let y = top;
            groups.forEach(([label, lines]) => {
                ctx.fillStyle = FOIL_DEEP[1]; ctx.font = `800 11.5px ${SANS}`;
                spaced(ctx, label, X, y + 12, 4, 'right');
                y += 19;
                ctx.fillStyle = INK; ctx.textAlign = 'right'; ctx.font = `600 17px ${SANS}`;
                lines.forEach(line => { ctx.fillText(line, X, y + 16); y += 23; });
                y += 15;
                ctx.textAlign = 'left';
            });
            if (groups.length) { ctx.fillStyle = foil(ctx, 0, top, 0, top + height, FOIL_DEEP); ctx.fillRect(X + 18, top + 2, 2.5, height - 2); }
            headRule(ctx, 254);
        } else {
            if (logo) contain(ctx, logo, 108, 104, 56, 54);
            ctx.fillStyle = INK; ctx.font = `700 24px ${CAPS}`; spaced(ctx, o.name.toUpperCase(), 154, 86, 1.5, 'left');
            ctx.fillStyle = FOIL_DEEP[1]; ctx.font = `800 14px ${SANS}`; spaced(ctx, `PAGE ${page}`, LW - 80, 83, 4, 'right');
            headRule(ctx, 128);
        }
        // foot band
        const F = LH - 92;
        ctx.fillStyle = run(ctx, 0, F, LW, LH, [NIGHT, NIGHT2, NIGHT]); ctx.fillRect(0, F, LW, LH - F);
        waves(ctx, 420, F, LW - 420, LH - F, 'rgba(233,201,110,.12)', 11, 14);
        shape(ctx, [[0, F], [430, F], [392, LH], [0, LH]], run(ctx, 0, F, 430, LH, ['#5a0005', '#930f18']));
        shape(ctx, [[430, F], [440, F], [402, LH], [392, LH]], foil(ctx, 430, F, 400, LH));
        ctx.fillStyle = foil(ctx, 0, 0, LW, 0); ctx.fillRect(0, F - 6, LW, 6);
        ctx.textAlign = 'left'; ctx.fillStyle = '#f9e3a1';
        fit(ctx, s => `italic 600 ${s}px ${GRACE}`, o.tagline, 322, 25, 14);
        ctx.fillText(o.tagline, 60, F + 54);
        const legal = [o.name, o.footnote].filter(Boolean).join('  ·  ');
        ctx.textAlign = 'right'; ctx.fillStyle = '#dbe8eb';
        fit(ctx, s => `600 ${s}px ${SANS}`, legal, LW - 560, 15.5, 10);
        ctx.fillText(legal, LW - 60, F + 53);
        ctx.textAlign = 'left';
    }

    // "**bold**" inside a line becomes words that carry their weight
    function tokens(text) {
        const groups = [];
        let glued = false;
        String(text).split(/(\*\*[^*]+\*\*)/).forEach(part => {
            if (!part) return;
            const bold = /^\*\*[^*]+\*\*$/.test(part);
            const clean = (bold ? part.slice(2, -2) : part).replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '$1 ($2)').replace(/(^|[^\w*])\*([^*\n]+)\*/g, '$1$2').replace(/`/g, '');
            clean.split(/(\s+)/).forEach(word => {
                if (!word) return;
                if (/^\s+$/.test(word)) { glued = false; return; }
                if (glued && groups.length) groups[groups.length - 1].push({ t: word, bold });
                else groups.push([{ t: word, bold }]);
                glued = true;
            });
        });
        return groups;
    }
    function richLines(ctx, text, max, weight) {
        const font = bold => `${bold ? 800 : weight} ${BODY}px ${SANS}`;
        const measure = piece => { ctx.font = font(piece.bold); return ctx.measureText(piece.t).width; };
        ctx.font = font(false);
        const space = ctx.measureText(' ').width;
        const lines = [];
        let line = [], width = 0;
        tokens(text).forEach(group => {
            let w = group.reduce((a, p) => a + measure(p), 0);
            if (w > max) { // cut a word that is wider than the page
                const whole = group.map(p => p.t).join('');
                ctx.font = font(false);
                wrap(ctx, whole, max).forEach(part => { if (line.length) { lines.push(line); line = []; width = 0; } line = [{ t: part, bold: false, x: 0 }]; width = ctx.measureText(part).width; });
                return;
            }
            if (line.length && width + space + w > max) { lines.push(line); line = []; width = 0; }
            let x = line.length ? width + space : 0;
            group.forEach(p => { line.push({ t: p.t, bold: p.bold, x }); x += measure(p); });
            width = x;
        });
        if (line.length) lines.push(line);
        return lines.map(l => ({ pieces: l, font }));
    }

    async function letter(data, options) {
        const { logo, sign, org: o } = await assets(options);
        const pages = [];
        let ctx, y;
        const newPage = () => {
            const s = sheet(LW, LH, 2);
            pages.push(s.canvas);
            ctx = s.ctx;
            letterhead(ctx, logo, o, pages.length);
            y = pages.length === 1 ? 336 : 186;
        };
        const room = h => { if (y + h > BOTTOM) newPage(); };
        const plain = (text, { weight = 500, size = BODY, colour = INK, lead = LEADING, width = RIGHT - LEFT } = {}) => {
            ctx.font = `${weight} ${size}px ${SANS}`;
            wrap(ctx, text, width).forEach(line => {
                room(lead);
                ctx.font = `${weight} ${size}px ${SANS}`; ctx.fillStyle = colour; ctx.textAlign = 'left';
                ctx.fillText(line, LEFT, y);
                y += lead;
            });
        };
        const rich = (text, { indent = 0, mark = '', weight = 500, colour = INK } = {}) => {
            richLines(ctx, text, RIGHT - LEFT - indent, weight).forEach((line, i) => {
                room(LEADING);
                ctx.textAlign = 'left';
                if (i === 0 && mark === '•') diamond(ctx, LEFT + indent - 24, y - 8, 6, '#b8932f');
                else if (i === 0 && mark) { ctx.fillStyle = FOIL_DEEP[1]; ctx.font = `800 ${BODY}px ${SANS}`; ctx.fillText(mark, LEFT + indent - 30, y); }
                line.pieces.forEach(p => { ctx.font = line.font(p.bold); ctx.fillStyle = colour; ctx.fillText(p.t, LEFT + indent + p.x, y); });
                y += LEADING;
            });
        };

        newPage();
        if (data.blank) { // the empty letterhead, for printing or writing on
            stamp(ctx, logo, o.name, RIGHT - 92, 1520, 92, false);
            return pages;
        }
        // reference and date
        const date = new Date(Number(data.date) || Date.now()).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
        ctx.font = `700 19px ${SANS}`; ctx.fillStyle = FAINT; ctx.textAlign = 'left';
        if (data.ref) ctx.fillText(`Our ref: ${data.ref}`, LEFT, y);
        ctx.textAlign = 'right'; ctx.fillStyle = INK; ctx.fillText(date, RIGHT, y); ctx.textAlign = 'left';
        y += 54;

        const to = [data.recipientName, data.recipientTitle, data.organisation, ...String(data.address || '').split('\n')].map(s => String(s || '').trim()).filter(Boolean);
        to.forEach((line, i) => plain(line, { weight: i ? 500 : 700, lead: 32, width: 640 }));
        if (to.length) y += 24;
        if (String(data.salutation || '').trim()) { plain(data.salutation.trim()); y += 14; }
        if (String(data.subject || '').trim()) {
            plain(data.subject.trim().toUpperCase(), { weight: 800, size: 21.5, colour: MAROON, lead: 33 });
            ctx.fillStyle = foil(ctx, LEFT, 0, LEFT + 110, 0); ctx.fillRect(LEFT, y - 22, 110, 4);
            y += 24;
        }

        // body: paragraphs, subheadings and lists
        const blocks = String(data.body || '').replace(/\r\n?/g, '\n').split('\n');
        let para = [];
        const flush = () => { if (para.length) { rich(para.join(' ')); y += 16; para = []; } };
        for (let i = 0; i < blocks.length; i++) {
            const line = blocks[i].trim();
            let m;
            if (!line) { flush(); continue; }
            if ((m = line.match(/^#{1,4}\s+(.*)$/))) { flush(); room(LEADING * 2); y += 6; rich(m[1], { weight: 800, colour: MAROON }); y += 6; continue; }
            if ((m = line.match(/^([-*•]|\d{1,3}[.)])\s+(.*)$/))) {
                flush();
                rich(m[2], { indent: 44, mark: /^\d/.test(m[1]) ? m[1].replace(')', '.') : '•' });
                y += 4;
                if (!/^\s*([-*•]|\d{1,3}[.)])\s+/.test(blocks[i + 1] || '')) y += 12;
                continue;
            }
            para.push(line);
        }
        flush();

        // closing, signature and seal stay together
        const signer = String(data.signerName == null ? o.signerName : data.signerName).trim();
        const signed = sign && data.showSignature !== false;
        const height = 36 + (signed ? 132 : 90) + 32 * 3;
        y += 10;
        if (y + height - 32 > BOTTOM) newPage();
        const seal = { ctx, y: y + 92 };
        plain(data.closing || 'Yours faithfully,', { lead: 36 });
        if (signed) { const box = contain(ctx, sign, LEFT + 66, y + 100, 150, 122); y += Math.max(box.h, 92) + 24; }
        else y += 82;
        if (signer) plain(signer, { weight: 800, lead: 31 });
        const role = String(data.signerTitle == null ? o.signerTitle : data.signerTitle).trim();
        if (role) plain(role, { weight: 600, size: 19.5, colour: SOFT, lead: 29 });
        plain(o.name, { weight: 700, size: 19.5, colour: DEEP, lead: 29 });
        stamp(seal.ctx, logo, o.name, RIGHT - 112, seal.y, 100, false);
        return pages;
    }

    /* ================================================================== */
    /* Files                                                               */
    /* ================================================================== */
    const toBlob = (canvas, type, quality) => new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Could not create the file on this device.'))), type, quality));
    const pngBlob = canvas => toBlob(canvas, 'image/png');

    // An A4 PDF holding the pages (portrait or landscape, decided by each picture)
    async function pdfBlob(canvases) {
        const enc = new TextEncoder(), parts = [], at = [];
        let length = 0;
        const add = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); length += b.length; };
        const obj = (n, body) => { at[n] = length; add(`${n} 0 obj\n${body}\nendobj\n`); };
        add('%PDF-1.4\n');
        obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
        obj(2, `<< /Type /Pages /Kids [${canvases.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] /Count ${canvases.length} >>`);
        for (let i = 0; i < canvases.length; i++) {
            const canvas = canvases[i];
            const jpg = new Uint8Array(await (await toBlob(canvas, 'image/jpeg', 0.93)).arrayBuffer());
            const wide = canvas.width > canvas.height;
            const pw = wide ? 841.89 : 595.28, ph = wide ? 595.28 : 841.89;
            const page = 3 + i * 3, content = page + 1, image = page + 2;
            const draw = `q ${pw} 0 0 ${ph} 0 0 cm /I Do Q`;
            obj(page, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /I ${image} 0 R >> >> /Contents ${content} 0 R >>`);
            obj(content, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
            at[image] = length;
            add(`${image} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`);
            add(jpg);
            add('\nendstream\nendobj\n');
        }
        const count = 3 + canvases.length * 3;
        const xref = length;
        add(`xref\n0 ${count}\n0000000000 65535 f \n`);
        for (let n = 1; n < count; n++) add(`${String(at[n]).padStart(10, '0')} 00000 n \n`);
        add(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
        return new Blob(parts, { type: 'application/pdf' });
    }

    function save(blob, name) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    }
    const fileName = text => (String(text || 'document').replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '').slice(0, 80) || 'document');

    async function print(canvases) {
        const urls = [];
        for (const canvas of canvases) urls.push(URL.createObjectURL(await toBlob(canvas, 'image/jpeg', 0.95)));
        const wide = canvases[0].width > canvases[0].height;
        document.querySelectorAll('iframe[data-print]').forEach(f => f.remove());
        const frame = document.createElement('iframe');
        frame.setAttribute('data-print', '');
        frame.setAttribute('aria-hidden', 'true');
        frame.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0';
        document.body.appendChild(frame);
        const doc = frame.contentDocument;
        doc.open();
        doc.write(`<!DOCTYPE html><title>Print</title><style>@page{size:A4 ${wide ? 'landscape' : 'portrait'};margin:0}html,body{margin:0;padding:0}img{display:block;width:100vw;height:${wide ? '70.7vw' : '141.4vw'};page-break-after:always;break-after:page}img:last-child{page-break-after:auto;break-after:auto}</style>`);
        doc.close();
        await Promise.all(urls.map(url => new Promise(resolve => {
            const img = doc.createElement('img');
            img.onload = img.onerror = resolve;
            img.src = url;
            doc.body.appendChild(img);
        })));
        frame.contentWindow.focus();
        frame.contentWindow.print();
        setTimeout(() => urls.forEach(u => URL.revokeObjectURL(u)), 120000);
    }

    window.TLXDoc = { ORG, org, certificate, letter, pdfBlob, pngBlob, print, save, fileName };
})();
