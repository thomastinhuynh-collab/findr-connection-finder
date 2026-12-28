import type { KeyboardEvent } from "react";

/**
 * Rend un élément non natif activable au clavier, comme un vrai bouton :
 * Entrée et Espace déclenchent l'action, sans laisser la page défiler.
 */
export function activateOnKeyDown<T extends HTMLElement>(onActivate: () => void) {
  return (event: KeyboardEvent<T>) => {
    if (event.key === "Enter" || event.key === " " || event.key === "Spacebar") {
      event.preventDefault();
      onActivate();
    }
  };
}
