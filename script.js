/* HEARTBEATS & HYPOTHESES — INTERACTIVE FEATURES */
console.log("Welcome to Heartbeats & Hypotheses!");

const yearElement = document.querySelector("#current-year");
if (yearElement) yearElement.textContent = new Date().getFullYear();

// Reading progress indicator
const progressBar = document.createElement("div");
progressBar.setAttribute("aria-hidden", "true");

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

function updateReadingProgress() {
  const scrollable =
    document.documentElement.scrollHeight - window.innerHeight;

  const progress = scrollable > 0
    ? (window.scrollY / scrollable) * 100
    : 0;

  progressBar.style.width = progress + "%";
}

window.addEventListener("scroll", updateReadingProgress, { passive: true });
window.addEventListener("resize", updateReadingProgress);
updateReadingProgress();

// Smooth navigation
document.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener("click", event => {
    const href = link.getAttribute("href");
    if (!href || href === "#") return;

    const target = document.querySelector(href);

    if (target) {
      event.preventDefault();
      target.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    }
  });
});

// Newsletter subscription
const newsletterForm = document.querySelector("#newsletter-form");
const newsletterMessage = document.querySelector("#newsletter-message");

if (newsletterForm) {
  newsletterForm.addEventListener("submit", async event => {
    event.preventDefault();

    const emailInput = document.querySelector("#subscriber-email");
    const button = newsletterForm.querySelector('button[type="submit"]');
    const email = emailInput ? emailInput.value.trim() : "";

    if (!button || !newsletterMessage || !email) return;

    button.disabled = true;
    button.textContent = "Please wait...";
    newsletterMessage.textContent = "Adding your subscription...";

    try {
      const response = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Subscription failed.");
      }

      newsletterMessage.textContent =
        result.message || "You're on the list. Thank you!";

      newsletterForm.reset();

    } catch (error) {
      newsletterMessage.textContent =
        error.message || "Something went wrong. Please try again.";

    } finally {
      button.disabled = false;
      button.textContent = "Count me in ↗";
    }
  });
}

console.log("Your journal is ready to explore.");
