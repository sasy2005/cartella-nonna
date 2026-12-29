import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import "@fontsource-variable/red-hat-display/wght.css";
import "@fontsource/atkinson-hyperlegible/latin-400.css";
import "@fontsource/atkinson-hyperlegible/latin-700.css";
import "./styles.css";
import { applicaTema, leggiTema } from "./lib/tema.ts";

const t = leggiTema();
applicaTema(t.tema, t.aspetto);
// se il telefono passa da chiaro a scuro, anche la barra in alto cambia colore
matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => {
  const x = leggiTema();
  applicaTema(x.tema, x.aspetto);
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}
