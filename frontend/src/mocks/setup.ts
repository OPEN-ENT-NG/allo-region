import "@testing-library/jest-dom/vitest";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import translations from "../../../backend/assets/i18n/fr.json?raw";
import { APP_CODE } from "~/config/constants";

// Tests render the real French translations served by the backend: a missing key shows up as raw text.
void i18n.use(initReactI18next).init({
  lng: "fr",
  ns: [APP_CODE],
  defaultNS: APP_CODE,
  resources: { fr: { [APP_CODE]: JSON.parse(translations) } },
  interpolation: { escapeValue: false, prefix: "[[", suffix: "]]" },
  initImmediate: false,
});

// The modals render in the #portal element of index.html.
const portal = document.createElement("div");
portal.id = "portal";
document.body.append(portal);
