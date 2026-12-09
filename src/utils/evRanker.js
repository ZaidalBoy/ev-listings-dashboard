import { estimateListingMsrp } from './msrpEstimator.js';

export const RANKER_STORAGE_KEY = 'voltwatch_ranker_prefs_v1';

export const IONIQ5_DIMENSIONS = [
  {
    key: 'price',
    rank: 1,
    label: 'Price',
    description: 'Lower listing price scores higher',
    color: '#059669',
  },
  {
    key: 'mileage',
    rank: 2,
    label: 'Mileage',
    description: 'Lower odometer miles score higher',
    color: '#0d9488',
  },
  {
    key: 'range',
    rank: 3,
    label: 'EPA Range',
    description: 'Higher estimated EPA range (prefers RWD)',
    color: '#0284c7',
  },
  {
    key: 'trim',
    rank: 4,
    label: 'Trim',
    description: 'Limited preferred over SEL',
    color: '#7c3aed',
  },
  {
    key: 'year',
    rank: 5,
    label: 'Model Year',
    description: 'Newer model year (2026 > 2025)',
    color: '#d97706',
  },
  {
    key: 'msrpSavings',
    rank: 6,
    label: '% Off MSRP',
    description: 'Bigger % discount vs original MSRP scores higher',
    color: '#10b981',
  },
  {
    key: 'condition',
    rank: 7,
    label: 'Condition',
    description: 'Certified Pre-Owned (CPO) over Used',
    color: '#475569',
  },
];

export const ALL_IONIQ5_TRIMS = [
  'Limited',
  'SEL',
  'SE',
  'SE Standard Range',
  'XRT',
  'N',
];

export const DEFAULT_IONIQ5_CONFIG = {
  maxPrice: 45000,
  allowedTrims: ['SEL', 'Limited'],
  weights: {
    price: 28,
    mileage: 22,
    range: 18,
    trim: 12,
    year: 8,
    msrpSavings: 6,
    condition: 6,
  },
};

export const LUCID_DIMENSIONS = [
  {
    key: 'price',
    rank: 1,
    label: 'Price',
    description: 'Lower listing price scores higher',
    color: '#059669',
  },
  {
    key: 'mileage',
    rank: 2,
    label: 'Mileage',
    description: 'Lower odometer miles score higher',
    color: '#0d9488',
  },
  {
    key: 'year',
    rank: 3,
    label: 'Model Year',
    description: 'Newer model year weighted higher (2025 > 2024 > 2023 > 2022)',
    color: '#d97706',
  },
  {
    key: 'trim',
    rank: 4,
    label: 'Trim',
    description: 'Grand Touring > Touring > Pure',
    color: '#7c3aed',
  },
  {
    key: 'range',
    rank: 5,
    label: 'EPA Range',
    description: 'Higher EPA range (exact Lucid or trim est.)',
    color: '#0284c7',
  },
  {
    key: 'msrpSavings',
    rank: 6,
    label: '% Off MSRP',
    description: 'Bigger % discount vs original MSRP scores higher',
    color: '#10b981',
  },
  {
    key: 'condition',
    rank: 7,
    label: 'Condition',
    description: 'Certified Pre-Owned (CPO) over Used',
    color: '#475569',
  },
];

export const ALL_LUCID_TRIMS = [
  'Grand Touring',
  'Touring',
  'Pure',
  'Sapphire',
];

export const DEFAULT_LUCID_CONFIG = {
  maxPrice: 50000,
  allowedTrims: ['Grand Touring', 'Touring', 'Pure'],
  hideLucidDirect: false,
  weights: {
    price: 32,
    mileage: 20,
    year: 14,
    trim: 12,
    range: 10,
    msrpSavings: 6,
    condition: 6,
  },
};

