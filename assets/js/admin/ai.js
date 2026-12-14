// Tolexars admin — AI helper. DeepSeek writes the text; OpenAI (optional) makes cover pictures.
// The keys are kept in the database, readable only by signed-in team members, and set in Settings.
// Nothing the AI writes is published by itself: a person reads it and presses Publish.
(function () {
    'use strict';
    const A = window.TLXA;

    const TEXT_URL = 'https://api.deepseek.com/chat/completions';
    const IMAGE_URL = 'https://api.openai.com/v1/images/generations';
    const TEXT_MODELS = ['deepseek-flash', 'deepseek-v4-flash', 'deepseek-chat'];
    const IMAGE_MODELS = ['gpt-image-2', 'gpt-image-1-mini'];

    const FACTS = `You write for Tolexars Foundation (formerly Tolexars Therapy Services), a non-profit at 44 Shonola Street, Ogba, Lagos, Nigeria, founded on 6 September 2022.
It brings therapy (occupational therapy, speech therapy, physiotherapy and psychology), early assessment, caregiver training and community outreach to people living with disabilities, including children with developmental challenges.
Partners: Osteogenesis Imperfecta Foundation Network, Down Syndrome Foundation Nigeria and Super Parents Foundation.
Its own figures: more than 700 lives touched, more than 20 licensed therapists, 13 community outreaches, outreach in Lagos, Ogun, Ondo and Delta States.
Tagline: "Finding independence in every action". Contact: tolexars@gmail.com, +234 906 503 8786.`;

    const RULES = `Rules:
- British English. Warm, plain and hopeful, for families and the public in Nigeria. Short paragraphs.
- Respectful, person-first language about disability. No pity and no miracle stories.
- Never invent statistics, research findings, quotations, names, personal stories, events or dates. If a number is not given above or by the user, do not state one.
- No diagnosis, no promises of cure. Where advice is given, encourage seeing a qualified therapist.
- When listing therapy professions, begin with occupational therapy.
- Never use em dashes or en dashes. Use commas, full stops, colons or brackets, and write ranges as "3 to 5".`;

    const humanize = t => String(t == null ? '' : t)
        .replace(/(\d)\s*[–—]\s*(\d)/g, '$1 to $2')
        .replace(/(^|\n)[ \t]*[–—][ \t]*/g, '$1')
        .replace(/[ \t]*[–—]+[ \t]*([.,;:!?)"'])/g, '$1')
        .replace(/[ \t]*[–—]+[ \t]*/g, ', ')
        .replace(/,[ \t]*,/g, ',');

    const key = name => String(((A.data[name] || {}).api_key) || '').trim();
    const hasText = () => !!key('aiDeepseek');
    const hasImage = () => !!key('aiOpenai');

    async function post(url, apiKey, body, timeout = 150000) {
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), timeout);
        try {
            const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` }, body: JSON.stringify(body), signal: ctl.signal });
            const data = await res.json().catch(() => ({}));
            return { status: res.status, ok: res.ok, data };
        } catch (e) {
            throw new Error(e.name === 'AbortError' ? 'The AI took too long. Please try again.' : 'Could not reach the AI service. Check your internet and try again.');
        } finally { clearTimeout(timer); }
    }

    function explain(status, data) {
        if (status === 401 || status === 403) return 'The AI service refused the key. Ask the owner to check it in Settings.';
        if (status === 402) return 'The DeepSeek account has no credit left. Top it up, then try again.';
        if (status === 429) return 'The AI service is busy. Wait a minute and try again.';
        const detail = data && data.error && data.error.message;
        return detail ? `The AI service said: ${String(detail).slice(0, 200)}` : 'The AI service is having trouble. Please try again.';
    }

    async function complete(task, { json = false, temperature = 0.7, maxTokens = 3000 } = {}) {
        const apiKey = key('aiDeepseek');
        if (!apiKey) throw new Error(A.isOwner() ? 'Add your DeepSeek key in Settings to use the AI writer.' : 'The AI writer is not set up yet. Ask the owner to add the key in Settings.');
        const chosen = String((A.data.aiDeepseek || {}).model || '').trim();
        const models = [...new Set([chosen, ...TEXT_MODELS].filter(Boolean))];
        const messages = [{ role: 'system', content: `${FACTS}\n\n${RULES}${json ? '\n\nAnswer with a single JSON object and nothing else.' : ''}` }, { role: 'user', content: task }];
        let thinking = true, last;
        for (let i = 0; i < models.length; i++) {
            const body = { model: models[i], messages, temperature, max_tokens: maxTokens };
            if (json) body.response_format = { type: 'json_object' };
            if (thinking) body.thinking = { type: 'disabled' };
            last = await post(TEXT_URL, apiKey, body);
            if (!last.ok) {
                const detail = String((last.data.error || {}).message || '');
                // an older model may not know the "thinking" switch; a retired model name has a newer one
                if (last.status === 400 && thinking && /thinking/i.test(detail)) { thinking = false; i--; continue; }
                if ((last.status === 400 || last.status === 404) && /model/i.test(detail) && i < models.length - 1) continue;
                throw new Error(explain(last.status, last.data));
            }
            const choice = (last.data.choices || [])[0] || {};
            const text = String((choice.message || {}).content || '').trim();
            if (!text) throw new Error('The AI gave an empty answer. Please try again.');
            if (choice.finish_reason === 'length') throw new Error('The answer was too long and got cut off. Ask for something shorter.');
            return json ? parse(text) : humanize(text.replace(/^```(?:markdown|md)?\s*\n/i, '').replace(/\n```$/, ''));
        }
        throw new Error(explain(last.status, last.data));
    }

    function parse(text) {
        const bare = text.replace(/^```(?:json)?\s*/i, '').replace(/```$/, '').trim();
        const start = bare.indexOf('{'), end = bare.lastIndexOf('}');
        try {
            const obj = JSON.parse(start >= 0 && end > start ? bare.slice(start, end + 1) : bare);
            const clean = v => (typeof v === 'string' ? humanize(v).trim() : Array.isArray(v) ? v.map(clean) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clean(x)])) : v);
            return clean(obj);
        } catch (e) {
            throw new Error('The AI answer could not be read. Please try again.');
        }
    }

    // returns a Blob, or throws with a reason
    async function image(subject) {
        const apiKey = key('aiOpenai');
        if (!apiKey) throw new Error('AI pictures need an OpenAI key. The owner can add it in Settings.');
        const prompt = `A realistic, warm editorial photograph to head a blog article by a disability and therapy charity in Lagos, Nigeria. Subject of the article: ${subject}. Show one clear, respectful, everyday scene with Nigerian people, natural light. No text, no logos, no medical gore, no distress.`;
        let last;
        for (const model of IMAGE_MODELS) {
            for (const size of ['1536x1024', '1024x1024']) {
                last = await post(IMAGE_URL, apiKey, { model, prompt, n: 1, size, quality: 'medium' }, 180000);
                if (!last.ok) {
                    if (last.status === 400 || last.status === 404 || last.status === 403) continue;
                    throw new Error(explain(last.status, last.data));
                }
                const item = (last.data.data || [])[0] || {};
                if (item.b64_json) {
                    const bin = atob(item.b64_json);
                    const bytes = new Uint8Array(bin.length);
                    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
                    return new Blob([bytes], { type: 'image/png' });
                }
            }
        }
        throw new Error(explain(last.status, last.data));
    }

    A.ai = { complete, image, hasText, hasImage, humanize };
})();
