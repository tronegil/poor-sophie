// Norwegian text the backend sends to users. Keys must match en.js.
module.exports = {
  maintenance: {
    tasks: {
      antifouling: 'Bunnstoff',
      hull_inspection: 'Skrogsjekk',
      sea_cocks: 'Sjøkraner service',
      engine_service: 'Motorservice',
      battery_check: 'Batterikontroll',
      safety_gear: 'Sikkerhetsutstyr sjekk',
      rigging_check: 'Riggkontroll',
      winch_service: 'Vinsjeservice og smøring',
      sail_inspection: 'Seilsjekk',
      through_hull: 'Gjennomføringer',
      nav_lights: 'Navigasjonslys sjekk',
      bilge_pump: 'Lensepumpe test',
      epirb_check: 'EPIRB / PLB sjekk',
      flares_check: 'Nødbluss utløpsdato',
      winterize_engine: 'Vinterlegging motor',
      sail_storage: 'Seilrens og lagring',
      freshwater_drain: 'Tøm ferskvannssystem',
      hull_wash: 'Skrogvask og voks',
      battery_winter: 'Batteristell',
      insurance: 'Fornyelse forsikring',
      mooring_check: 'Fortøyning og tauverk',
      equipment_inv: 'Utstyrsinventar',
      vhf_service: 'VHF radio service',
    },
  },
  bands: {
    flat: 'Blikkstille',
    comfortable: 'Behagelig',
    uncomfortable: 'Ubehagelig',
    bucket: 'Bøtta klar',
    ashore: 'Bli på land',
  },
  push: {
    calmDeparture: {
      title: 'Rolig avgang: {{tripName}}',
      body: '{{when}} · {{score}} {{band}}. Trykk for å se turen.',
    },
  },
};
