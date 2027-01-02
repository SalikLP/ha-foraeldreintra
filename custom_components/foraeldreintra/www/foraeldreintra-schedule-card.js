const FORAELDREINTRA_SCHEDULE_CARD_VERSION = "1.0.0";

const DEFAULT_OVERLAP_FILTERS = ["PÆD", "PA+D", "RESS", "RESSOURCE", "STØT", "STOT"];
const DAY_NAMES_SHORT = ["Man", "Tir", "Ons", "Tor", "Fre"];
const WEEKDAY_LOWER = ["man", "tir", "ons", "tor", "fre", "lør", "søn"];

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
  return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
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

function renderFooter({ title, targetWeek, isWeekend, showUpdated, lastSuccess, batteryEntity, hass }) {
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
        :host {
          display: block;
          width: 100%;
          background: #ffffff;
          color: #000000;
          box-sizing: border-box;
          font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          -webkit-font-smoothing: antialiased;
        }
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
        .allday-cell:last-child {
          border-right: none;
        }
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
        .hour-slot:last-child {
          border-bottom: none;
        }
        .day-track {
          position: relative;
          border-right: 1px solid #dddddd;
          height: 100%;
          background: #ffffff;
        }
        .day-track:last-child {
          border-right: none;
        }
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
        .event-loc {
          font-weight: 500;
          color: #444444;
        }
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
        .title-bar-name {
          font-weight: 800;
        }
        .title-bar-meta {
          font-weight: 600;
          color: #222222;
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

    this._config = {
      entity: config.entity,
      title: config.title || "",
      filter_keywords: config.filter_keywords ?? "",
      exclude_sources: Array.isArray(config.exclude_sources)
        ? config.exclude_sources.map((s) => String(s).toLowerCase())
        : [],
      start_hour: Number.isFinite(Number(config.start_hour)) ? Number(config.start_hour) : 8,
      end_hour: Number.isFinite(Number(config.end_hour)) ? Number(config.end_hour) : 16,
      battery_entity: config.battery_entity || "",
      show_updated: config.show_updated !== false,
      show_location: config.show_location !== false,
      full_height: config.full_height !== false,
    };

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

  _render() {
    if (!this._config || !this.shadowRoot) return;

    const stateObj = this._hass?.states?.[this._config.entity];
    const attrs = stateObj?.attributes || {};
    const rawEvents = Array.isArray(attrs.events) ? attrs.events : [];
    const barn = attrs.barn || "";
    const classOrGroup = attrs.class_or_group || "";

    const title =
      this._config.title ||
      (barn ? `${barn} Skema${classOrGroup ? ` · ${classOrGroup}` : ""}` : "Skema");

    const { todayDateStr, isWeekend, targetWeek, weekDays } = computeWeekWindow();
    const { allDayEvents, timedEvents } = this._filterAndDeduplicate(rawEvents);

    const startHour = this._config.start_hour;
    const endHour = this._config.end_hour;
    const totalHours = Math.max(1, endHour - startHour);
    const startMin = startHour * 60;
    const totalMin = totalHours * 60;

    // Header cells
    const headerCells = weekDays
      .map((wd) => {
        const cls = wd.dateStr === todayDateStr ? "today-pill" : "";
        return `<div class="header-cell"><span class="${cls}">${wd.name} ${wd.day}/${wd.month}</span></div>`;
      })
      .join("");

    // All-day cells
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

    // Hour axis
    const hourSlots = [];
    const hourLines = [];
    for (let h = startHour; h < endHour; h++) {
      hourSlots.push(`<div class="hour-slot">${pad2(h)}</div>`);
      if (h > startHour) {
        const pct = (((h - startHour) / totalHours) * 100).toFixed(2);
        hourLines.push(`<div class="hour-line" style="top:${pct}%;"></div>`);
      }
    }

    // Day tracks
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

    const footerHtml = renderFooter({
      title,
      targetWeek,
      isWeekend,
      showUpdated: this._config.show_updated,
      lastSuccess: attrs.last_success,
      batteryEntity: this._config.battery_entity,
      hass: this._hass,
    });

    const hostHeightStyle = this._config.full_height
      ? "height:100vh;min-height:600px;"
      : "height:720px;";

    this.shadowRoot.innerHTML = `
      <style>
        ${CARD_STYLES}
        :host { ${hostHeightStyle} }
        .time-axis { grid-template-rows: repeat(${totalHours}, 1fr); }
      </style>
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
      </div>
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
    description: "Viser ugeskema og skolekalender (optimeret til TRMNL / e-ink).",
    version: FORAELDREINTRA_SCHEDULE_CARD_VERSION,
  });
}
