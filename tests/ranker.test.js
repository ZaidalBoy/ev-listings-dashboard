import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_IONIQ5_CONFIG,
  DEFAULT_LUCID_CONFIG,
  estimateIoniq5Range,
  estimateLucidRange,
  normalizeIoniq5Trim,
  normalizeLucidTrim,
  rankIoniq5Listings,
  rankLucidAirListings,
} from '../src/utils/evRanker.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('normalizeIoniq5Trim maps dealer trim variants cleanly', () => {
  assert.equal(normalizeIoniq5Trim('SEL Sport Utility 4D'), 'SEL');
  assert.equal(normalizeIoniq5Trim('SEL'), 'SEL');
  assert.equal(normalizeIoniq5Trim('Limited'), 'Limited');
  assert.equal(normalizeIoniq5Trim('SE Standard Range'), 'SE Standard Range');
  assert.equal(normalizeIoniq5Trim('SE'), 'SE');
  assert.equal(normalizeIoniq5Trim('XRT'), 'XRT');
  assert.equal(normalizeIoniq5Trim('N'), 'N');
});

test('estimateIoniq5Range returns accurate 2025/2026 EPA ranges by trim and drivetrain', () => {
  assert.equal(estimateIoniq5Range({ year: 2025, trim: 'Limited', drivetrain: 'RWD' }).miles, 318);
  assert.equal(estimateIoniq5Range({ year: 2026, trim: 'SEL Sport Utility 4D', drivetrain: 'RWD' }).miles, 318);
  assert.equal(estimateIoniq5Range({ year: 2026, trim: 'SEL', drivetrain: 'AWD' }).miles, 290);
  assert.equal(estimateIoniq5Range({ year: 2025, trim: 'Limited', drivetrain: 'AWD' }).miles, 269);
});

test('rankIoniq5Listings disqualifies listings above $45k or outside SEL/Limited', () => {
  const sample = [
    { vin: 'VIN_OK_SEL', year: 2026, make: 'Hyundai', model: 'Ioniq 5', trim: 'SEL Sport Utility 4D', drivetrain: 'RWD', price: 35000, miles: 5000, condition: 'used' },
    { vin: 'VIN_EXPENSIVE', year: 2026, make: 'Hyundai', model: 'Ioniq 5', trim: 'Limited', drivetrain: 'RWD', price: 46500, miles: 1000, condition: 'cpo' },
    { vin: 'VIN_SE', year: 2025, make: 'Hyundai', model: 'Ioniq 5', trim: 'SE', drivetrain: 'RWD', price: 26000, miles: 8000, condition: 'used' },
    { vin: 'VIN_XRT', year: 2025, make: 'Hyundai', model: 'Ioniq 5', trim: 'XRT', drivetrain: 'AWD', price: 39000, miles: 3000, condition: 'used' },
    { vin: 'VIN_LUCID', year: 2025, make: 'Lucid', model: 'Air', trim: 'Touring', drivetrain: 'AWD', price: 44000, miles: 10000, condition: 'used' },
  ];

  const res = rankIoniq5Listings(sample, DEFAULT_IONIQ5_CONFIG);
  assert.equal(res.totalIoniq5, 4);
  assert.equal(res.eligibleCount, 1);
  assert.equal(res.disqualifiedCount, 3);
  assert.equal(res.top5.length, 1);
  assert.equal(res.top5[0].vin, 'VIN_OK_SEL');
  assert.equal(res.byVin.get('VIN_EXPENSIVE').eligible, false);
  assert.ok(res.byVin.get('VIN_EXPENSIVE').disqualifyReasons[0].includes('$45,000'));
  assert.equal(res.byVin.get('VIN_LUCID'), undefined);
});

test('range preference outweighs Limited trim when comparing SEL RWD vs Limited AWD at equal price/miles/year/condition', () => {
  const sample = [
    { vin: 'VIN_SEL_RWD', year: 2025, make: 'Hyundai', model: 'Ioniq 5', trim: 'SEL', drivetrain: 'RWD', price: 36000, miles: 8000, condition: 'used' },
    { vin: 'VIN_LIM_AWD', year: 2025, make: 'Hyundai', model: 'Ioniq 5', trim: 'Limited', drivetrain: 'AWD', price: 36000, miles: 8000, condition: 'used' },
  ];

  const res = rankIoniq5Listings(sample, DEFAULT_IONIQ5_CONFIG);
  assert.equal(res.top5[0].vin, 'VIN_SEL_RWD');
  assert.ok(res.top5[0].score > res.top5[1].score);
});

