// Shared UI helpers: navbar, toasts, animations, icon init.
import { auth, isFirebaseConfigured } from "./firebase-config.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
/* ---------- Icons ---------- */
export function refreshIcons() {
    if (window.lucide) window.lucide.createIcons();
}
/* ---------- Toast ---------- */
export function toast(message, type = "success") {
    let wrap = document.querySelector(".toast-wrap");
    if (!wrap) {
        wrap = document.createElement("div");
        wrap.className = "toast-wrap";
        document.body.appendChild(wrap);
    }
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    const icon = type === "error" ? "alert-circle" : type === "success" ? "check-circle" : "info";
    el.innerHTML = `<i data-lucide="${icon}" class="icon"></i><span>${message}</span>`;
    wrap.appendChild(el);
    refreshIcons();
    if (window.Motion) {
        window.Motion.animate(el, { opacity: [0, 1], x: [40, 0] }, { duration: 0.35, easing: "ease-out" });
    }
    setTimeout(() => {
        if (window.Motion) {
            window.Motion.animate(el, { opacity: 0, x: 40 }, { duration: 0.3 }).finished.then(() => el.remove());
        } else {
            el.remove();
        }
    }, 3200);
}
/* ---------- Navbar (auth-aware links + mobile toggle) ---------- */
export function initNavbar() {
    const toggle = document.querySelector(".nav-toggle");
    const links = document.querySelector(".nav-links");
    if (toggle && links) {
        toggle.addEventListener("click", () => links.classList.toggle("open"));
    }
    const guestActions = document.querySelectorAll("[data-auth='guest']");
    const userActions = document.querySelectorAll("[data-auth='user']");
    if (!isFirebaseConfigured) {
        guestActions.forEach((e) => e.classList.remove("hidden"));
        return;
    }
    onAuthStateChanged(auth, (user) => {
        guestActions.forEach((e) => e.classList.toggle("hidden", !!user));
        userActions.forEach((e) => e.classList.toggle("hidden", !user));
    });
    document.querySelectorAll("[data-action='logout']").forEach((btn) => {
        btn.addEventListener("click", async (e) => {
            e.preventDefault();
            await signOut(auth);
            toast("Signed out successfully");
            setTimeout(() => (window.location.href = "/index.html"), 600);
        });
    });
}
/* ---------- Config warning ---------- */
export function ensureConfigured() {
    if (!isFirebaseConfigured) {
        toast("Add your Firebase config in js/firebase-config.js", "error");
        return false;
    }
    return true;
}
/* ---------- GSAP helpers ---------- */
export function heroIntro() {
    if (!window.gsap) return;
    const tl = window.gsap.timeline({ defaults: { ease: "power3.out" } });
    tl.from(".hero-eyebrow", { y: 20, opacity: 0, duration: 0.5 })
        .from(".hero h1", { y: 30, opacity: 0, duration: 0.7 }, "-=0.2")
        .from(".hero p", { y: 24, opacity: 0, duration: 0.6 }, "-=0.4")
        .from(".hero-cta .btn", { y: 20, opacity: 0, duration: 0.5, stagger: 0.12 }, "-=0.3");
    window.gsap.to(".blob-1", { y: 30, x: -20, repeat: -1, yoyo: true, duration: 6, ease: "sine.inOut" });
    window.gsap.to(".blob-2", { y: -25, x: 20, repeat: -1, yoyo: true, duration: 7, ease: "sine.inOut" });
}
export function revealOnScroll(selector = ".reveal") {
    if (!window.gsap) {
        document.querySelectorAll(selector).forEach((e) => (e.style.opacity = 1));
        return;
    }
    if (window.ScrollTrigger) window.gsap.registerPlugin(window.ScrollTrigger);
    window.gsap.utils.toArray(selector).forEach((el, i) => {
        window.gsap.to(el, {
            opacity: 1, y: 0, duration: 0.6, ease: "power2.out", delay: (i % 3) * 0.08,
            scrollTrigger: { trigger: el, start: "top 88%" },
        });
    });
}
export function animateCounter(el, target) {
    if (!window.gsap) { el.textContent = target; return; }
    const obj = { v: 0 };
    window.gsap.to(obj, { v: target, duration: 1.2, ease: "power2.out", onUpdate: () => (el.textContent = Math.round(obj.v)) });
}
/* ---------- Card hover micro-interaction ---------- */
export function attachCardHovers() {
    if (!window.Motion) return;
    document.querySelectorAll(".card, .btn-primary").forEach((el) => {
        el.addEventListener("mouseenter", () => window.Motion.animate(el, { scale: 1.015 }, { duration: 0.2 }));
        el.addEventListener("mouseleave", () => window.Motion.animate(el, { scale: 1 }, { duration: 0.2 }));
    });
}
/* Auto-init on every page */
document.addEventListener("DOMContentLoaded", () => {
    refreshIcons();
    initNavbar();
    // mark active nav link
    const path = window.location.pathname.split("/").pop() || "index.html";
    document.querySelectorAll(".nav-link").forEach((l) => {
        if (l.getAttribute("href")?.endsWith(path)) l.classList.add("active");
    });
    setTimeout(() => {
        refreshIcons();
        initNavbar();
        // mark active nav link
        const path = window.location.pathname.split("/").pop() || "index.html";
        document.querySelectorAll(".nav-link").forEach((l) => {
            if (l.getAttribute("href")?.endsWith(path)) l.classList.add("active");
        });
    }, 100); // Small delay to ensure Lucide is loaded
});