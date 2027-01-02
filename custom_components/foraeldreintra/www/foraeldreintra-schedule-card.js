const FORAELDREINTRA_SCHEDULE_CARD_VERSION = "2.1.0";

const DEFAULT_OVERLAP_FILTERS = ["PÆD", "PA+D", "RESS", "RESSOURCE", "STØT", "STOT"];
const DAY_NAMES_SHORT = ["Man", "Tir", "Ons", "Tor", "Fre"];
const WEEKDAY_LOWER = ["man", "tir", "ons", "tor", "fre", "lør", "søn"];

const DEFAULT_PERIODS = [
  { num: 1, start: "08:15", end: "09:00" },
  { num: 2, start: "09:00", end: "09:45" },
  { num: 3, start: "10:05", end: "10:50" },
  { num: 4, start: "10:50", end: "11:35" },
  { num: 5, start: "12:10", end: "12:55" },
  { num: 6, start: "13:00", end: "13:45" },
  { num: 7, start: "13:45", end: "14:30" },
];

// Monochrome SVG stroke icons optimized for TRMNL / e-ink displays
const ICONS = {
  book: `<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>`,
  math: `<rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/><line x1="8" y1="11" x2="10" y2="11"/><line x1="14" y1="11" x2="16" y2="11"/><line x1="8" y1="15" x2="10" y2="15"/><line x1="14" y1="15" x2="16" y2="15"/><line x1="8" y1="19" x2="16" y2="19"/>`,
  globe: `<circle cx="12" cy="12" r="9"/><line x1="3" y1="12" x2="21" y2="12"/><path d="M12 3a14 14 0 0 1 0 18"/><path d="M12 3a14 14 0 0 0 0 18"/>`,
  history: `<path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><line x1="9" y1="21" x2="9" y2="10"/><line x1="15" y1="21" x2="15" y2="10"/>`,
  star: `<polygon points="12 2 15 9 22 9.5 16.5 14 18.2 21 12 17.3 5.8 21 7.5 14 2 9.5 9 9 12 2"/>`,
  leaf: `<path d="M11 20A7 7 0 0 1 4 13C4 7 11 3 20 3c0 9-4 17-9 17z"/><path d="M4 20l8-8"/>`,
  flask: `<path d="M9 3h6"/><path d="M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6A2 2 0 0 0 19 18l-5-9V3"/><line x1="7.5" y1="15" x2="16.5" y2="15"/>`,
  music: `<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>`,
  sport: `<circle cx="14" cy="4.5" r="2"/><path d="M7 21l3-6 4 2 2 4"/><path d="M10 15l2-5 4 2 3-2"/><path d="M6 12l4-2"/>`,
  swim: `<path d="M2 17c1.5 1.2 3 1.2 4.5 0s3-1.2 4.5 0 3 1.2 4.5 0 3-1.2 4.5 0"/><path d="M2 21c1.5 1.2 3 1.2 4.5 0s3-1.2 4.5 0 3 1.2 4.5 0 3-1.2 4.5 0"/><circle cx="15" cy="7" r="2"/><path d="M6 13l4-4 4 2 3-1"/>`,
  art: `<path d="M12 2a10 10 0 0 0 0 20 2.5 2.5 0 0 0 2.5-2.5c0-.6-.2-1.2-.6-1.6-.4-.4-.6-1-.6-1.6A2.3 2.3 0 0 1 15.6 14H18a4 4 0 0 0 4-4c0-4.4-4.5-8-10-8z"/><circle cx="8" cy="10" r="1.2"/><circle cx="12" cy="7.5" r="1.2"/><circle cx="16" cy="10" r="1.2"/>`,
  craft: `<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.7-3.7a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>`,
  cook: `<path d="M6 13.87A4 4 0 0 1 7.41 6a5.11 5.11 0 0 1 1.05-1.54 5 5 0 0 1 7.08 0A5.11 5.11 0 0 1 16.59 6 4 4 0 0 1 18 13.87V21H6z"/><line x1="6" y1="17" x2="18" y2="17"/>`,
  users: `<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>`,
  event: `<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="M12 14l1 2 2 .3-1.5 1.4.4 2.1-1.9-1-1.9 1 .4-2.1L9 16.3l2-.3z"/>`,
  bag: `<path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/>`,
  laptop: `<rect x="3" y="4" width="18" height="12" rx="2"/><line x1="2" y1="20" x2="22" y2="20"/>`,
  pencil: `<path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>`,
  compass: `<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>`,
  bike: `<circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><path d="M15 6a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm-3 11.5V14l-3-3 4-3 2 3h2"/>`,
  battery: `<rect x="2" y="7" width="16" height="10" rx="2"/><line x1="22" y1="11" x2="22" y2="13"/><rect x="5" y="10" width="7" height="4" fill="currentColor" stroke="none"/>`,
};

const DEFAULT_SUBJECTS = {
  DAN: { name: "Dansk", short: "Dansk", icon: "book", invert: false },
  MAT: { name: "Matematik", short: "Matematik", icon: "math", invert: false },
  ENG: { name: "Engelsk", short: "Engelsk", icon: "globe", invert: false },
  TYSK: { name: "Tysk", short: "Tysk", icon: "globe", invert: false },
  FRAN: { name: "Fransk", short: "Fransk", icon: "globe", invert: false },
  HIS: { name: "Historie", short: "Historie", icon: "history", invert: false },
  SAMF: { name: "Samfundsfag", short: "Samfundsfag", icon: "users", invert: false },
  KRIS: { name: "Kristendom", short: "Kristendom", icon: "star", invert: false },
  "N/T": { name: "Natur/Teknologi", short: "Natur/Tek", icon: "leaf", invert: true },
  BIO: { name: "Biologi", short: "Biologi", icon: "leaf", invert: true },
  GEO: { name: "Geografi", short: "Geografi", icon: "compass", invert: false },
  "F/K": { name: "Fysik/Kemi", short: "Fysik/Kemi", icon: "flask", invert: true, gear: "Fysik/Kemi" },
  MUS: { name: "Musik", short: "Musik", icon: "music", invert: true },
  VMUS: { name: "Musik (valgfag)", short: "Valg: Musik", icon: "music", invert: true },
  IDR: { name: "Idræt", short: "Idræt", icon: "sport", invert: true, gear: "Idrætstøj" },
  SVØM: { name: "Svømning", short: "Svømning", icon: "swim", invert: true, gear: "Svømmetøj" },
  BIL: { name: "Billedkunst", short: "Billedkunst", icon: "art", invert: true },
  MAS: { name: "Håndværk & Design", short: "H&D", icon: "craft", invert: true },
  "H/D": { name: "Håndværk & Design", short: "H&D", icon: "craft", invert: true },
  "VH/D": { name: "Håndværk & Design", short: "Valg: H&D", icon: "craft", invert: true },
  MADV: { name: "Madkundskab", short: "Madkundskab", icon: "cook", invert: true, gear: "Madkundskab" },
  MAD: { name: "Madkundskab", short: "Madkundskab", icon: "cook", invert: true, gear: "Madkundskab" },
  KLA: { name: "Klassens tid", short: "Klassens tid", icon: "users", invert: false },
};

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function pad2(n) {
  return n < 10 ? `0${n}` : `${n}`;
}