test('Limited RWD beats SEL RWD when price/miles/year/condition are equal', () => {
  const sample = [
    { vin: 'VIN_SEL_RWD', year: 2025, make: 'Hyundai', model: 'Ioniq 5', trim: 'SEL', drivetrain: 'RWD', price: 36000, miles: 8000, condition: 'used' },
    { vin: 'VIN_LIM_RWD', year: 2025, make: 'Hyundai', model: 'Ioniq 5', trim: 'Limited', drivetrain: 'RWD', price: 36000, miles: 8000, condition: 'used' },
  ];

  const res = rankIoniq5Listings(sample, DEFAULT_IONIQ5_CONFIG);
  assert.equal(res.top5[0].vin, 'VIN_LIM_RWD');
  assert.ok(res.top5[0].score > res.top5[1].score);
});

test('ranks real dashboard.json Ioniq 5 snapshot cleanly and produces 5 top picks', () => {
  const snapPath = path.resolve(__dirname, '../public/data/dashboard.json');
  const snapshot = JSON.parse(fs.readFileSync(snapPath, 'utf8'));
  const res = rankIoniq5Listings(snapshot.listings, DEFAULT_IONIQ5_CONFIG);

  assert.ok(res.totalIoniq5 >= 60);
  assert.ok(res.eligibleCount >= 5);
  assert.equal(res.eligibleCount + res.disqualifiedCount, res.totalIoniq5);
  assert.equal(res.top5.length, 5);
  assert.equal(res.top5[0].rank, 1);
  for (let i = 0; i < res.top5.length; i++) {
    if (i > 0) assert.ok(res.top5[i - 1].score >= res.top5[i].score);
    assert.ok(res.top5[i].price <= 45000);
    assert.ok(['SEL', 'Limited'].includes(res.top5[i].normTrim));
  }
});

test('estimateListingMsrp uses Auto.dev base_msrp, Lucid ADAS options, destination toggle, and custom options', async () => {
  const { estimateListingMsrp } = await import('../src/utils/msrpEstimator.js');

  const ioniq = estimateListingMsrp({
    year: 2025,
    make: 'Hyundai',
    model: 'Ioniq 5',
    trim: 'SEL',
    drivetrain: 'RWD',
    price: 27590,
    base_msrp: 49600,
  });
  assert.equal(ioniq.msrpSource, 'autodev_base');
  assert.equal(ioniq.baseMsrp, 49600);
  assert.equal(ioniq.destinationMsrp, 1475);
  assert.equal(ioniq.effectiveMsrp, 51075);
  assert.equal(ioniq.savingsAmount, 23485);
  assert.ok(ioniq.savingsPct > 45);

  const lucid = estimateListingMsrp(
    {
      year: 2025,
      make: 'Lucid',
      model: 'Air',
      trim: 'Pure · DreamDrive Pro · 372 mi EPA',
      drivetrain: 'RWD',
      price: 44098,
    },
    { includeDestination: true, customOptionsMsrp: 2900 }
  );
  assert.equal(lucid.msrpSource, 'trim_lookup');
  assert.equal(lucid.baseMsrp, 69900);
  assert.equal(lucid.knownAdasLabel, 'DreamDrive Pro');
  assert.equal(lucid.knownAdasMsrp, 6750);
  assert.equal(lucid.destinationMsrp, 1500);
  assert.equal(lucid.effectiveMsrp, 69900 + 6750 + 1500 + 2900);
  assert.equal(lucid.savingsAmount, 81050 - 44098);

  const strict = estimateListingMsrp(
    {
      year: 2025,
      make: 'Hyundai',
      model: 'Ioniq 5',
      trim: 'SEL',
      drivetrain: 'RWD',
      price: 27590,
      base_msrp: 49600,
    },
    { includeDestination: false }
  );
  assert.equal(strict.effectiveMsrp, 49600);
  assert.equal(strict.savingsAmount, 22010);
});

