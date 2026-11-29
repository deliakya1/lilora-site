(() => {
  const root = document.querySelector("[data-light-check]");
  if (!root) return;

  const form = root.querySelector("[data-light-check-form]");
  const results = root.querySelector("[data-light-check-results]");
  const outcomes = Array.from(results.querySelectorAll("[data-light-check-outcome]"));
  const report = (action) => root.dispatchEvent(new CustomEvent("lilora:light-check", {
    bubbles: true,
    detail: { action },
  }));
  const classify = ({ sun, daylight }) => {
    if (sun === "several") return "bright";
    if (sun === "brief") return "brief";
    if (sun !== "none") return "unsure";
    return { bright: "medium", dim: "low", dark: "dark", unsure: "unsure" }[daylight];
  };

  form.addEventListener("change", () => { results.hidden = true; });
  form.addEventListener("change", () => report("start"), { once: true });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const key = classify(Object.fromEntries(new FormData(form)));
    const outcome = outcomes.find((item) => item.dataset.lightCheckOutcome === key);
    if (!outcome) return;
    for (const item of outcomes) item.hidden = item !== outcome;
    results.hidden = false;
    outcome.querySelector("h3").focus();
    report("complete");
  });
  results.addEventListener("click", (event) => {
    if (event.target.closest("[data-light-check-finder]")) report("finder_click");
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      root.classList.toggle("light-check-in-view", entry.isIntersecting);
    }).observe(root);
  }

  root.querySelector("[data-light-check-fallback]").hidden = true;
  form.hidden = false;
})();
