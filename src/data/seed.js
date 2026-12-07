// FICTIONAL demo data around Vellore, Tamil Nadu.
// Every organisation, person and need below is made up for the demo.
// Locations are rough neighbourhood points, not real buildings.
//
// Deadlines are stored as "days from when the demo data was created",
// so the demo always has a mix of close and far deadlines.

export const DEMO_LOCATION = { lat: 12.9165, lng: 79.1325, label: 'Vellore city centre (demo location)' };

export const DEMO_HELPER = { id: 'helper-demo', name: 'Demo Helper' };

// Fictional people. Points start at 0 and only grow when a coordinator confirms a delivery.
const profiles = [
  { id: 'helper-demo', name: 'Demo Helper (you)', role: 'helper', points: 0 },
  { id: 'helper-seed', name: 'Priya S. (fictional helper)', role: 'helper', points: 0 },
];

export const CATEGORIES = [
  { id: 'food', label: 'Food' },
  { id: 'clothing', label: 'Clothing & bedding' },
  { id: 'medicine', label: 'Medicine' },
  { id: 'education', label: 'Education' },
  { id: 'hygiene', label: 'Hygiene' },
  { id: 'volunteering', label: 'Volunteer hours' },
];

const organizations = [
  { id: 'org-1', name: 'Banyan Lane Night Shelter', type: 'Night shelter', lat: 12.9719, lng: 79.1378, address: 'Katpadi area, Vellore' },
  { id: 'org-2', name: 'Palar Bank Elders Home', type: 'Old-age home', lat: 12.9394, lng: 79.1567, address: 'Sathuvachari area, Vellore' },
  { id: 'org-3', name: 'Little Lamps Learning Centre', type: 'Children\'s learning centre', lat: 12.958, lng: 79.138, address: 'Gandhi Nagar area, Vellore' },
  { id: 'org-4', name: 'Common Pot Community Kitchen', type: 'Community kitchen', lat: 12.927, lng: 79.129, address: 'Kosapet area, Vellore' },
  { id: 'org-5', name: 'Hillside Women\'s Hostel Trust', type: 'Women\'s hostel', lat: 12.8852, lng: 79.1336, address: 'Bagayam area, Vellore' },
  { id: 'org-6', name: 'Fortside Children\'s Home', type: 'Children\'s home', lat: 12.9246, lng: 79.1408, address: 'Thottapalayam area, Vellore' },
  { id: 'org-7', name: 'Green Thali Food Bank', type: 'Food bank', lat: 12.9333, lng: 79.1497, address: 'Sainathapuram area, Vellore' },
  { id: 'org-8', name: 'Quiet Haven Care Home', type: 'Care home', lat: 12.9469, lng: 79.1153, address: 'Konavattam area, Vellore' },
  { id: 'org-9', name: 'Riverside Migrant Workers Camp Kitchen', type: 'Community kitchen', lat: 12.9272, lng: 79.333, address: 'Ranipet side (about 22 km)' },
  { id: 'org-10', name: 'Twin Hills Rural School Support Group', type: 'School support group', lat: 12.9441, lng: 78.8724, address: 'Gudiyatham side (about 28 km)' },
].map((org) => ({ ...org, verification_status: 'demo_verified', coordinator_id: `coord-${org.id}` }));

// Short helper so the needs list below stays readable.
// items: [name, unit, required, confirmed, perishable]
function need(id, org_id, title, category, deadlineDays, people_affected, is_sos, items, pledgedOnTheWay = []) {
  return { id, org_id, title, category, deadlineDays, people_affected, is_sos, items, pledgedOnTheWay };
}

