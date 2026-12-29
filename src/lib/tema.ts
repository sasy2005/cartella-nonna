// Colori dell'app: ognuno sceglie il suo tema e l'aspetto (chiaro/scuro) sul proprio telefono.

export const TEMI = [
  { id: "prugna", nome: "Prugna", chiaro: "#7a2e6e", cartone: ["#ead5e6", "#3b2236"] },
  { id: "salvia", nome: "Salvia", chiaro: "#2a6348", cartone: ["#cfe3d7", "#1d3528"] },
  { id: "petrolio", nome: "Petrolio", chiaro: "#0b5c67", cartone: ["#c8e1e5", "#14353c"] },
  { id: "ciliegia", nome: "Ciliegia", chiaro: "#a01f48", cartone: ["#f6d3dd", "#431c28"] },
] as const;
export type Tema = (typeof TEMI)[number]["id"];
export type Aspetto = "auto" | "chiaro" | "scuro";

const K_TEMA = "cartella-nonna-tema";
const K_ASPETTO = "cartella-nonna-aspetto";

export function leggiTema(): { tema: Tema; aspetto: Aspetto } {
  let tema: string | null = null;
  let aspetto: string | null = null;
  try {
    tema = localStorage.getItem(K_TEMA);
    aspetto = localStorage.getItem(K_ASPETTO);
  } catch {
    /* niente */
  }
  return {
    tema: (TEMI.some((t) => t.id === tema) ? tema : "prugna") as Tema,
    aspetto: (["auto", "chiaro", "scuro"].includes(aspetto ?? "") ? aspetto : "auto") as Aspetto,
  };
}

export function applicaTema(tema: Tema, aspetto: Aspetto) {
  const r = document.documentElement;
  r.dataset.tema = tema;
  if (aspetto === "auto") delete r.dataset.aspetto;
  else r.dataset.aspetto = aspetto;
  const scuro = aspetto === "scuro" || (aspetto === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  const meta = document.querySelector('meta[name="theme-color"]');
  // la barra in alto del telefono prende il colore della cartellina
  meta?.setAttribute("content", (TEMI.find((t) => t.id === tema) ?? TEMI[0]).cartone[scuro ? 1 : 0]);
}

export function salvaTema(tema: Tema, aspetto: Aspetto) {
  try {
    localStorage.setItem(K_TEMA, tema);
    localStorage.setItem(K_ASPETTO, aspetto);
  } catch {
    /* niente */
  }
  applicaTema(tema, aspetto);
}