function toLocalDateStr(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function getIsoWeekNumber(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
}

function parseTimeToMinutes(hhmm) {
  if (!hhmm || typeof hhmm !== "string") return null;
  const parts = hhmm.split(":");
  if (parts.length < 2) return null;
  const h = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

function parseKeywordList(raw) {
  const items = Array.isArray(raw)
    ? raw
    : typeof raw === "string"
    ? raw.split(/[,;\r\n]+/)
    : [];
  return items
    .map((item) => String(item || "").trim().toUpperCase())
    .filter(Boolean);
}

function parseFilterKeywords(raw) {
  const items = Array.isArray(raw)
    ? raw
    : typeof raw === "string"
    ? raw.split(/[,;\r\n]+/)
    : [];

  const overlapFilters = [...DEFAULT_OVERLAP_FILTERS];
  const alwaysFilters = [];

  for (const item of items) {
    const trimmed = String(item || "").trim();
    if (!trimmed) continue;
    if (trimmed.startsWith("!") || trimmed.startsWith("-")) {
      const kw = trimmed.slice(1).trim().toUpperCase();
      if (kw && !alwaysFilters.includes(kw)) alwaysFilters.push(kw);
    } else {
      const kw = trimmed.toUpperCase();
      if (kw && !overlapFilters.includes(kw)) overlapFilters.push(kw);
    }
  }

  return { overlapFilters, alwaysFilters };
}

function matchesFilter(summary, filterList) {
  if (!summary) return false;
  const upper = String(summary).trim().toUpperCase();
  return filterList.some((f) => upper === f || upper.includes(f));
}

function formatUpdated(isoStr) {
  if (!isoStr) return "–";
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return "–";
  const dow = (d.getDay() + 6) % 7; // 0 = Mon
  return `${WEEKDAY_LOWER[dow]} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function svgIcon(key, size = 20) {
  if (!key || key === "none") return "";
  const path = ICONS[key] || ICONS.book;
  return `<span class="ico" style="width:${size}px;height:${size}px;"><svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${path}</svg></span>`;
}

function buildSubjectRegistry(config) {
  const registry = {};
  for (const [code, def] of Object.entries(DEFAULT_SUBJECTS)) {
    registry[code] = { ...def };
  }

  // Optional shorthand: highlight_subjects: ["IDR", "SVØM"]
  const highlightList = parseKeywordList(config.highlight_subjects);
  if (highlightList.length > 0) {
    const highlightSet = new Set(highlightList);
    for (const code of Object.keys(registry)) {
      registry[code].invert = highlightSet.has(code);
    }
    for (const code of highlightSet) {
      if (!registry[code]) {
        registry[code] = { name: code, short: code, icon: "book", invert: true };
      }
    }
  }

  // Detailed per-subject overrides: subjects: { IDR: { name, short, icon, invert, gear }, ... }
  if (config.subjects && typeof config.subjects === "object" && !Array.isArray(config.subjects)) {
    for (const [rawCode, override] of Object.entries(config.subjects)) {
      const code = String(rawCode || "").trim().toUpperCase();
      if (!code || !override || typeof override !== "object") continue;
      const base = registry[code] || { name: rawCode, short: rawCode, icon: "book", invert: false };
      const next = { ...base };

      if (override.name !== undefined && override.name !== null) {
        next.name = String(override.name);
        if (override.short === undefined) next.short = next.name;
      }
      if (override.short !== undefined && override.short !== null) {
        next.short = String(override.short);
      }
      if (override.icon !== undefined) {
        next.icon = override.icon === false || override.icon === null ? "none" : String(override.icon);
      }
      const invertVal =
        override.invert !== undefined
          ? override.invert
          : override.highlight !== undefined
          ? override.highlight
          : override.practical;
      if (invertVal !== undefined) {
        next.invert = Boolean(invertVal);
      }
      if (override.gear !== undefined) {
        next.gear = override.gear === false || override.gear === null || override.gear === "" ? null : String(override.gear);
      }

      registry[code] = next;
    }
  }

  // Per-card pack-list overrides: pack_list: { "F/K": false, "SVØM": "Svømmetøj + håndklæde" }
  if (config.pack_list && typeof config.pack_list === "object" && !Array.isArray(config.pack_list)) {
    for (const [rawCode, gearVal] of Object.entries(config.pack_list)) {
      const code = String(rawCode || "").trim().toUpperCase();
      if (!code) continue;
      if (!registry[code]) {
        registry[code] = { name: rawCode, short: rawCode, icon: "bag", invert: false };
      }
      if (gearVal === false || gearVal === null || gearVal === "") {
        registry[code].gear = null;
      } else if (typeof gearVal === "object") {
        registry[code].gear = gearVal.label ? String(gearVal.label) : null;
        if (gearVal.icon) registry[code].gear_icon = String(gearVal.icon);
      } else {
        registry[code].gear = String(gearVal);
      }
    }
  }

  return registry;
}

function getSubjectInfo(ev, registry) {
  if (ev.source && ev.source !== "lessons") {
    return {
      name: ev.summary,
      short: ev.summary,
      icon: "event",
      invert: false,
      isActivity: true,
      gear: null,
    };
  }
  const key = String(ev.summary || "").trim().toUpperCase();
  return (
    registry[key] || {
      name: ev.summary,
      short: ev.summary,
      icon: "book",
      invert: false,
      isActivity: false,
      gear: null,
    }
  );
}

function isSpecialRoom(loc, classOrGroup) {
  if (!loc) return false;
  return String(loc).trim().toLowerCase() !== String(classOrGroup || "").trim().toLowerCase();
}

function computeWeekWindow(now = new Date()) {
  const todayDateStr = toLocalDateStr(now);
  const todayDow = now.getDay() === 0 ? 7 : now.getDay(); // 1=Mon..7=Sun
  const isWeekend = todayDow >= 6;
  const daysToMon = isWeekend ? 8 - todayDow : 1 - todayDow;

  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysToMon, 12, 0, 0);
  const targetWeek = pad2(getIsoWeekNumber(monday));

  const weekDays = [];
  for (let d = 0; d < 5; d++) {
    const cur = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + d, 12, 0, 0);
    weekDays.push({
      name: DAY_NAMES_SHORT[d],
      day: cur.getDate(),
      month: cur.getMonth() + 1,
      dateStr: toLocalDateStr(cur),
    });
  }

  return { todayDateStr, isWeekend, targetWeek, weekDays };
}

function filterAndDeduplicateEvents(rawEvents, { filter_keywords, exclude_sources }) {
  const { overlapFilters, alwaysFilters } = parseFilterKeywords(filter_keywords);
  const allDayEvents = [];
  const candidateTimed = [];
  const primaryByDate = new Map();

  for (const ev of rawEvents) {
    if (!ev || typeof ev !== "object") continue;
    const source = String(ev.source || "").toLowerCase();
    if (exclude_sources.includes(source)) continue;
    if (matchesFilter(ev.summary, alwaysFilters)) continue;

    if (ev.all_day) {
      allDayEvents.push(ev);
      continue;
    }

    const startMin = parseTimeToMinutes(ev.start);
    const endMin = parseTimeToMinutes(ev.end);
    const isOverlapFiltered = matchesFilter(ev.summary, overlapFilters);
    const entry = { ev, startMin, endMin, isOverlapFiltered };
    candidateTimed.push(entry);

    if (!isOverlapFiltered) {
      const dateKey = ev.date || "";
      if (!primaryByDate.has(dateKey)) primaryByDate.set(dateKey, []);
      primaryByDate.get(dateKey).push(entry);
    }
  }

  const timedEvents = [];
  for (const item of candidateTimed) {
    if (item.isOverlapFiltered) {
      const primaries = primaryByDate.get(item.ev.date || "") || [];
      const overlapsPrimary = primaries.some(
        (p) =>
          item.startMin !== null &&
          item.endMin !== null &&
          p.startMin !== null &&
          p.endMin !== null &&
          item.startMin < p.endMin &&
          p.startMin < item.endMin
      );
      if (overlapsPrimary) continue;
    }
    timedEvents.push(item.ev);
  }

  return { allDayEvents, timedEvents };
}

function mergeDayLessons(dayEvents, allowMerge = true) {
  const sorted = [...dayEvents]
    .map((ev) => ({
      ...ev,
      startMin: parseTimeToMinutes(ev.start),
      endMin: parseTimeToMinutes(ev.end),
      count: 1,
    }))
    .filter((ev) => ev.startMin !== null && ev.endMin !== null)
    .sort((a, b) => a.startMin - b.startMin || String(a.summary || "").localeCompare(String(b.summary || "")));

  if (!allowMerge) return sorted;

  const merged = [];
  for (const ev of sorted) {
    const prev = merged.find(
      (m) =>
        m.summary === ev.summary &&
        (m.location || "") === (ev.location || "") &&
        (m.source || "") === (ev.source || "") &&
        (m.substitution || "") === (ev.substitution || "") &&
        ev.startMin >= m.endMin &&
        ev.startMin - m.endMin <= 5
    );
    if (prev) {
      prev.end = ev.end;
      prev.endMin = ev.endMin;
      prev.count += 1;
    } else {
      merged.push({ ...ev });
    }
  }
  return merged.sort((a, b) => a.startMin - b.startMin || String(a.summary || "").localeCompare(String(b.summary || "")));
}

function groupOverlappingLessons(mergedLessons) {
  const groups = [];
  for (const item of mergedLessons) {
    const last = groups[groups.length - 1];
    if (last && item.startMin < last.endMin) {
      last.items.push(item);
      if (item.endMin > last.endMin) {
        last.endMin = item.endMin;
        last.end = item.end;
      }
    } else {
      groups.push({
        startMin: item.startMin,
        endMin: item.endMin,
        start: item.start,
        end: item.end,
        items: [item],
      });
    }
  }
  return groups;
}

function getDayFinishTime(dayEvents) {
  if (!dayEvents.length) return null;
  let maxEnd = -1;
  let endStr = "";
  for (const ev of dayEvents) {
    const em = parseTimeToMinutes(ev.end);
    if (em !== null && em > maxEnd) {
      maxEnd = em;
      endStr = ev.end;
    }
  }
  return endStr || null;
}

function collectWeekGear(weekDays, timedEvents, registry, extraPackItems) {
  const byGear = new Map();
  for (const wd of weekDays) {
    const dayEvs = timedEvents.filter((e) => e.date === wd.dateStr);
    const seenToday = new Set();
    for (const ev of dayEvs) {
      const info = getSubjectInfo(ev, registry);
      if (info.gear && !seenToday.has(info.gear)) {
        seenToday.add(info.gear);
        if (!byGear.has(info.gear)) {
          byGear.set(info.gear, {
            gear: info.gear,
            icon: info.gear_icon || info.icon || "bag",
            days: [],
          });
        }
        byGear.get(info.gear).days.push(wd.name);
      }
    }
  }

  const results = Array.from(byGear.values());

  if (Array.isArray(extraPackItems)) {
    for (const item of extraPackItems) {
      if (!item) continue;
      if (typeof item === "string") {
        results.push({ gear: item, icon: "bag", days: [] });
      } else if (typeof item === "object" && item.label) {
        const days = Array.isArray(item.days)
          ? item.days.map((d) => String(d))
          : typeof item.days === "string"
          ? item.days.split(/[,;\s]+/).filter(Boolean)
          : [];
        results.push({
          gear: String(item.label),
          icon: item.icon ? String(item.icon) : "bag",
          days,
        });
      }
    }
  }

  return results;
}

function buildPeriods(configPeriods, weekTimed) {
  const source =
    Array.isArray(configPeriods) && configPeriods.length > 0
      ? configPeriods
      : DEFAULT_PERIODS;

  const periods = source
    .map((p, idx) => {
      const start = String(p.start || "");
      const end = String(p.end || "");
      const sMin = parseTimeToMinutes(start);
      const eMin = parseTimeToMinutes(end);
      if (sMin === null || eMin === null) return null;
      return {
        num: p.num ?? idx + 1,
        start,
        end,
        sMin,
        eMin,
      };
    })
    .filter(Boolean);

  if (!Array.isArray(configPeriods) || configPeriods.length === 0) {
    const hasLate = weekTimed.some((e) => (parseTimeToMinutes(e.end) || 0) > 880);
    if (hasLate) {
      periods.push({ num: 8, start: "14:30", end: "15:15", sMin: 870, eMin: 915 });
    }
  }

  return periods;
}

// Classic layout overlap positioning
function layoutDayEvents(dayRawEvents, startMin, totalMin) {
  const clamped = dayRawEvents
    .map((ev, idx) => {
      const sTotal = parseTimeToMinutes(ev.start);
      const eTotal = parseTimeToMinutes(ev.end);
      if (sTotal === null || eTotal === null) return null;
      const rawDur = eTotal - sTotal;
      let sOffset = sTotal - startMin;
      let duration = rawDur;
      if (sOffset < 0) {
        duration += sOffset;
        sOffset = 0;
      }
      if (sOffset + duration > totalMin) {
        duration = totalMin - sOffset;
      }
      if (duration <= 0 || sOffset >= totalMin) return null;
      return {
        ev,
        idx,
        rawDur,
        sOffset,
        endOffset: sOffset + duration,
        duration,
      };
    })
    .filter(Boolean);

  return clamped.map((item) => {
    let hasOverlap = false;
    let putRight = false;
    for (const other of clamped) {
      if (other.idx === item.idx) continue;
      if (other.sOffset < item.endOffset && other.endOffset > item.sOffset) {
        hasOverlap = true;
        if (other.rawDur > item.rawDur) {
          putRight = true;
        } else if (other.rawDur === item.rawDur && other.idx < item.idx) {
          putRight = true;
        }
      }
    }

    const topPct = ((item.sOffset / totalMin) * 100).toFixed(2);
    const heightPct = ((item.duration / totalMin) * 100).toFixed(2);
    let left = "1%";
    let width = "98%";
    if (hasOverlap) {
      if (putRight) {
        left = "49%";
        width = "50%";
      } else {
        left = "1%";
        width = "46%";
      }
    }

    return { ev: item.ev, duration: item.duration, topPct, heightPct, left, width };
  });
}

function renderClassicFooter({ title, targetWeek, isWeekend, showUpdated, lastSuccess, batteryEntity, hass }) {
  const metaParts = [];
  if (targetWeek) {
    metaParts.push(`Uge ${targetWeek}${isWeekend ? " • Næste uge" : ""}`);
  }
  if (showUpdated && lastSuccess) {
    metaParts.push(`Opdateret ${formatUpdated(lastSuccess)}`);
  }
  if (batteryEntity) {
    const batState = hass?.states?.[batteryEntity]?.state;
    const batNum = Number(batState);
    if (Number.isFinite(batNum)) {
      metaParts.push(`Batteri ${Math.round(batNum)} %`);
    }
  }

  if (!title && metaParts.length === 0) return "";

  return `
        <div class="title-bar">
          <span class="title-bar-name">${escapeHtml(title)}</span>
          <span class="title-bar-meta">${escapeHtml(metaParts.join(" · "))}</span>
        </div>`;
}

const CARD_STYLES = `
        *, *::before, *::after {
          box-sizing: border-box;
        }
        :host {
          display: block;
          width: 100%;
          background: #ffffff;
          color: #000000;
          box-sizing: border-box;
          font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          -webkit-font-smoothing: antialiased;
        }
        .ico {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .hatch-light {
          background-image: repeating-linear-gradient(
            -45deg,
            #ffffff,
            #ffffff 7px,
            #e2e2e2 7px,
            #e2e2e2 9px
          );
        }
        .dot-bg {
          background-color: #f6f6f4;
          background-image: radial-gradient(#c6c6c6 1.2px, transparent 1.2px);
          background-size: 14px 14px;
        }

        /* ==================== BENTO LAYOUT (DEFAULT) ==================== */
        .bento-root {
          display: flex;
          flex-direction: column;
          width: 100%;
          height: 100%;
          padding: 16px 20px;
          gap: 12px;
          color: #000000;
        }
        .bento-top {
          display: grid;
          grid-template-columns: 1.05fr 1.25fr 1.2fr;
          gap: 12px;
        }
        .bento-top.no-pack {
          grid-template-columns: 1fr 1.4fr;
        }
        .bento-tile {
          background: #ffffff;
          border: 2.5px solid #000000;
          border-radius: 14px;
          padding: 12px 16px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          min-width: 0;
        }
        .bento-kicker {
          font-size: calc(16px * var(--fi-scale, 1));
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.1em;
          color: #444444;
          margin-bottom: 6px;
        }
        .bento-id-row {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 10px;
        }
        .bento-id-name {
          font-size: calc(52px * var(--fi-scale, 1));
          font-weight: 900;
          line-height: 1;
          letter-spacing: -0.03em;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .bento-id-class {
          font-size: calc(26px * var(--fi-scale, 1));
          font-weight: 900;
          background: #000000;
          color: #ffffff;
          padding: 4px 14px;
          border-radius: 8px;
          flex-shrink: 0;
        }
        .bento-id-meta {
          margin-top: 8px;
          font-size: calc(19px * var(--fi-scale, 1));
          font-weight: 700;
          color: #333333;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
        }
        .bento-endtimes {
          display: grid;
          grid-template-columns: repeat(5, 1fr);
          gap: 8px;
          margin-top: 4px;
        }
        .bento-end-pill {
          border: 2px solid #000000;
          border-radius: 10px;
          padding: 8px 4px;
          text-align: center;
          background: #ffffff;
        }
        .bento-end-pill.is-today {
          background: #000000;
          color: #ffffff;
        }
        .bento-end-day {
          font-size: calc(16px * var(--fi-scale, 1));
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.04em;
          opacity: 0.78;
        }
        .bento-end-val {
          font-size: calc(25px * var(--fi-scale, 1));
          font-weight: 900;
          font-variant-numeric: tabular-nums;
          margin-top: 2px;
        }
        .bento-pack-list {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          align-content: center;
          flex: 1;
        }
        .bento-pack-chip {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          border: 2px solid #000000;
          border-radius: 9999px;
          padding: 6px 14px;
          font-size: calc(21px * var(--fi-scale, 1));
          font-weight: 800;
          background: #f4f4f4;
          color: #000000;
        }
        .bento-grid-wrap {
          flex: 1;
          min-height: 0;
          background: #ffffff;
          border: 2.5px solid #000000;
          border-radius: 14px;
          overflow: hidden;
          display: flex;
          flex-direction: column;
        }
        .bento-grid-head {
          display: grid;
          grid-template-columns: 128px repeat(5, 1fr);
          border-bottom: 2.5px solid #000000;
          background: #f4f4f4;
        }
        .bento-gh-cell {
          padding: 11px 14px;
          border-right: 1.5px solid #cccccc;
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          font-size: calc(28px * var(--fi-scale, 1));
          font-weight: 900;
        }
        .bento-gh-cell:last-child { border-right: none; }
        .bento-gh-cell.is-today {
          background: #000000;
          color: #ffffff;
        }
        .bento-gh-corner {
          justify-content: center;
          align-items: center;
          font-size: calc(18px * var(--fi-scale, 1));
          color: #555555;
        }
        .bento-grid-body {
          flex: 1;
          min-height: 0;
          display: grid;
          grid-template-columns: 128px repeat(5, 1fr);
        }
        .bento-period-col {
          display: grid;
          border-right: 2px solid #000000;
          background: #fafafa;
        }
        .bento-period-label {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          border-bottom: 1.5px solid #dddddd;
          padding: 4px;
        }
        .bento-period-label:last-child { border-bottom: none; }
        .bento-p-num {
          font-size: calc(16px * var(--fi-scale, 1));
          font-weight: 800;
          color: #555555;
          text-transform: uppercase;
        }
        .bento-p-time {
          font-size: calc(24px * var(--fi-scale, 1));
          font-weight: 900;
          font-variant-numeric: tabular-nums;
        }
        .bento-day-col-wrap {
          display: flex;
          flex-direction: column;
          border-right: 1.5px solid #cccccc;
          min-height: 0;
          min-width: 0;
        }
        .bento-day-col-wrap:last-child { border-right: none; }
        .bento-allday-strip {
          padding: 6px 10px;
          border-bottom: 1.5px solid #000000;
          font-size: calc(18px * var(--fi-scale, 1));
          font-weight: 800;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .bento-day-col {
          flex: 1;
          min-height: 0;
          display: grid;
          padding: 7px;
          gap: 7px;
          position: relative;
        }
        .bento-slot-card {
          border: 2px solid #000000;
          border-radius: 10px;
          padding: 10px 13px;
          background: #ffffff;
          color: #000000;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          overflow: hidden;
          min-width: 0;
        }
        .bento-slot-card.is-inverted {
          background: #000000;
          color: #ffffff;
        }
        .bento-slot-card.is-activity {
          background: #ffffff;
          border: 3px dashed #000000;
          color: #000000;
        }
        .bento-slot-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 6px;
        }
        .bento-slot-time {
          font-size: calc(19px * var(--fi-scale, 1));
          font-weight: 700;
          font-variant-numeric: tabular-nums;
          opacity: 0.88;
          white-space: nowrap;
        }
        .bento-slot-room {
          font-size: calc(17px * var(--fi-scale, 1));
          font-weight: 800;
          padding: 2px 8px;
          border-radius: 6px;
          border: 1.5px solid currentColor;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 45%;
        }
        .bento-slot-main {
          display: flex;
          align-items: center;
          gap: 10px;
          font-size: calc(26px * var(--fi-scale, 1));
          font-weight: 900;
          line-height: 1.1;
          letter-spacing: -0.02em;
          min-width: 0;
        }
        .bento-slot-main span:last-child {
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .bento-slot-sub {
          font-size: calc(17px * var(--fi-scale, 1));
          font-weight: 800;
          padding: 3px 8px;
          border-radius: 5px;
          background: #e5e5e5;
          color: #000000;
          margin-top: 4px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .bento-slot-card.is-inverted .bento-slot-sub {
          background: #ffffff;
          color: #000000;
        }
        .bento-split-wrap {
          display: flex;
          flex-direction: column;
          gap: 6px;
          border: 2.5px solid #000000;
          border-radius: 10px;
          padding: 8px 10px;
          background: #f2f2f2;
          justify-content: center;
          overflow: hidden;
        }
        .bento-split-head {
          font-size: calc(15px * var(--fi-scale, 1));
          font-weight: 900;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          color: #333333;
        }
        .bento-split-chip {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 6px;
          background: #000000;
          color: #ffffff;
          padding: 6px 10px;
          border-radius: 7px;
          font-size: calc(21px * var(--fi-scale, 1));
          font-weight: 800;
        }
        .bento-split-chip-left {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          min-width: 0;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .bento-split-chip-loc {
          font-size: calc(17px * var(--fi-scale, 1));
          opacity: 0.9;
          flex-shrink: 0;
        }
        .bento-holiday-col {
          grid-row: 1 / -1;
          border: 2px solid #000000;
          border-radius: 10px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 18px;
          text-align: center;
          gap: 12px;
        }
        .bento-holiday-kicker {
          font-size: calc(17px * var(--fi-scale, 1));
          font-weight: 900;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          background: #000000;
          color: #ffffff;
          padding: 5px 14px;
          border-radius: 9999px;
        }
        .bento-holiday-box {
          background: #ffffff;
          border: 2px solid #000000;
          border-radius: 8px;
          padding: 12px 16px;
          font-size: calc(26px * var(--fi-scale, 1));
          font-weight: 900;
          line-height: 1.25;
        }

        /* ==================== CLASSIC LAYOUT ==================== */
        .root {
          display: flex;
          flex-direction: column;
          width: 100%;
          height: 100%;
          background: #ffffff;
          padding: 12px 16px 10px 16px;
          box-sizing: border-box;
          gap: 8px;
        }
        .calendar-container {
          display: flex;
          flex-direction: column;
          width: 100%;
          flex: 1;
          min-height: 0;
          background: #ffffff;
          border: 2px solid #cccccc;
          border-radius: 8px;
          overflow: hidden;
        }
        .calendar-header {
          display: grid;
          grid-template-columns: 60px repeat(5, 1fr);
          background: #f5f5f5;
          border-bottom: 2px solid #cccccc;
          align-items: center;
          padding: 8px 0;
        }
        .header-cell {
          display: flex;
          justify-content: center;
          align-items: center;
          font-weight: 700;
          font-size: 20px;
          letter-spacing: -0.01em;
          color: #000000;
        }
        .today-pill {
          background: #000000;
          color: #ffffff;
          border-radius: 9999px;
          padding: 4px 16px;
          font-weight: 700;
        }
        .allday-row {
          display: grid;
          grid-template-columns: 60px repeat(5, 1fr);
          border-bottom: 2px solid #cccccc;
          min-height: 40px;
          background: #ffffff;
        }
        .allday-label {
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 13px;
          font-weight: 700;
          color: #555555;
          border-right: 2px solid #cccccc;
          padding: 4px;
          text-align: center;
          line-height: 1.1;
        }
        .allday-cell {
          border-right: 1px solid #dddddd;
          padding: 4px 6px;
          display: flex;
          flex-direction: column;
          gap: 4px;
        }
        .allday-cell:last-child { border-right: none; }
        .allday-item {
          background: #e5e5e5;
          border: 1px solid #999999;
          border-left: 4px solid #000000;
          border-radius: 4px;
          padding: 3px 6px;
          font-size: 15px;
          font-weight: 700;
          color: #000000;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .timetable-body {
          display: grid;
          grid-template-columns: 60px repeat(5, 1fr);
          flex: 1;
          position: relative;
          min-height: 0;
        }
        .time-axis {
          display: grid;
          border-right: 2px solid #cccccc;
          background: #ffffff;
          height: 100%;
        }
        .hour-slot {
          display: flex;
          align-items: flex-start;
          justify-content: center;
          padding-top: 6px;
          font-size: 18px;
          font-weight: 700;
          color: #333333;
          border-bottom: 1px solid #e0e0e0;
          font-variant-numeric: tabular-nums;
        }
        .hour-slot:last-child { border-bottom: none; }
        .day-track {
          position: relative;
          border-right: 1px solid #dddddd;
          height: 100%;
          background: #ffffff;
        }
        .day-track:last-child { border-right: none; }
        .hour-line {
          position: absolute;
          left: 0;
          right: 0;
          border-bottom: 1px solid #e0e0e0;
          pointer-events: none;
        }
        .event-card {
          position: absolute;
          background: #e2e2e2;
          border: 1px solid #9e9e9e;
          border-left: 4px solid #333333;
          border-radius: 5px;
          padding: 5px 8px;
          box-sizing: border-box;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          justify-content: flex-start;
          z-index: 2;
        }
        .event-card--activity {
          background: #ffffff;
          border: 2px solid #000000;
          border-left: 6px solid #000000;
        }
        .event-time {
          font-size: 14px;
          font-weight: 600;
          line-height: 1.15;
          color: #111111;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          font-variant-numeric: tabular-nums;
          letter-spacing: -0.02em;
        }
        .event-loc { font-weight: 500; color: #444444; }
        .event-title {
          font-size: 19px;
          font-weight: 800;
          line-height: 1.2;
          color: #000000;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          margin-top: 2px;
          letter-spacing: -0.01em;
        }
        .event-desc {
          font-size: 14px;
          line-height: 1.15;
          color: #222222;
          overflow: hidden;
          text-overflow: ellipsis;
          margin-top: 2px;
        }
        .title-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 2px 4px;
          font-size: 20px;
          color: #000000;
        }
        .title-bar-name { font-weight: 800; }
        .title-bar-meta { font-weight: 600; color: #222222; }

        @media (max-width: 1100px) {
          .bento-root { padding: 10px 12px; gap: 8px; }
          .bento-top { gap: 8px; }
          .bento-tile { padding: 10px 12px; border-radius: 10px; }
          .bento-kicker { font-size: 10px; }
          .bento-id-name { font-size: 24px; }
          .bento-id-class { font-size: 14px; padding: 2px 8px; }
          .bento-id-meta { font-size: 12px; }
          .bento-id-meta .ico, .bento-id-meta .ico svg { width: 14px !important; height: 14px !important; }
          .bento-end-day { font-size: 10px; }
          .bento-end-val { font-size: 13px; }
          .bento-pack-chip { font-size: 12px; padding: 3px 8px; }
          .bento-pack-chip .ico, .bento-pack-chip .ico svg { width: 13px !important; height: 13px !important; }
          .bento-grid-head, .bento-grid-body { grid-template-columns: 68px repeat(5, 1fr); }
          .bento-gh-cell { font-size: 14px; padding: 6px 8px; }
          .bento-gh-corner { font-size: 11px; }
          .bento-p-num { font-size: 10px; }
          .bento-p-time { font-size: 12px; }
          .bento-day-col { padding: 4px; gap: 4px; }
          .bento-slot-card { padding: 5px 7px; border-radius: 7px; }
          .bento-slot-time { font-size: 10px; }
          .bento-slot-room { font-size: 10px; padding: 1px 4px; }
          .bento-slot-main { font-size: 14px; gap: 5px; }
          .bento-slot-main .ico, .bento-slot-main .ico svg { width: 15px !important; height: 15px !important; }
          .bento-slot-sub { font-size: 10px; }
          .bento-split-head { font-size: 10px; }
          .bento-split-chip { font-size: 11px; padding: 3px 6px; }
          .bento-split-chip .ico, .bento-split-chip .ico svg { width: 12px !important; height: 12px !important; }
          .bento-split-chip-loc { font-size: 10px; }
          .bento-holiday-kicker { font-size: 10px; }
          .bento-holiday-box { font-size: 13px; padding: 6px 8px; }
        }

        @media (max-width: 900px) {
          .calendar-header, .allday-row, .timetable-body {
            grid-template-columns: 42px repeat(5, 1fr);
          }
          .header-cell { font-size: 13px; }
          .today-pill { padding: 2px 8px; }
          .hour-slot { font-size: 12px; }
          .event-time { font-size: 10px; }
          .event-title { font-size: 12px; }
          .allday-item { font-size: 11px; }
          .title-bar { font-size: 14px; }
        }
`;

class ForaeldreIntraScheduleCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = null;
    this._hass = null;
  }

  setConfig(config) {
    if (!config || !config.entity) {
      throw new Error("Du skal angive entity (fx sensor.foraeldreintra_skema_minik)");
    }

    const layoutRaw = String(config.layout || "bento").trim().toLowerCase();
    const layout = layoutRaw === "classic" ? "classic" : "bento";

    this._config = {
      entity: config.entity,
      title: config.title || "",
      layout,
      filter_keywords: config.filter_keywords ?? "",
      exclude_sources: Array.isArray(config.exclude_sources)
        ? config.exclude_sources.map((s) => String(s).toLowerCase())
        : [],
      start_hour: Number.isFinite(Number(config.start_hour)) ? Number(config.start_hour) : 8,
      end_hour: Number.isFinite(Number(config.end_hour)) ? Number(config.end_hour) : 16,
      battery_entity: config.battery_entity || "",
      show_updated: config.show_updated !== false,
      show_location: config.show_location !== false,
      show_icons: config.show_icons !== false,
      show_pack_list: config.show_pack_list !== false,
      pack_list_title: config.pack_list_title || "Husk i tasken",
      pack_list_empty: config.pack_list_empty || "Standard skoletaske hele ugen",
      merge_consecutive: config.merge_consecutive !== false,
      full_height: config.full_height !== false,
      font_scale:
        Number.isFinite(Number(config.font_scale)) && Number(config.font_scale) > 0
          ? Math.min(2, Math.max(0.5, Number(config.font_scale)))
          : 1,
      subjects: config.subjects || null,
      highlight_subjects: config.highlight_subjects ?? null,
      pack_list: config.pack_list || null,
      extra_pack_items: Array.isArray(config.extra_pack_items) ? config.extra_pack_items : [],
      periods: Array.isArray(config.periods) ? config.periods : null,
    };

    this._subjectRegistry = buildSubjectRegistry(this._config);
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  getCardSize() {
    return 10;
  }

  _filterAndDeduplicate(rawEvents) {
    return filterAndDeduplicateEvents(rawEvents, this._config);
  }

  _renderBento({ barn, classOrGroup, attrs, todayDateStr, isWeekend, targetWeek, weekDays, allDayEvents, timedEvents }) {
    const weekDateSet = new Set(weekDays.map((d) => d.dateStr));
    const weekTimed = timedEvents.filter((e) => weekDateSet.has(e.date));
    const periods = buildPeriods(this._config.periods, weekTimed);

    function findRowStart(sMin) {
      let best = 1;
      let bestDiff = 9999;
      periods.forEach((p, idx) => {
        const diff = Math.abs(p.sMin - sMin);
        if (diff < bestDiff) {
          bestDiff = diff;
          best = idx + 1;
        }
      });
      return best;
    }

    function findRowEnd(eMin, startRow) {
      let best = startRow;
      periods.forEach((p, idx) => {
        if (idx + 1 >= startRow && eMin > p.sMin + 15) best = idx + 1;
      });
      return best + 1;
    }

    const displayName = this._config.title || barn || "Skema";
    const classBadge = classOrGroup
      ? `<div class="bento-id-class">${escapeHtml(classOrGroup)}</div>`
      : "";

    const scale = this._config.font_scale || 1;
    const iconSize = (base) => Math.max(10, Math.round(base * scale));

    const metaLeft =
      this._config.show_updated && attrs.last_success
        ? `Opd. ${escapeHtml(formatUpdated(attrs.last_success))}`
        : "";
    let metaRight = "";
    if (this._config.battery_entity) {
      const batState = this._hass?.states?.[this._config.battery_entity]?.state;
      const batNum = Number(batState);
      if (Number.isFinite(batNum)) {
        metaRight = `<span style="display:inline-flex;align-items:center;gap:6px;">${svgIcon("battery", iconSize(24))} ${Math.round(batNum)}%</span>`;
      }
    }

    // Top tile 2: Ugens sluttider
    const endPillsHtml = weekDays
      .map((wd) => {
        const isToday = wd.dateStr === todayDateStr;
        const finish = getDayFinishTime(timedEvents.filter((e) => e.date === wd.dateStr));
        return `
          <div class="bento-end-pill ${isToday ? "is-today" : ""}">
            <div class="bento-end-day">${wd.name}</div>
            <div class="bento-end-val">${finish || "Fri"}</div>
          </div>`;
      })
      .join("");

    // Top tile 3: Husk i tasken
    let packTileHtml = "";
    if (this._config.show_pack_list) {
      const gearList = collectWeekGear(
        weekDays,
        weekTimed,
        this._subjectRegistry,
        this._config.extra_pack_items
      );
      const packChips =
        gearList
          .map((g) => {
            const iconHtml = this._config.show_icons ? svgIcon(g.icon, iconSize(22)) : "";
            const daysSuffix = g.days.length > 0 ? ` (${escapeHtml(g.days.join(", "))})` : "";
            return `<div class="bento-pack-chip">${iconHtml}<span>${escapeHtml(g.gear)}${daysSuffix}</span></div>`;
          })
          .join("") ||
        `<div class="bento-pack-chip">${this._config.show_icons ? svgIcon("bag", iconSize(22)) : ""}<span>${escapeHtml(this._config.pack_list_empty)}</span></div>`;

      packTileHtml = `
        <div class="bento-tile">
          <div class="bento-kicker">${escapeHtml(this._config.pack_list_title)} · Uge ${targetWeek}</div>
          <div class="bento-pack-list">${packChips}</div>
        </div>`;
    }

    const gridHeadCells = weekDays
      .map((wd) => {
        const isToday = wd.dateStr === todayDateStr;
        return `<div class="bento-gh-cell ${isToday ? "is-today" : ""}"><span>${wd.name}</span><span>${wd.day}/${wd.month}</span></div>`;
      })
      .join("");

    const periodLabels = periods
      .map(
        (p) =>
          `<div class="bento-period-label"><span class="bento-p-num">${escapeHtml(p.num)}. time</span><span class="bento-p-time">${escapeHtml(p.start)}</span></div>`
      )
      .join("");

    const dayCols = weekDays
      .map((wd) => {
        const rawDay = timedEvents.filter((e) => e.date === wd.dateStr);
        const merged = mergeDayLessons(rawDay, this._config.merge_consecutive);
        const groups = groupOverlappingLessons(merged);
        const dayAllDay = allDayEvents.filter((ev) => {
          const s = ev.date || "";
          const e = ev.end_date || s;
          return s && wd.dateStr >= s && wd.dateStr <= e;
        });

        let allDayStrip = "";
        let cells = "";

        if (!groups.length && dayAllDay.length) {
          cells = `
            <div class="bento-holiday-col hatch-light">
              <span class="bento-holiday-kicker">HELDAG</span>
              <div class="bento-holiday-box">${escapeHtml(dayAllDay.map((e) => e.summary).join(" · "))}</div>
            </div>`;
        } else {
          if (dayAllDay.length) {
            allDayStrip = `<div class="bento-allday-strip hatch-light" title="${escapeHtml(dayAllDay.map((e) => e.summary).join(" · "))}">${escapeHtml(dayAllDay.map((e) => e.summary).join(" · "))}</div>`;
          }

          for (const grp of groups) {
            const rStart = findRowStart(grp.startMin);
            const rEnd = findRowEnd(grp.endMin, rStart);

            if (grp.items.length === 1) {
              const ev = grp.items[0];
              const info = getSubjectInfo(ev, this._subjectRegistry);
              const special = isSpecialRoom(ev.location, classOrGroup);
              const cls = [
                "bento-slot-card",
                info.invert && !info.isActivity ? "is-inverted" : "",
                info.isActivity ? "is-activity" : "",
              ]
                .filter(Boolean)
                .join(" ");

              const roomHtml =
                this._config.show_location && ev.location && (special || info.invert)
                  ? `<span class="bento-slot-room">${escapeHtml(ev.location)}</span>`
                  : "";
              const iconHtml = this._config.show_icons ? svgIcon(info.icon, iconSize(28)) : "";
              const subHtml = ev.substitution
                ? `<div class="bento-slot-sub">${escapeHtml(ev.substitution)}</div>`
                : info.isActivity && ev.description
                ? `<div class="bento-slot-sub">${escapeHtml(ev.description)}</div>`
                : "";

              cells += `
                <div class="${cls}" style="grid-row:${rStart} / ${rEnd};">
                  <div class="bento-slot-top">
                    <span class="bento-slot-time">${escapeHtml(ev.start)}–${escapeHtml(ev.end)}</span>
                    ${roomHtml}
                  </div>
                  <div class="bento-slot-main">${iconHtml}<span>${escapeHtml(info.name)}</span></div>
                  ${subHtml}
                </div>`;
            } else {
              const chips = grp.items
                .map((ev) => {
                  const info = getSubjectInfo(ev, this._subjectRegistry);
                  const iconHtml = this._config.show_icons ? svgIcon(info.icon, iconSize(20)) : "";
                  const locHtml =
                    this._config.show_location && ev.location
                      ? `<span class="bento-split-chip-loc">${escapeHtml(ev.location)}</span>`
                      : "";
                  return `
                    <div class="bento-split-chip">
                      <span class="bento-split-chip-left">${iconHtml}<span>${escapeHtml(info.short)}</span></span>
                      ${locHtml}
                    </div>`;
                })
                .join("");

              cells += `
                <div class="bento-split-wrap" style="grid-row:${rStart} / ${rEnd};">
                  <div class="bento-split-head">Valgfag · ${escapeHtml(grp.start)}–${escapeHtml(grp.end)}</div>
                  ${chips}
                </div>`;
            }
          }
        }

        return `
          <div class="bento-day-col-wrap">
            ${allDayStrip}
            <div class="bento-day-col" style="grid-template-rows:repeat(${periods.length}, 1fr);">${cells}</div>
          </div>`;
      })
      .join("");

    return `
      <div class="bento-root dot-bg">
        <div class="bento-top ${this._config.show_pack_list ? "" : "no-pack"}">
          <div class="bento-tile">
            <div class="bento-kicker">Skema · Uge ${targetWeek}${isWeekend ? " (Næste uge)" : ""}</div>
            <div class="bento-id-row">
              <div class="bento-id-name">${escapeHtml(displayName)}</div>
              ${classBadge}
            </div>
            <div class="bento-id-meta">
              <span>${metaLeft}</span>
              <span>${metaRight}</span>
            </div>
          </div>

          <div class="bento-tile">
            <div class="bento-kicker">Ugens sluttider</div>
            <div class="bento-endtimes">${endPillsHtml}</div>
          </div>

          ${packTileHtml}
        </div>

        <div class="bento-grid-wrap">
          <div class="bento-grid-head">
            <div class="bento-gh-cell bento-gh-corner">LEKTION</div>
            ${gridHeadCells}
          </div>
          <div class="bento-grid-body">
            <div class="bento-period-col" style="grid-template-rows:repeat(${periods.length}, 1fr);">${periodLabels}</div>
            ${dayCols}
          </div>
        </div>
      </div>
    `;
  }

  _renderClassic({ barn, classOrGroup, attrs, todayDateStr, isWeekend, targetWeek, weekDays, allDayEvents, timedEvents }) {
    const title =
      this._config.title ||
      (barn ? `${barn} Skema${classOrGroup ? ` · ${classOrGroup}` : ""}` : "Skema");

    const startHour = this._config.start_hour;
    const endHour = this._config.end_hour;
    const totalHours = Math.max(1, endHour - startHour);
    const startMin = startHour * 60;
    const totalMin = totalHours * 60;

    const headerCells = weekDays
      .map((wd) => {
        const cls = wd.dateStr === todayDateStr ? "today-pill" : "";
        return `<div class="header-cell"><span class="${cls}">${wd.name} ${wd.day}/${wd.month}</span></div>`;
      })
      .join("");

    const allDayCells = weekDays
      .map((wd) => {
        const matching = allDayEvents.filter((ev) => {
          const s = ev.date || "";
          const e = ev.end_date || s;
          return s && wd.dateStr >= s && wd.dateStr <= e;
        });
        const itemsHtml = matching
          .map(
            (ev) =>
              `<div class="allday-item" title="${escapeHtml(ev.summary)}">${escapeHtml(ev.summary)}</div>`
          )
          .join("");
        return `<div class="allday-cell">${itemsHtml}</div>`;
      })
      .join("");

    const hourSlots = [];
    const hourLines = [];
    for (let h = startHour; h < endHour; h++) {
      hourSlots.push(`<div class="hour-slot">${pad2(h)}</div>`);
      if (h > startHour) {
        const pct = (((h - startHour) / totalHours) * 100).toFixed(2);
        hourLines.push(`<div class="hour-line" style="top:${pct}%;"></div>`);
      }
    }

    const dayTracks = weekDays
      .map((wd) => {
        const dayEvents = layoutDayEvents(
          timedEvents.filter((ev) => ev.date === wd.dateStr),
          startMin,
          totalMin
        );

        const cardsHtml = dayEvents
          .map(({ ev, duration, topPct, heightPct, left, width }) => {
            const loc =
              this._config.show_location && ev.location
                ? ` <span class="event-loc">${escapeHtml(ev.location)}</span>`
                : "";
            const detailHtml = ev.substitution
              ? `<span class="event-desc">${escapeHtml(ev.substitution)}</span>`
              : duration > 120 && ev.description
              ? `<span class="event-desc">${escapeHtml(ev.description)}</span>`
              : "";
            const cardCls =
              ev.source && ev.source !== "lessons"
                ? "event-card event-card--activity"
                : "event-card";

            return `
              <div class="${cardCls}" style="top:${topPct}%;height:${heightPct}%;left:${left};width:${width};">
                <span class="event-time">${escapeHtml(ev.start)} - ${escapeHtml(ev.end)}${loc}</span>
                <span class="event-title">${escapeHtml(ev.summary)}</span>
                ${detailHtml}
              </div>`;
          })
          .join("");

        return `<div class="day-track">${hourLines.join("")}${cardsHtml}</div>`;
      })
      .join("");

    const footerHtml = renderClassicFooter({
      title,
      targetWeek,
      isWeekend,
      showUpdated: this._config.show_updated,
      lastSuccess: attrs.last_success,
      batteryEntity: this._config.battery_entity,
      hass: this._hass,
    });

    return {
      totalHours,
      html: `
        <div class="root">
          <div class="calendar-container">
            <div class="calendar-header">
              <div></div>
              ${headerCells}
            </div>
            <div class="allday-row">
              <div class="allday-label">Hele<br>dagen</div>
              ${allDayCells}
            </div>
            <div class="timetable-body">
              <div class="time-axis">
                ${hourSlots.join("")}
              </div>
              ${dayTracks}
            </div>
          </div>
          ${footerHtml}
        </div>`,
    };
  }

  _render() {
    if (!this._config || !this.shadowRoot) return;

    const stateObj = this._hass?.states?.[this._config.entity];
    const attrs = stateObj?.attributes || {};
    const rawEvents = Array.isArray(attrs.events) ? attrs.events : [];
    const barn = attrs.barn || "";
    const classOrGroup = attrs.class_or_group || "";

    const { todayDateStr, isWeekend, targetWeek, weekDays } = computeWeekWindow();
    const { allDayEvents, timedEvents } = this._filterAndDeduplicate(rawEvents);

    const hostHeightStyle = this._config.full_height
      ? "height:100vh;min-height:600px;"
      : "height:720px;";

    if (this._config.layout === "classic") {
      const { totalHours, html } = this._renderClassic({
        barn,
        classOrGroup,
        attrs,
        todayDateStr,
        isWeekend,
        targetWeek,
        weekDays,
        allDayEvents,
        timedEvents,
      });
      this.shadowRoot.innerHTML = `
        <style>
          ${CARD_STYLES}
          :host { ${hostHeightStyle} }
          .time-axis { grid-template-rows: repeat(${totalHours}, 1fr); }
        </style>
        ${html}
      `;
      return;
    }

    const bentoHtml = this._renderBento({
      barn,
      classOrGroup,
      attrs,
      todayDateStr,
      isWeekend,
      targetWeek,
      weekDays,
      allDayEvents,
      timedEvents,
    });

    this.shadowRoot.innerHTML = `
      <style>
        ${CARD_STYLES}
        :host { ${hostHeightStyle} --fi-scale: ${this._config.font_scale}; }
      </style>
      ${bentoHtml}
    `;
  }
}

if (!customElements.get("foraeldreintra-schedule-card")) {
  customElements.define("foraeldreintra-schedule-card", ForaeldreIntraScheduleCard);
}

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "foraeldreintra-schedule-card")) {
  window.customCards.push({
    type: "foraeldreintra-schedule-card",
    name: "ForældreIntra Skema",
    description: "Viser ugeskema og skolekalender i Bento- eller klassisk layout (optimeret til TRMNL / e-ink).",
    version: FORAELDREINTRA_SCHEDULE_CARD_VERSION,
  });
}
