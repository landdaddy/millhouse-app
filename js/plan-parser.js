/* ============================================================
   MILLHOUSE BUILT — Plan Analysis Engine
   Reads PDF floor plans and extracts structured data:
   sqft, rooms, stories, features, lot signals.
   ============================================================ */

const PlanParser = (() => {

  // ── Core extraction from raw plan text ──────────────────────────────────────
  function parseText(rawText) {
    const text  = rawText.toUpperCase();
    const lines = rawText.split('\n').map(l => l.trim()).filter(Boolean);

    return {
      sqft:     extractSqft(text, lines),
      stories:  extractStories(text),
      rooms:    extractRooms(text, lines),
      features: extractFeatures(text),
      lotHints: extractLotHints(text),
      rawLines: lines.slice(0, 120),          // keep first 120 lines for display
      source:   'pdf',
    };
  }

  // ── Square footage ───────────────────────────────────────────────────────────
  function extractSqft(text, lines) {
    const results = {};

    // Patterns like "LIVING AREA: 2,456 SQ FT" / "TOTAL: 3,200 SF" / "2456 SF"
    const patterns = [
      { re: /(?:TOTAL\s+(?:LIVING|HEATED|FLOOR|HOUSE|HOME|AREA)|TOTAL\s*:?\s*)[\s:]*([0-9,]+)\s*(?:SQ\.?\s*FT|SF)/gi, label: 'total' },
      { re: /(?:LIVING|HEATED|CONDITIONED)\s+(?:AREA|SPACE|SQ\.?\s*FT)[\s:]*([0-9,]+)/gi, label: 'living' },
      { re: /(?:1ST|FIRST)\s+FLOOR[\s:]*([0-9,]+)\s*(?:SQ\.?\s*FT|SF)?/gi, label: 'floor1' },
      { re: /(?:2ND|SECOND)\s+FLOOR[\s:]*([0-9,]+)\s*(?:SQ\.?\s*FT|SF)?/gi, label: 'floor2' },
      { re: /GARAGE[\s:]*([0-9,]+)\s*(?:SQ\.?\s*FT|SF)/gi, label: 'garage' },
      { re: /(?:COVERED\s+)?PATIO[\s:]*([0-9,]+)\s*(?:SQ\.?\s*FT|SF)/gi, label: 'patio' },
      { re: /CASITA[\s:]*([0-9,]+)\s*(?:SQ\.?\s*FT|SF)/gi, label: 'casita' },
      { re: /(?:UNDER\s+ROOF|TOTAL\s+UNDER\s+ROOF)[\s:]*([0-9,]+)\s*(?:SQ\.?\s*FT|SF)?/gi, label: 'underRoof' },
    ];

    patterns.forEach(({ re, label }) => {
      let m;
      while ((m = re.exec(text)) !== null) {
        const val = parseInt(m[1].replace(/,/g, ''));
        if (val > 100 && val < 30000) {
          results[label] = val;
          break;
        }
      }
    });

    // Fallback: find the largest standalone number with SF/SQ FT near it
    if (!results.total && !results.living && !results.underRoof) {
      const fbRe = /([0-9,]{3,6})\s*(?:SQ\.?\s*FT|SF)/gi;
      const found = [];
      let m;
      while ((m = fbRe.exec(text)) !== null) {
        const val = parseInt(m[1].replace(/,/g, ''));
        if (val > 800 && val < 15000) found.push(val);
      }
      if (found.length) results.largest = Math.max(...found);
    }

    // Best total sqft estimate
    results.best = results.total || results.living || results.underRoof
      || results.largest
      || ((results.floor1 || 0) + (results.floor2 || 0))
      || 0;

    return results;
  }

  // ── Stories ──────────────────────────────────────────────────────────────────
  function extractStories(text) {
    if (/2ND\s+FLOOR|SECOND\s+FLOOR|UPPER\s+FLOOR|UPPER\s+LEVEL|LOFT\s+PLAN/.test(text)) return 2;
    if (/1ST\s+FLOOR\s+PLAN|SINGLE\s+STORY|ONE\s+STORY|SINGLE-STORY/.test(text)) return 1;
    return 1; // default
  }

  // ── Room detection ───────────────────────────────────────────────────────────
  function extractRooms(text, lines) {
    const rooms = {
      bedrooms:  0,
      bathrooms: 0,
      halfBaths: 0,
      garage:    false,
      garageSize: 0, // car count
      office:    false,
      loft:      false,
      bonus:     false,
      masterSuite: false,
      butlersPantry: false,
      mediaRoom:  false,
      mudroom:    false,
      laundry:    false,
      pantry:     false,
    };

    // Bedrooms: count distinct labels
    const bedRe  = /\b(?:BEDROOM|BED\s*ROOM|BR|BED)\s*(?:#?\s*)?(\d)/g;
    const bedNums = new Set();
    let m;
    while ((m = bedRe.exec(text)) !== null) bedNums.add(m[1]);
    if (bedNums.size > 0) rooms.bedrooms = bedNums.size;
    // Also count "4 BEDROOM" style
    const bedCountRe = /(\d)\s*(?:-?\s*)?(?:BEDROOM|BED\s*ROOM|BR)\b/g;
    while ((m = bedCountRe.exec(text)) !== null) {
      const n = parseInt(m[1]);
      if (n > rooms.bedrooms && n <= 10) rooms.bedrooms = n;
    }

    // Bathrooms
    const bathRe = /(\d(?:\.\d)?)\s*(?:BATH|BATHROOM|BA)\b/g;
    while ((m = bathRe.exec(text)) !== null) {
      const n = parseFloat(m[1]);
      if (n > rooms.bathrooms && n <= 10) rooms.bathrooms = n;
    }
    if (/HALF\s*BATH|POWDER\s*ROOM|\bPWD\b|\bPOWDER\b/.test(text)) rooms.halfBaths = 1;

    // Garage
    const garRe = /(\d)\s*(?:-?\s*)?(?:CAR\s+)?GARAGE/g;
    while ((m = garRe.exec(text)) !== null) {
      const n = parseInt(m[1]);
      if (n <= 5) { rooms.garage = true; rooms.garageSize = Math.max(rooms.garageSize, n); }
    }
    if (/\bGARAGE\b/.test(text)) rooms.garage = true;

    // Other rooms
    rooms.office       = /\bOFFICE\b|\bSTUDY\b|\bDEN\b/.test(text);
    rooms.loft         = /\bLOFT\b/.test(text);
    rooms.bonus        = /\bBONUS\b|\bFLEX\b|\bGAME\s+ROOM\b|\bTHEATER\b/.test(text);
    rooms.masterSuite  = /\bMASTER\b|\bMBR\b|\bPRIMARY\s+SUITE\b/.test(text);
    rooms.butlersPantry= /\bBUTLER\b|\bBUTLERS\b/.test(text);
    rooms.mediaRoom    = /\bMEDIA\b|\bTHEATER\b|\bHOME\s+THEATER\b/.test(text);
    rooms.mudroom      = /\bMUD\s*ROOM\b|\bDROP\s*ZONE\b/.test(text);
    rooms.laundry      = /\bLAUNDRY\b|\bUTILITY\b/.test(text);
    rooms.pantry       = /\bPANTRY\b|\bBUTLER/.test(text);

    return rooms;
  }

  // ── Feature detection ────────────────────────────────────────────────────────
  function extractFeatures(text) {
    const featureMap = {
      pool:             /\bPOOL\b|\bSPAT\b|\bSWIMMING\b/,
      casita:           /\bCASITA\b|\bGUEST\s+HOUSE\b|\bADU\b/,
      covered_patio:    /\bCOVERED\s+PATIO\b|\bCOVERED\s+LANAI\b|\bPATIO\b|\bLANAI\b/,
      detached_garage:  /\bDETACHED\s+GARAGE\b/,
      outdoor_kitchen:  /\bOUTDOOR\s+KITCHEN\b|\bOUTDOOR\s+BBQ\b|\bBBQ\s+AREA\b/,
      rv_garage:        /\bRV\s+GARAGE\b|\bRV\s+BAY\b|\bRV\b/,
      sport_court:      /\bSPORT\s+COURT\b|\bBASKETBALL\b|\bTENNIS\b/,
      solar:            /\bSOLAR\b/,
      elevator:         /\bELEVATOR\b|\bLIFT\b/,
      theater:          /\bHOME\s+THEATER\b|\bMEDIA\s+ROOM\b/,
      home_automation:  /\bSMART\s+HOME\b|\bAUTOMATION\b/,
      wine_cellar:      /\bWINE\s+CELLAR\b|\bWINE\s+ROOM\b/,
    };

    const found = [];
    Object.entries(featureMap).forEach(([key, re]) => {
      if (re.test(text)) found.push(key);
    });
    return found;
  }

  // ── Lot hints ────────────────────────────────────────────────────────────────
  function extractLotHints(text) {
    if (/\bACREAGE\b|\bACRES\b|\bRURAL\b/.test(text)) return 'acreage';
    if (/\bINFILL\b|\bLOT\s+LINE\b/.test(text)) return 'infill';
    if (/\bSLOPE\b|\bGRADE\b|\bRETAIN/.test(text)) return 'sloped';
    return 'subdivision';
  }

  // ── Extract all text from PDF using PDF.js ───────────────────────────────────
  async function extractFromFile(file) {
    if (typeof pdfjsLib === 'undefined') {
      throw new Error('PDF.js not loaded. Check your internet connection.');
    }

    const buffer = await file.arrayBuffer();
    const pdf    = await pdfjsLib.getDocument({ data: buffer }).promise;
    const pageCount = pdf.numPages;
    let fullText = '';

    // Read up to 20 pages (plans can be large)
    const maxPages = Math.min(pageCount, 20);
    for (let i = 1; i <= maxPages; i++) {
      const page    = await pdf.getPage(i);
      const content = await page.getTextContent();
      const pageText = content.items.map(item => item.str).join(' ');
      fullText += `\n--- PAGE ${i} ---\n` + pageText;
    }

    const parsed = parseText(fullText);
    parsed.pageCount = pageCount;
    parsed.fileName  = file.name;
    parsed.fileSize  = file.size;

    return parsed;
  }

  // ── Build a human-readable summary of what was found ────────────────────────
  function summarize(parsed) {
    const s = parsed.sqft;
    const r = parsed.rooms;
    const parts = [];

    if (s.best) parts.push(`${s.best.toLocaleString()} sqft`);
    if (parsed.stories === 2) parts.push('2 stories');
    if (r.bedrooms)  parts.push(`${r.bedrooms} bed`);
    if (r.bathrooms) parts.push(`${r.bathrooms} bath`);
    if (r.garageSize) parts.push(`${r.garageSize}-car garage`);
    else if (r.garage) parts.push('garage');
    if (r.loft)       parts.push('loft');
    if (r.office)     parts.push('office/study');
    if (r.butlersPantry) parts.push("butler's pantry");
    if (r.bonus)      parts.push('bonus room');

    const featureLabels = {
      pool: 'pool', casita: 'casita', covered_patio: 'covered patio',
      detached_garage: 'detached garage', outdoor_kitchen: 'outdoor kitchen',
      rv_garage: 'RV garage', theater: 'home theater',
    };
    parsed.features.forEach(f => {
      if (featureLabels[f]) parts.push(featureLabels[f]);
    });

    return parts.join(' · ') || 'No dimensions detected';
  }

  // ── Convert parsed plan into estimator params ────────────────────────────────
  function toEstimateParams(parsed, overrides = {}) {
    return {
      sqft:      overrides.sqft      || parsed.sqft.best || 2500,
      stories:   overrides.stories   || parsed.stories   || 1,
      features:  overrides.features  || parsed.features  || [],
      lotType:   overrides.lotType   || parsed.lotHints  || 'subdivision',
      specLevel: overrides.specLevel || 'premium',       // Hunter's default
    };
  }

  return { extractFromFile, parseText, summarize, toEstimateParams };
})();