test('rankIoniq5Listings includes % Off MSRP weighted slider and upgrades legacy saved configs', () => {
  const sample = [
    {
      vin: 'VIN_2025_HIGH_MSRP',
      year: 2025,
      make: 'Hyundai',
      model: 'Ioniq 5',
      trim: 'SEL',
      drivetrain: 'RWD',
      price: 30000,
      base_msrp: 49600,
      miles: 10000,
      condition: 'used',
    },
    {
      vin: 'VIN_2026_LOW_MSRP',
      year: 2026,
      make: 'Hyundai',
      model: 'Ioniq 5',
      trim: 'SEL',
      drivetrain: 'RWD',
      price: 30000,
      base_msrp: 39800,
      miles: 10000,
      condition: 'used',
    },
  ];

  // Heavy % Off MSRP weighting lifts the 2025 (41% off) above 2026 (28% off) at equal price/miles
  const res = rankIoniq5Listings(sample, {
    maxPrice: 45000,
    allowedTrims: ['SEL', 'Limited'],
    weights: { price: 0, mileage: 0, range: 0, trim: 0, year: 10, msrpSavings: 60, condition: 0 },
  });
  assert.equal(res.top5[0].vin, 'VIN_2025_HIGH_MSRP');
  assert.ok(res.top5[0].breakdown.msrpSavings);
});

test('normalizeLucidTrim maps dealer and Lucid Direct trim strings cleanly', () => {
  assert.equal(normalizeLucidTrim('Pure'), 'Pure');
  assert.equal(normalizeLucidTrim('Touring'), 'Touring');
  assert.equal(
    normalizeLucidTrim('Grand Touring · DreamDrive Pro · 516 mi EPA · Available In 2 - 3 Weeks'),
    'Grand Touring'
  );
  assert.equal(normalizeLucidTrim('Air Sapphire'), 'Sapphire');
});

test('estimateLucidRange prefers exact Lucid Direct EPA rating and falls back cleanly for dealers', () => {
  const exact = estimateLucidRange({
    year: 2023,
    trim: 'Pure · DreamDrive · 384 mi EPA · Available In 2 - 3 Weeks',
    drivetrain: 'AWD',
  });
  assert.equal(exact.miles, 384);
  assert.equal(exact.estimated, false);

  const fallbackTouring = estimateLucidRange({
    year: 2025,
    trim: 'Touring',
    drivetrain: 'AWD',
  });
  assert.equal(fallbackTouring.miles, 406);
  assert.equal(fallbackTouring.estimated, true);

  const fallbackGT = estimateLucidRange({
    year: 2022,
    trim: 'Grand Touring',
    drivetrain: 'AWD',
  });
  assert.equal(fallbackGT.miles, 516);
  assert.equal(fallbackGT.estimated, true);
});

test('rankLucidAirListings honors $50k cap, keeps 2022 Grand Touring eligible, and enforces Grand Touring > Touring > Pure', () => {
  const sample = [
    { vin: 'L_PURE', year: 2024, make: 'Lucid', model: 'Air', trim: 'Pure · 410 mi EPA', drivetrain: 'RWD', price: 44000, miles: 12000, condition: 'used', source: 'autodev' },
    { vin: 'L_TOURING', year: 2024, make: 'Lucid', model: 'Air', trim: 'Touring · 410 mi EPA', drivetrain: 'AWD', price: 44000, miles: 12000, condition: 'used', source: 'autodev' },
    { vin: 'L_GT', year: 2024, make: 'Lucid', model: 'Air', trim: 'Grand Touring · 410 mi EPA', drivetrain: 'AWD', price: 44000, miles: 12000, condition: 'used', source: 'autodev' },
    { vin: 'L_GT_2022', year: 2022, make: 'Lucid', model: 'Air', trim: 'Grand Touring · 516 mi EPA', drivetrain: 'AWD', price: 46000, miles: 15000, condition: 'used', source: 'lucid_direct' },
    { vin: 'L_OVER50K', year: 2025, make: 'Lucid', model: 'Air', trim: 'Touring', drivetrain: 'AWD', price: 52500, miles: 4000, condition: 'used', source: 'autodev' },
    { vin: 'IONIQ_IGNORED', year: 2025, make: 'Hyundai', model: 'Ioniq 5', trim: 'Limited', drivetrain: 'RWD', price: 36000, miles: 5000, condition: 'used', source: 'autodev' },
  ];

  const res = rankLucidAirListings(sample, DEFAULT_LUCID_CONFIG);
  assert.equal(res.totalLucid, 5);
  assert.equal(res.eligibleCount, 4);
  assert.equal(res.disqualifiedCount, 1);
  assert.equal(res.byVin.get('L_OVER50K').eligible, false);
  assert.equal(res.byVin.get('L_GT_2022').eligible, true);
  assert.equal(res.byVin.get('IONIQ_IGNORED'), undefined);

  // Equal price/miles/year/range/condition => Grand Touring > Touring > Pure
  const gtScore = res.byVin.get('L_GT').score;
  const touringScore = res.byVin.get('L_TOURING').score;
  const pureScore = res.byVin.get('L_PURE').score;
  assert.ok(gtScore > touringScore);
  assert.ok(touringScore > pureScore);
});

