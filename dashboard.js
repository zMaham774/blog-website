// Dashboard: user stats + own posts + edit/delete with realtime.
import { db, auth } from "./firebase-config.js";
import { collection, query, where, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { protectRoute, getProfile } from "./auth.js";
import { deletePost, fmtDate } from "./posts.js";
import { toast, refreshIcons, animateCounter, ensureConfigured } from "./app.js";
function esc(s = "") { return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
function initials(name = "?") { return name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase(); }
export function initDashboard() {
    const root = document.getElementById("dash-posts");
    if (!root) return;
    protectRoute();
    if (!ensureConfigured()) return;
    const modal = document.getElementById("delete-modal");
    let pendingDelete = null;
    onAuthStateChanged(auth, async (user) => {
        if (!user) return;
        const profile = await getProfile(user.uid);
        const name = user.displayName || profile?.fullName || "there";
        document.getElementById("welcome-name").textContent = name.split(" ")[0];
        document.getElementById("profile-name").textContent = name;
        document.getElementById("profile-email").textContent = user.email;
        document.getElementById("profile-avatar").textContent = initials(name);
        root.innerHTML = `<div class="skeleton" style="height:70px;margin-bottom:14px"></div><div class="skeleton" style="height:70px;margin-bottom:14px"></div>`;
        const q = query(collection(db, "posts"), where("authorId", "==", user.uid));
        onSnapshot(q, (snap) => {
            const posts = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
                .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
            const published = posts.filter((p) => p.status === "published").length;
            animateCounter(document.getElementById("stat-total"), posts.length);
            animateCounter(document.getElementById("stat-published"), published);
            animateCounter(document.getElementById("stat-drafts"), posts.length - published);
            if (!posts.length) {
                root.innerHTML = `<div class="empty">
          <i data-lucide="file-pen-line" style="width:80px;height:80px;color:var(--primary);opacity:.7"></i>
          <h3>No posts yet</h3>
          <p>Your stories start here. Create your first post to get going.</p>
          <a class="btn btn-primary" href="create-post.html"><i data-lucide="plus" class="icon"></i> Create your first post</a>
        </div>`;
                refreshIcons();
                return;
            }
            root.innerHTML = posts.map((p) => `
        <div class="post-row reveal" style="opacity:1">
          <div class="info">
            <h3>${esc(p.title)}</h3>
            <div class="meta">
              <span class="badge badge-${p.status === "published" ? "published" : "draft"}">${p.status === "published" ? "Published" : "Draft"}</span>
              &nbsp; ${fmtDate(p.createdAt)} ${p.category ? "· " + esc(p.category) : ""}
            </div>
          </div>
          <div class="row-actions">
            <a class="icon-btn" aria-label="View" href="post.html?id=${p.id}"><i data-lucide="eye" class="icon"></i></a>
            <a class="icon-btn" aria-label="Edit" href="create-post.html?id=${p.id}"><i data-lucide="pencil" class="icon"></i></a>
            <button class="icon-btn danger" aria-label="Delete" data-del="${p.id}" data-title="${esc(p.title)}"><i data-lucide="trash-2" class="icon"></i></button>
          </div>
        </div>`).join("");
            refreshIcons();
            root.querySelectorAll("[data-del]").forEach((btn) => {
                btn.addEventListener("click", () => {
                    pendingDelete = btn.dataset.del;
                    document.getElementById("del-title").textContent = `"${btn.dataset.title}"`;
                    modal.classList.add("open");
                    if (window.Motion) window.Motion.animate(modal.querySelector(".modal"), { scale: [0.9, 1], opacity: [0, 1] }, { duration: 0.25 });
                });
            });
        }, (err) => {
            console.error(err);
            root.innerHTML = `<p class="muted">Could not load your posts. Check Firestore rules.</p>`;
        });
    });
    // modal wiring
    document.getElementById("cancel-delete")?.addEventListener("click", () => { modal.classList.remove("open"); pendingDelete = null; });
    modal?.addEventListener("click", (e) => { if (e.target === modal) { modal.classList.remove("open"); pendingDelete = null; } });
    document.getElementById("confirm-delete")?.addEventListener("click", async () => {
        if (!pendingDelete) return;
        try {
            await deletePost(pendingDelete);
            toast("Post deleted");
        } catch { toast("Could not delete post", "error"); }
        modal.classList.remove("open");
        pendingDelete = null;
    });
}