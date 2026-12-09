/** Dice se una funzione usa l'IA (legge Claude, i dati vanno controllati) o no (l'app usa i dati così come sono). */
export function EtichettaIa({ conIa }: { conIa: boolean }) {
  return conIa ? (
    <span className="etichetta etichetta--ia" title="Legge Claude: controlla i dati prima di salvare">
      Con l'IA
    </span>
  ) : (
    <span className="etichetta" title="L'app usa i dati così come sono, senza IA">
      Senza IA
    </span>
  )
}