test('rankLucidAirListings hideLucidDirect toggle disqualifies stale lucid_direct imports cleanly', () => {
  const sample = [
    { vin: 'L_DIRECT', year: 2024, make: 'Lucid', model: 'Air', trim: 'Pure · 410 mi EPA', drivetrain: 'RWD', price: 35000, miles: 8000, condition: 'cpo', source: 'lucid_direct' },
    { vin: 'L_DEALER', year: 2025, make: 'Lucid', model: 'Air', trim: 'Touring', drivetrain: 'AWD', price: 44000, miles: 12000, condition: 'used', source: 'autodev' },
  ];

  const res = rankLucidAirListings(sample, {
    ...DEFAULT_LUCID_CONFIG,
    hideLucidDirect: true,
  });
  assert.equal(res.eligibleCount, 1);
  assert.equal(res.disqualifiedCount, 1);
  assert.equal(res.top5[0].vin, 'L_DEALER');
  assert.equal(res.byVin.get('L_DIRECT').eligible, false);
  assert.ok(res.byVin.get('L_DIRECT').disqualifyReasons[0].includes('Lucid Direct'));
});

test('ranks real dashboard.json Lucid Air snapshot cleanly with and without Lucid Direct toggle', () => {
  const snapPath = path.resolve(__dirname, '../public/data/dashboard.json');
  const snapshot = JSON.parse(fs.readFileSync(snapPath, 'utf8'));
  const activeListings = snapshot.listings.filter((l) => !l.removed_at);

  const allRes = rankLucidAirListings(activeListings, DEFAULT_LUCID_CONFIG);
  assert.ok(allRes.totalLucid >= 50);
  assert.ok(allRes.eligibleCount >= 5);
  assert.equal(allRes.eligibleCount + allRes.disqualifiedCount, allRes.totalLucid);
  assert.equal(allRes.top5.length, 5);
  assert.equal(allRes.top5[0].rank, 1);
  for (let i = 0; i < allRes.top5.length; i++) {
    if (i > 0) assert.ok(allRes.top5[i - 1].score >= allRes.top5[i].score);
    assert.ok(allRes.top5[i].price <= 50000);
    assert.ok(['Grand Touring', 'Touring', 'Pure'].includes(allRes.top5[i].normTrim));
  }

  // Archiving #1 removes it and promotes another listing into Top 5
  const archivedVin = allRes.top5[0].vin;
  const afterArchive = rankLucidAirListings(
    activeListings.filter((l) => l.vin !== archivedVin),
    DEFAULT_LUCID_CONFIG
  );
  assert.equal(afterArchive.top5.length, 5);
  assert.ok(!afterArchive.top5.some((item) => item.vin === archivedVin));

  // Hiding Lucid Direct leaves only Auto.dev dealer listings in Top 5
  const dealersOnly = rankLucidAirListings(activeListings, {
    ...DEFAULT_LUCID_CONFIG,
    hideLucidDirect: true,
  });
  assert.ok(dealersOnly.eligibleCount >= 5);
  assert.equal(dealersOnly.top5.length, 5);
  assert.ok(dealersOnly.top5.every((item) => item.source !== 'lucid_direct'));
});


