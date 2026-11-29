// one IP — small, dependency-free site script
(() => {
  // Contact address the form sends to. Replace with the firm's real address.
  const FORM_EMAIL = "info@example.com";

  const header = document.querySelector(".site-header");
  const menuBtn = document.getElementById("menuBtn");
  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  // Header border once the page scrolls
  const onScroll = () => header && header.classList.toggle("scrolled", window.scrollY > 8);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  // Mobile menu
  if (menuBtn) {
    const close = () => { header.classList.remove("menu-open"); menuBtn.setAttribute("aria-expanded", "false"); menuBtn.setAttribute("aria-label", "Open menu"); };
    menuBtn.addEventListener("click", () => {
      const open = !header.classList.contains("menu-open");
      header.classList.toggle("menu-open", open);
      menuBtn.setAttribute("aria-expanded", String(open));
      menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    });
    document.querySelectorAll(".nav-links a").forEach((a) => a.addEventListener("click", close));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  }

  // Highlight the nav link for the section in view
  const links = [...document.querySelectorAll('.nav-links a[href^="#"]')];
  const sections = links.map((a) => document.querySelector(a.getAttribute("href"))).filter(Boolean);
  if ("IntersectionObserver" in window && sections.length) {
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        links.forEach((a) => a.setAttribute("aria-current", String(a.getAttribute("href") === "#" + en.target.id)));
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    sections.forEach((s) => spy.observe(s));
  }

  // Gentle reveal on scroll (content stays visible without JS)
  const reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    reveals.forEach((el) => io.observe(el));
  } else reveals.forEach((el) => el.classList.add("in"));

  // Contact form: validate, then open the visitor's email app with the enquiry.
  // To receive submissions directly, point this at a form service or your own endpoint instead.
  const form = document.getElementById("contactForm");
  if (!form) return;
  const status = document.getElementById("formStatus");
  const rules = {
    name: (v) => (v.trim() ? "" : "Please enter your name."),
    email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? "" : "Please enter a valid email address."),
    topic: (v) => (v ? "" : "Please choose a topic."),
    message: (v) => (v.trim().length >= 10 ? "" : "Please describe your request in a few words."),
    consent: (_, el) => (el.checked ? "" : "Please agree so we can reply to you."),
  };
  const check = (el) => {
    const rule = rules[el.name];
    if (!rule) return true;
    const msg = rule(el.value, el);
    const field = el.closest(".field");
    field.classList.toggle("invalid", !!msg);
    field.querySelector(".err").textContent = msg;
    el.setAttribute("aria-invalid", String(!!msg));
    return !msg;
  };
  form.querySelectorAll("input, select, textarea").forEach((el) => {
    el.addEventListener("blur", () => el.closest(".field").classList.contains("invalid") || el.value ? check(el) : null);
    el.addEventListener("input", () => el.closest(".field").classList.contains("invalid") && check(el));
    el.addEventListener("change", () => el.closest(".field").classList.contains("invalid") && check(el));
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const fields = [...form.querySelectorAll("[name]")];
    const ok = fields.map(check).every(Boolean);
    if (!ok) {
      status.className = "form-status bad";
      status.textContent = "Please check the highlighted fields.";
      form.querySelector(".invalid input, .invalid select, .invalid textarea")?.focus();
      return;
    }
    const d = Object.fromEntries(new FormData(form));
    const body = [
      `Name: ${d.name}`, d.company ? `Company: ${d.company}` : "", `Email: ${d.email}`, d.phone ? `Phone: ${d.phone}` : "",
      `Topic: ${d.topic}`, "", d.message,
    ].filter((l, i) => l !== "" || i === 5).join("\n");
    window.location.href = `mailto:${FORM_EMAIL}?subject=${encodeURIComponent("Enquiry: " + d.topic)}&body=${encodeURIComponent(body)}`;
    status.className = "form-status ok";
    status.textContent = "Thank you. Your email app should open with your message ready to send.";
  });
})();
