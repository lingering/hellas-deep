/* Hellas Deep: all tunable game content lives here. */
(function (root) {
  const GOODS = ['power', 'ice', 'ore', 'bio'];
  const GOOD_NAME = { power: 'Power', ice: 'Ice', ore: 'Ore', bio: 'Crops' };

  const BUILD = {
    array:   { name: 'Solar array',  makes: 'power', terrain: 'ridge',  cost: { ore: 2 },                 vp: 1 },
    drill:   { name: 'Ice drill',    makes: 'ice',   terrain: 'frost',  cost: { power: 1, ore: 1 },       vp: 1 },
    quarry:  { name: 'Quarry',       makes: 'ore',   terrain: 'vein',   cost: { power: 1, ice: 1 },       vp: 1 },
    garden:  { name: 'Glasshouse',   makes: 'bio',   terrain: 'hollow', cost: { power: 1, ice: 2, ore: 1 }, vp: 2 },
    habitat: { name: 'Habitat',      makes: null,    terrain: 'flat',   cost: { ice: 1, ore: 2, bio: 2 }, vp: 3 }
  };
  const TYPES = Object.keys(BUILD);
  const TERRAIN = {
    frost: 'Frost shelf', ridge: 'Sunlit ridge', vein: 'Iron vein', hollow: 'Sheltered hollow', flat: 'Dust flat', pad: 'Tether foot'
  };

  const TECH = {
    fab:   { name: 'Fabrication', lv: ['Builds and installs cost 1 fewer good', 'Each build scores +1 VP', 'Builds and installs cost 2 fewer goods'] },
    storm: { name: 'Weathering',  lv: ['Your buildings need no storm repairs', 'Your buildings work under the storm', 'Each round, +1 VP per 2 of your buildings in the storm (round up)'] },
    haul:  { name: 'Haulage',     lv: ['Store 3 more of each good; tether rides are free', 'Imports bring +1 good', '+1 crew'] },
    scout: { name: 'Prospecting', lv: ['Rover range +1', 'Each find gives +1 VP and +1 data', 'Rover range +2 more'] },
    auto:  { name: 'Automation',  lv: ['Harvest 1 more kind of good', 'Each kind harvested gives +1', 'Harvest every kind'] }
  };
  const TRACKS = Object.keys(TECH);
  const TECH_COST = [2, 4, 6];
  const TECH_VP = [0, 1, 3, 7];

  /* on: building type it fits ('any' = all). tier: settlement stage needed. */
  const MODS = [
    { id: 'm1',  name: 'Tracking mirrors',   on: 'array',   tier: 1, cost: { ore: 1 },            vp: 3, prod: 1, text: 'Makes +1 power' },
    { id: 'm2',  name: 'Night batteries',    on: 'array',   tier: 1, cost: { ore: 1 },            vp: 2, income: { power: 1 }, text: '+1 power every round' },
    { id: 'm3',  name: 'Beam relay',         on: 'array',   tier: 2, cost: { ore: 2 },            vp: 4, per: 'array', text: 'End: 1 VP per array you own' },
    { id: 'm4',  name: 'Heated bit',         on: 'drill',   tier: 1, cost: { power: 1 },          vp: 3, prod: 1, text: 'Makes +1 ice' },
    { id: 'm5',  name: 'Core library',       on: 'drill',   tier: 1, cost: { power: 1 },          vp: 3, now: { data: 3 }, text: '+3 data now' },
    { id: 'm6',  name: 'Aquifer tap',        on: 'drill',   tier: 2, cost: { power: 2, ore: 1 },  vp: 5, income: { ice: 1 }, text: '+1 ice every round' },
    { id: 'm7',  name: 'Magnetic sorter',    on: 'quarry',  tier: 1, cost: { power: 1 },          vp: 3, prod: 1, text: 'Makes +1 ore' },
    { id: 'm8',  name: 'Sinter works',       on: 'quarry',  tier: 1, cost: { power: 1, ore: 1 },  vp: 3, income: { ore: 1 }, text: '+1 ore every round' },
    { id: 'm9',  name: 'Deep gallery',       on: 'quarry',  tier: 2, cost: { power: 2 },          vp: 4, per: 'quarry', text: 'End: 1 VP per quarry you own' },
    { id: 'm10', name: 'Algae racks',        on: 'garden',  tier: 1, cost: { ice: 1 },            vp: 3, prod: 1, text: 'Makes +1 crop' },
    { id: 'm11', name: 'Seed vault',         on: 'garden',  tier: 2, cost: { ore: 1, bio: 1 },    vp: 7, text: 'Worth 7 VP' },
    { id: 'm12', name: 'Orchard dome',       on: 'garden',  tier: 2, cost: { ice: 2, ore: 1 },    vp: 5, per: 'garden', text: 'End: 1 VP per glasshouse you own' },
    { id: 'm13', name: 'Bunk deck',          on: 'habitat', tier: 1, cost: { ore: 1, bio: 1 },    vp: 2, crew: 1, text: '+1 crew' },
    { id: 'm14', name: 'Field hospital',     on: 'habitat', tier: 1, cost: { power: 1, bio: 1 },  vp: 6, text: 'Worth 6 VP' },
    { id: 'm15', name: 'Town square',        on: 'habitat', tier: 2, cost: { ore: 1, ice: 1, bio: 1 }, vp: 5, per: 'habitat', rate: 2, text: 'End: 2 VP per habitat you own' },
    { id: 'm16', name: 'Storm shutters',     on: 'any',     tier: 1, cost: { ore: 1 },            vp: 3, proof: true, text: 'This building ignores the storm' },
    { id: 'm17', name: 'Weather mast',       on: 'any',     tier: 1, cost: { power: 1, ore: 1 },  vp: 3, income: { data: 1 }, text: '+1 data every round' },
    { id: 'm18', name: 'Cargo silo',         on: 'any',     tier: 1, cost: { ore: 1 },            vp: 3, store: 2, text: 'Store 2 more of each good' },
    { id: 'm19', name: 'Survey archive',     on: 'any',     tier: 2, cost: { power: 1, ore: 1 },  vp: 3, per: 'finds', text: 'End: 1 VP per find you made' },
    { id: 'm20', name: 'Founders’ plaque', on: 'any',  tier: 2, cost: { ore: 2 },            vp: 6, text: 'Worth 6 VP' },
    { id: 'm21', name: 'Robot crew',         on: 'any',     tier: 2, cost: { power: 2, ore: 1 },  vp: 3, crew: 1, text: '+1 crew' },
    { id: 'm22', name: 'Freight office',     on: 'any',     tier: 2, cost: { power: 1, bio: 1 },  vp: 3, per: 'ships', rate: 2, text: 'End: 2 VP per order you filled' }
  ];

  const SHIPS = [
    { id: 's1',  need: { ice: 2, power: 1 },          vp: 4, gain: { data: 1 } },
    { id: 's2',  need: { ore: 2, power: 1 },          vp: 4, gain: { data: 1 } },
    { id: 's3',  need: { bio: 2 },                    vp: 5, gain: {} },
    { id: 's4',  need: { power: 3 },                  vp: 4, gain: { data: 1 } },
    { id: 's5',  need: { ice: 2, ore: 2 },            vp: 6, gain: {} },
    { id: 's6',  need: { bio: 1, ice: 1, power: 1 },  vp: 5, gain: { data: 1 } },
    { id: 's7',  need: { bio: 2, ore: 1 },            vp: 6, gain: {} },
    { id: 's8',  need: { bio: 2, ice: 2 },            vp: 8, gain: {} },
    { id: 's9',  need: { ore: 3 },                    vp: 5, gain: { power: 2 } },
    { id: 's10', need: { ice: 3 },                    vp: 5, gain: { power: 2 } },
    { id: 's11', need: { bio: 3 },                    vp: 8, gain: {} },
    { id: 's12', need: { power: 2, bio: 1 },          vp: 5, gain: { data: 1 } },
    { id: 's13', need: { ore: 2, bio: 1 },            vp: 6, gain: { data: 1 } },
    { id: 's14', need: { power: 2, ice: 2, ore: 2 },  vp: 10, gain: {} },
    { id: 's15', need: { power: 1, ice: 1, ore: 1, bio: 1 }, vp: 7, gain: { data: 1 } },
    { id: 's16', need: { ice: 1, ore: 2 },            vp: 4, gain: { data: 2 } },
    { id: 's17', need: { power: 4 },                  vp: 6, gain: { bio: 1 } },
    { id: 's18', need: { bio: 2, power: 2 },          vp: 7, gain: {} }
  ];
  const SHIP_NAME = { s1: 'Crew galley', s2: 'Dock repairs', s3: 'Fresh produce', s4: 'Station batteries', s5: 'Hull shielding', s6: 'Visiting doctors', s7: 'Garden trays', s8: 'Winter larder', s9: 'Spare girders', s10: 'Coolant loop', s11: 'Harvest feast', s12: 'Night shift', s13: 'New mess hall', s14: 'Second dock', s15: 'Newcomer kits', s16: 'Lab samples', s17: 'Signal boost', s18: 'Seed exchange' };

  const FINDS = {
    ice:   { name: 'Buried ice',       give: { ice: 2 } },
    ore:   { name: 'Meteorite iron',   give: { ore: 2 } },
    power: { name: 'Old probe',        give: { power: 3 } },
    bio:   { name: 'Lost supply drop', give: { bio: 2 } },
    data:  { name: 'Strange strata',   give: { data: 3 } },
    vp:    { name: 'Famous landmark',  give: { vp: 3 } }
  };

  /* end-game private goals: rate per thing, capped */
  const GOALS = [
    { id: 'g1',  name: 'Light the basin',   what: 'array',   rate: 2, max: 8, text: '2 VP per solar array' },
    { id: 'g2',  name: 'Water for all',     what: 'drill',   rate: 2, max: 8, text: '2 VP per ice drill' },
    { id: 'g3',  name: 'Iron town',         what: 'quarry',  rate: 2, max: 8, text: '2 VP per quarry' },
    { id: 'g4',  name: 'Green thumbs',      what: 'garden',  rate: 3, max: 9, text: '3 VP per glasshouse' },
    { id: 'g5',  name: 'Open doors',        what: 'habitat', rate: 3, max: 9, text: '3 VP per habitat' },
    { id: 'g6',  name: 'Main street',       what: 'centre',  rate: 3, max: 9, text: '3 VP per building beside the tether foot' },
    { id: 'g7',  name: 'Rim walkers',       what: 'rim',     rate: 3, max: 9, text: '3 VP per building on the outer ring' },
    { id: 'g8',  name: 'Laboratory minds',  what: 'levels',  rate: 1, max: 9, text: '1 VP per tech level' },
    { id: 'g9',  name: 'Tinkerers',         what: 'mods',    rate: 2, max: 8, text: '2 VP per module installed' },
    { id: 'g10', name: 'Reliable freight',  what: 'ships',   rate: 2, max: 8, text: '2 VP per order filled' },
    { id: 'g11', name: 'Wide horizons',     what: 'finds',   rate: 2, max: 8, text: '2 VP per find' },
    { id: 'g12', name: 'Right ground',      what: 'match',   rate: 2, max: 8, text: '2 VP per building on its best terrain' },
    { id: 'g13', name: 'Good company',      what: 'mixed',   rate: 2, max: 8, text: '2 VP per building next to a rival building' }
  ];

  /* Expedition rules: what a producer must be fed when it runs, unless it is linked on the map */
  const FEED = { drill: 'power', quarry: 'power', garden: 'ice' };
  /* Expedition rules: colony-wide targets. need = per player * players + extra */
  const CHARTERS = [
    { id: 'c1', name: 'Power grid',      what: 'array',   per: 1, extra: 1, text: 'solar arrays' },
    { id: 'c2', name: 'Waterworks',      what: 'drill',   per: 1, extra: 1, text: 'ice drills' },
    { id: 'c3', name: 'Market gardens',  what: 'garden',  per: 1, extra: 1, text: 'glasshouses' },
    { id: 'c4', name: 'New arrivals',    what: 'habitat', per: 1, extra: 1, text: 'habitats' },
    { id: 'c5', name: 'Trade route',     what: 'ships',   per: 2, extra: 2, text: 'orders filled' },
    { id: 'c6', name: 'Basin atlas',     what: 'finds',   per: 2, extra: 0, text: 'finds surveyed' },
    { id: 'c7', name: 'Institute',       what: 'levels',  per: 2, extra: 2, text: 'tech levels' },
    { id: 'c8', name: 'Joined-up town',  what: 'linked',  per: 2, extra: 0, text: 'linked buildings' }
  ];

  const ACTIONS = {
    import:   { zone: 'orbit', name: 'Import',   hint: 'Take 2 goods of your choice.', boost: '+1 good' },
    research: { zone: 'orbit', name: 'Research', hint: 'Gain 2 data, then you may buy one tech level.', boost: '+2 data' },
    draft:    { zone: 'orbit', name: 'Draft',    hint: 'Take a module to install later, plus 1 data.', boost: '+1 data' },
    deliver:  { zone: 'orbit', name: 'Deliver',  hint: 'Fill one of the station’s orders for points.', boost: 'owe 1 good less', max: 1 },
    build:    { zone: 'basin', name: 'Build',    hint: 'Place a building next to the settlement.', boost: 'owe 1 good less', max: 1 },
    harvest:  { zone: 'basin', name: 'Harvest',  hint: 'Run all your buildings of 2 kinds.', boost: '+1 kind' },
    survey:   { zone: 'basin', name: 'Survey',   hint: 'Drive your rover to a find within 2 hexes.', boost: '+1 range' },
    install:  { zone: 'basin', name: 'Install',  hint: 'Fit a module you drafted to a building.', boost: 'owe 1 good less', max: 1 }
  };

  const D = { GOODS, GOOD_NAME, BUILD, TYPES, TERRAIN, TECH, TRACKS, TECH_COST, TECH_VP, MODS, FEED, CHARTERS, SHIPS, SHIP_NAME, FINDS, GOALS, ACTIONS,
    modById: Object.fromEntries(MODS.map(m => [m.id, m])), shipById: Object.fromEntries(SHIPS.map(s => [s.id, s])), charterById: Object.fromEntries(CHARTERS.map(c => [c.id, c])), goalById: Object.fromEntries(GOALS.map(g => [g.id, g])) };
  D.goodWord = (g, n) => g === 'vp' ? 'VP' : g === 'data' ? 'data' : g === 'bio' ? (n === 1 ? 'crop' : 'crops') : D.GOOD_NAME[g].toLowerCase();
  root.HDData = D;
  if (typeof module !== 'undefined') module.exports = D;
})(typeof window !== 'undefined' ? window : globalThis);
