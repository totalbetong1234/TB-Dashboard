# TB Dashbord – Trimble Connect prosjekt-extension

Egen fane «Dashbord» i prosjektmenyen til venstre i Trimble Connect, utenfor 3D-visningen. Dette er et forslag fra Total Betong, og innholdet avtales etter hvert.

## Installasjon (krever prosjektadministrator)
Gå til **Innstillinger** → **Apps & Capabilities** (Extensions) → **+ Add Custom**, og lim inn
`https://totalbetong1234.github.io/TB-Dashboard/manifest.json`

## Innhold (v0.1.0)
- **Nøkkeltall:**
  - Betong totalt (m³).
  - Støpt (m³ og %).
  - Planlagt de neste 14 dagene.
  - Uten dato.
- **Betong per uke:** stablede søyler for støpt og planlagt, fra 4 uker tilbake til 12 uker fram. Hold musen over en søyle for tall. Du kan legge inn en kapasitetslinje i m³/uke. Diagrammet kan også vises som tabell.
- **Neste støp:** de 14 neste dagene, per dag, med Konstruksjons del.
- **Fremdrift per Konstruksjons del:** støpt, planlagt og gjenstår.
- **Milepæler:** fra Milepels dato, med antall, m³ og % støpt.
- **Forslagskort:** Bestillinger, Bemanning mot plan og Åpne saker (ToDo/BCF). Innholdet avtales.

## Data
Tallene kommer fra **TB Planlegging** (3D-panelet). Det lagrer et øyeblikksbilde i nettleseren hver gang det leser eller lagrer.
- Åpne TB Planlegging i 3D-visningen minst én gang, i samme nettleser og samme prosjekt. Trykk deretter **Oppdater** i dashbordet.
- Finnes det ikke noe øyeblikksbilde, viser dashbordet tydelig merkede **eksempeldata**.

Ingen data sendes ut av Trimble Connect.

## Versjoner
- v0.1.0 – første forslag.
