(() => {
  const panel = document.querySelector("[data-care-tool]");
  if (!panel) return;
  const form = panel.querySelector("form");
  const result = panel.querySelector(".tool-result");
  const heading = result.querySelector("h3");
  const fields = [...form.querySelectorAll("[data-field]")];
  const key = panel.dataset.careTool;
  const format = new Intl.NumberFormat(document.documentElement.lang, { maximumSignificantDigits: 4 });

  function leafOutcome({ pattern, soil }) {
    if (pattern === "pests") return "pests";
    if (soil === "wet" || soil === "dry" || soil === "unknown") return soil;
    return pattern === "older" ? "older" : "changes";
  }

  function cuttingOutcome({ stem, roots }) {
    return stem === "firm" ? roots : stem;
  }

  function decimal(input) {
    const value = input.trim().normalize("NFKC");
    return /^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(value) ? Number(value.replace(",", ".")) : NaN;
  }

  function validate(field, values) {
    const name = field.dataset.field;
    const input = field.querySelector("input");
    if (input.type === "radio") return Boolean(values[name]);
    const value = decimal(values[name]);
    return Number.isFinite(value) && (name !== "hours" || value <= 24);
  }

  function setError(field, invalid) {
    field.querySelector(".tool-error").hidden = !invalid;
    for (const input of field.querySelectorAll("input")) {
      if (invalid) input.setAttribute("aria-invalid", "true");
      else input.removeAttribute("aria-invalid");
    }
  }

  form.addEventListener("input", event => {
    result.hidden = true;
    const field = event.target.closest("[data-field]");
    if (field) setError(field, false);
  });

  form.addEventListener("submit", event => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(form));
    let firstInvalid;
    for (const field of fields) {
      const invalid = !validate(field, values);
      setError(field, invalid);
      if (invalid && !firstInvalid) firstInvalid = field;
    }
    if (firstInvalid) {
      result.hidden = true;
      firstInvalid.querySelector("input").focus();
      return;
    }

    if (key === "light") {
      const dli = decimal(values.ppfd) * decimal(values.hours) * 0.0036;
      heading.textContent = format.format(dli) + " mol·m⁻²·d⁻¹";
    } else {
      const id = key === "leaf" ? leafOutcome(values) : cuttingOutcome(values);
      const reference = document.querySelector(`[data-outcome="${id}"]`);
      heading.textContent = reference.querySelector("dt").textContent;
      result.querySelector("[data-advice]").textContent = reference.querySelector("dd").textContent;
    }
    result.hidden = false;
    heading.focus();
  });

  form.querySelector("[data-fill-example]")?.addEventListener("click", () => {
    form.elements.ppfd.value = "150";
    form.elements.hours.value = "12";
    form.requestSubmit();
  });

  form.noValidate = true;
  form.hidden = false;
  panel.querySelector("[data-tool-fallback]").hidden = true;
})();