export const RANKER_PROFILES = [
  {
    id: 'ioniq5',
    make: 'Hyundai',
    model: 'Ioniq 5',
    label: 'Hyundai Ioniq 5',
    ready: true,
    subtitle: 'SEL & Limited · <= $45k · Price > Mileage > Range > Trim > Year > % Off MSRP > Condition',
  },
  {
    id: 'lucid_air',
    make: 'Lucid',
    model: 'Air',
    label: 'Lucid Air',
    ready: true,
    subtitle: 'Grand Touring, Touring & Pure · <= $50k · Price > Mileage > Year > Trim > Range > % Off MSRP > Condition',
  },
];

export function isIoniq5Listing(listing) {
  const model = String(listing?.model || '').toLowerCase();
  return model.includes('ioniq 5') || model.includes('ioniq5');
}

export function isLucidAirListing(listing) {
  const make = String(listing?.make || '').toLowerCase();
  const model = String(listing?.model || '').toLowerCase();
  return make === 'lucid' && model.includes('air');
}

export function normalizeIoniq5Trim(rawTrim) {
  const s = String(rawTrim || '').trim();
  if (!s) return 'Unknown';
  if (/^se\s+standard\s+range\b/i.test(s)) return 'SE Standard Range';
  if (/^limited\b/i.test(s)) return 'Limited';
  if (/^sel\b/i.test(s)) return 'SEL';
  if (/^se\b/i.test(s)) return 'SE';
  if (/^xrt\b/i.test(s)) return 'XRT';
  if (/^n\b/i.test(s)) return 'N';
  return s;
}

export function normalizeDrivetrain(listing) {
  const dt = String(listing?.drivetrain || '').trim().toUpperCase();
  if (dt === 'AWD' || dt === 'RWD') return dt;
  const trimStr = String(listing?.trim || '').toUpperCase();
  if (trimStr.includes('AWD')) return 'AWD';
  if (trimStr.includes('RWD')) return 'RWD';
  return 'UNKNOWN';
}

/**
 * Derive official EPA-estimated range (miles) from Year + Trim + Drivetrain.
 * 2025-2026 US-spec Ioniq 5 received the 84 kWh Long Range / 63 kWh Standard Range packs.
 */
export function estimateIoniq5Range(listing) {
  const year = Number(listing?.year) || 2025;
  const trim = normalizeIoniq5Trim(listing?.trim);
  const dt = normalizeDrivetrain(listing);

  if (year >= 2025) {
    if (trim === 'N') return { miles: 221, estimated: true };
    if (trim === 'XRT') return { miles: 259, estimated: true };
    if (trim === 'SE Standard Range') return { miles: 245, estimated: true };
    if (trim === 'Limited') {
      return { miles: dt === 'AWD' ? 269 : 318, estimated: true };
    }
    if (trim === 'SEL' || trim === 'SE') {
      return { miles: dt === 'AWD' ? 290 : 318, estimated: true };
    }
    return { miles: dt === 'AWD' ? 280 : 318, estimated: true };
  }

  // 2022-2024 fallback
  if (trim === 'SE Standard Range') return { miles: 220, estimated: true };
  if (trim === 'Limited') return { miles: dt === 'AWD' ? 260 : 303, estimated: true };
  return { miles: dt === 'AWD' ? 266 : 303, estimated: true };
}

export function normalizeLucidTrim(rawTrim) {
  const s = String(rawTrim || '').trim();
  if (!s) return 'Unknown';
  if (/grand\s+touring/i.test(s)) return 'Grand Touring';
  if (/sapphire/i.test(s)) return 'Sapphire';
  if (/touring/i.test(s)) return 'Touring';
  if (/pure/i.test(s)) return 'Pure';
  return s;
}

/**
 * Resolve EPA-estimated range (miles) for a Lucid Air listing.
 * Uses exact parsed EPA range from Lucid Direct imports first (accounts for 19"/20" wheels),
 * then falls back to official Year + Trim EPA ratings for Auto.dev dealer listings.
 */
