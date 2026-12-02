
/* =========================================================
   HEARTBEATS & HYPOTHESES
   Interactive features
   ========================================================= */

document.addEventListener("DOMContentLoaded", () => {

  console.log("Welcome to Heartbeats & Hypotheses!");

  /* -------------------------------------------------------
     01. CURRENT YEAR
  ------------------------------------------------------- */

  const yearElement = document.querySelector("#current-year");

  if (yearElement) {
    yearElement.textContent = new Date().getFullYear();
  }


  /* -------------------------------------------------------
     02. READING PROGRESS INDICATOR
  ------------------------------------------------------- */

  const progressBar = document.createElement("div");

  progressBar.setAttribute("aria-hidden", "true");
  progressBar.className = "reading-progress";

  Object.assign(progressBar.style, {
    position: "fixed",
    top: "0",
    left: "0",
    height: "3px",
    width: "0%",
    background: "#ef806f",
    zIndex: "9999",
    transition: "width 0.1s linear",
    pointerEvents: "none"
  });

  document.body.appendChild(progressBar);

  let ticking = false;

  function updateReadingProgress() {
    if (ticking) return;

    ticking = true;

    requestAnimationFrame(() => {

      const documentHeight =
        document.documentElement.scrollHeight;

      const windowHeight = window.innerHeight;

      const scrollable = documentHeight - windowHeight;

      const scrollPosition =
        window.scrollY || window.pageYOffset;

      const progress = scrollable > 0
        ? Math.min(100, Math.max(0,
            (scrollPosition / scrollable) * 100
          ))
        : 0;

      progressBar.style.width = `${progress}%`;

      ticking = false;
    });
  }

  window.addEventListener(
    "scroll",
    updateReadingProgress,
    { passive: true }
  );

  window.addEventListener(
    "resize",
    updateReadingProgress,
    { passive: true }
  );

  updateReadingProgress();


  /* -------------------------------------------------------
     03. SMOOTH NAVIGATION
  ------------------------------------------------------- */

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  );

  document.querySelectorAll('a[href^="#"]').forEach(link => {

    link.addEventListener("click", event => {

      const href = link.getAttribute("href");

      if (!href || href === "#") return;

      let target;

      try {
        target = document.querySelector(href);
      } catch {
        return;
      }

      if (!target) return;

      event.preventDefault();

      target.scrollIntoView({
        behavior: prefersReducedMotion.matches
          ? "auto"
          : "smooth",
        block: "start"
      });

    });

  });


  /* -------------------------------------------------------
     04. NEWSLETTER SUBSCRIPTION
  ------------------------------------------------------- */

  const newsletterForm =
    document.querySelector("#newsletter-form");

  const newsletterMessage =
    document.querySelector("#newsletter-message");

  if (newsletterForm) {

    if (newsletterMessage) {
      newsletterMessage.setAttribute("role", "status");
      newsletterMessage.setAttribute("aria-live", "polite");
    }

    newsletterForm.addEventListener(
      "submit",
      async event => {

        event.preventDefault();

        const emailInput =
          document.querySelector("#subscriber-email");

        const button = newsletterForm.querySelector(
          'button[type="submit"]'
        );

        const email = emailInput
          ? emailInput.value.trim()
          : "";

        if (!button || !newsletterMessage || !email) {
          return;
        }

        if (!emailInput.checkValidity()) {
          emailInput.reportValidity();
          return;
        }

        const originalButtonText = button.textContent;

        button.disabled = true;
        button.textContent = "Please wait...";

        newsletterMessage.textContent =
          "Adding your subscription...";

        try {

          const response = await fetch("/api/subscribe", {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({ email })
          });

          let result;

          try {
            result = await response.json();
          } catch {
            throw new Error(
              "We couldn't process that response. Please try again."
            );
          }

          if (!response.ok) {
            throw new Error(
              result.error || "Subscription failed. Please try again."
            );
          }

          newsletterMessage.textContent =
            result.message ||
            "You're on the list. Thank you for being here!";

          newsletterForm.reset();

        } catch (error) {

          newsletterMessage.textContent =
            error.message ||
            "Something went wrong. Please try again.";

        } finally {

          button.disabled = false;
          button.textContent = originalButtonText;

        }

      }
    );

  }


  /* -------------------------------------------------------
     05. FINAL INITIALIZATION
  ------------------------------------------------------- */

  console.log("Your journal is ready to explore.");

});
