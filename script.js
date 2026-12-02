/* HEARTBEATS & HYPOTHESES — interaction layer */
document.addEventListener("DOMContentLoaded", () => {
  const year = document.querySelector("#current-year");
  if (year) year.textContent = new Date().getFullYear();

  const progress = document.querySelector(".reading-progress");
  let ticking = false;
  const updateProgress = () => {
    if (!progress || ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      const amount = total > 0 ? (window.scrollY / total) * 100 : 0;
      progress.style.width = `${Math.min(100, Math.max(0, amount))}%`;
      ticking = false;
    });
  };
  window.addEventListener("scroll", updateProgress, { passive: true });
  window.addEventListener("resize", updateProgress, { passive: true });
  updateProgress();

  const menuButton = document.querySelector(".menu-toggle");
  const nav = document.querySelector("#main-nav");
  if (menuButton && nav) {
    menuButton.addEventListener("click", () => {
      const open = menuButton.getAttribute("aria-expanded") !== "true";
      menuButton.setAttribute("aria-expanded", String(open));
      menuButton.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
      nav.classList.toggle("is-open", open);
    });
    nav.querySelectorAll("a[href^='#']").forEach(link => {
      link.addEventListener("click", () => {
        nav.classList.remove("is-open");
        menuButton.setAttribute("aria-expanded", "false");
        menuButton.setAttribute("aria-label", "Open navigation");
      });
    });
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.querySelectorAll("a[href^='#']").forEach(link => {
    link.addEventListener("click", event => {
      const selector = link.getAttribute("href");
      if (!selector || selector === "#") return;
      const target = document.querySelector(selector);
      if (!target) return;
      event.preventDefault();
      target.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
      history.replaceState(null, "", selector);
    });
  });

  /* Newsletter integration retained: same endpoint and JSON contract. */
  const form = document.querySelector("#newsletter-form");
  const message = document.querySelector("#newsletter-message");
  if (form && message) {
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const emailInput = document.querySelector("#subscriber-email");
      const button = form.querySelector("button[type='submit']");
      const email = emailInput ? emailInput.value.trim() : "";
      if (!emailInput || !button || !email) return;
      if (!emailInput.checkValidity()) { emailInput.reportValidity(); return; }
      const original = button.innerHTML;
      button.disabled = true;
      button.textContent = "Please wait...";
      message.textContent = "Adding your subscription...";
      try {
        const response = await fetch("/api/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email })
        });
        let result;
        try { result = await response.json(); }
        catch { throw new Error("We couldn't process that response. Please try again."); }
        if (!response.ok) throw new Error(result.error || "Subscription failed. Please try again.");
        message.textContent = result.message || "You're on the list. Thank you for being here!";
        form.reset();
      } catch (error) {
        message.textContent = error.message || "Something went wrong. Please try again.";
      } finally {
        button.disabled = false;
        button.innerHTML = original;
      }
    });
  }
  console.log("Heartbeats & Hypotheses is ready to explore.");
});