export function estimateLucidRange(listing) {
  const metaRange = String(listing?.lucidMeta?.range || '');
  const trimText = String(listing?.trim || '');
  const combined = `${metaRange} ${trimText}`;
  const exactMatch =
    combined.match(/\b(\d{3})\s*mi\s*EPA\b/i) ||
    metaRange.match(/\b(\d{3})\s*mi\b/i);
  if (exactMatch) {
    const miles = Number(exactMatch[1]);
    if (miles >= 250 && miles <= 600) {
      return { miles, estimated: false };
    }
  }

  const year = Number(listing?.year) || 2025;
  const trim = normalizeLucidTrim(listing?.trim);

  if (trim === 'Sapphire') return { miles: 427, estimated: true };
  if (trim === 'Grand Touring') {
    return { miles: year >= 2025 ? 512 : 516, estimated: true };
  }
  if (trim === 'Touring') {
    if (year >= 2025) return { miles: 406, estimated: true };
    if (year === 2024) return { miles: 411, estimated: true };
    return { miles: 425, estimated: true };
  }
  if (trim === 'Pure') {
    if (year >= 2025) return { miles: 420, estimated: true };
    if (year === 2024) return { miles: 419, estimated: true };
    return { miles: 410, estimated: true };
  }
  return { miles: 410, estimated: true };
}

export function cloneDefaultIoniq5Config() {
  return {
    maxPrice: DEFAULT_IONIQ5_CONFIG.maxPrice,
    allowedTrims: [...DEFAULT_IONIQ5_CONFIG.allowedTrims],
    weights: { ...DEFAULT_IONIQ5_CONFIG.weights },
  };
}

export function sanitizeIoniq5Config(rawConfig) {
  const base = cloneDefaultIoniq5Config();
  if (!rawConfig || typeof rawConfig !== 'object') return base;

  const maxPrice =
    rawConfig.maxPrice === null || rawConfig.maxPrice === ''
      ? null
      : Number(rawConfig.maxPrice);
  const validMaxPrice =
    maxPrice === null ? null : Number.isFinite(maxPrice) && maxPrice > 0 ? maxPrice : base.maxPrice;

  const allowedTrims = Array.isArray(rawConfig.allowedTrims)
    ? rawConfig.allowedTrims.filter((t) => ALL_IONIQ5_TRIMS.includes(t))
    : base.allowedTrims;

  const weights = { ...base.weights };
  if (rawConfig.weights && typeof rawConfig.weights === 'object') {
    for (const dim of IONIQ5_DIMENSIONS) {
      const val = Number(rawConfig.weights[dim.key]);
      if (Number.isFinite(val) && val >= 0) {
        weights[dim.key] = Math.min(100, Math.round(val));
      }
    }
  }

  return {
    maxPrice: validMaxPrice,
    allowedTrims,
    weights,
  };
}

export function cloneDefaultLucidConfig() {
  return {
    maxPrice: DEFAULT_LUCID_CONFIG.maxPrice,
    allowedTrims: [...DEFAULT_LUCID_CONFIG.allowedTrims],
    hideLucidDirect: DEFAULT_LUCID_CONFIG.hideLucidDirect,
    weights: { ...DEFAULT_LUCID_CONFIG.weights },
  };
}

export function sanitizeLucidConfig(rawConfig) {
  const base = cloneDefaultLucidConfig();
  if (!rawConfig || typeof rawConfig !== 'object') return base;

  const maxPrice =
    rawConfig.maxPrice === null || rawConfig.maxPrice === ''
      ? null
      : Number(rawConfig.maxPrice);
  const validMaxPrice =
    maxPrice === null ? null : Number.isFinite(maxPrice) && maxPrice > 0 ? maxPrice : base.maxPrice;

  const allowedTrims = Array.isArray(rawConfig.allowedTrims)
    ? rawConfig.allowedTrims.filter((t) => ALL_LUCID_TRIMS.includes(t))
    : base.allowedTrims;

  const hideLucidDirect =
    typeof rawConfig.hideLucidDirect === 'boolean'
      ? rawConfig.hideLucidDirect
      : base.hideLucidDirect;

  const weights = { ...base.weights };
  if (rawConfig.weights && typeof rawConfig.weights === 'object') {
    for (const dim of LUCID_DIMENSIONS) {
      const val = Number(rawConfig.weights[dim.key]);
      if (Number.isFinite(val) && val >= 0) {
        weights[dim.key] = Math.min(100, Math.round(val));
      }
    }
  }

  return {
    maxPrice: validMaxPrice,
    allowedTrims,
    hideLucidDirect,
    weights,
  };
}

