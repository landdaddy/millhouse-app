/* ============================================================
   MILLHOUSE BUILT — AI Estimator Engine
   Learns from historical job data to estimate like Hunter.
   ============================================================ */

const EstimatorEngine = (() => {

  // Category definitions with base weights (% of total cost)
  const CATEGORIES = [
    { key: 'site',        label: 'Site Work & Utilities',     baseWeight: .025 },
    { key: 'foundation',  label: 'Foundation & Concrete',     baseWeight: .065 },
    { key: 'framing',     label: 'Structural Framing',        baseWeight: .155 },
    { key: 'roofing',     label: 'Roofing',                   baseWeight: .048 },
    { key: 'windows',     label: 'Windows & Exterior Doors',  baseWeight: .048 },
    { key: 'electrical',  label: 'Electrical',                baseWeight: .072 },
    { key: 'plumbing',    label: 'Plumbing',                  baseWeight: .090 },
    { key: 'hvac',        label: 'HVAC',                      baseWeight: .068 },
    { key: 'insulation',  label: 'Insulation',                baseWeight: .022 },
    { key: 'drywall',     label: 'Drywall & Plaster',         baseWeight: .062 },
    { key: 'flooring',    label: 'Flooring',                  baseWeight: .080 },
    { key: 'tile',        label: 'Tile Work',                 baseWeight: .038 },
    { key: 'cabinets',    label: 'Cabinets & Millwork',       baseWeight: .095 },
    { key: 'countertops', label: 'Countertops',               baseWeight: .030 },
    { key: 'paint',       label: 'Interior & Exterior Paint', baseWeight: .045 },
    { key: 'exterior',    label: 'Exterior Finishes',         baseWeight: .025 },
    { key: 'gc',          label: 'General Conditions',        baseWeight: .040 },
  ];

  // Spec level cost multipliers (vs standard)
  const SPEC_MULTIPLIERS = {
    budget:   0.70,
    standard: 1.00,
    premium:  1.38,
    luxury:   1.85,
  };

  // Arizona base cost per sqft by spec level (Hunter's market, updated periodically)
  const AZ_BASE_SQFT = {
    budget:   215,
    standard: 290,
    premium:  385,
    luxury:   520,
  };

  // Feature add-ons (absolute dollar additions)
  const FEATURE_COSTS = {
    pool:             { label: 'Pool & Equipment', cost: 85000 },
    casita:           { label: 'Detached Casita',  cost: 145000 },
    covered_patio:    { label: 'Covered Patio',    cost: 28000 },
    detached_garage:  { label: 'Detached Garage',  cost: 52000 },
    outdoor_kitchen:  { label: 'Outdoor Kitchen',  cost: 35000 },
    rv_garage:        { label: 'RV Garage',         cost: 65000 },
    sport_court:      { label: 'Sport Court',       cost: 42000 },
    solar:            { label: 'Solar Package',     cost: 38000 },
    elevator:         { label: 'Elevator',          cost: 55000 },
    theater:          { label: 'Home Theater',      cost: 45000 },
    wine_cellar:      { label: 'Wine Cellar',       cost: 28000 },
    home_automation:  { label: 'Home Automation',   cost: 32000 },
  };

  // Lot type adjustments
  const LOT_ADJUSTMENTS = {
    subdivision: 0,
    acreage:     18000,
    infill:      12000,
    sloped:      25000,
    desert:      22000,
  };

  // Story multiplier
  const STORY_MULT = { 1: 1.0, 2: 1.12 };

  // --- Core estimation function ---
  function estimate(params) {
    const {
      sqft,
      specLevel = 'standard',
      stories = 1,
      lotType = 'subdivision',
      features = [],
      overhead = 12,
      margin = 18,
    } = params;

    const trainingJobs = DB.trainingJobs.list();

    // Find similar jobs for confidence + refinement
    const similar = findSimilarJobs(trainingJobs, params);
    const confidence = calcConfidence(similar, params);

    // Base cost from training data or AZ market rates
    let baseCostPerSqft;
    if (similar.length >= 2) {
      // Weighted average from training data (closer = more weight)
      const weights = similar.map(j => 1 / (Math.abs(j.sqft - sqft) + 100));
      const totalW = weights.reduce((a, b) => a + b, 0);
      baseCostPerSqft = similar.reduce((sum, j, i) => {
        const jCostPerSqft = (j.totalCost / j.sqft) * (SPEC_MULTIPLIERS[specLevel] / SPEC_MULTIPLIERS[j.specLevel]);
        return sum + (jCostPerSqft * weights[i] / totalW);
      }, 0);
    } else {
      baseCostPerSqft = AZ_BASE_SQFT[specLevel] || AZ_BASE_SQFT.standard;
    }

    const storyMult = STORY_MULT[stories] || 1.0;
    let baseCost = baseCostPerSqft * sqft * storyMult;

    // Add lot type adjustment
    baseCost += LOT_ADJUSTMENTS[lotType] || 0;

    // Add features (tracked separately — NOT included in constructionCost base)
    const featureBreakdown = features.map(f => ({
      key: f,
      ...FEATURE_COSTS[f],
    })).filter(f => f.cost);
    const featureTotal = featureBreakdown.reduce((s, f) => s + f.cost, 0);

    // constructionCost = base trades only (features shown separately below)
    const constructionCost = baseCost;

    // Category breakdown normalized to base trades only
    const breakdown = CATEGORIES.map(cat => {
      let weight = cat.baseWeight;
      if (similar.length >= 1 && similar[0].breakdown && similar[0].breakdown[cat.key]) {
        const trainedWeight = similar[0].breakdown[cat.key] / similar[0].totalCost;
        weight = similar.length >= 3
          ? (cat.baseWeight * 0.3 + trainedWeight * 0.7)
          : (cat.baseWeight * 0.6 + trainedWeight * 0.4);
      }
      return {
        ...cat,
        amount: Math.round(constructionCost * weight),
        weight,
      };
    });

    // Normalize so breakdown sums exactly to constructionCost
    const breakdownTotal = breakdown.reduce((s, c) => s + c.amount, 0);
    const normalizedBreakdown = breakdown.map(c => ({
      ...c,
      amount: Math.round(c.amount * (constructionCost / breakdownTotal)),
    }));

    // Total hard cost = base trades + features
    const hardCostTotal = constructionCost + featureTotal;

    // Overhead on full hard cost; margin as true markup (% of cost)
    const overheadAmt = Math.round(hardCostTotal * (overhead / 100));
    const subtotal    = hardCostTotal + overheadAmt;
    // Margin as % of revenue (gross margin), not % of cost (markup)
    // If margin = 18%: contract = subtotal / (1 - 0.18)
    const marginAmt   = margin > 0
      ? Math.round(subtotal * margin / (100 - margin))
      : 0;
    const total       = subtotal + marginAmt;

    const sqftCost = Math.round(total / sqft);

    return {
      constructionCost,  // base trades only
      hardCostTotal,     // base + features
      featureBreakdown,
      featureTotal,
      breakdown: normalizedBreakdown,
      overhead: overheadAmt,
      margin: marginAmt,
      total,
      sqftCost,
      confidence,
      similarJobs: similar.length,
      low:  Math.round(total * 0.92),
      high: Math.round(total * 1.08),
      params,
    };
  }

  function findSimilarJobs(jobs, params) {
    if (!jobs.length) return [];
    return jobs
      .map(j => ({
        ...j,
        score: similarity(j, params),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .filter(j => j.score > 0.2);
  }

  function similarity(job, params) {
    let score = 0;
    const sqftDiff = Math.abs(job.sqft - params.sqft) / Math.max(job.sqft, params.sqft);
    score += Math.max(0, 0.5 - sqftDiff);
    if (job.specLevel === params.specLevel) score += 0.3;
    if (job.stories === params.stories) score += 0.1;
    if (job.lotType === params.lotType) score += 0.1;
    return score;
  }

  function calcConfidence(similar, params) {
    if (similar.length === 0) return { score: 38, label: 'Low', color: 'var(--warning)' };
    if (similar.length === 1) return { score: 55, label: 'Moderate', color: 'var(--gold)' };
    if (similar.length >= 2 && similar[0].score > 0.6) return { score: 82, label: 'High', color: 'var(--success)' };
    if (similar.length >= 3) return { score: 72, label: 'Good', color: 'var(--success)' };
    return { score: 62, label: 'Moderate', color: 'var(--gold)' };
  }

  return {
    estimate,
    CATEGORIES,
    FEATURE_COSTS,
    SPEC_MULTIPLIERS,
    AZ_BASE_SQFT,
    PHASES: {
      lotTypes: ['subdivision', 'acreage', 'infill', 'sloped', 'desert'],
    },
  };
})();
