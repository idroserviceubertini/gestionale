import { Icona } from './Icona'

/** Goccia e nome dell'app, come nel prototipo. */
export function Marchio({ chiaro = true }: { chiaro?: boolean }) {
  return (
    <span className={`marchio ${chiaro ? 'marchio--chiaro' : 'marchio--scuro'}`}>
      <span className="marchio__goccia">
        <Icona nome="goccia" dimensione={28} />
      </span>
      <span className="marchio__testo">
        <span className="marchio__nome">Idroservice</span>
        <span className="marchio__sotto">Gestionale</span>
      </span>
    </span>
  )
}