export function normalizeWeights(weights, dimensions = IONIQ5_DIMENSIONS) {
  const entries = dimensions.map((d) => [d.key, Math.max(0, Number(weights?.[d.key]) || 0)]);
  const sum = entries.reduce((acc, [, v]) => acc + v, 0);
  if (sum <= 0) {
    const equal = 100 / entries.length;
    return Object.fromEntries(entries.map(([k]) => [k, equal]));
  }
  return Object.fromEntries(entries.map(([k, v]) => [k, (v / sum) * 100]));
}

function getIoniq5TrimSubScore(normTrim) {
  switch (normTrim) {
    case 'Limited':
      return 100;
    case 'SEL':
      return 50;
    case 'N':
      return 30;
    case 'XRT':
      return 25;
    case 'SE':
      return 20;
    case 'SE Standard Range':
      return 0;
    default:
      return 0;
  }
}

function getLucidTrimSubScore(normTrim) {
  switch (normTrim) {
    case 'Sapphire':
      return 100;
    case 'Grand Touring':
      return 100;
    case 'Touring':
      return 60;
    case 'Pure':
      return 20;
    default:
      return 0;
  }
}

function getConditionSubScore(condition) {
  const c = String(condition || '').toLowerCase();
  if (c === 'cpo' || c === 'new') return 100;
  return 0;
}

function minMaxLowerBetter(value, min, max) {
  if (value == null || !Number.isFinite(value)) return 0;
  if (max <= min) return 100;
  return Math.max(0, Math.min(100, ((max - value) / (max - min)) * 100));
}

function minMaxHigherBetter(value, min, max) {
  if (value == null || !Number.isFinite(value)) return 0;
  if (max <= min) return 100;
  return Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
}

