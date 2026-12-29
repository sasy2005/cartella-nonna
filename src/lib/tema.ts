// Colori dell'app: ognuno sceglie il suo tema e l'aspetto (chiaro/scuro) sul proprio telefono.

export const TEMI = [
  { id: "indaco", nome: "Indaco", chiaro: "#4336c4", cartone: ["#d9d6ff", "#2b2663"] },
  { id: "grafite", nome: "Grafite", chiaro: "#1c1c1c", cartone: ["#e9e9e6", "#2e2e2e"] },
  { id: "cartoncino", nome: "Ocra", chiaro: "#d9a02b", cartone: ["#f4d68c", "#4a3911"] },
  { id: "corallo", nome: "Corallo", chiaro: "#b0350f", cartone: ["#ffd5c4", "#542817"] },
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
    tema: (TEMI.some((t) => t.id === tema) ? tema : "indaco") as Tema,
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
