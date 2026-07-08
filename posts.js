// Firestore CRUD + realtime listeners + home/post/editor rendering.
import { db, auth, isFirebaseConfigured } from "./firebase-config.js";
import {
    collection, addDoc, updateDoc, deleteDoc, doc, getDoc, getDocs,
    query, where, orderBy, onSnapshot, serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { toast, refreshIcons, revealOnScroll, heroIntro, attachCardHovers, ensureConfigured } from "./app.js";
import { protectRoute, getProfile } from "./auth.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
const postsCol = collection(db, "posts");
/* ---------- Utilities ---------- */
export function fmtDate(ts) {
    const d = ts?.toDate ? ts.toDate() : ts ? new Date(ts) : new Date();
    return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}
export function excerptFrom(html, len = 140) {
    const txt = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    return txt.length > len ? txt.slice(0, len) + "…" : txt;
}
export function readingTime(html) {
    const words = html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.round(words / 200));
}
function initials(name = "?") { return name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase(); }
function esc(s = "") { return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
/* ---------- CRUD ---------- */
export async function createPost(data) {
    return addDoc(postsCol, { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
}
export async function updatePost(id, data) {
    return updateDoc(doc(db, "posts", id), { ...data, updatedAt: serverTimestamp() });
}
export async function deletePost(id) {
    return deleteDoc(doc(db, "posts", id));
}
export async function getPost(id) {
    const snap = await getDoc(doc(db, "posts", id));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}
/* ---------- Card markup ---------- */
function cardHTML(p) {
    const media = p.featuredImage
        ? `<img src="${esc(p.featuredImage)}" alt="${esc(p.title)}" loading="lazy" onerror="this.style.display='none'">`
        : "";
    const html = `<article class="card reveal">
    <a class="card-media" href="post.html?id=${p.id}" aria-label="${esc(p.title)}">${media}</a>
    <div class="card-body">
      ${p.category ? `<span class="tag">${esc(p.category)}</span>` : ""}
      <h3 class="card-title"><a href="post.html?id=${p.id}">${esc(p.title)}</a></h3>
      <p class="card-excerpt">${esc(p.excerpt || excerptFrom(p.content || ""))}</p>
      <div class="card-meta">
        <span class="card-author"><span class="avatar">${initials(p.authorName)}</span>${esc(p.authorName || "Anonymous")}</span>
        <span>${fmtDate(p.createdAt)}</span>
      </div>
      <a class="read-more" href="post.html?id=${p.id}">Read more <i data-lucide="arrow-right" class="icon"></i></a>
    </div>
  </article>`;
    return html;
}
function skeletons(n = 3) {
    return Array.from({ length: n }).map(() => `<div class="skeleton skel-card"></div>`).join("");
}
/* ---------- Home page ---------- */
export function initHome() {
    heroIntro();
    const featured = document.getElementById("featured-grid");
    const latest = document.getElementById("latest-grid");
    const search = document.getElementById("search-input");
    const catFilter = document.getElementById("cat-filter");
    const sortSel = document.getElementById("sort-select");
    if (!latest) return;
    if (!isFirebaseConfigured) {
        latest.innerHTML = `<p class="muted">Add your Firebase config in <code>firebase-config.js</code> to load posts.</p>`;
        if (featured) featured.closest(".section").style.display = "none";
        return;
    }
    latest.innerHTML = skeletons(6);
    if (featured) featured.innerHTML = skeletons(3);
    let all = [];
    const q = query(postsCol, where("status", "==", "published"), orderBy("createdAt", "desc"));
    onSnapshot(q, (snap) => {
        all = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        // populate category filter
        if (catFilter && catFilter.options.length <= 1) {
            [...new Set(all.map((p) => p.category).filter(Boolean))].forEach((c) => {
                const o = document.createElement("option"); o.value = c; o.textContent = c; catFilter.appendChild(o);
            });
        }
        if (featured) {
            const feat = all.slice(0, 3);
            featured.innerHTML = feat.length ? feat.map(cardHTML).join("") : `<p class="muted">No posts yet.</p>`;
        }
        render();
    }, () => {
        latest.innerHTML = `<p class="muted">Could not load posts. Check Firestore rules and your connection.</p>`;
    });
    function render() {
        let list = [...all];
        const term = (search?.value || "").toLowerCase();
        const cat = catFilter?.value || "";
        if (term) list = list.filter((p) => p.title.toLowerCase().includes(term));
        if (cat) list = list.filter((p) => p.category === cat);
        if (sortSel?.value === "oldest") list.reverse();
        latest.innerHTML = list.length
            ? list.map(cardHTML).join("")
            : `<div class="empty"><h3>No matching posts</h3><p>Try a different search or filter.</p></div>`;
        refreshIcons();
        revealOnScroll();
        attachCardHovers();
    }
    [search, catFilter, sortSel].forEach((el) => el && el.addEventListener("input", render));
}
/* ---------- Single post page ---------- */
export function initPostPage() {
    const root = document.getElementById("article-root");
    if (!root) return;
    const id = new URLSearchParams(location.search).get("id");
    if (!id) { root.innerHTML = `<div class="empty"><h3>Post not found</h3><p>No post id provided.</p><a class="btn btn-primary" href="/index.html">Back home</a></div>`; return; }
    root.innerHTML = `<div class="skeleton" style="height:36px;width:60%;margin:24px 0"></div><div class="skeleton article-hero"></div><div class="skeleton" style="height:200px"></div>`;
    getPost(id).then(async (p) => {
        if (!p) { root.innerHTML = `<div class="empty"><h3>Post not found</h3><p>This article may have been removed.</p><a class="btn btn-primary" href="/index.html">Back home</a></div>`; return; }
        document.title = `${p.title} — Inkwell`;
        const hero = p.featuredImage ? `<div class="article-hero"><img src="${esc(p.featuredImage)}" alt="${esc(p.title)}" onerror="this.parentElement.style.display='none'"></div>` : "";
        const tags = (p.tags || []).map((t) => `<span class="tag">#${esc(t)}</span>`).join("");
        root.innerHTML = `
      ${p.category ? `<span class="tag">${esc(p.category)}</span>` : ""}
      <h1>${esc(p.title)}</h1>
      <div class="article-meta">
        <span class="card-author"><span class="avatar">${initials(p.authorName)}</span>${esc(p.authorName || "Anonymous")}</span>
        <span><i data-lucide="calendar" class="icon" style="width:15px;height:15px;vertical-align:-2px"></i> ${fmtDate(p.createdAt)}</span>
        <span><i data-lucide="clock" class="icon" style="width:15px;height:15px;vertical-align:-2px"></i> ${readingTime(p.content || "")} min read</span>
      </div>
      ${hero}
      <div class="article-content">${p.content || ""}</div>
      ${tags ? `<div class="tags-row">${tags}</div>` : ""}
      <div class="share-row">
        <span class="muted">Share:</span>
        <a class="icon-btn" aria-label="Share on Twitter" target="_blank" href="https://twitter.com/intent/tweet?text=${encodeURIComponent(p.title)}&url=${encodeURIComponent(location.href)}"><i data-lucide="twitter" class="icon"></i></a>
        <a class="icon-btn" aria-label="Share on LinkedIn" target="_blank" href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(location.href)}"><i data-lucide="linkedin" class="icon"></i></a>
        <button class="icon-btn" aria-label="Copy link" id="copy-link"><i data-lucide="link" class="icon"></i></button>
      </div>`;
        refreshIcons();
        if (window.gsap && p.featuredImage) window.gsap.from(".article-hero img", { scale: 1.1, opacity: 0, duration: 0.9, ease: "power2.out" });
        document.getElementById("copy-link")?.addEventListener("click", () => {
            navigator.clipboard.writeText(location.href); toast("Link copied to clipboard");
        });
        loadRelated(p);
    }).catch(() => {
        root.innerHTML = `<div class="empty"><h3>Something went wrong</h3><p>Could not load this article.</p></div>`;
    });
}
async function loadRelated(p) {
    const wrap = document.getElementById("related-grid");
    if (!wrap || !p.category) return;
    try {
        const q = query(postsCol, where("status", "==", "published"), where("category", "==", p.category));
        const snap = await getDocs(q);
        const rel = snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((x) => x.id !== p.id).slice(0, 3);
        if (!rel.length) { wrap.closest(".section").style.display = "none"; return; }
        wrap.innerHTML = rel.map(cardHTML).join("");
        refreshIcons(); attachCardHovers();
    } catch { wrap.closest(".section").style.display = "none"; }
}
/* ---------- Create / Edit editor ---------- */
export function initEditor() {
    const form = document.getElementById("post-form");
    if (!form) return;
    protectRoute();
    if (!ensureConfigured()) return;
    const editor = document.getElementById("rt-editor");
    const wordCount = document.getElementById("word-count");
    const heading = document.getElementById("editor-heading");
    const editId = new URLSearchParams(location.search).get("id");
    // toolbar
    document.querySelectorAll(".toolbar-rt button").forEach((b) => {
        b.addEventListener("click", (e) => {
            e.preventDefault();
            const cmd = b.dataset.cmd;
            if (cmd === "createLink") {
                const url = prompt("Enter URL:");
                if (url) document.execCommand(cmd, false, url);
            } else if (cmd === "formatBlock") {
                document.execCommand(cmd, false, b.dataset.value);
            } else {
                document.execCommand(cmd, false, null);
            }
            editor.focus();
        });
    });
    const updateCount = () => {
        const words = editor.innerText.split(/\s+/).filter(Boolean).length;
        wordCount.textContent = `${words} word${words === 1 ? "" : "s"} · ${Math.max(1, Math.round(words / 200))} min read`;
    };
    editor.addEventListener("input", updateCount);
    let currentUser = null;
    onAuthStateChanged(auth, async (user) => {
        currentUser = user;
        if (!user) return;
        if (editId) {
            heading.textContent = "Edit Post";
            const p = await getPost(editId);
            if (!p) { toast("Post not found", "error"); return; }
            if (p.authorId !== user.uid) { toast("You can only edit your own posts", "error"); setTimeout(() => location.replace("/dashboard.html"), 1000); return; }
            document.getElementById("title").value = p.title || "";
            document.getElementById("image").value = p.featuredImage || "";
            document.getElementById("category").value = p.category || "";
            document.getElementById("tags").value = (p.tags || []).join(", ");
            editor.innerHTML = p.content || "";
            updateCount();
        }
    });
    async function submit(status) {
        if (!currentUser) { toast("Please sign in", "error"); return; }
        const title = document.getElementById("title").value.trim();
        const content = editor.innerHTML.trim();
        document.getElementById("title-error").textContent = "";
        document.getElementById("content-error").textContent = "";
        let ok = true;
        if (title.length < 3) { document.getElementById("title-error").textContent = "Title must be at least 3 characters."; ok = false; }
        if (editor.innerText.trim().length < 10) { document.getElementById("content-error").textContent = "Content is too short."; ok = false; }
        if (!ok) { form.classList.add("shake"); setTimeout(() => form.classList.remove("shake"), 450); return; }
        const profile = await getProfile(currentUser.uid);
        const data = {
            title, content, excerpt: excerptFrom(content),
            featuredImage: document.getElementById("image").value.trim(),
            category: document.getElementById("category").value.trim(),
            tags: document.getElementById("tags").value.split(",").map((t) => t.trim()).filter(Boolean),
            authorId: currentUser.uid,
            authorName: currentUser.displayName || profile?.fullName || "Anonymous",
            status,
        };
        try {
            if (editId) { await updatePost(editId, data); toast("Post updated!"); }
            else { await createPost(data); toast(status === "draft" ? "Draft saved!" : "Post published!"); }
            setTimeout(() => location.replace("dashboard.html"), 800);
        } catch (err) {
            console.error(err);
            toast("Could not save post. Check your permissions.", "error");
        }
    }
    form.addEventListener("submit", (e) => { e.preventDefault(); submit("published"); });
    document.getElementById("save-draft")?.addEventListener("click", (e) => { e.preventDefault(); submit("draft"); });
}