function scoreListingPool({
  profileId,
  profileLabel,
  dimensions,
  config,
  normalizedWeights,
  eligible,
  disqualified,
  getTrimScore,
}) {
  if (eligible.length === 0) {
    return {
      profileId,
      profileLabel,
      dimensions,
      config,
      normalizedWeights,
      eligibleCount: 0,
      disqualifiedCount: disqualified.length,
      ranked: [],
      top5: [],
      disqualified,
      byVin: new Map(
        disqualified.map((d) => [
          d.vin,
          {
            profileId,
            profileLabel,
            eligible: false,
            disqualifyReasons: d.disqualifyReasons,
            epaRange: d.epaRange,
            epaEstimated: d.epaEstimated,
            normTrim: d.normTrim,
            normDrivetrain: d.normDrivetrain,
            msrpInfo: d.msrpInfo,
          },
        ])
      ),
      stats: null,
    };
  }

  const prices = eligible.map((l) => Number(l.price));
  const milesList = eligible.map((l) => Number(l.miles)).filter((m) => Number.isFinite(m));
  const ranges = eligible.map((l) => Number(l.epaRange));
  const years = eligible.map((l) => Number(l.year));
  const savingsPcts = eligible
    .map((l) => l.msrpInfo?.savingsPct)
    .filter((v) => v != null && Number.isFinite(v));

  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const minMiles = milesList.length ? Math.min(...milesList) : 0;
  const maxMiles = milesList.length ? Math.max(...milesList) : 0;
  const minRange = Math.min(...ranges);
  const maxRange = Math.max(...ranges);
  const minYear = Math.min(...years);
  const maxYear = Math.max(...years);
  const minSavingsPct = savingsPcts.length ? Math.min(...savingsPcts) : 0;
  const maxSavingsPct = savingsPcts.length ? Math.max(...savingsPcts) : 0;

  const scored = eligible.map((l) => {
    const priceVal = Number(l.price);
    const milesVal = l.miles != null && Number.isFinite(Number(l.miles)) ? Number(l.miles) : maxMiles;
    const rangeVal = Number(l.epaRange);
    const yearVal = Number(l.year);
    const savingsPctVal =
      l.msrpInfo?.savingsPct != null && Number.isFinite(l.msrpInfo.savingsPct)
        ? l.msrpInfo.savingsPct
        : minSavingsPct;

    const subScores = {
      price: minMaxLowerBetter(priceVal, minPrice, maxPrice),
      mileage: minMaxLowerBetter(milesVal, minMiles, maxMiles),
      range: minMaxHigherBetter(rangeVal, minRange, maxRange),
      trim: getTrimScore(l.normTrim),
      year: minMaxHigherBetter(yearVal, minYear, maxYear),
      msrpSavings: minMaxHigherBetter(savingsPctVal, minSavingsPct, maxSavingsPct),
      condition: getConditionSubScore(l.condition),
    };

    const breakdown = {};
    let totalScore = 0;

    for (const dim of dimensions) {
      const sub = subScores[dim.key];
      const wPct = normalizedWeights[dim.key];
      const contribution = (sub * wPct) / 100;
      totalScore += contribution;
      breakdown[dim.key] = {
        key: dim.key,
        label: dim.label,
        subScore: Number(sub.toFixed(1)),
        weightPct: Number(wPct.toFixed(1)),
        contribution: Number(contribution.toFixed(1)),
      };
    }

    return {
      ...l,
      score: Number(totalScore.toFixed(1)),
      breakdown,
    };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if ((a.price ?? 9e9) !== (b.price ?? 9e9)) return (a.price ?? 9e9) - (b.price ?? 9e9);
    if ((a.miles ?? 9e9) !== (b.miles ?? 9e9)) return (a.miles ?? 9e9) - (b.miles ?? 9e9);
    return String(a.vin).localeCompare(String(b.vin));
  });

  const ranked = scored.map((item, idx) => ({
    ...item,
    rank: idx + 1,
    isTop5: idx < 5,
  }));

  const byVin = new Map();
  for (const item of ranked) {
    byVin.set(item.vin, {
      profileId,
      profileLabel,
      eligible: true,
      rank: item.rank,
      isTop5: item.isTop5,
      score: item.score,
      epaRange: item.epaRange,
      epaEstimated: item.epaEstimated,
      normTrim: item.normTrim,
      normDrivetrain: item.normDrivetrain,
      msrpInfo: item.msrpInfo,
      breakdown: item.breakdown,
    });
  }
  for (const item of disqualified) {
    byVin.set(item.vin, {
      profileId,
      profileLabel,
      eligible: false,
      disqualifyReasons: item.disqualifyReasons,
      epaRange: item.epaRange,
      epaEstimated: item.epaEstimated,
      normTrim: item.normTrim,
      normDrivetrain: item.normDrivetrain,
      msrpInfo: item.msrpInfo,
    });
  }

  return {
    profileId,
    profileLabel,
    dimensions,
    config,
    normalizedWeights,
    eligibleCount: ranked.length,
    disqualifiedCount: disqualified.length,
    ranked,
    top5: ranked.slice(0, 5),
    disqualified,
    byVin,
    stats: {
      minPrice,
      maxPrice,
      minMiles,
      maxMiles,
      minRange,
      maxRange,
      minYear,
      maxYear,
      minSavingsPct,
      maxSavingsPct,
    },
  };
}

