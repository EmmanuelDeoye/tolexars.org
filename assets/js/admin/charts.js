// Tolexars admin — charts: plain SVG and HTML, no libraries.
(function () {
    'use strict';
    const A = window.TLXA;
    const { esc, $, $$ } = A;
    const fmt = n => Number(n || 0).toLocaleString('en-GB');
    const sum = a => a.reduce((x, y) => x + (Number(y) || 0), 0);
    const reduced = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    let seq = 0;
    const store = new Map();

    function spark(values, cls = 's1') {
        const v = values.length > 1 ? values : [0, ...values, 0];
        const max = Math.max(1, ...v);
        const pts = v.map((n, i) => [(i / (v.length - 1)) * 100, 28 - (n / max) * 24]);
        const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join(' ');
        return `<svg class="spark ${cls}" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path class="spark-fill" d="${line} L100 30 L0 30 Z"/><path class="spark-line" d="${line}" fill="none" vector-effect="non-scaling-stroke"/></svg>`;
    }

    const niceMax = v => {
        if (v <= 4) return 4;
        const p = Math.pow(10, Math.floor(Math.log10(v)));
        const f = v / p;
        return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 4 ? 4 : f <= 5 ? 5 : 10) * p;
    };

    // labels: x axis; series: [{ name, values, cls }]
    function area({ labels, series, height = 230 }) {
        const id = `ch${++seq}`;
        const top = niceMax(Math.max(1, ...series.flatMap(s => s.values)));
        const n = labels.length;
        const x = i => (n === 1 ? 50 : (i / (n - 1)) * 100);
        const y = v => 100 - (v / top) * 92 - 4;
        const paths = series.map(s => {
            const pts = s.values.map((v, i) => [x(i), y(v)]);
            let d = `M${pts[0][0].toFixed(2)} ${pts[0][1].toFixed(2)}`;
            for (let i = 1; i < pts.length; i++) {
                const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], cx = (x0 + x1) / 2;
                d += ` C${cx.toFixed(2)} ${y0.toFixed(2)} ${cx.toFixed(2)} ${y1.toFixed(2)} ${x1.toFixed(2)} ${y1.toFixed(2)}`;
            }
            return `<g class="${s.cls}"><path class="area-fill" d="${d} L${x(n - 1).toFixed(2)} 100 L${x(0).toFixed(2)} 100 Z"/><path class="area-line" d="${d}" fill="none" vector-effect="non-scaling-stroke"/></g>`;
        }).join('');
        const grid = [0, 1, 2, 3, 4].map(g => `<line class="gridline" x1="0" x2="100" y1="${4 + g * 23}" y2="${4 + g * 23}" vector-effect="non-scaling-stroke"/>`).join('');
        const count = Math.min(6, n);
        const ticks = Array.from({ length: count }, (_, i) => Math.round((i / Math.max(1, count - 1)) * (n - 1)));
        store.set(id, { labels, series, x, y });
        return `<div class="chart" data-chart="${id}" style="--h:${height}px">
            <div class="chart-y">${[4, 3, 2, 1, 0].map(k => `<span>${fmt(Math.round((top * k) / 4))}</span>`).join('')}</div>
            <div class="chart-plot" tabindex="0" aria-label="Chart. Move across it, or use the arrow keys, to read the values.">
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${grid}${paths}</svg>
                <i class="chart-cursor" hidden></i>${series.map(s => `<i class="chart-dot ${s.cls}" hidden></i>`).join('')}<div class="chart-tip" hidden></div>
            </div>
            <div class="chart-x">${ticks.map(i => `<span style="left:${x(i)}%">${esc(labels[i])}</span>`).join('')}</div>
        </div>`;
    }

    function wire(root) {
        $$('.chart[data-chart]', root).forEach(chart => {
            const c = store.get(chart.dataset.chart);
            if (!c) return;
            const plot = $('.chart-plot', chart), tip = $('.chart-tip', chart), cursor = $('.chart-cursor', chart), dots = $$('.chart-dot', chart);
            const n = c.labels.length;
            let cur = n - 1;
            const hide = () => { tip.hidden = cursor.hidden = true; dots.forEach(d => { d.hidden = true; }); };
            const show = i => {
                cur = Math.max(0, Math.min(n - 1, i));
                const px = c.x(cur);
                cursor.hidden = false; cursor.style.left = `${px}%`;
                dots.forEach((d, k) => { d.hidden = false; d.style.left = `${px}%`; d.style.top = `${c.y(c.series[k].values[cur])}%`; });
                tip.hidden = false;
                tip.innerHTML = `<strong>${esc(c.labels[cur])}</strong>${c.series.map(s => `<span><i class="${s.cls}"></i>${esc(s.name)} <b>${fmt(s.values[cur])}</b></span>`).join('')}`;
                tip.style.left = `${px}%`;
                tip.classList.toggle('flip', px > 60);
            };
            const at = e => { const r = plot.getBoundingClientRect(); return Math.round(((e.clientX - r.left) / r.width) * (n - 1)); };
            plot.addEventListener('pointermove', e => show(at(e)));
            plot.addEventListener('pointerdown', e => show(at(e)));
            plot.addEventListener('pointerleave', hide);
            plot.addEventListener('blur', hide);
            plot.addEventListener('keydown', e => {
                if (e.key === 'ArrowLeft') { show(cur - 1); e.preventDefault(); }
                if (e.key === 'ArrowRight') { show(cur + 1); e.preventDefault(); }
            });
        });
    }

    // parts: [{ label, value, cls }]
    function donut(parts, label) {
        const total = sum(parts.map(p => p.value));
        let offset = 25;
        const segs = parts.filter(p => p.value > 0).map(p => {
            const pct = (p.value / total) * 100;
            const seg = `<circle class="donut-seg ${p.cls}" cx="21" cy="21" r="15.915" fill="none" stroke-width="5.2" stroke-dasharray="${pct.toFixed(3)} ${(100 - pct).toFixed(3)}" stroke-dashoffset="${offset.toFixed(3)}"><title>${esc(p.label)}: ${fmt(p.value)}</title></circle>`;
            offset -= pct;
            return seg;
        }).join('');
        return `<div class="donut-wrap"><div class="donut"><svg viewBox="0 0 42 42" role="img" aria-label="${esc(label)}"><circle class="donut-bg" cx="21" cy="21" r="15.915" fill="none" stroke-width="5.2"/>${segs}</svg>
            <div class="donut-center"><strong>${fmt(total)}</strong><span>${esc(label)}</span></div></div>
            <ul class="legend">${parts.map(p => `<li><i class="${p.cls}"></i><span>${esc(p.label)}</span><b>${fmt(p.value)}</b><small>${total ? Math.round((p.value / total) * 100) : 0}%</small></li>`).join('')}</ul></div>`;
    }

    // items: [{ label, value, sub }]
    function bars(items, cls = 's1', none = 'Nothing to show yet.') {
        if (!items.length) return `<p class="muted none">${esc(none)}</p>`;
        const top = Math.max(1, ...items.map(i => i.value));
        return `<div class="hbars">${items.map((it, i) => `<div class="hbar"><span class="hb-label">${esc(it.label)}</span><span class="hb-val">${fmt(it.value)}</span><span class="hb-track"><i class="${it.cls || cls}" style="--w:${Math.max(3, (it.value / top) * 100).toFixed(1)}%;--d:${i * 50}ms"></i></span></div>`).join('')}</div>`;
    }

    function countUp(root) {
        $$('[data-count]', root).forEach(el => {
            const target = Number(el.dataset.count) || 0;
            if (reduced() || !target || document.hidden) { el.textContent = fmt(target); return; }
            const start = performance.now();
            const step = now => {
                if (!el.isConnected) return;
                const t = Math.min(1, (now - start) / 700);
                el.textContent = fmt(Math.round(target * (1 - Math.pow(1 - t, 3))));
                if (t < 1) requestAnimationFrame(step);
            };
            requestAnimationFrame(step);
        });
    }

    // count the values of a field across records, biggest first
    function tally(records, pick, limit = 6) {
        const seen = new Map();
        records.forEach(r => {
            [].concat(pick(r) || []).forEach(raw => {
                const label = String(raw || '').trim();
                if (!label) return;
                const k = label.toLowerCase();
                const hit = seen.get(k) || { label, value: 0 };
                hit.value++;
                seen.set(k, hit);
            });
        });
        return Array.from(seen.values()).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label)).slice(0, limit);
    }

    A.charts = { fmt, sum, spark, area, donut, bars, wire, countUp, tally };
})();
