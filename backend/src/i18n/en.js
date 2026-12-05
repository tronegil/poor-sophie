// English text the backend sends to users: seeded maintenance task names and
// calm-passage push notifications. Keys must match no.js (checked by a test).
module.exports = {
  maintenance: {
    tasks: {
      antifouling: 'Antifouling',
      hull_inspection: 'Hull Inspection',
      sea_cocks: 'Sea Cocks Service',
      engine_service: 'Engine Service',
      battery_check: 'Battery Check & Charge',
      safety_gear: 'Safety Gear Inspection',
      rigging_check: 'Rigging Inspection',
      winch_service: 'Winch Service & Lubrication',
      sail_inspection: 'Sail Inspection',
      through_hull: 'Through-Hull Fittings',
      nav_lights: 'Navigation Lights Check',
      bilge_pump: 'Bilge Pump Test',
      epirb_check: 'EPIRB / PLB Check',
      flares_check: 'Flares Expiry Check',
      winterize_engine: 'Engine Winterizing',
      sail_storage: 'Sail Cleaning & Storage',
      freshwater_drain: 'Freshwater System Drain',
      hull_wash: 'Hull Wash & Wax',
      battery_winter: 'Battery Maintenance',
      insurance: 'Insurance Renewal',
      mooring_check: 'Mooring & Dock Lines',
      equipment_inv: 'Equipment Inventory',
      vhf_service: 'VHF Radio Service',
    },
  },
  bands: {
    flat: 'Flat calm',
    comfortable: 'Comfortable',
    uncomfortable: 'Uncomfortable',
    bucket: 'Bucket ready',
    ashore: 'Stay ashore',
  },
  push: {
    calmDeparture: {
      title: 'Calm departure: {{tripName}}',
      body: '{{when}} · {{score}} {{band}}. Tap to see the passage.',
    },
  },
};
