(() => {
  const root = document.querySelector("[data-watering-check]");
  if (!root) return;

  const form = root.querySelector("[data-watering-check-form]");
  const results = root.querySelector("[data-watering-check-results]");
  const outcomes = Array.from(results.querySelectorAll("[data-watering-check-outcome]"));
  const report = action => root.dispatchEvent(new CustomEvent("lilora:watering-check", {
    bubbles: true,
    detail: { action },
  }));

  const nextStep = ({ moisture, preference, drainage }) => {
    if (moisture === "wet") return "wet";
    if (moisture === "damp") return "wait";
    if (moisture !== "dry") return "test";
    if (drainage !== "open") return "drainage";
    if (preference === "unknown") return "preference";
    if (preference === "thorough") return "deeper";
    return "water";
  };

  form.addEventListener("change", () => { results.hidden = true; });
  form.addEventListener("change", () => report("start"), { once: true });
  form.addEventListener("submit", event => {
    event.preventDefault();
    const step = nextStep(Object.fromEntries(new FormData(form)));
    const outcome = outcomes.find(item => item.dataset.wateringCheckOutcome === step);
    for (const item of outcomes) item.hidden = item !== outcome;
    results.hidden = false;
    const heading = outcome.querySelector("h3");
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: "start" });
    report("complete");
  });
  results.querySelector("[data-watering-check-reminder]")
    .addEventListener("click", () => report("reminder_click"));

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      root.classList.toggle("watering-check-in-view", entry.isIntersecting);
    }).observe(root);
  }

  root.querySelector("[data-watering-check-fallback]").hidden = true;
  form.hidden = false;
})();
