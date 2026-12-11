export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      articoli: {
        Row: {
          aggiornato_il: string
          attivo: boolean
          codice: string
          codice_esterno: string | null
          costo_acquisto: number | null
          costo_aggiornato_il: string | null
          creato_il: string
          descrizione: string
          fornitore_id: string | null
          id: string
          marca: string | null
          note: string | null
          ricarico_percentuale: number | null
          scorta_minima: number | null
          tipo: string
          ubicazione: string | null
          unita_misura: string
        }
        ComputedFields: never
        Insert: {
          aggiornato_il?: string
          attivo?: boolean
          codice: string
          codice_esterno?: string | null
          costo_acquisto?: number | null
          costo_aggiornato_il?: string | null
          creato_il?: string
          descrizione: string
          fornitore_id?: string | null
          id?: string
          marca?: string | null
          note?: string | null
          ricarico_percentuale?: number | null
          scorta_minima?: number | null
          tipo?: string
          ubicazione?: string | null
          unita_misura?: string
        }
        Update: {
          aggiornato_il?: string
          attivo?: boolean
          codice?: string
          codice_esterno?: string | null
          costo_acquisto?: number | null
          costo_aggiornato_il?: string | null
          creato_il?: string
          descrizione?: string
          fornitore_id?: string | null
          id?: string
          marca?: string | null
          note?: string | null
          ricarico_percentuale?: number | null
          scorta_minima?: number | null
          tipo?: string
          ubicazione?: string | null
          unita_misura?: string
        }
        Relationships: [
          {
            foreignKeyName: "articoli_fornitore_id_fkey"
            columns: ["fornitore_id"]
            isOneToOne: false
            referencedRelation: "fornitori"
            referencedColumns: ["id"]
          },
        ]
      }
      articoli_codici_fornitore: {
        Row: {
          aggiornato_il: string
          articolo_id: string
          chiave: string | null
          codice: string
          creato_il: string
          descrizione: string | null
          fattore: number | null
          fornitore_id: string
          id: string
          ultimo_acquisto: string | null
          ultimo_costo: number | null
          ultimo_costo_il: string | null
          unita_misura: string | null
        }
        ComputedFields: never
        Insert: {
          aggiornato_il?: string
          articolo_id: string
          chiave?: never
          codice: string
          creato_il?: string
          descrizione?: string | null
          fattore?: number | null
          fornitore_id: string
          id?: string
          ultimo_acquisto?: string | null
          ultimo_costo?: number | null
          ultimo_costo_il?: string | null
          unita_misura?: string | null
        }
        Update: {
          aggiornato_il?: string
          articolo_id?: string
          chiave?: never
          codice?: string
          creato_il?: string
          descrizione?: string | null
          fattore?: number | null
          fornitore_id?: string
          id?: string
          ultimo_acquisto?: string | null
          ultimo_costo?: number | null
          ultimo_costo_il?: string | null
          unita_misura?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "articoli_codici_fornitore_articolo_id_fkey"
            columns: ["articolo_id"]
            isOneToOne: false
            referencedRelation: "articoli"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "articoli_codici_fornitore_articolo_id_fkey"
            columns: ["articolo_id"]
            isOneToOne: false
            referencedRelation: "v_articoli"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "articoli_codici_fornitore_fornitore_id_fkey"
            columns: ["fornitore_id"]
            isOneToOne: false
            referencedRelation: "fornitori"
            referencedColumns: ["id"]
          },
        ]
      }
      articoli_codici_produttore: {
        Row: {
          aggiornato_il: string
          articolo_id: string
          chiave: string | null
          chiave_marca: string | null
          codice: string
          creato_il: string
          id: string
          marca: string
        }
        ComputedFields: never
        Insert: {
          aggiornato_il?: string
          articolo_id: string
          chiave?: never
          chiave_marca?: never
          codice: string
          creato_il?: string
          id?: string
          marca: string
        }
        Update: {
          aggiornato_il?: string
          articolo_id?: string
          chiave?: never
          chiave_marca?: never
          codice?: string
          creato_il?: string
          id?: string
          marca?: string
        }
        Relationships: [
          {
            foreignKeyName: "articoli_codici_produttore_articolo_id_fkey"
            columns: ["articolo_id"]
            isOneToOne: false
            referencedRelation: "articoli"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "articoli_codici_produttore_articolo_id_fkey"
            columns: ["articolo_id"]
            isOneToOne: false
            referencedRelation: "v_articoli"
            referencedColumns: ["id"]
          },
        ]
      }
      articoli_codici_uniti: {
        Row: {
          aggiornato_il: string
          articolo_id: string
          codice: string
          creato_il: string
          descrizione: string
          id: string
          unito_il: string
        }
        ComputedFields: never
        Insert: {
          aggiornato_il?: string
          articolo_id: string
          codice: string
          creato_il?: string
          descrizione: string
          id?: string
          unito_il?: string
        }
        Update: {
          aggiornato_il?: string
          articolo_id?: string
          codice?: string
          creato_il?: string
          descrizione?: string
          id?: string
          unito_il?: string
        }
        Relationships: [
          {
            foreignKeyName: "articoli_codici_uniti_articolo_id_fkey"
            columns: ["articolo_id"]
            isOneToOne: false
            referencedRelation: "articoli"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "articoli_codici_uniti_articolo_id_fkey"
            columns: ["articolo_id"]
            isOneToOne: false
            referencedRelation: "v_articoli"
            referencedColumns: ["id"]
          },
        ]
      }
      assenze: {
        Row: {
          aggiornato_il: string
          creato_il: string
          data: string
          descrizione: string | null
          id: string
          ore: number | null
          personale_id: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          aggiornato_il?: string
          creato_il?: string
          data: string
          descrizione?: string | null
          id?: string
          ore?: number | null
          personale_id: string
          tipo: string
        }
        Update: {
          aggiornato_il?: string
          creato_il?: string
          data?: string
          descrizione?: string | null
          id?: string
          ore?: number | null
          personale_id?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "assenze_personale_id_fkey"
            columns: ["personale_id"]
            isOneToOne: false
            referencedRelation: "personale"
            referencedColumns: ["id"]
          },
        ]
      }
      attrezzature: {
        Row: {
          aggiornato_il: string
          attiva: boolean
          codice: string
          creato_il: string
          descrizione: string
          id: string
          note: string | null
          numero_serie: string | null
          tipo: string
          ubicazione: string | null
        }
        ComputedFields: never
        Insert: {
          aggiornato_il?: string
          attiva?: boolean
          codice: string
          creato_il?: string
          descrizione: string
          id?: string
          note?: string | null
          numero_serie?: string | null
          tipo?: string
          ubicazione?: string | null
        }
        Update: {
          aggiornato_il?: string
          attiva?: boolean
          codice?: string
          creato_il?: string
          descrizione?: string
          id?: string
          note?: string | null
          numero_serie?: string | null
          tipo?: string
          ubicazione?: string | null
        }
        Relationships: []
      }
      attrezzature_contenuto: {
        Row: {
          attrezzatura_id: string
          creato_il: string
          descrizione: string
          id: string
          ordine: number
          quantita: number
        }
        ComputedFields: never
        Insert: {
          attrezzatura_id: string
          creato_il?: string
          descrizione: string
          id?: string
          ordine?: number
          quantita?: number
        }
        Update: {
          attrezzatura_id?: string
          creato_il?: string
          descrizione?: string
          id?: string
          ordine?: number
          quantita?: number
        }
        Relationships: [
          {
            foreignKeyName: "attrezzature_contenuto_attrezzatura_id_fkey"
            columns: ["attrezzatura_id"]
            isOneToOne: false
            referencedRelation: "attrezzature"
            referencedColumns: ["id"]
          },
        ]
      }
      bolle: {
        Row: {
          aggiornato_il: string
          creato_il: string
          data: string
          destinazione: string
          file_path: string | null
          fornitore_id: string
          id: string
          lavoro_id: string | null
          note: string | null
          numero: string
        }
        ComputedFields: never
        Insert: {
          aggiornato_il?: string
          creato_il?: string
          data: string
          destinazione: string
          file_path?: string | null
          fornitore_id: string
          id?: string
          lavoro_id?: string | null
          note?: string | null
          numero: string
        }
        Update: {
          aggiornato_il?: string
          creato_il?: string
          data?: string
          destinazione?: string
          file_path?: string | null
          fornitore_id?: string
          id?: string
          lavoro_id?: string | null
          note?: string | null
          numero?: string
        }
        Relationships: [
          {
            foreignKeyName: "bolle_fornitore_id_fkey"
            columns: ["fornitore_id"]
            isOneToOne: false
            referencedRelation: "fornitori"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bolle_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "lavori"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bolle_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_da_fatturare"
            referencedColumns: ["lavoro_id"]
          },
          {
            foreignKeyName: "bolle_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_lavori_consuntivo"
            referencedColumns: ["lavoro_id"]
          },
          {
            foreignKeyName: "bolle_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_lavori_da_fatturare"
            referencedColumns: ["lavoro_id"]
          },
        ]
      }
      bolle_foto: {
        Row: {
          aggiornato_il: string
          bolla_id: string | null
          caricata_il: string | null
          creato_il: string
          data: string | null
          fornitore_scritto: string | null
          foto: string[]
          id: string
          lettura_errore: string | null
          lettura_ia: Json | null
          lettura_iniziata_il: string | null
          lettura_stato: string | null
          numero: string | null
          stato: string
        }
        ComputedFields: never
        Insert: {
          aggiornato_il?: string
          bolla_id?: string | null
          caricata_il?: string | null
          creato_il?: string
          data?: string | null
          fornitore_scritto?: string | null
          foto?: string[]
          id?: string
          lettura_errore?: string | null
          lettura_ia?: Json | null
          lettura_iniziata_il?: string | null
          lettura_stato?: string | null
          numero?: string | null
          stato?: string
        }
        Update: {
          aggiornato_il?: string
          bolla_id?: string | null
          caricata_il?: string | null
          creato_il?: string
          data?: string | null
          fornitore_scritto?: string | null
          foto?: string[]
          id?: string
          lettura_errore?: string | null
          lettura_ia?: Json | null
          lettura_iniziata_il?: string | null
          lettura_stato?: string | null
          numero?: string | null
          stato?: string
        }
        Relationships: [
          {
            foreignKeyName: "bolle_foto_bolla_id_fkey"
            columns: ["bolla_id"]
            isOneToOne: true
            referencedRelation: "bolle"
            referencedColumns: ["id"]
          },
        ]
      }
      bolle_righe: {
        Row: {
          articolo_id: string | null
          bolla_id: string
          costo_unitario: number | null
          creato_il: string
          descrizione: string
          id: string
          prezzo_vendita_unitario: number | null
          quantita: number
        }
        ComputedFields: never
        Insert: {
          articolo_id?: string | null
          bolla_id: string
          costo_unitario?: number | null
          creato_il?: string
          descrizione: string
          id?: string
          prezzo_vendita_unitario?: number | null
          quantita: number
        }
        Update: {
          articolo_id?: string | null
          bolla_id?: string
          costo_unitario?: number | null
          creato_il?: string
          descrizione?: string
          id?: string
          prezzo_vendita_unitario?: number | null
          quantita?: number
        }
        Relationships: [
          {
            foreignKeyName: "bolle_righe_articolo_id_fkey"
            columns: ["articolo_id"]
            isOneToOne: false
            referencedRelation: "articoli"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bolle_righe_articolo_id_fkey"
            columns: ["articolo_id"]
            isOneToOne: false
            referencedRelation: "v_articoli"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bolle_righe_bolla_id_fkey"
            columns: ["bolla_id"]
            isOneToOne: false
            referencedRelation: "bolle"
            referencedColumns: ["id"]
          },
        ]
      }
      campi_personalizzati: {
        Row: {
          aggiornato_il: string
          attivo: boolean
          chiave: string
          creato_il: string
          entita: string
          etichetta: string
          id: string
          opzioni: string[] | null
          ordine: number
          tipo: string
        }
        ComputedFields: never
        Insert: {
          aggiornato_il?: string
          attivo?: boolean
          chiave: string
          creato_il?: string
          entita: string
          etichetta: string
          id?: string
          opzioni?: string[] | null
          ordine?: number
          tipo: string
        }
        Update: {
          aggiornato_il?: string
          attivo?: boolean
          chiave?: string
          creato_il?: string
          entita?: string
          etichetta?: string
          id?: string
          opzioni?: string[] | null
          ordine?: number
          tipo?: string
        }
        Relationships: []
      }
      certificazioni: {
        Row: {
          aggiornato_il: string
          creato_il: string
          data: string | null
          file_url: string | null
          id: string
          lavoro_id: string
          note: string | null
          requisiti: NonNullable<Json>
          stato: string
          tipo: string
          variante: string | null
        }
        ComputedFields: never
        Insert: {
          aggiornato_il?: string
          creato_il?: string
          data?: string | null
          file_url?: string | null
          id?: string
          lavoro_id: string
          note?: string | null
          requisiti?: NonNullable<Json>
          stato?: string
          tipo: string
          variante?: string | null
        }
        Update: {
          aggiornato_il?: string
          creato_il?: string
          data?: string | null
          file_url?: string | null
          id?: string
          lavoro_id?: string
          note?: string | null
          requisiti?: NonNullable<Json>
          stato?: string
          tipo?: string
          variante?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "certificazioni_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "lavori"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "certificazioni_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_da_fatturare"
            referencedColumns: ["lavoro_id"]
          },
          {
            foreignKeyName: "certificazioni_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_lavori_consuntivo"
            referencedColumns: ["lavoro_id"]
          },
          {
            foreignKeyName: "certificazioni_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_lavori_da_fatturare"
            referencedColumns: ["lavoro_id"]
          },
        ]
      }
      clienti: {
        Row: {
          aggiornato_il: string
          archiviato: boolean
          campi_extra: NonNullable<Json>
          cap: string | null
          categoria: string
          cellulare: string | null
          codice_esterno: string | null
          codice_fiscale: string | null
          comune: string | null
          creato_il: string
          denominazione: string
          email: string | null
          id: string
          indirizzo: string | null
          note: string | null
          partita_iva: string | null
          pec: string | null
          provincia: string | null
          referente: string | null
          telefono: string | null
        }
        ComputedFields: never
        Insert: {
          aggiornato_il?: string
          archiviato?: boolean
          campi_extra?: NonNullable<Json>
          cap?: string | null
          categoria: string
          cellulare?: string | null
          codice_esterno?: string | null
          codice_fiscale?: string | null
          comune?: string | null
          creato_il?: string
          denominazione: string
          email?: string | null
          id?: string
          indirizzo?: string | null
          note?: string | null
          partita_iva?: string | null
          pec?: string | null
          provincia?: string | null
          referente?: string | null
          telefono?: string | null
        }
        Update: {
          aggiornato_il?: string
          archiviato?: boolean
          campi_extra?: NonNullable<Json>
          cap?: string | null
          categoria?: string
          cellulare?: string | null
          codice_esterno?: string | null
          codice_fiscale?: string | null
          comune?: string | null
          creato_il?: string
          denominazione?: string
          email?: string | null
          id?: string
          indirizzo?: string | null
          note?: string | null
          partita_iva?: string | null
          pec?: string | null
          provincia?: string | null
          referente?: string | null
          telefono?: string | null
        }
        Relationships: []
      }
      documenti_lavoro: {
        Row: {
          creato_il: string
          id: string
          lavoro_id: string
          tipo: string
          titolo: string
          url: string
          uso_social: boolean
        }
        ComputedFields: never
        Insert: {
          creato_il?: string
          id?: string
          lavoro_id: string
          tipo?: string
          titolo: string
          url: string
          uso_social?: boolean
        }
        Update: {
          creato_il?: string
          id?: string
          lavoro_id?: string
          tipo?: string
          titolo?: string
          url?: string
          uso_social?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "documenti_lavoro_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "lavori"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documenti_lavoro_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_da_fatturare"
            referencedColumns: ["lavoro_id"]
          },
          {
            foreignKeyName: "documenti_lavoro_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_lavori_consuntivo"
            referencedColumns: ["lavoro_id"]
          },
          {
            foreignKeyName: "documenti_lavoro_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_lavori_da_fatturare"
            referencedColumns: ["lavoro_id"]
          },
        ]
      }
      dpi_consegnati: {
        Row: {
          creato_il: string
          data_consegna: string
          dpi: string
          id: string
          note: string | null
          personale_id: string
          quantita: number
        }
        ComputedFields: never
        Insert: {
          creato_il?: string
          data_consegna: string
          dpi: string
          id?: string
          note?: string | null
          personale_id: string
          quantita?: number
        }
        Update: {
          creato_il?: string
          data_consegna?: string
          dpi?: string
          id?: string
          note?: string | null
          personale_id?: string
          quantita?: number
        }
        Relationships: [
          {
            foreignKeyName: "dpi_consegnati_personale_id_fkey"
            columns: ["personale_id"]
            isOneToOne: false
            referencedRelation: "personale"
            referencedColumns: ["id"]
          },
        ]
      }
      fatture: {
        Row: {
          aggiornato_il: string
          cliente_id: string
          creato_il: string
          data: string
          data_incasso: string | null
          id: string
          imponibile: number
          incassata: boolean
          note: string | null
          numero: string
          tipo: string
          totale: number | null
        }
        ComputedFields: never
        Insert: {
          aggiornato_il?: string
          cliente_id: string
          creato_il?: string
          data: string
          data_incasso?: string | null
          id?: string
          imponibile: number
          incassata?: boolean
          note?: string | null
          numero: string
          tipo: string
          totale?: number | null
        }
        Update: {
          aggiornato_il?: string
          cliente_id?: string
          creato_il?: string
          data?: string
          data_incasso?: string | null
          id?: string
          imponibile?: number
          incassata?: boolean
          note?: string | null
          numero?: string
          tipo?: string
          totale?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fatture_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      fatture_lavori: {
        Row: {
          fattura_id: string
          imponibile: number
          lavoro_id: string
        }
        ComputedFields: never
        Insert: {
          fattura_id: string
          imponibile: number
          lavoro_id: string
        }
        Update: {
          fattura_id?: string
          imponibile?: number
          lavoro_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fatture_lavori_fattura_id_fkey"
            columns: ["fattura_id"]
            isOneToOne: false
            referencedRelation: "fatture"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fatture_lavori_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "lavori"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fatture_lavori_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_da_fatturare"
            referencedColumns: ["lavoro_id"]
          },
          {
            foreignKeyName: "fatture_lavori_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_lavori_consuntivo"
            referencedColumns: ["lavoro_id"]
          },
          {
            foreignKeyName: "fatture_lavori_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_lavori_da_fatturare"
            referencedColumns: ["lavoro_id"]
          },
        ]
      }
      fornitori: {
        Row: {
          aggiornato_il: string
          attivo: boolean
          codice_esterno: string | null
          codici_con_marca: boolean
          creato_il: string
          denominazione: string
          email: string | null
          id: string
          note: string | null
          partita_iva: string | null
          telefono: string | null
        }
        ComputedFields: never
        Insert: {
          aggiornato_il?: string
          attivo?: boolean
          codice_esterno?: string | null
          codici_con_marca?: boolean
          creato_il?: string
          denominazione: string
          email?: string | null
          id?: string
          note?: string | null
          partita_iva?: string | null
          telefono?: string | null
        }
        Update: {
          aggiornato_il?: string
          attivo?: boolean
          codice_esterno?: string | null
          codici_con_marca?: boolean
          creato_il?: string
          denominazione?: string
          email?: string | null
          id?: string
          note?: string | null
          partita_iva?: string | null
          telefono?: string | null
        }
        Relationships: []
      }
      impostazioni: {
        Row: {
          aggiornato_il: string
          avvisi_attivi: boolean
          avvisi_destinatari: string
          avvisi_mittente: string | null
          avvisi_ogni_giorni: number
          avvisi_ora: number
          avvisi_ultimo_esito: string | null
          avvisi_ultimo_invio: string | null
          calendario_attivo: boolean
          calendario_id: string | null
          calendario_ultima_sincronizzazione: string | null
          calendario_ultimo_esito: string | null
          email_commercialista: string | null
          giorni_preavviso_predefiniti: number
          id: boolean
          modello_lettura: string
          ore_giornata_normale: number
          ore_minime_buono_pasto: number
          ricarico_predefinito: number | null
          tariffa_oraria: number
        }
        ComputedFields: never
        Insert: {
          aggiornato_il?: string
          avvisi_attivi?: boolean
          avvisi_destinatari?: string
          avvisi_mittente?: string | null
          avvisi_ogni_giorni?: number
          avvisi_ora?: number
          avvisi_ultimo_esito?: string | null
          avvisi_ultimo_invio?: string | null
          calendario_attivo?: boolean
          calendario_id?: string | null
          calendario_ultima_sincronizzazione?: string | null
          calendario_ultimo_esito?: string | null
          email_commercialista?: string | null
          giorni_preavviso_predefiniti?: number
          id?: boolean
          modello_lettura?: string
          ore_giornata_normale?: number
          ore_minime_buono_pasto?: number
          ricarico_predefinito?: number | null
          tariffa_oraria?: number
        }
        Update: {
          aggiornato_il?: string
          avvisi_attivi?: boolean
          avvisi_destinatari?: string
          avvisi_mittente?: string | null
          avvisi_ogni_giorni?: number
          avvisi_ora?: number
          avvisi_ultimo_esito?: string | null
          avvisi_ultimo_invio?: string | null
          calendario_attivo?: boolean
          calendario_id?: string | null
          calendario_ultima_sincronizzazione?: string | null
          calendario_ultimo_esito?: string | null
          email_commercialista?: string | null
          giorni_preavviso_predefiniti?: number
          id?: boolean
          modello_lettura?: string
          ore_giornata_normale?: number
          ore_minime_buono_pasto?: number
          ricarico_predefinito?: number | null
          tariffa_oraria?: number
        }
        Relationships: []
      }
      lavori: {
        Row: {
          aggiornato_il: string
          anno: number
          campi_extra: NonNullable<Json>
          cliente_id: string
          codice: string | null
          comune: string | null
          creato_il: string
          data_fine: string | null
          data_inizio: string | null
          descrizione: string | null
          id: string
          importo_preventivo: number | null
          indirizzo: string | null
          modalita: string
          nomi_rapportini: string[]
          note: string | null
          progressivo: number
          provincia: string | null
          stato: string
          tipo: string
          titolo: string
        }
        ComputedFields: never
        Insert: {
          aggiornato_il?: string
          anno?: number
          campi_extra?: NonNullable<Json>
          cliente_id: string
          codice?: never
          comune?: string | null
          creato_il?: string
          data_fine?: string | null
          data_inizio?: string | null
          descrizione?: string | null
          id?: string
          importo_preventivo?: number | null
          indirizzo?: string | null
          modalita?: string
          nomi_rapportini?: string[]
          note?: string | null
          progressivo?: number
          provincia?: string | null
          stato: string
          tipo: string
          titolo: string
        }
        Update: {
          aggiornato_il?: string
          anno?: number
          campi_extra?: NonNullable<Json>
          cliente_id?: string
          codice?: never
          comune?: string | null
          creato_il?: string
          data_fine?: string | null
          data_inizio?: string | null
          descrizione?: string | null
          id?: string
          importo_preventivo?: number | null
          indirizzo?: string | null
          modalita?: string
          nomi_rapportini?: string[]
          note?: string | null
          progressivo?: number
          provincia?: string | null
          stato?: string
          tipo?: string
          titolo?: string
        }
        Relationships: [
          {
            foreignKeyName: "lavori_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      mezzi: {
        Row: {
          aggiornato_il: string
          attivo: boolean
          creato_il: string
          descrizione: string | null
          id: string
          note: string | null
          targa: string
        }
        ComputedFields: never
        Insert: {
          aggiornato_il?: string
          attivo?: boolean
          creato_il?: string
          descrizione?: string | null
          id?: string
          note?: string | null
          targa: string
        }
        Update: {
          aggiornato_il?: string
          attivo?: boolean
          creato_il?: string
          descrizione?: string | null
          id?: string
          note?: string | null
          targa?: string
        }
        Relationships: []
      }
      movimenti_magazzino: {
        Row: {
          aggiornato_il: string
          articolo_id: string
          avvenuto_il: string
          creato_il: string
          da_assegnare: string | null
          id: string
          lavoro_id: string | null
          note: string | null
          operazione_id: string | null
          personale_id: string | null
          prezzo_vendita_unitario: number | null
          quantita: number
          rapportino_materiale_id: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          aggiornato_il?: string
          articolo_id: string
          avvenuto_il?: string
          creato_il?: string
          da_assegnare?: string | null
          id?: string
          lavoro_id?: string | null
          note?: string | null
          operazione_id?: string | null
          personale_id?: string | null
          prezzo_vendita_unitario?: number | null
          quantita: number
          rapportino_materiale_id?: string | null
          tipo: string
        }
        Update: {
          aggiornato_il?: string
          articolo_id?: string
          avvenuto_il?: string
          creato_il?: string
          da_assegnare?: string | null
          id?: string
          lavoro_id?: string | null
          note?: string | null
          operazione_id?: string | null
          personale_id?: string | null
          prezzo_vendita_unitario?: number | null
          quantita?: number
          rapportino_materiale_id?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "movimenti_magazzino_articolo_id_fkey"
            columns: ["articolo_id"]
            isOneToOne: false
            referencedRelation: "articoli"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimenti_magazzino_articolo_id_fkey"
            columns: ["articolo_id"]
            isOneToOne: false
            referencedRelation: "v_articoli"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimenti_magazzino_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "lavori"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimenti_magazzino_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_da_fatturare"
            referencedColumns: ["lavoro_id"]
          },
          {
            foreignKeyName: "movimenti_magazzino_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_lavori_consuntivo"
            referencedColumns: ["lavoro_id"]
          },
          {
            foreignKeyName: "movimenti_magazzino_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_lavori_da_fatturare"
            referencedColumns: ["lavoro_id"]
          },
          {
            foreignKeyName: "movimenti_magazzino_personale_id_fkey"
            columns: ["personale_id"]
            isOneToOne: false
            referencedRelation: "personale"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimenti_magazzino_rapportino_materiale_id_fkey"
            columns: ["rapportino_materiale_id"]
            isOneToOne: false
            referencedRelation: "rapportini_materiali"
            referencedColumns: ["id"]
          },
        ]
      }
      ore: {
        Row: {
          aggiornato_il: string
          creato_il: string
          data: string
          descrizione: string | null
          entrata: string | null
          fine_pausa: string | null
          id: string
          inizio_pausa: string | null
          lavoro_id: string | null
          ore: number | null
          ore_indicate: number | null
          personale_id: string
          rapportino_id: string | null
          riga: number | null
          tariffa_oraria: number | null
          tipo: string
          uscita: string | null
        }
        ComputedFields: never
        Insert: {
          aggiornato_il?: string
          creato_il?: string
          data: string
          descrizione?: string | null
          entrata?: string | null
          fine_pausa?: string | null
          id?: string
          inizio_pausa?: string | null
          lavoro_id?: string | null
          ore?: never
          ore_indicate?: number | null
          personale_id: string
          rapportino_id?: string | null
          riga?: number | null
          tariffa_oraria?: number | null
          tipo: string
          uscita?: string | null
        }
        Update: {
          aggiornato_il?: string
          creato_il?: string
          data?: string
          descrizione?: string | null
          entrata?: string | null
          fine_pausa?: string | null
          id?: string
          inizio_pausa?: string | null
          lavoro_id?: string | null
          ore?: never
          ore_indicate?: number | null
          personale_id?: string
          rapportino_id?: string | null
          riga?: number | null
          tariffa_oraria?: number | null
          tipo?: string
          uscita?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ore_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "lavori"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ore_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_da_fatturare"
            referencedColumns: ["lavoro_id"]
          },
          {
            foreignKeyName: "ore_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_lavori_consuntivo"
            referencedColumns: ["lavoro_id"]
          },
          {
            foreignKeyName: "ore_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_lavori_da_fatturare"
            referencedColumns: ["lavoro_id"]
          },
          {
            foreignKeyName: "ore_personale_id_fkey"
            columns: ["personale_id"]
            isOneToOne: false
            referencedRelation: "personale"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ore_rapportino_id_fkey"
            columns: ["rapportino_id"]
            isOneToOne: false
            referencedRelation: "rapportini"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ore_rapportino_id_fkey"
            columns: ["rapportino_id"]
            isOneToOne: false
            referencedRelation: "v_da_ripassare"
            referencedColumns: ["id"]
          },
        ]
      }
      personale: {
        Row: {
          aggiornato_il: string
          al_commercialista: boolean
          attivo: boolean
          codice_esterno: string | null
          cognome: string | null
          creato_il: string
          email: string | null
          id: string
          interno: boolean
          nome: string
          note: string | null
          qualifica: string | null
          telefono: string | null
        }
        ComputedFields: never
        Insert: {
          aggiornato_il?: string
          al_commercialista?: boolean
          attivo?: boolean
          codice_esterno?: string | null
          cognome?: string | null
          creato_il?: string
          email?: string | null
          id?: string
          interno?: boolean
          nome: string
          note?: string | null
          qualifica?: string | null
          telefono?: string | null
        }
        Update: {
          aggiornato_il?: string
          al_commercialista?: boolean
          attivo?: boolean
          codice_esterno?: string | null
          cognome?: string | null
          creato_il?: string
          email?: string | null
          id?: string
          interno?: boolean
          nome?: string
          note?: string | null
          qualifica?: string | null
          telefono?: string | null
        }
        Relationships: []
      }
      personale_alias: {
        Row: {
          alias: string
          personale_id: string
        }
        ComputedFields: never
        Insert: {
          alias: string
          personale_id: string
        }
        Update: {
          alias?: string
          personale_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "personale_alias_personale_id_fkey"
            columns: ["personale_id"]
            isOneToOne: false
            referencedRelation: "personale"
            referencedColumns: ["id"]
          },
        ]
      }
      personale_documenti: {
        Row: {
          aggiornato_il: string
          creato_il: string
          data_conseguimento: string | null
          data_scadenza: string | null
          descrizione: string | null
          ente: string | null
          file_url: string | null
          giorni_preavviso: number | null
          id: string
          note: string | null
          personale_id: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          aggiornato_il?: string
          creato_il?: string
          data_conseguimento?: string | null
          data_scadenza?: string | null
          descrizione?: string | null
          ente?: string | null
          file_url?: string | null
          giorni_preavviso?: number | null
          id?: string
          note?: string | null
          personale_id?: string | null
          tipo: string
        }
        Update: {
          aggiornato_il?: string
          creato_il?: string
          data_conseguimento?: string | null
          data_scadenza?: string | null
          descrizione?: string | null
          ente?: string | null
          file_url?: string | null
          giorni_preavviso?: number | null
          id?: string
          note?: string | null
          personale_id?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "personale_documenti_personale_id_fkey"
            columns: ["personale_id"]
            isOneToOne: false
            referencedRelation: "personale"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "personale_documenti_tipo_fkey"
            columns: ["tipo"]
            isOneToOne: false
            referencedRelation: "tipi_scadenza"
            referencedColumns: ["codice"]
          },
        ]
      }
      prestiti_attrezzature: {
        Row: {
          aggiornato_il: string
          attrezzatura_id: string
          da_assegnare: string | null
          id: string
          lavoro_id: string | null
          mancanti: string | null
          mancanti_ritrovati_il: string | null
          note: string | null
          operazione_id: string | null
          operazione_rientro_id: string | null
          personale_id: string
          preso_il: string
          riportato_da: string | null
          riportato_il: string | null
        }
        ComputedFields: never
        Insert: {
          aggiornato_il?: string
          attrezzatura_id: string
          da_assegnare?: string | null
          id?: string
          lavoro_id?: string | null
          mancanti?: string | null
          mancanti_ritrovati_il?: string | null
          note?: string | null
          operazione_id?: string | null
          operazione_rientro_id?: string | null
          personale_id: string
          preso_il?: string
          riportato_da?: string | null
          riportato_il?: string | null
        }
        Update: {
          aggiornato_il?: string
          attrezzatura_id?: string
          da_assegnare?: string | null
          id?: string
          lavoro_id?: string | null
          mancanti?: string | null
          mancanti_ritrovati_il?: string | null
          note?: string | null
          operazione_id?: string | null
          operazione_rientro_id?: string | null
          personale_id?: string
          preso_il?: string
          riportato_da?: string | null
          riportato_il?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "prestiti_attrezzature_attrezzatura_id_fkey"
            columns: ["attrezzatura_id"]
            isOneToOne: false
            referencedRelation: "attrezzature"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prestiti_attrezzature_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "lavori"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prestiti_attrezzature_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_da_fatturare"
            referencedColumns: ["lavoro_id"]
          },
          {
            foreignKeyName: "prestiti_attrezzature_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_lavori_consuntivo"
            referencedColumns: ["lavoro_id"]
          },
          {
            foreignKeyName: "prestiti_attrezzature_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_lavori_da_fatturare"
            referencedColumns: ["lavoro_id"]
          },
          {
            foreignKeyName: "prestiti_attrezzature_personale_id_fkey"
            columns: ["personale_id"]
            isOneToOne: false
            referencedRelation: "personale"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prestiti_attrezzature_riportato_da_fkey"
            columns: ["riportato_da"]
            isOneToOne: false
            referencedRelation: "personale"
            referencedColumns: ["id"]
          },
        ]
      }
      profili: {
        Row: {
          aggiornato_il: string
          creato_il: string
          id: string
          nome: string
          ruolo: string
        }
        ComputedFields: never
        Insert: {
          aggiornato_il?: string
          creato_il?: string
          id: string
          nome: string
          ruolo?: string
        }
        Update: {
          aggiornato_il?: string
          creato_il?: string
          id?: string
          nome?: string
          ruolo?: string
        }
        Relationships: []
      }
      rapportini: {
        Row: {
          aggiornato_il: string
          cliente_scritto: string | null
          comune_scritto: string | null
          creato_il: string
          data: string | null
          descrizione: string | null
          esito: string | null
          extra_scritti: string | null
          fattura_id: string | null
          foto: string[]
          foto_path: string | null
          id: string
          indirizzo_scritto: string | null
          lavoro_id: string | null
          lettura_errore: string | null
          lettura_ia: Json | null
          lettura_iniziata_il: string | null
          lettura_stato: string | null
          materiale_da_ordinare: string | null
          matricola_impianto: string | null
          note: string | null
          numero: number
          ripasso_fatto: boolean
          stato: string
          stato_lavoro: string | null
          tipo: string
          verificato_il: string | null
        }
        ComputedFields: never
        Insert: {
          aggiornato_il?: string
          cliente_scritto?: string | null
          comune_scritto?: string | null
          creato_il?: string
          data?: string | null
          descrizione?: string | null
          esito?: string | null
          extra_scritti?: string | null
          fattura_id?: string | null
          foto?: string[]
          foto_path?: string | null
          id?: string
          indirizzo_scritto?: string | null
          lavoro_id?: string | null
          lettura_errore?: string | null
          lettura_ia?: Json | null
          lettura_iniziata_il?: string | null
          lettura_stato?: string | null
          materiale_da_ordinare?: string | null
          matricola_impianto?: string | null
          note?: string | null
          numero?: never
          ripasso_fatto?: boolean
          stato?: string
          stato_lavoro?: string | null
          tipo?: string
          verificato_il?: string | null
        }
        Update: {
          aggiornato_il?: string
          cliente_scritto?: string | null
          comune_scritto?: string | null
          creato_il?: string
          data?: string | null
          descrizione?: string | null
          esito?: string | null
          extra_scritti?: string | null
          fattura_id?: string | null
          foto?: string[]
          foto_path?: string | null
          id?: string
          indirizzo_scritto?: string | null
          lavoro_id?: string | null
          lettura_errore?: string | null
          lettura_ia?: Json | null
          lettura_iniziata_il?: string | null
          lettura_stato?: string | null
          materiale_da_ordinare?: string | null
          matricola_impianto?: string | null
          note?: string | null
          numero?: never
          ripasso_fatto?: boolean
          stato?: string
          stato_lavoro?: string | null
          tipo?: string
          verificato_il?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rapportini_fattura_id_fkey"
            columns: ["fattura_id"]
            isOneToOne: false
            referencedRelation: "fatture"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rapportini_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "lavori"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rapportini_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_da_fatturare"
            referencedColumns: ["lavoro_id"]
          },
          {
            foreignKeyName: "rapportini_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_lavori_consuntivo"
            referencedColumns: ["lavoro_id"]
          },
          {
            foreignKeyName: "rapportini_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_lavori_da_fatturare"
            referencedColumns: ["lavoro_id"]
          },
        ]
      }
      rapportini_materiali: {
        Row: {
          articolo_id: string | null
          bolla_id: string | null
          bolla_scritta: string | null
          creato_il: string
          descrizione: string
          id: string
          importo: number | null
          importo_scritto: number | null
          prezzo_unitario: number | null
          quantita: number
          rapportino_id: string
          riga: number | null
          unita_misura: string | null
        }
        ComputedFields: never
        Insert: {
          articolo_id?: string | null
          bolla_id?: string | null
          bolla_scritta?: string | null
          creato_il?: string
          descrizione: string
          id?: string
          importo?: never
          importo_scritto?: number | null
          prezzo_unitario?: number | null
          quantita: number
          rapportino_id: string
          riga?: number | null
          unita_misura?: string | null
        }
        Update: {
          articolo_id?: string | null
          bolla_id?: string | null
          bolla_scritta?: string | null
          creato_il?: string
          descrizione?: string
          id?: string
          importo?: never
          importo_scritto?: number | null
          prezzo_unitario?: number | null
          quantita?: number
          rapportino_id?: string
          riga?: number | null
          unita_misura?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rapportini_materiali_articolo_id_fkey"
            columns: ["articolo_id"]
            isOneToOne: false
            referencedRelation: "articoli"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rapportini_materiali_articolo_id_fkey"
            columns: ["articolo_id"]
            isOneToOne: false
            referencedRelation: "v_articoli"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rapportini_materiali_bolla_id_fkey"
            columns: ["bolla_id"]
            isOneToOne: false
            referencedRelation: "bolle"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rapportini_materiali_rapportino_id_fkey"
            columns: ["rapportino_id"]
            isOneToOne: false
            referencedRelation: "rapportini"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rapportini_materiali_rapportino_id_fkey"
            columns: ["rapportino_id"]
            isOneToOne: false
            referencedRelation: "v_da_ripassare"
            referencedColumns: ["id"]
          },
        ]
      }
      righe_da_abbinare: {
        Row: {
          abbinata_il: string | null
          aggiornato_il: string
          articolo_id: string | null
          bolla_riga_id: string | null
          chiave: string | null
          codice_fornitore: string | null
          costo_unitario: number | null
          creato_il: string
          data_documento: string
          descrizione: string
          documento: string
          fornitore_id: string
          id: string
          origine: string
          quantita: number | null
          stato: string
          unita_misura: string | null
        }
        ComputedFields: never
        Insert: {
          abbinata_il?: string | null
          aggiornato_il?: string
          articolo_id?: string | null
          bolla_riga_id?: string | null
          chiave?: never
          codice_fornitore?: string | null
          costo_unitario?: number | null
          creato_il?: string
          data_documento: string
          descrizione: string
          documento: string
          fornitore_id: string
          id?: string
          origine: string
          quantita?: number | null
          stato?: string
          unita_misura?: string | null
        }
        Update: {
          abbinata_il?: string | null
          aggiornato_il?: string
          articolo_id?: string | null
          bolla_riga_id?: string | null
          chiave?: never
          codice_fornitore?: string | null
          costo_unitario?: number | null
          creato_il?: string
          data_documento?: string
          descrizione?: string
          documento?: string
          fornitore_id?: string
          id?: string
          origine?: string
          quantita?: number | null
          stato?: string
          unita_misura?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "righe_da_abbinare_articolo_id_fkey"
            columns: ["articolo_id"]
            isOneToOne: false
            referencedRelation: "articoli"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "righe_da_abbinare_articolo_id_fkey"
            columns: ["articolo_id"]
            isOneToOne: false
            referencedRelation: "v_articoli"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "righe_da_abbinare_bolla_riga_id_fkey"
            columns: ["bolla_riga_id"]
            isOneToOne: true
            referencedRelation: "bolle_righe"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "righe_da_abbinare_fornitore_id_fkey"
            columns: ["fornitore_id"]
            isOneToOne: false
            referencedRelation: "fornitori"
            referencedColumns: ["id"]
          },
        ]
      }
      scadenze: {
        Row: {
          aggiornato_il: string
          attrezzatura_id: string | null
          avviso_inviato_il: string | null
          cliente_id: string | null
          creato_il: string
          data_scadenza: string
          ente: string | null
          fatta: boolean
          fatta_il: string | null
          giorni_preavviso: number
          id: string
          lavoro_id: string | null
          mezzo_id: string | null
          note: string | null
          precedente_id: string | null
          ricorrenza_mesi: number | null
          ricorrenza_settimane: number | null
          tipo: string
          titolo: string
        }
        ComputedFields: never
        Insert: {
          aggiornato_il?: string
          attrezzatura_id?: string | null
          avviso_inviato_il?: string | null
          cliente_id?: string | null
          creato_il?: string
          data_scadenza: string
          ente?: string | null
          fatta?: boolean
          fatta_il?: string | null
          giorni_preavviso?: number
          id?: string
          lavoro_id?: string | null
          mezzo_id?: string | null
          note?: string | null
          precedente_id?: string | null
          ricorrenza_mesi?: number | null
          ricorrenza_settimane?: number | null
          tipo: string
          titolo: string
        }
        Update: {
          aggiornato_il?: string
          attrezzatura_id?: string | null
          avviso_inviato_il?: string | null
          cliente_id?: string | null
          creato_il?: string
          data_scadenza?: string
          ente?: string | null
          fatta?: boolean
          fatta_il?: string | null
          giorni_preavviso?: number
          id?: string
          lavoro_id?: string | null
          mezzo_id?: string | null
          note?: string | null
          precedente_id?: string | null
          ricorrenza_mesi?: number | null
          ricorrenza_settimane?: number | null
          tipo?: string
          titolo?: string
        }
        Relationships: [
          {
            foreignKeyName: "scadenze_attrezzatura_id_fkey"
            columns: ["attrezzatura_id"]
            isOneToOne: false
            referencedRelation: "attrezzature"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scadenze_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scadenze_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "lavori"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scadenze_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_da_fatturare"
            referencedColumns: ["lavoro_id"]
          },
          {
            foreignKeyName: "scadenze_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_lavori_consuntivo"
            referencedColumns: ["lavoro_id"]
          },
          {
            foreignKeyName: "scadenze_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_lavori_da_fatturare"
            referencedColumns: ["lavoro_id"]
          },
          {
            foreignKeyName: "scadenze_mezzo_id_fkey"
            columns: ["mezzo_id"]
            isOneToOne: false
            referencedRelation: "mezzi"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scadenze_precedente_id_fkey"
            columns: ["precedente_id"]
            isOneToOne: false
            referencedRelation: "scadenze"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scadenze_tipo_fkey"
            columns: ["tipo"]
            isOneToOne: false
            referencedRelation: "tipi_scadenza"
            referencedColumns: ["codice"]
          },
        ]
      }
      tipi_scadenza: {
        Row: {
          aggiornato_il: string
          ambito: string
          attivo: boolean
          codice: string
          creato_il: string
          giorni_preavviso: number | null
          nome: string
          note: string | null
          ordine: number
          ricorrenza_mesi: number | null
          ricorrenza_settimane: number | null
        }
        ComputedFields: never
        Insert: {
          aggiornato_il?: string
          ambito: string
          attivo?: boolean
          codice?: string
          creato_il?: string
          giorni_preavviso?: number | null
          nome: string
          note?: string | null
          ordine?: number
          ricorrenza_mesi?: number | null
          ricorrenza_settimane?: number | null
        }
        Update: {
          aggiornato_il?: string
          ambito?: string
          attivo?: boolean
          codice?: string
          creato_il?: string
          giorni_preavviso?: number | null
          nome?: string
          note?: string | null
          ordine?: number
          ricorrenza_mesi?: number | null
          ricorrenza_settimane?: number | null
        }
        Relationships: []
      }
      voci_extra: {
        Row: {
          aggiornato_il: string
          articolo_id: string | null
          creato_il: string
          data: string
          descrizione: string
          id: string
          importo: number
          lavoro_id: string
          operai: number | null
          ore: number | null
          prezzo_unitario: number | null
          quantita: number | null
          rapportino_id: string | null
          riga: number | null
          tariffa_oraria: number | null
          unita_misura: string | null
        }
        ComputedFields: never
        Insert: {
          aggiornato_il?: string
          articolo_id?: string | null
          creato_il?: string
          data?: string
          descrizione: string
          id?: string
          importo: number
          lavoro_id: string
          operai?: number | null
          ore?: number | null
          prezzo_unitario?: number | null
          quantita?: number | null
          rapportino_id?: string | null
          riga?: number | null
          tariffa_oraria?: number | null
          unita_misura?: string | null
        }
        Update: {
          aggiornato_il?: string
          articolo_id?: string | null
          creato_il?: string
          data?: string
          descrizione?: string
          id?: string
          importo?: number
          lavoro_id?: string
          operai?: number | null
          ore?: number | null
          prezzo_unitario?: number | null
          quantita?: number | null
          rapportino_id?: string | null
          riga?: number | null
          tariffa_oraria?: number | null
          unita_misura?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "voci_extra_articolo_id_fkey"
            columns: ["articolo_id"]
            isOneToOne: false
            referencedRelation: "articoli"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "voci_extra_articolo_id_fkey"
            columns: ["articolo_id"]
            isOneToOne: false
            referencedRelation: "v_articoli"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "voci_extra_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "lavori"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "voci_extra_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_da_fatturare"
            referencedColumns: ["lavoro_id"]
          },
          {
            foreignKeyName: "voci_extra_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_lavori_consuntivo"
            referencedColumns: ["lavoro_id"]
          },
          {
            foreignKeyName: "voci_extra_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_lavori_da_fatturare"
            referencedColumns: ["lavoro_id"]
          },
          {
            foreignKeyName: "voci_extra_rapportino_id_fkey"
            columns: ["rapportino_id"]
            isOneToOne: false
            referencedRelation: "rapportini"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "voci_extra_rapportino_id_fkey"
            columns: ["rapportino_id"]
            isOneToOne: false
            referencedRelation: "v_da_ripassare"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      v_articoli: {
        Row: {
          aggiornato_il: string | null
          attivo: boolean | null
          codice: string | null
          costo_acquisto: number | null
          costo_aggiornato_il: string | null
          creato_il: string | null
          descrizione: string | null
          fornitore: string | null
          fornitore_id: string | null
          giacenza: number | null
          id: string | null
          marca: string | null
          note: string | null
          prezzo_vendita: number | null
          ricarico_percentuale: number | null
          ricarico_proprio: number | null
          scorta_minima: number | null
          tipo: string | null
          ubicazione: string | null
          unita_misura: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "articoli_fornitore_id_fkey"
            columns: ["fornitore_id"]
            isOneToOne: false
            referencedRelation: "fornitori"
            referencedColumns: ["id"]
          },
        ]
      }
      v_calendario_scadenze: {
        Row: {
          ambito: string | null
          attrezzatura_id: string | null
          cliente_id: string | null
          data_avviso: string | null
          data_scadenza: string | null
          ente: string | null
          id: string | null
          lavoro_id: string | null
          mezzo_id: string | null
          origine: string | null
          personale_id: string | null
          tipo: string | null
          tipo_nome: string | null
          titolo: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_certificazioni_da_fare: {
        Row: {
          aggiornato_il: string | null
          cliente_id: string | null
          creato_il: string | null
          data: string | null
          file_url: string | null
          id: string | null
          lavoro_codice: string | null
          lavoro_id: string | null
          lavoro_stato: string | null
          lavoro_titolo: string | null
          note: string | null
          stato: string | null
          tipo: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "certificazioni_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "lavori"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "certificazioni_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_da_fatturare"
            referencedColumns: ["lavoro_id"]
          },
          {
            foreignKeyName: "certificazioni_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_lavori_consuntivo"
            referencedColumns: ["lavoro_id"]
          },
          {
            foreignKeyName: "certificazioni_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_lavori_da_fatturare"
            referencedColumns: ["lavoro_id"]
          },
          {
            foreignKeyName: "lavori_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      v_da_fatturare: {
        Row: {
          cliente_id: string | null
          consuntivo: number | null
          fatturato: number | null
          importo_preventivo: number | null
          incassato: number | null
          lavoro_id: string | null
          materiali_da_magazzino: number | null
          materiali_da_rapportini: number | null
          modalita: string | null
          ore: number | null
          residuo_da_fatturare: number | null
          scostamento_dal_preventivo: number | null
          stato: string | null
          tipo: string | null
          titolo: string | null
          valore_da_fatturare: number | null
          valore_extra: number | null
          valore_materiali: number | null
          valore_ore: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "lavori_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      v_da_ripassare: {
        Row: {
          data: string | null
          descrizione: string | null
          id: string | null
          lavoro_id: string | null
          note: string | null
          numero: number | null
        }
        ComputedFields: never
        Insert: {
          data?: string | null
          descrizione?: string | null
          id?: string | null
          lavoro_id?: string | null
          note?: string | null
          numero?: number | null
        }
        Update: {
          data?: string | null
          descrizione?: string | null
          id?: string | null
          lavoro_id?: string | null
          note?: string | null
          numero?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "rapportini_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "lavori"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rapportini_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_da_fatturare"
            referencedColumns: ["lavoro_id"]
          },
          {
            foreignKeyName: "rapportini_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_lavori_consuntivo"
            referencedColumns: ["lavoro_id"]
          },
          {
            foreignKeyName: "rapportini_lavoro_id_fkey"
            columns: ["lavoro_id"]
            isOneToOne: false
            referencedRelation: "v_lavori_da_fatturare"
            referencedColumns: ["lavoro_id"]
          },
        ]
      }
      v_lavori_consuntivo: {
        Row: {
          cliente_id: string | null
          consuntivo: number | null
          fatturato: number | null
          importo_preventivo: number | null
          incassato: number | null
          lavoro_id: string | null
          materiali_da_magazzino: number | null
          materiali_da_rapportini: number | null
          materiali_da_terminale: number | null
          materiali_senza_prezzo: number | null
          modalita: string | null
          ore: number | null
          residuo_da_fatturare: number | null
          scostamento_dal_preventivo: number | null
          stato: string | null
          tipo: string | null
          titolo: string | null
          valore_da_fatturare: number | null
          valore_extra: number | null
          valore_materiali: number | null
          valore_ore: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "lavori_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      v_lavori_da_fatturare: {
        Row: {
          bolle_da_collegare: number | null
          cliente: string | null
          cliente_id: string | null
          codice: string | null
          comune: string | null
          data_fine: string | null
          data_inizio: string | null
          fatturato: number | null
          importo_preventivo: number | null
          incassato: number | null
          indirizzo: string | null
          lavoro_id: string | null
          materiali_senza_prezzo: number | null
          modalita: string | null
          ore: number | null
          primo_non_fatturato: string | null
          rapportini_da_verificare: number | null
          rapportini_non_fatturati: number | null
          residuo_da_fatturare: number | null
          stato: string | null
          tipo: string | null
          titolo: string | null
          ultimo_rapportino: string | null
          valore_da_fatturare: number | null
          valore_extra: number | null
          valore_materiali: number | null
          valore_ore: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "lavori_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      v_materiali_lavoro: {
        Row: {
          articolo_id: string | null
          data: string | null
          descrizione: string | null
          fonte: string | null
          importo: number | null
          lavoro_id: string | null
          prezzo_unitario: number | null
          quantita: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_operazioni_magazzino: {
        Row: {
          aggiornato_il: string | null
          avvenuto_il: string | null
          cliente: string | null
          cliente_id: string | null
          creato_il: string | null
          da_assegnare: string | null
          id: string | null
          lavoro_codice: string | null
          lavoro_id: string | null
          lavoro_stato: string | null
          lavoro_titolo: string | null
          note: string | null
          persona: string | null
          personale_id: string | null
          righe: number | null
          righe_senza_prezzo: number | null
          tipo: string | null
          valore: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "lavori_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clienti"
            referencedColumns: ["id"]
          },
        ]
      }
      v_ore_giornaliere: {
        Row: {
          cognome: string | null
          data: string | null
          nome: string | null
          ore_interne: number | null
          ore_lavori: number | null
          ore_totali: number | null
          personale_id: string | null
          prima_entrata: string | null
          ultima_uscita: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "ore_personale_id_fkey"
            columns: ["personale_id"]
            isOneToOne: false
            referencedRelation: "personale"
            referencedColumns: ["id"]
          },
        ]
      }
      v_ore_mensili: {
        Row: {
          anno: number | null
          cognome: string | null
          giorni: number | null
          mese: number | null
          nome: string | null
          ore_altro: number | null
          ore_lavori: number | null
          ore_magazzino: number | null
          ore_totali: number | null
          ore_ufficio: number | null
          personale_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "ore_personale_id_fkey"
            columns: ["personale_id"]
            isOneToOne: false
            referencedRelation: "personale"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      abbina_riga: {
        Args: { p_articolo: string; p_riga: string }
        Returns: number
      }
      abbina_riga_con_fattore: {
        Args: { p_articolo: string; p_fattore: number; p_riga: string }
        Returns: number
      }
      assegna_operazioni: {
        Args: {
          p_lavoro: string
          p_operazioni: string[]
          p_ricorda_nomi?: boolean
        }
        Returns: number
      }
      correggi_operazione: { Args: { p: Json }; Returns: Json }
      crea_articoli_da_righe: { Args: { p_righe: string[] }; Returns: Json }
      crea_articolo_da_riga: {
        Args: { p_descrizione: string; p_riga: string; p_unita_misura: string }
        Returns: Json
      }
      crea_articolo_da_riga_con_fattore: {
        Args: {
          p_descrizione: string
          p_fattore: number
          p_riga: string
          p_unita_misura: string
        }
        Returns: Json
      }
      elimina_fattura: { Args: { p_id: string }; Returns: number }
      elimina_operazione: { Args: { p_operazione: string }; Returns: number }
      elimina_rapportino: { Args: { p_id: string }; Returns: undefined }
      lavori_terminale: {
        Args: Record<PropertyKey, never>
        Returns: {
          cliente: string
          codice: string
          comune: string
          id: string
          indirizzo: string
          nomi_rapportini: string[]
          stato: string
          tipo: string
          titolo: string
        }[]
      }
      registra_carichi: { Args: { dati: Json }; Returns: Json }
      registra_uscite_rientri: { Args: { p: Json }; Returns: Json }
      salva_fattura: { Args: { p: Json }; Returns: Json }
      salva_rapportino: { Args: { p: Json }; Returns: string }
      segna_incasso: {
        Args: {
          p_data: string
          p_fatture: string[]
          p_lavori_incassati: boolean
        }
        Returns: Json
      }
      segna_scadenza_fatta: {
        Args: { p_fatta_il: string; p_prossima?: string; p_scadenza: string }
        Returns: string
      }
      spazio_foto: {
        Args: Record<PropertyKey, never>
        Returns: {
          archivio: string
          byte: number
          file: number
        }[]
      }
      spazio_foto_rapportini: {
        Args: Record<PropertyKey, never>
        Returns: {
          byte: number
          file: number
        }[]
      }
      token_avvisi_valido: { Args: { gettone: string }; Returns: boolean }
      unisci_articoli: {
        Args: { p_tieni: string; p_togli: string }
        Returns: Json
      }
      unisci_fornitori: {
        Args: { p_nome: string; p_tieni: string; p_togli: string }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