const needs = [
  need('need-1', 'org-1', 'Blankets for cold nights', 'clothing', 2, 35, false,
    [['Blankets', 'pcs', 30, 6, false], ['Mats', 'pcs', 20, 12, false]], [['Blankets', 4]]),
  need('need-2', 'org-1', 'Breakfast supplies for the week', 'food', 5, 35, false,
    [['Bread loaves', 'pcs', 40, 10, true], ['Milk', 'litres', 30, 5, true]]),
  need('need-3', 'org-2', 'Diabetes test strips and BP tablets', 'medicine', 1, 22, true,
    [['Glucose test strips', 'boxes', 10, 2, true], ['Adult diapers', 'packs', 15, 5, false]]),
  need('need-4', 'org-2', 'Weekend volunteers to read and talk with residents', 'volunteering', 9, 22, false,
    [['Volunteer time', 'hours', 24, 6, false]], [['Volunteer time', 4]]),
  need('need-5', 'org-3', 'Notebooks and pencils for new term', 'education', 12, 60, false,
    [['Notebooks', 'pcs', 120, 70, false], ['Pencil boxes', 'pcs', 60, 45, false]]),
  need('need-6', 'org-3', 'Maths tutors for evening classes', 'volunteering', 6, 40, false,
    [['Tutoring', 'hours', 30, 3, false]]),
  need('need-7', 'org-4', 'Rice and dal for daily meals', 'food', 3, 120, false,
    [['Rice', 'kg', 100, 30, true], ['Toor dal', 'kg', 40, 8, true], ['Cooking oil', 'litres', 20, 15, false]], [['Rice', 20]]),
  need('need-8', 'org-4', 'Steel plates and tumblers', 'hygiene', 20, 120, false,
    [['Steel plates', 'pcs', 80, 60, false], ['Tumblers', 'pcs', 80, 72, false]]),
  need('need-9', 'org-5', 'Sanitary pads and soap', 'hygiene', 4, 45, false,
    [['Sanitary pad packs', 'packs', 90, 20, false], ['Bath soap', 'pcs', 90, 50, false]]),
  need('need-10', 'org-5', 'First-aid kit refill', 'medicine', 8, 45, false,
    [['First-aid kits', 'kits', 5, 1, true]]),
  need('need-11', 'org-6', 'School shoes (sizes 1-6)', 'clothing', 10, 28, false,
    [['School shoes', 'pairs', 28, 10, false]]),
  need('need-12', 'org-6', 'Fruit for evening snacks', 'food', 2, 28, false,
    [['Bananas', 'dozen', 20, 4, true], ['Seasonal fruit', 'kg', 15, 6, true]], [['Bananas', 3]]),
  need('need-13', 'org-6', 'Storybooks in Tamil and English', 'education', 25, 28, false,
    [['Storybooks', 'pcs', 50, 50, false]]),
  need('need-14', 'org-7', 'Flood relief food kits', 'food', 1, 150, true,
    [['Dry ration kits', 'kits', 60, 12, true], ['Drinking water', 'litres', 300, 100, true]], [['Dry ration kits', 8]]),
  need('need-15', 'org-7', 'Volunteers to pack ration kits', 'volunteering', 2, 150, false,
    [['Packing help', 'hours', 40, 12, false]]),
  need('need-16', 'org-8', 'Walkers and bed sheets', 'clothing', 14, 18, false,
    [['Walking frames', 'pcs', 4, 1, false], ['Bed sheets', 'pcs', 30, 20, false]]),
  need('need-17', 'org-8', 'Pain relief and vitamin supplies', 'medicine', 6, 18, false,
    [['Paracetamol strips', 'strips', 40, 30, true], ['Multivitamin bottles', 'bottles', 18, 9, true]]),
  need('need-18', 'org-9', 'Vegetables for camp kitchen', 'food', 2, 90, false,
    [['Onions', 'kg', 30, 5, true], ['Tomatoes', 'kg', 25, 5, true], ['Potatoes', 'kg', 30, 10, true]]),
  need('need-19', 'org-9', 'Mosquito nets', 'hygiene', 7, 90, false,
    [['Mosquito nets', 'pcs', 45, 10, false]]),
  need('need-20', 'org-10', 'Science kits for Class 8', 'education', 30, 55, false,
    [['Science kits', 'kits', 10, 2, false]]),
  need('need-21', 'org-10', 'Midday meal support', 'food', 4, 55, false,
    [['Rice', 'kg', 50, 35, true], ['Eggs', 'trays', 20, 8, true]]),
  need('need-22', 'org-3', 'Craft supplies for art day', 'education', 40, 60, false,
    [['Chart paper', 'sheets', 100, 90, false], ['Crayon sets', 'sets', 60, 55, false]]),
];

// Builds the full in-memory database. Called on first load and on "Reset demo data".
export function buildSeed(now = new Date()) {
  const dayMs = 24 * 60 * 60 * 1000;
  const needRows = [];
  const itemRows = [];
  const pledgeRows = [];

  needs.forEach((n) => {
    needRows.push({
      id: n.id,
      org_id: n.org_id,
      title: n.title,
      category: n.category,
      deadline: new Date(now.getTime() + n.deadlineDays * dayMs).toISOString(),
      people_affected: n.people_affected,
      is_sos: n.is_sos,
      status: 'open',
      created_at: new Date(now.getTime() - 2 * dayMs).toISOString(),
    });

    n.items.forEach(([name, unit, required, confirmed, perishable], index) => {
      const itemId = `${n.id}-item-${index + 1}`;
      itemRows.push({ id: itemId, need_id: n.id, name, unit, qty_required: required, qty_confirmed: confirmed, perishable });

      // Pledges that are "on the way" (not yet confirmed by the organisation).
      n.pledgedOnTheWay
        .filter(([itemName]) => itemName === name)
        .forEach(([, qty], pIndex) => {
          pledgeRows.push({
            id: `seed-pledge-${itemId}-${pIndex}`,
            need_item_id: itemId,
            helper_id: 'helper-seed',
            qty,
            type: unit === 'hours' ? 'hours' : 'goods',
            status: 'pledged',
            created_at: new Date(now.getTime() - dayMs).toISOString(),
            confirmed_at: null,
          });
        });
    });
  });

  // A need whose items are all already confirmed starts as fulfilled.
  needRows.forEach((n) => {
    const items = itemRows.filter((i) => i.need_id === n.id);
    if (items.every((i) => i.qty_confirmed >= i.qty_required)) n.status = 'fulfilled';
  });

  return {
    profiles: profiles.map((p) => ({ ...p })),
    organizations: organizations.map((o) => ({ ...o })),
    needs: needRows,
    need_items: itemRows,
    pledges: pledgeRows,
    flags: [],
    seededAt: now.toISOString(),
  };
}