export function rankIoniq5Listings(allListings, rawConfig = DEFAULT_IONIQ5_CONFIG) {
  const config = sanitizeIoniq5Config(rawConfig);
  const ioniqListings = (allListings || []).filter(isIoniq5Listing);
  const normalizedWeights = normalizeWeights(config.weights, IONIQ5_DIMENSIONS);

  const eligible = [];
  const disqualified = [];

  for (const listing of ioniqListings) {
    const normTrim = normalizeIoniq5Trim(listing.trim);
    const normDrivetrain = normalizeDrivetrain(listing);
    const epa = estimateIoniq5Range(listing);
    const msrpInfo = estimateListingMsrp(listing);
    const reasons = [];

    if (config.allowedTrims.length > 0 && !config.allowedTrims.includes(normTrim)) {
      reasons.push(`Trim "${normTrim}" excluded`);
    }
    if (listing.price == null || !Number.isFinite(Number(listing.price))) {
      reasons.push('Missing listing price');
    } else if (config.maxPrice != null && Number(listing.price) > config.maxPrice) {
      reasons.push(`Price $${Number(listing.price).toLocaleString()} > $${config.maxPrice.toLocaleString()} max`);
    }

    const enriched = {
      ...listing,
      normTrim,
      normDrivetrain,
      epaRange: epa.miles,
      epaEstimated: epa.estimated,
      msrpInfo,
    };

    if (reasons.length > 0) {
      disqualified.push({
        ...enriched,
        disqualifyReasons: reasons,
      });
    } else {
      eligible.push(enriched);
    }
  }

  const result = scoreListingPool({
    profileId: 'ioniq5',
    profileLabel: 'Hyundai Ioniq 5',
    dimensions: IONIQ5_DIMENSIONS,
    config,
    normalizedWeights,
    eligible,
    disqualified,
    getTrimScore: getIoniq5TrimSubScore,
  });

  return {
    ...result,
    totalIoniq5: ioniqListings.length,
    totalCount: ioniqListings.length,
  };
}

export function rankLucidAirListings(allListings, rawConfig = DEFAULT_LUCID_CONFIG) {
  const config = sanitizeLucidConfig(rawConfig);
  const lucidListings = (allListings || []).filter(isLucidAirListing);
  const normalizedWeights = normalizeWeights(config.weights, LUCID_DIMENSIONS);

  const eligible = [];
  const disqualified = [];

  for (const listing of lucidListings) {
    const normTrim = normalizeLucidTrim(listing.trim);
    const normDrivetrain = normalizeDrivetrain(listing);
    const epa = estimateLucidRange(listing);
    const msrpInfo = estimateListingMsrp(listing);
    const reasons = [];

    if (config.hideLucidDirect && listing.source === 'lucid_direct') {
      reasons.push('Lucid Direct import hidden (stale filter active)');
    }
    if (config.allowedTrims.length > 0 && !config.allowedTrims.includes(normTrim)) {
      reasons.push(`Trim "${normTrim}" excluded`);
    }
    if (listing.price == null || !Number.isFinite(Number(listing.price))) {
      reasons.push('Missing listing price');
    } else if (config.maxPrice != null && Number(listing.price) > config.maxPrice) {
      reasons.push(`Price $${Number(listing.price).toLocaleString()} > $${config.maxPrice.toLocaleString()} max`);
    }

    const enriched = {
      ...listing,
      normTrim,
      normDrivetrain,
      epaRange: epa.miles,
      epaEstimated: epa.estimated,
      msrpInfo,
    };

    if (reasons.length > 0) {
      disqualified.push({
        ...enriched,
        disqualifyReasons: reasons,
      });
    } else {
      eligible.push(enriched);
    }
  }

  const result = scoreListingPool({
    profileId: 'lucid_air',
    profileLabel: 'Lucid Air',
    dimensions: LUCID_DIMENSIONS,
    config,
    normalizedWeights,
    eligible,
    disqualified,
    getTrimScore: getLucidTrimSubScore,
  });

  return {
    ...result,
    totalLucid: lucidListings.length,
    totalCount: lucidListings.length,
  };
}

