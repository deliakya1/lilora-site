import { readFileSync } from "node:fs";
import { appStoreBadge, appStoreQr, storeLink } from "./app-store.mjs";
import { escape, locales, prefix } from "./layout.mjs";

export const wateringReminderCopy = JSON.parse(
  readFileSync("pages/plant-watering-reminder/copy.json", "utf8"),
);

export const wateringReminderPath = (lang) => `${prefix(lang)}plant-watering-reminder/`;

// Lilora's localized 1.2.0 Today store artwork.
export const wateringReminderImage = (lang) => `/assets/images/watering-reminder/${lang}.webp`;

export function wateringReminder(lang) {
  const copy = wateringReminderCopy[lang];
  const locale = locales[lang];
  const guidePath = `${prefix(lang)}guides/watering-houseplants/#watering-check`;
  const steps = copy.steps.map(([title, description]) => `
    <li>
      <h3>${escape(title)}</h3>
      <p>${escape(description)}</p>
    </li>`).join("");

  return `<div class="watering-reminder">
    <section class="watering-reminder-hero wrap">
      <div class="watering-reminder-intro">
        <h1>${escape(copy.heading)}</h1>
        <p>${escape(copy.intro)}</p>
        ${appStoreBadge(lang, locale, "watering-reminder-hero")}
        <p class="watering-reminder-platform">${escape(copy.platform)}</p>
        <figure class="watering-reminder-qr">
          ${appStoreQr(locale, 96)}
          <figcaption>${escape(copy.scan)}</figcaption>
        </figure>
      </div>
      <figure class="watering-reminder-screen">
        <div class="watering-reminder-screen-art">
          <img src="${wateringReminderImage(lang)}" width="660" height="1434" alt="${escape(copy.screenAlt)}" decoding="async">
        </div>
        <figcaption>${escape(copy.screenCaption)}</figcaption>
      </figure>
    </section>
    <section class="watering-reminder-routine wrap">
      <h2>${escape(copy.routine)}</h2>
      <ol>${steps}</ol>
    </section>
    <section class="watering-reminder-guide wrap">
      <div>
        <h2>${escape(copy.guideHeading)}</h2>
        <p>${escape(copy.guideBody)}</p>
        <a class="text-link" href="${guidePath}">${escape(copy.guideLink)}</a>
      </div>
      ${storeLink(locale.openAppStore, "watering-reminder-guide", "button outline watering-reminder-download")}
    </section>
  </div>`;
}
