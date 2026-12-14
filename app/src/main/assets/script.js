/* =========================================================
   Devanshu Transfer Pro — web UI logic
   Talks to the same server API as before:
     GET  /api/files   POST /api/upload   POST /api/delete   POST /api/zip
   ========================================================= */
document.addEventListener('DOMContentLoaded', () => {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const store = {
        get(k, d = null) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch { return d; } },
        set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
        del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
    };

    /* ---------------- Icons ---------------- */
    const ICON = {
        dl: '<svg viewBox="0 0 24 24"><path d="M12 16 7 11h4V4h2v7h4l-5 5Zm8 2H4v2h16v-2Z"/></svg>',
        link: '<svg viewBox="0 0 24 24"><path d="M3.9 12a3.1 3.1 0 0 1 3.1-3.1h4V7H7a5 5 0 0 0 0 10h4v-1.9H7A3.1 3.1 0 0 1 3.9 12ZM8 13h8v-2H8v2Zm9-6h-4v1.9h4a3.1 3.1 0 0 1 0 6.2h-4V17h4a5 5 0 0 0 0-10Z"/></svg>',
        eye: '<svg viewBox="0 0 24 24"><path d="M12 5C7 5 2.7 8.1 1 12.5 2.7 16.9 7 20 12 20s9.3-3.1 11-7.5C21.3 8.1 17 5 12 5Zm0 12.5a5 5 0 1 1 0-10 5 5 0 0 1 0 10Zm0-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z"/></svg>',
        del: '<svg viewBox="0 0 24 24"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12ZM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4Z"/></svg>',
    };

    /* ---------------- Toasts ---------------- */
    function toast(msg, kind = '') {
        const t = document.createElement('div');
        t.className = 'toast ' + kind;
        t.textContent = msg;
        $('toasts').appendChild(t);
        setTimeout(() => { t.style.transition = 'opacity .3s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 300); }, 3200);
    }

    /* ---------------- Theme ---------------- */
    function applyTheme(theme) {
        const dark = theme === 'dark';
        document.body.classList.toggle('dark-mode', dark);
        $('icon-moon').style.display = dark ? 'none' : '';
        $('icon-sun').style.display = dark ? '' : 'none';
        const m = document.querySelector('meta[name="theme-color"]');
        if (m) m.content = dark ? '#0b0d17' : '#f4f5fb';
    }
    const savedTheme = store.get('theme');
    applyTheme(savedTheme || (window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));
    function toggleTheme() {
        const next = document.body.classList.contains('dark-mode') ? 'light' : 'dark';
        applyTheme(next); store.set('theme', next);
    }
    $('theme-toggle').addEventListener('click', toggleTheme);

    /* ---------------- Profile (edited ONLY from the Android app) ---------------- */
    // The phone stores name / bio / quote / photo / contacts / extra sections and serves them at
    // /api/profile. The web page is read-only: there is no way to change them from here.
    const DEFAULT_PROFILE = {
        name: 'Devanshu',
        bio: 'Developer & creator. Yahan se apne phone aur laptop ke beech files bina cable ke bhejo — fast, private, aur bilkul free.',
        quote: 'Imagination is more important than knowledge.',
        contacts: [], sections: [], photoUrl: null,
    };
    const svg = (d) => '<svg viewBox="0 0 24 24"><path d="' + d + '"/></svg>';
    const CONTACTS = {
        phone: { label: 'Call', icon: svg('M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.02-.24c1.12.37 2.33.57 3.57.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1.02l-2.2 2.2Z'), href: (v) => 'tel:' + v.replace(/[^\d+]/g, '') },
        whatsapp: { label: 'WhatsApp', icon: svg('M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2Z'), href: (v) => 'https://wa.me/' + v.replace(/\D/g, '') },
        email: { label: 'Email', icon: svg('M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2Zm0 4-8 5-8-5V6l8 5 8-5v2Z'), href: (v) => 'mailto:' + v },
        instagram: { label: 'Instagram', icon: svg('M9 4 7.2 6H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-3.2L15 4H9Zm3 5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9Z'), href: (v) => urlOr(v, 'https://instagram.com/') },
        github: { label: 'GitHub', icon: svg('M9.4 16.6 4.8 12l4.6-4.6L8 6l-6 6 6 6 1.4-1.4Zm5.2 0 4.6-4.6-4.6-4.6L16 6l6 6-6 6-1.4-1.4Z'), href: (v) => urlOr(v, 'https://github.com/') },
        linkedin: { label: 'LinkedIn', icon: svg('M20 6h-4V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2ZM10 4h4v2h-4V4Z'), href: (v) => urlOr(v, 'https://linkedin.com/in/') },
        telegram: { label: 'Telegram', icon: svg('M2 21 23 12 2 3v7l15 2-15 2v7Z'), href: (v) => urlOr(v, 'https://t.me/') },
        youtube: { label: 'YouTube', icon: svg('M8 5v14l11-7L8 5Z'), href: (v) => urlOr(v, 'https://youtube.com/@') },
        website: { label: 'Website', icon: svg('M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 18c-.8-1.1-1.5-2.4-1.9-4h3.8c-.4 1.6-1.1 2.9-1.9 4Zm-2.3-6a14.7 14.7 0 0 1 0-4h4.6a14.7 14.7 0 0 1 0 4H9.7ZM4.3 14a8.2 8.2 0 0 1 0-4h3.4a16.5 16.5 0 0 0 0 4H4.3Zm12 0a16.5 16.5 0 0 0 0-4h3.4a8.2 8.2 0 0 1 0 4h-3.4ZM12 4c.8 1.1 1.5 2.4 1.9 4h-3.8c.4-1.6 1.1-2.9 1.9-4Z'), href: (v) => urlOr(v, 'https://', true) },
        location: { label: 'Location', icon: svg('M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7Zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5Z'), href: (v) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(v) },
    };
    // value can be a full link or just a handle; only http(s) links are ever produced
    function urlOr(v, base, plainIsHost) {
        v = String(v).trim();
        let u = /^https?:\/\//i.test(v) ? v : (plainIsHost ? base + v : base + v.replace(/^@/, ''));
        try { const p = new URL(u); return /^https?:$/.test(p.protocol) ? p.href : null; } catch { return null; }
    }
    function contactHref(type, value) {
        const m = CONTACTS[type]; if (!m || !value) return null;
        try { return m.href(String(value).trim()); } catch { return null; }
    }
    function applyProfile(p) {
        p = Object.assign({}, DEFAULT_PROFILE, p || {});
        $('hero-name').textContent = p.name;
        $('hero-bio').textContent = p.bio;
        $('hero-quote').textContent = p.quote;
        $('footer-name').textContent = p.name;
        $('avatar-fallback').textContent = (String(p.name).trim()[0] || 'D').toUpperCase();
        const h = new Date().getHours();
        $('hero-hello').textContent = (h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening') + ' 👋';
        document.title = p.name + ' · Transfer Pro';

        // photo
        const img = $('avatar-img');
        if (p.photoUrl) {
            if (img.getAttribute('src') !== p.photoUrl) {
                img.onload = () => { img.hidden = false; $('avatar-fallback').hidden = true; };
                img.onerror = () => { img.hidden = true; $('avatar-fallback').hidden = false; };
                img.src = p.photoUrl;
            }
        } else { img.removeAttribute('src'); img.hidden = true; $('avatar-fallback').hidden = false; }

        // contact buttons
        const cbox = $('hero-contacts'); cbox.innerHTML = '';
        (p.contacts || []).forEach((c) => {
            const href = contactHref(c.type, c.value), meta = CONTACTS[c.type];
            if (!href || !meta) return;
            const a = document.createElement('a');
            a.className = 'contact'; a.href = href; a.rel = 'noopener noreferrer';
            if (/^https?:/.test(href)) a.target = '_blank';
            a.title = meta.label + ': ' + c.value;
            a.innerHTML = meta.icon;
            const t = document.createElement('span'); t.textContent = c.type === 'phone' || c.type === 'email' || c.type === 'location' ? c.value : meta.label;
            a.appendChild(t); cbox.appendChild(a);
        });
        cbox.hidden = !cbox.children.length;

        // extra sections added from the app
        const sbox = $('profile-sections'); sbox.innerHTML = '';
        (p.sections || []).forEach((s) => {
            if (!s || (!s.title && !s.body)) return;
            const art = document.createElement('article'); art.className = 'psec card glass';
            const h3 = document.createElement('h3'); h3.textContent = s.title || '';
            const body = document.createElement('p'); body.textContent = s.body || '';
            art.append(h3, body); sbox.appendChild(art);
        });
        sbox.hidden = !sbox.children.length;
    }
    async function loadProfile() {
        try {
            const r = await fetch('/api/profile', { cache: 'no-store' });
            if (!r.ok) throw new Error(r.status);
            const txt = await r.text();
            if (txt !== profileSig) { profileSig = txt; applyProfile(JSON.parse(txt)); }
        } catch (e) {
            if (!profileSig) { profileSig = '-'; applyProfile(DEFAULT_PROFILE); }
        }
    }
    let profileSig = '';

    /* ---------------- Modal helpers ---------------- */
    function openModal(o) { o.classList.add('active'); const i = o.querySelector('input:not([type=checkbox]),textarea'); if (i) setTimeout(() => i.focus(), 50); }
    function closeModal(o) { o.classList.remove('active'); }
    document.querySelectorAll('.modal-overlay').forEach(o => o.addEventListener('mousedown', (e) => { if (e.target === o) closeModal(o); }));

    function confirmDialog(message, confirmLabel = 'Delete') {
        return new Promise((resolve) => {
            const o = $('confirmation-modal-overlay');
            $('confirmation-modal-message').textContent = message;
            $('modal-confirm-button').textContent = confirmLabel;
            $('do-not-ask-again').checked = false;
            const done = (v) => {
                if (v && $('do-not-ask-again').checked) store.set('doNotAskAgainDelete', 'true');
                closeModal(o); resolve(v);
            };
            $('modal-confirm-button').onclick = () => done(true);
            $('modal-cancel-button').onclick = () => done(false);
            o.onmousedown = (e) => { if (e.target === o) done(false); };
            o.classList.add('active');
        });
    }

    /* ---------------- File helpers ---------------- */
    const CATS = {
        image: { label: 'Images', tint: '#ec4899', ext: 'jpg jpeg png gif webp bmp svg heic heif avif ico' },
        video: { label: 'Videos', tint: '#f97316', ext: 'mp4 mkv mov avi webm 3gp m4v flv' },
        audio: { label: 'Audio', tint: '#14b8a6', ext: 'mp3 wav ogg m4a aac flac opus' },
        doc: { label: 'Docs', tint: '#3b82f6', ext: 'pdf doc docx xls xlsx ppt pptx txt md csv rtf odt json xml html' },
        archive: { label: 'Archives', tint: '#eab308', ext: 'zip rar 7z tar gz bz2 xz' },
        apk: { label: 'Apps', tint: '#22c55e', ext: 'apk xapk apks aab exe msi dmg deb' },
        other: { label: 'Other', tint: '#8b5cf6', ext: '' },
    };
    const extOf = (n) => { const i = n.lastIndexOf('.'); return i > 0 ? n.slice(i + 1).toLowerCase() : ''; };
    function catOf(name) {
        const e = extOf(name);
        for (const [k, c] of Object.entries(CATS)) if (c.ext.split(' ').includes(e)) return k;
        return 'other';
    }
    function formatBytes(bytes, d = 1) {
        if (!bytes) return '0 B';
        const k = 1024, s = ['B', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), s.length - 1);
        return parseFloat((bytes / Math.pow(k, i)).toFixed(i ? d : 0)) + ' ' + s[i];
    }
    function ts(file) { const t = Date.parse(file.lastModified); return isNaN(t) ? 0 : t; }
    function ago(file) {
        const t = ts(file);
        if (!t) return file.lastModified || '';
        const s = Math.max(0, (Date.now() - t) / 1000);
        if (s < 60) return 'just now';
        if (s < 3600) return Math.floor(s / 60) + ' min ago';
        if (s < 86400) return Math.floor(s / 3600) + ' h ago';
        if (s < 86400 * 7) return Math.floor(s / 86400) + ' d ago';
        return new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
    }
    const absUrl = (f) => new URL(f.downloadUrl, location.href).href;

    async function copyText(text) {
        try {
            if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
        } catch { /* fall through */ }
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.cssText = 'position:fixed;opacity:0;top:0';
        document.body.appendChild(ta); ta.select();
        let ok = false; try { ok = document.execCommand('copy'); } catch { /* ignore */ }
        ta.remove(); return ok;
    }

    /* ---------------- State ---------------- */
    const S = {
        files: [], sig: '', known: null, fresh: new Set(),
        sel: new Set(), filter: 'all', q: '', sort: store.get('tp_sort', 'date-desc'), view: store.get('tp_view', 'grid'),
        loaded: false,
    };
    $('sort-select').value = S.sort;

    /* ---------------- Fetch & poll ---------------- */
    async function fetchFiles(silent = false) {
        try {
            const r = await fetch('/api/files', { cache: 'no-store' });
            if (!r.ok) throw new Error(await r.text());
            const data = await r.json();
            setLive(true);
            const files = data.files || [];
            const sig = files.map(f => f.name + '|' + f.size + '|' + f.lastModified).join('\n');
            if (S.known && silent) {
                files.forEach(f => { if (!S.known.has(f.name)) { S.fresh.add(f.name); } });
                const added = files.filter(f => !S.known.has(f.name)).length;
                if (added) toast(added === 1 ? 'Nayi file aayi 📥' : added + ' nayi files aayi 📥', 'ok');
            }
            S.known = new Set(files.map(f => f.name));
            if (!S.loaded || sig !== S.sig) { S.files = files; S.sig = sig; S.loaded = true; render(); }
        } catch (e) {
            console.error('fetchFiles', e);
            setLive(false);
            if (!S.loaded) {
                $('files-container').innerHTML = '';
                $('files-sub').textContent = 'Server se connect nahi ho paya';
                showEmpty('Connection error', 'Check karo ki app me server ON hai aur same Wi-Fi par ho.');
            }
        }
    }
    function setLive(ok) {
        $('live-pill').classList.toggle('off', !ok);
        $('live-text').textContent = ok ? 'Live' : 'Offline';
        $('live-pill').title = ok ? 'Auto-refresh on' : 'Server unreachable';
    }
    setInterval(() => { if (!document.hidden) fetchFiles(true); }, 4000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) fetchFiles(true); });
    $('refresh-btn').addEventListener('click', () => {
        const b = $('refresh-btn'); b.classList.remove('spin'); void b.offsetWidth; b.classList.add('spin');
        fetchFiles(true);
    });

    /* ---------------- Rendering ---------------- */
    function visibleFiles() {
        const q = S.q.trim().toLowerCase();
        let list = S.files.filter(f => (S.filter === 'all' || catOf(f.name) === S.filter) && (!q || f.name.toLowerCase().includes(q)));
        const [key, dir] = S.sort.split('-'); const m = dir === 'asc' ? 1 : -1;
        const idx = new Map(S.files.map((f, i) => [f.name, i]));
        list.sort((a, b) => {
            if (key === 'name') return m * a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
            if (key === 'size') return m * ((a.size || 0) - (b.size || 0));
            const d = ts(a) - ts(b);
            return d ? m * d : m * (idx.get(a.name) - idx.get(b.name));
        });
        return list;
    }

    function renderStats() {
        const total = S.files.reduce((s, f) => s + (f.size || 0), 0);
        $('stat-count').textContent = S.files.length;
        $('stat-size').textContent = formatBytes(total);
        const latest = [...S.files].sort((a, b) => ts(b) - ts(a))[0];
        $('stat-last').textContent = latest ? ago(latest) : '—';
    }

    function renderChips() {
        const counts = { all: S.files.length };
        S.files.forEach(f => { const c = catOf(f.name); counts[c] = (counts[c] || 0) + 1; });
        const box = $('filter-chips'); box.innerHTML = '';
        const mk = (key, label) => {
            if (key !== 'all' && !counts[key]) return;
            const b = document.createElement('button');
            b.className = 'chip' + (S.filter === key ? ' active' : '');
            b.innerHTML = '';
            b.append(label);
            const n = document.createElement('b'); n.textContent = counts[key] || 0; b.appendChild(n);
            b.onclick = () => { S.filter = key; render(); };
            box.appendChild(b);
        };
        mk('all', 'All');
        Object.entries(CATS).forEach(([k, c]) => mk(k, c.label));
        if (S.filter !== 'all' && !counts[S.filter]) S.filter = 'all';
    }

    function showEmpty(title, sub) {
        $('empty-title').textContent = title; $('empty-sub').textContent = sub;
        $('no-files-message').style.display = 'block';
    }

    function makeAction(tag, cls, title, html, onClick) {
        const el = document.createElement(tag);
        el.className = 'act ' + cls; el.title = title; el.setAttribute('aria-label', title); el.innerHTML = html;
        if (onClick) el.addEventListener('click', (e) => { e.stopPropagation(); onClick(e); });
        return el;
    }

    function fileCard(f, i, list) {
        const cat = catOf(f.name), tint = CATS[cat].tint;
        const el = document.createElement('div');
        el.className = 'file' + (S.sel.has(f.name) ? ' selected' : '') + (S.fresh.has(f.name) ? ' fresh' : '');
        el.style.setProperty('--tint', tint);
        el.style.animationDelay = Math.min(i * 25, 300) + 'ms';
        el.dataset.fileName = f.name;

        const chk = document.createElement('label'); chk.className = 'check';
        const cb = document.createElement('input'); cb.type = 'checkbox'; cb.className = 'file-select'; cb.checked = S.sel.has(f.name);
        cb.addEventListener('change', () => toggleSel(f.name, cb.checked));
        chk.append(cb, document.createElement('span'));
        chk.addEventListener('click', (e) => e.stopPropagation());

        const th = document.createElement('div'); th.className = 'thumb';
        if (cat === 'image' && extOf(f.name) !== 'heic' && extOf(f.name) !== 'heif') {
            const im = document.createElement('img'); im.loading = 'lazy'; im.alt = ''; im.src = f.downloadUrl;
            im.onerror = () => { im.remove(); th.appendChild(badge()); };
            th.appendChild(im);
        } else th.appendChild(badge());
        function badge() { const b = document.createElement('span'); b.className = 'ext-badge'; b.textContent = (extOf(f.name) || 'file').slice(0, 4).toUpperCase(); return b; }
        th.addEventListener('click', () => openPreview(f, list));

        const info = document.createElement('div'); info.className = 'file-info';
        const nm = document.createElement('div'); nm.className = 'file-name'; nm.textContent = f.name; nm.title = f.name;
        const meta = document.createElement('div'); meta.className = 'file-meta';
        const a = document.createElement('span'); a.textContent = f.formattedSize || formatBytes(f.size);
        const b = document.createElement('span'); b.textContent = '· ' + ago(f);
        meta.append(a, b); info.append(nm, meta);

        const acts = document.createElement('div'); acts.className = 'file-actions';
        const dl = makeAction('a', '', 'Download', ICON.dl); dl.href = f.downloadUrl; dl.setAttribute('download', f.name);
        dl.addEventListener('click', (e) => e.stopPropagation());
        acts.append(
            makeAction('button', '', 'Preview', ICON.eye, () => openPreview(f, list)),
            dl,
            makeAction('button', '', 'Copy link', ICON.link, async () => toast((await copyText(absUrl(f))) ? 'Link copy ho gaya 🔗' : 'Copy fail hua', 'ok')),
            makeAction('button', 'del', 'Delete', ICON.del, () => confirmDelete([f.name])),
        );
        el.append(chk, th, info, acts);
        return el;
    }

    function render() {
        renderStats(); renderChips();
        const box = $('files-container');
        box.className = 'files ' + S.view + (S.sel.size ? ' selecting' : '');
        $('view-grid').classList.toggle('active', S.view === 'grid');
        $('view-list').classList.toggle('active', S.view === 'list');

        // drop selections for files that vanished
        for (const n of [...S.sel]) if (!S.known || !S.known.has(n)) S.sel.delete(n);

        const list = visibleFiles();
        box.innerHTML = '';
        $('no-files-message').style.display = 'none';
        $('files-sub').textContent = S.files.length
            ? (list.length === S.files.length ? `${S.files.length} file${S.files.length > 1 ? 's' : ''} · ${formatBytes(S.files.reduce((s, f) => s + (f.size || 0), 0))}` : `${list.length} of ${S.files.length} files`)
            : 'Shared folder khaali hai';

        if (!S.files.length) showEmpty('Koi file nahi mili', 'Shared folder abhi khaali hai. Upar se file drop karo.');
        else if (!list.length) showEmpty('Kuch match nahi hua', 'Search ya filter badal ke dekho.');
        list.forEach((f, i) => box.appendChild(fileCard(f, i, list)));
        updateSelectionUI(list);
    }

    function updateSelectionUI(list = visibleFiles()) {
        const n = S.sel.size;
        $('select-bar').hidden = n === 0;
        $('select-count').textContent = n + ' selected';
        const all = $('select-all-checkbox');
        const visSel = list.filter(f => S.sel.has(f.name)).length;
        all.checked = list.length > 0 && visSel === list.length;
        all.indeterminate = visSel > 0 && visSel < list.length;
        $('files-container').classList.toggle('selecting', n > 0);
        const zipBtn = $('download-all-zip-button');
        zipBtn.style.display = S.files.length ? '' : 'none';
        $('zip-label').textContent = n ? `Download selected (${n})` : 'Download all as ZIP';
    }

    function toggleSel(name, on) {
        on ? S.sel.add(name) : S.sel.delete(name);
        document.querySelectorAll('.file').forEach(el => { if (el.dataset.fileName === name) el.classList.toggle('selected', on); });
        updateSelectionUI();
    }

    /* ---------------- Toolbar events ---------------- */
    let qTimer;
    $('search-input').addEventListener('input', (e) => { clearTimeout(qTimer); qTimer = setTimeout(() => { S.q = e.target.value; render(); }, 120); });
    $('sort-select').addEventListener('change', (e) => { S.sort = e.target.value; store.set('tp_sort', S.sort); render(); });
    $('view-grid').onclick = () => { S.view = 'grid'; store.set('tp_view', 'grid'); render(); };
    $('view-list').onclick = () => { S.view = 'list'; store.set('tp_view', 'list'); render(); };
    $('select-all-checkbox').addEventListener('change', (e) => {
        visibleFiles().forEach(f => e.target.checked ? S.sel.add(f.name) : S.sel.delete(f.name));
        render();
    });
    $('bulk-clear').onclick = () => { S.sel.clear(); render(); };
    $('bulk-delete').onclick = () => confirmDelete([...S.sel]);
    $('bulk-copy').onclick = async () => {
        const links = S.files.filter(f => S.sel.has(f.name)).map(absUrl).join('\n');
        toast((await copyText(links)) ? 'Links copy ho gaye 🔗' : 'Copy fail hua', 'ok');
    };

    /* ---------------- Delete ---------------- */
    async function confirmDelete(names) {
        if (!names.length) return;
        const skip = store.get('doNotAskAgainDelete') === 'true';
        const ok = skip || await confirmDialog(names.length === 1 ? `Delete "${names[0]}"?` : `Delete ${names.length} files?`);
        if (!ok) return;
        let fail = 0;
        for (const n of names) {
            try {
                const r = await fetch('/api/delete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ filename: n }) });
                if (!r.ok) { fail++; const j = await r.json().catch(() => ({})); console.error('delete', n, j.error); } else S.sel.delete(n);
            } catch (e) { fail++; console.error(e); }
        }
        toast(fail ? `${fail} file delete nahi hui` : (names.length === 1 ? 'File delete ho gayi' : names.length + ' files delete ho gayi'), fail ? 'err' : 'ok');
        S.sig = ''; fetchFiles();
    }

    /* ---------------- ZIP ---------------- */
    $('download-all-zip-button').addEventListener('click', () => {
        const names = S.sel.size ? [...S.sel] : S.files.map(f => f.name);
        if (!names.length) return;
        const form = document.createElement('form');
        form.method = 'POST'; form.action = '/api/zip'; form.style.display = 'none';
        names.forEach(n => { const i = document.createElement('input'); i.type = 'hidden'; i.name = 'f'; i.value = n; form.appendChild(i); });
        document.body.appendChild(form); form.submit(); form.remove();
        toast('ZIP ban raha hai…');
    });

    /* ---------------- Upload (queue, speed, cancel) ---------------- */
    const MAX_PARALLEL = 3; let running = 0; const queue = [];
    function pump() { while (running < MAX_PARALLEL && queue.length) { running++; queue.shift()(); } }

    function uploadFile(file, nameOverride) {
        const name = nameOverride || file.name;
        const item = document.createElement('div'); item.className = 'up-item';
        const nm = document.createElement('div'); nm.className = 'up-name'; nm.textContent = name;
        const meta = document.createElement('div'); meta.className = 'up-meta'; meta.textContent = 'Queued · ' + formatBytes(file.size);
        const bar = document.createElement('div'); bar.className = 'up-bar'; const fill = document.createElement('i'); bar.appendChild(fill);
        const cancel = document.createElement('button'); cancel.className = 'up-cancel'; cancel.title = 'Cancel'; cancel.textContent = '×';
        const right = document.createElement('div'); right.style.cssText = 'display:flex;align-items:center;gap:6px'; right.append(meta, cancel);
        item.append(nm, right, bar);
        $('upload-progress-container').prepend(item);

        const xhr = new XMLHttpRequest(); let started = false, cancelled = false;
        cancel.onclick = () => { cancelled = true; if (started) xhr.abort(); else { const i = queue.indexOf(job); if (i > -1) queue.splice(i, 1); } item.remove(); };

        function finish() { running--; pump(); }
        function job() {
            if (cancelled) return finish();
            started = true; const t0 = Date.now();
            const fd = new FormData(); fd.append('file', file, name);
            xhr.upload.onprogress = (e) => {
                if (!e.lengthComputable) return;
                const pct = e.loaded / e.total * 100, sec = (Date.now() - t0) / 1000 || 1;
                fill.style.width = pct.toFixed(1) + '%';
                meta.textContent = `${pct.toFixed(0)}% · ${formatBytes(e.loaded / sec)}/s`;
            };
            xhr.onload = () => {
                finish();
                if (xhr.status >= 200 && xhr.status < 300) {
                    item.classList.add('done'); fill.style.width = '100%'; meta.textContent = 'Done ✓'; cancel.remove();
                    setTimeout(() => item.remove(), 2500); S.sig = ''; fetchFiles();
                } else {
                    item.classList.add('fail'); fill.style.width = '100%';
                    meta.textContent = `Error ${xhr.status}${xhr.responseText ? ' – ' + xhr.responseText.slice(0, 60) : ''}`;
                    cancel.textContent = '✕';
                }
            };
            xhr.onerror = () => { finish(); item.classList.add('fail'); fill.style.width = '100%'; meta.textContent = 'Network error'; };
            xhr.onabort = () => finish();
            xhr.open('POST', '/api/upload', true); xhr.send(fd);
        }
        queue.push(job); pump();
    }
    const handleFiles = (files) => Array.from(files).forEach(f => uploadFile(f));

    const dz = $('drop-zone'), fi = $('file-input');
    dz.addEventListener('click', () => fi.click());
    dz.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fi.click(); } });
    fi.addEventListener('change', (e) => { if (e.target.files.length) handleFiles(e.target.files); e.target.value = ''; });

    // full-page drag & drop
    let dragDepth = 0; const ov = $('drag-overlay');
    const hasFiles = (e) => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
    window.addEventListener('dragenter', (e) => { if (!hasFiles(e)) return; e.preventDefault(); dragDepth++; ov.classList.add('show'); });
    window.addEventListener('dragleave', (e) => { if (!hasFiles(e)) return; if (--dragDepth <= 0) { dragDepth = 0; ov.classList.remove('show'); } });
    window.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
    window.addEventListener('drop', (e) => {
        if (!hasFiles(e)) return;
        e.preventDefault(); dragDepth = 0; ov.classList.remove('show');
        const items = [...(e.dataTransfer.items || [])];
        if (items.some(it => it.webkitGetAsEntry && it.webkitGetAsEntry() && !it.webkitGetAsEntry().isFile)) {
            toast("Folders supported nahi hain — pehle ZIP bana lo.", 'err'); return;
        }
        if (e.dataTransfer.files.length) handleFiles(e.dataTransfer.files);
    });

    // paste anywhere: images / files / text (works even on plain http)
    document.addEventListener('paste', (e) => {
        if (/^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName)) return;
        const cd = e.clipboardData; if (!cd) return;
        if (cd.files && cd.files.length) {
            e.preventDefault();
            Array.from(cd.files).forEach(f => {
                const nm = f.name && f.name !== 'image.png' ? f.name : `pasted_${Date.now()}.${(f.type.split('/')[1] || 'png')}`;
                uploadFile(f, nm);
            });
        } else {
            const text = cd.getData('text');
            if (text) { e.preventDefault(); uploadText(text); }
        }
    });

    function nextPasteName() {
        let i = 1; while (S.known && S.known.has(`paste_${i}.txt`)) i++; return `paste_${i}.txt`;
    }
    function uploadText(text, name) {
        const nm = (name || nextPasteName());
        uploadFile(new File([new Blob([text], { type: 'text/plain' })], nm, { type: 'text/plain' }), nm);
    }

    $('paste-button').addEventListener('click', async () => {
        // navigator.clipboard.readText only exists on https / localhost; on plain Wi-Fi http we open the note box
        if (navigator.clipboard && navigator.clipboard.readText && window.isSecureContext) {
            try {
                const t = await navigator.clipboard.readText();
                if (t) return uploadText(t);
                return toast('Clipboard khaali hai', 'err');
            } catch { /* permission denied -> fallback */ }
        }
        $('note-name').value = ''; $('note-body').value = ''; openModal($('note-modal-overlay'));
        toast('Text yahan paste karo (Ctrl+V) aur Upload dabao');
    });
    $('note-button').addEventListener('click', () => { $('note-name').value = ''; $('note-body').value = ''; openModal($('note-modal-overlay')); });
    $('note-cancel').onclick = () => closeModal($('note-modal-overlay'));
    $('note-save').onclick = () => {
        const body = $('note-body').value; if (!body.trim()) return toast('Note khaali hai', 'err');
        let nm = $('note-name').value.trim().replace(/[\\/:*?"<>|]/g, '_');
        if (nm && !/\.[a-z0-9]{1,6}$/i.test(nm)) nm += '.txt';
        closeModal($('note-modal-overlay')); uploadText(body, nm || undefined);
    };

    /* ---------------- Preview ---------------- */
    let pvList = [], pvIdx = 0;
    const pv = $('preview-overlay');
    async function openPreview(f, list) {
        pvList = list || [f]; pvIdx = Math.max(0, pvList.findIndex(x => x.name === f.name));
        showPreview();
    }
    async function showPreview() {
        const f = pvList[pvIdx]; if (!f) return;
        const body = $('preview-body'); body.innerHTML = '';
        $('preview-title').textContent = f.name;
        const d = $('preview-download'); d.href = f.downloadUrl; d.setAttribute('download', f.name);
        pv.classList.add('active');
        const ext = extOf(f.name), cat = catOf(f.name);
        const fallback = (msg) => { const p = document.createElement('p'); p.style.cssText = 'color:#cfd2f5;padding:40px;text-align:center'; p.textContent = msg; body.appendChild(p); };
        if (cat === 'image' && !['heic', 'heif'].includes(ext)) { const i = document.createElement('img'); i.src = f.downloadUrl; i.alt = f.name; i.onerror = () => { body.innerHTML = ''; fallback('Preview nahi ho paya'); }; body.appendChild(i); }
        else if (cat === 'video') { const v = document.createElement('video'); v.src = f.downloadUrl; v.controls = true; v.autoplay = true; v.playsInline = true; v.onerror = () => { body.innerHTML = ''; fallback('Ye video format browser me nahi chal sakta — download karo.'); }; body.appendChild(v); }
        else if (cat === 'audio') { const a = document.createElement('audio'); a.src = f.downloadUrl; a.controls = true; a.autoplay = true; body.appendChild(a); }
        else if (['txt', 'md', 'csv', 'json', 'xml', 'log', 'html', 'js', 'css', 'py', 'java', 'kt', 'yml', 'yaml'].includes(ext) && (f.size || 0) < 1024 * 1024) {
            try { const r = await fetch(f.downloadUrl); const t = await r.text(); const pre = document.createElement('pre'); pre.textContent = t; body.innerHTML = ''; body.appendChild(pre); }
            catch { fallback('Text load nahi hua'); }
        } else fallback('Is file type ka preview available nahi hai — download kar lo.');
        $('preview-prev').style.visibility = $('preview-next').style.visibility = pvList.length > 1 ? 'visible' : 'hidden';
    }
    const stepPreview = (d) => { pvIdx = (pvIdx + d + pvList.length) % pvList.length; showPreview(); };
    const closePreview = () => { pv.classList.remove('active'); $('preview-body').innerHTML = ''; };
    $('preview-close').onclick = closePreview;
    $('preview-prev').onclick = () => stepPreview(-1);
    $('preview-next').onclick = () => stepPreview(1);

    /* ---------------- Keyboard ---------------- */
    document.addEventListener('keydown', (e) => {
        const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName);
        if (e.key === 'Escape') {
            document.querySelectorAll('.modal-overlay.active').forEach(o => o === pv ? closePreview() : closeModal(o));
            if (typing) document.activeElement.blur();
        }
        if (pv.classList.contains('active')) { if (e.key === 'ArrowRight') stepPreview(1); if (e.key === 'ArrowLeft') stepPreview(-1); return; }
        if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === '/') { e.preventDefault(); $('search-input').focus(); }
        else if (e.key === 'r') $('refresh-btn').click();
        else if (e.key === 't') toggleTheme();
        else if (e.key === 'g') { S.view = S.view === 'grid' ? 'list' : 'grid'; store.set('tp_view', S.view); render(); }
    });

    /* ---------------- Init ---------------- */
    $('files-container').innerHTML = '<div class="skel"></div><div class="skel"></div><div class="skel"></div><div class="skel"></div>';
    loadProfile();
    setInterval(() => { if (!document.hidden) loadProfile(); }, 8000);
    fetchFiles();
});
