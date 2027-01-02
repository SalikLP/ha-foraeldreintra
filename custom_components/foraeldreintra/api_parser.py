from __future__ import annotations

from datetime import date as date_type, timedelta
import html
import json
import re
from typing import Any

from bs4 import BeautifulSoup, Comment


def _html_to_text(html_fragment: str) -> str:
    if not html_fragment:
        return ""

    soup = BeautifulSoup(html_fragment, "html.parser")

    for br in soup.find_all("br"):
        br.replace_with("\n")

    text = soup.get_text("\n", strip=True)
    lines = [(line or "").replace("\xa0", " ").strip() for line in text.splitlines()]
    lines = [line for line in lines if line]
    return "\n".join(lines).strip()


def _clean_child_name(name: str) -> str:
    """Fjern evt. 'item' suffix fra barnets navn i URL."""
    n = (name or "").strip()
    if n.lower().endswith("item"):
        n = n[:-4]
    return n


def _extract_diary_id(html_text: str) -> str | None:
    m = re.search(r"weeklyplansandhomework/diary/(\d+)", html_text)
    if m:
        return m.group(1)

    m = re.search(r"diary/(\d+)(?:/|\"|'|\?)", html_text)
    if m:
        return m.group(1)

    return None


def _extract_latest_weekplan_from_list(html_text: str) -> dict[str, str] | None:
    """Finder første publicerede ugeplan på /weeklyplansandhomework/list."""
    soup = BeautifulSoup(html_text, "html.parser")

    container = soup.select_one("ul.sk-weekly-plans-list-container")
    if not container:
        return None

    first_link = container.select_one(
        "li a[href*='/weeklyplansandhomework/item/class/']"
    )
    if not first_link:
        return None

    href = (first_link.get("href") or "").strip()
    title = first_link.get_text(" ", strip=True)

    match = re.search(r"/item/class/(\d{2}-\d{4})", href)
    if not match:
        return None

    return {
        "weekplan_id": match.group(1),
        "href": href,
        "title": title,
    }


def _parse_weekplan_page(
    html_text: str,
    weekplan_id: str,
    fallback_title: str,
    url: str,
) -> dict[str, Any]:
    """Parser ugeplansside fra WeeklyPlansApp JSON til sensor-format."""
    soup = BeautifulSoup(html_text, "html.parser")
    root = soup.select_one("#root")

    app_data_raw = ""
    if root:
        app_data_raw = root.get("data-clientlogic-settings-weeklyplansapp", "") or root.get(
            "data-clientlogic-settings-WeeklyPlansApp", ""
        )

    if not app_data_raw:
        return {
            "title": fallback_title,
            "week": weekplan_id,
            "url": url,
            "class_or_group": None,
            "items": [],
            "days": [],
        }

    try:
        app_data = json.loads(html.unescape(app_data_raw))
    except Exception:
        return {
            "title": fallback_title,
            "week": weekplan_id,
            "url": url,
            "class_or_group": None,
            "items": [],
            "days": [],
        }

    selected_plan = app_data.get("SelectedPlan") or {}
    general_plan = selected_plan.get("GeneralPlan") or {}
    daily_plans = selected_plan.get("DailyPlans") or []

    formatted_week = (selected_plan.get("FormattedWeek") or weekplan_id or "").strip()
    class_or_group = (selected_plan.get("ClassOrGroup") or "").strip() or None

    title = fallback_title
    if class_or_group and formatted_week:
        title = f"Ugeplan for {class_or_group} - uge {formatted_week}"
    elif formatted_week:
        title = f"Ugeplan - uge {formatted_week}"

    items: list[dict[str, Any]] = []
    days: list[dict[str, Any]] = []

    for lesson_plan in general_plan.get("LessonPlans") or []:
        subject_obj = lesson_plan.get("Subject") or {}
        subject = (
            subject_obj.get("FormattedTitle")
            or subject_obj.get("Title")
            or "Generelt"
        )
        content_html = lesson_plan.get("Content") or ""
        content_text = _html_to_text(content_html)

        if content_text:
            items.append(
                {
                    "type": "general",
                    "subject": subject,
                    "content_text": content_text,
                }
            )

    for daily_plan in daily_plans:
        day_name = (daily_plan.get("Day") or "").strip()
        formatted_date = (daily_plan.get("FormattedDate") or "").strip()

        lesson_plans_out: list[dict[str, Any]] = []
        schedule_out: list[dict[str, str]] = []

        for lesson_plan in daily_plan.get("LessonPlans") or []:
            subject_obj = lesson_plan.get("Subject") or {}
            subject = (
                subject_obj.get("FormattedTitle")
                or subject_obj.get("Title")
                or "Generelt"
            )
            content_html = lesson_plan.get("Content") or ""
            content_text = _html_to_text(content_html)

            if content_text:
                lesson_plans_out.append(
                    {
                        "subject": subject,
                        "content_text": content_text,
                    }
                )

        for row in daily_plan.get("Schedule") or []:
            schedule_out.append(
                {
                    "time": (row.get("TimeString") or "").strip(),
                    "subject_short": (row.get("ShortSubjectTitle") or "").strip(),
                    "subject_full": (row.get("FullSubjectTitle") or "").strip(),
                    "title": (row.get("Title") or "").strip(),
                }
            )

        days.append(
            {
                "day": day_name,
                "formatted_date": formatted_date,
                "lesson_plans": lesson_plans_out,
                "schedule": schedule_out,
            }
        )

        for lesson in lesson_plans_out:
            items.append(
                {
                    "type": "day",
                    "day": day_name,
                    "formatted_date": formatted_date,
                    "subject": lesson.get("subject"),
                    "content_text": lesson.get("content_text"),
                }
            )

    return {
        "title": title,
        "week": formatted_week or weekplan_id,
        "url": url,
        "class_or_group": class_or_group,
        "items": items,
        "days": days,
    }


def _clean_text(txt: str) -> str:
    return (txt or "").replace("\xa0", " ").strip()


def _normalize_subject(s: str) -> str:
    s = (s or "").strip().replace(":", "")
    if not s:
        return ""
    return s.lower().capitalize()


def _ensure_subject(s: str | None) -> str:
    s2 = _normalize_subject(s or "")
    return s2 if s2 else "Ukendt"


def _is_lektiebog_table(table: Any) -> bool:
    header = table.find("tr")
    if not header:
        return False
    cells = header.find_all(["th", "td"], recursive=False)
    return len(cells) >= 2 and [
        _clean_text(cell.get_text(" ", strip=True)).lower().rstrip(":")
        for cell in cells[:2]
    ] == ["fag", "lektier"]


def _parse_lektiebog_table_rows(table: Any, dato: str) -> list[dict[str, Any]]:
    """Parser en 'Lektiebog'-tabel (FAG/LEKTIER-kolonner) til homework-items."""
    items: list[dict[str, Any]] = []

    for row in table.find_all("tr"):
        cells = row.find_all(["td", "th"])
        if len(cells) < 2:
            continue

        fag_cell, content_cell = cells[0], cells[1]
        fag_text = _clean_text(fag_cell.get_text(" ", strip=True))

        if fag_cell.name == "th" or fag_text.lower() in ("fag", "lektier"):
            continue

        links: list[dict[str, Any]] = []
        for a in content_cell.find_all("a"):
            t = _clean_text(a.get_text(strip=True)) or "link"
            u = a.get("href")
            links.append({"tekst": t, "url": u})
            a.extract()

        tekst = _clean_text(content_cell.get_text(" ", strip=True))
        if not tekst and not links:
            continue

        items.append(
            {
                "dato": dato,
                "fag": _ensure_subject(fag_text),
                "tekst": tekst,
                "links": links,
            }
        )

    return items


def _parse_homework_notes(html_text: str) -> list[dict[str, Any]]:
    soup = BeautifulSoup(html_text, "html.parser")
    result: list[dict[str, Any]] = []

    for li in soup.select("ul.sk-list > li"):
        dato_tag = li.select_one("div.sk-white-box > b")
        content_div = li.select_one("div.sk-user-input")

        if not dato_tag or not content_div:
            continue

        dato = dato_tag.get_text(strip=True).replace(":", "").strip()

        for table in content_div.find_all("table"):
            if _is_lektiebog_table(table):
                result.extend(_parse_lektiebog_table_rows(table, dato))
                table.decompose()

        current_fag: str | None = None
        blocks: dict[str | None, dict[str, Any]] = {}

        def ensure_block(fag: str | None) -> dict[str, Any]:
            if fag not in blocks:
                blocks[fag] = {"lines": [], "links": []}
            return blocks[fag]

        for node in content_div.children:
            if getattr(node, "name", None) is None:
                continue

            strong = node.find("strong") if hasattr(node, "find") else None
            if strong:
                fag_txt = _normalize_subject(_clean_text(strong.get_text(strip=True)))
                if fag_txt:
                    current_fag = fag_txt
                    ensure_block(current_fag)
                strong.extract()

            for a in node.find_all("a"):
                t = _clean_text(a.get_text(strip=True)) or "link"
                u = a.get("href")
                ensure_block(current_fag)["links"].append(
                    {"tekst": t, "url": u}
                )
                a.extract()

            txt = _clean_text(node.get_text(" ", strip=True))
            if txt:
                ensure_block(current_fag)["lines"].append(txt)

        for fag, data in blocks.items():
            lines = data.get("lines") or []
            links = data.get("links") or []
            tekst = "\n".join(
                [_clean_text(x) for x in lines if _clean_text(x)]
            ).strip()

            if not tekst and not links:
                continue

            if (not fag or not str(fag).strip()) and tekst:
                first_line = tekst.splitlines()[0].strip()
                m = re.match(r"^([A-Za-zÆØÅæøå ]{2,30})\s*:\s*(.+)$", first_line)
                if m:
                    guessed_fag = _normalize_subject(m.group(1).strip())
                    rest = m.group(2).strip()
                    fag = guessed_fag
                    remaining_lines = tekst.splitlines()[1:]
                    tekst = "\n".join([rest] + remaining_lines).strip()

            fag_final = _ensure_subject(str(fag) if fag is not None else None)

            result.append(
                {
                    "dato": dato,
                    "fag": fag_final,
                    "tekst": tekst,
                    "links": links,
                }
            )

    return result


_MD_BLOCK_TAGS = frozenset({
    "p", "div", "li", "ul", "ol", "tr", "table", "tbody", "thead",
    "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "section",
})
_MD_BOLD_TAGS = frozenset({"strong", "b"})
_MD_SKIP_TAGS = frozenset({"script", "style"})


def _md_wrap_bold(inner: str) -> str:
    """Sætter ** ** om hver linje i `inner`; omkringliggende mellemrum holdes udenfor."""
    inner = inner.replace("**", "")
    out: list[str] = []
    for segment in inner.split("\n"):
        core = segment.strip()
        if not core:
            out.append(segment)
            continue
        lead = segment[: len(segment) - len(segment.lstrip())]
        trail = segment[len(segment.rstrip()):]
        out.append(f"{lead}**{core}**{trail}")
    return "\n".join(out)


def _md_render(node: Any, links: list[dict[str, Any]]) -> str:
    """Renderer én HTML-node rekursivt som let Markdown; links samles i `links`."""
    name = getattr(node, "name", None)
    if name is None:
        if isinstance(node, Comment):
            return ""
        return re.sub(r"[ \t\r\n\f]+", " ", str(node)).replace("\xa0", " ")

    if name in _MD_SKIP_TAGS:
        return ""
    if name == "br":
        return "\n"

    inner = "".join(_md_render(child, links) for child in node.children)

    if name == "a":
        tekst = _clean_text(inner.replace("**", "")) or "link"
        links.append({"tekst": tekst, "url": node.get("href")})
        return inner
    if name in _MD_BOLD_TAGS:
        return _md_wrap_bold(inner)
    if name in ("td", "th"):
        return f"{inner} "
    if name in _MD_BLOCK_TAGS:
        return f"\n{inner}\n"
    return inner


def _html_to_markdown(content: Any) -> tuple[str, list[dict[str, Any]]]:
    """Renderer lærerens HTML-blok som let Markdown (fed + linjeskift) og samler dens links."""
    links: list[dict[str, Any]] = []
    rendered = "".join(_md_render(child, links) for child in content.children)
    lines = [re.sub(r" {2,}", " ", line).strip() for line in rendered.split("\n")]
    return "\n".join(line for line in lines if line), links


def _parse_homework_days(html_text: str) -> list[dict[str, Any]]:
    """Én post pr. dato-boks i Lektiebogen: {dato (ISO), raw_text (Markdown), links}, stigende efter dato.

    I modsætning til `_parse_homework_notes` beholdes noten hel (ingen opdeling i fag).
    """
    soup = BeautifulSoup(html_text or "", "html.parser")
    days: list[dict[str, Any]] = []

    for li in soup.select("ul.sk-list > li"):
        dato_tag = li.select_one("div.sk-white-box > b")
        content_div = li.select_one("div.sk-user-input")
        if not dato_tag or not content_div:
            continue

        dato = _dk_date_to_iso(dato_tag.get_text(strip=True).replace(":", "").strip())
        raw_text, links = _html_to_markdown(content_div)
        if not dato or (not raw_text and not links):
            continue

        days.append({"dato": dato, "raw_text": raw_text, "links": links})

    days.sort(key=lambda d: d["dato"])
    return days


def _merge_homework_days(
    current: list[dict[str, Any]],
    next_month: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """Fletter Lektiebogens nuværende periode med NextMonth-visningen, stigende efter dato.

    Findes en dato i NextMonth, bruges NextMonths poster (så ændret tekst vinder); øvrige
    datoer beholder den nuværende periodes poster. Dubletter (samme dato + raw_text) optræder én gang.
    Ikke-ISO dato-værdier behandles som enhver anden nøgle, da `_parse_homework_days` beholder dem.
    """
    next_month_dates = {d["dato"] for d in next_month}
    merged: list[dict[str, Any]] = []
    seen: set[tuple[str, str]] = set()

    for day in [d for d in current if d["dato"] not in next_month_dates] + list(next_month):
        key = (day["dato"], day["raw_text"])
        if key in seen:
            continue
        seen.add(key)
        merged.append(day)

    merged.sort(key=lambda d: d["dato"])
    return merged


def _dk_date_to_iso(date_str: str | None) -> str | None:
    if not date_str:
        return None

    s = date_str.strip()
    if "," in s:
        s = s.split(",", 1)[1].strip()

    m = re.match(r"^(\d{1,2})\.\s*([A-Za-zæøåÆØÅ\.]+)\s+(\d{4})$", s)
    if not m:
        return date_str

    day = int(m.group(1))
    mon_raw = m.group(2).lower().replace(".", "").strip()
    year = int(m.group(3))

    months = {
        "jan": 1, "januar": 1,
        "feb": 2, "februar": 2,
        "mar": 3, "marts": 3,
        "apr": 4, "april": 4,
        "maj": 5,
        "jun": 6, "juni": 6,
        "jul": 7, "juli": 7,
        "aug": 8, "august": 8,
        "sep": 9, "september": 9,
        "okt": 10, "oktober": 10,
        "nov": 11, "november": 11,
        "dec": 12, "december": 12,
    }

    month = months.get(mon_raw)
    if not month:
        return date_str

    return f"{year:04d}-{month:02d}-{day:02d}"


_CALENDAR_EVENT_TYPE_MAP: dict[int, str] = {
    0: "activity",
    1: "lessons",
    6: "school",
    7: "sfo",
}

_ISO_DATE_RE = re.compile(r"^(\d{4}-\d{2}-\d{2})")
_ISO_TIME_RE = re.compile(r"T(\d{2}:\d{2})")


def _extract_calendar_event_sources(
    html_text: str,
) -> tuple[list[dict[str, str]], list[str]]:
    """Udtrækker FullCalendar EventSources og departmentIds fra /calendar/myCalendar."""
    sources: list[dict[str, str]] = []
    department_ids: list[str] = ["0"]

    if not html_text:
        return sources, department_ids

    marker = "NewSkoleIntra.Calendar.Init("
    idx = html_text.find(marker)
    if idx != -1:
        json_start = idx + len(marker)
        while json_start < len(html_text) and html_text[json_start].isspace():
            json_start += 1
        try:
            init_data, _ = json.JSONDecoder().raw_decode(html_text, json_start)
            if isinstance(init_data, dict):
                cal_model = init_data.get("CalendarModel") or {}
                for src in cal_model.get("EventSources") or []:
                    if not isinstance(src, dict):
                        continue
                    url = (src.get("Url") or "").strip()
                    if not url:
                        continue
                    sources.append(
                        {
                            "name": (src.get("Name") or "").strip(),
                            "url": url,
                        }
                    )
        except (ValueError, TypeError):
            pass

    soup = BeautifulSoup(html_text, "html.parser")
    filter_el = soup.select_one("#sk-filterpane")
    if filter_el:
        raw_filter = (
            filter_el.get("data-clientlogic-settings-calendarfilter")
            or filter_el.get("data-clientlogic-settings-CalendarFilter")
            or ""
        )
        if raw_filter:
            try:
                filter_data = json.loads(html.unescape(raw_filter))
                dep_ids = (
                    (filter_data.get("CalendarFilterClientLogicModel") or {}).get("DepId")
                )
                if isinstance(dep_ids, list) and dep_ids:
                    department_ids = [str(d) for d in dep_ids]
            except (ValueError, TypeError):
                pass

    return sources, department_ids


def _format_event_location(raw_location: Any) -> str:
    if isinstance(raw_location, list):
        parts = [_clean_text(str(item)) for item in raw_location if item is not None]
        return ", ".join(p for p in parts if p)
    if isinstance(raw_location, str):
        return _clean_text(raw_location)
    return ""


def _parse_calendar_events(
    raw_events: Any,
    source_name: str = "",
) -> list[dict[str, Any]]:
    """Normaliserer FullCalendar JSON-events fra SkoleIntra calendareventsource."""
    if not isinstance(raw_events, list):
        return []

    parsed: list[dict[str, Any]] = []
    source_fallback = (source_name or "").strip().lower()

    for ev in raw_events:
        if not isinstance(ev, dict):
            continue

        start_raw = str(ev.get("start") or "").strip()
        end_raw = str(ev.get("end") or "").strip()
        start_date_m = _ISO_DATE_RE.match(start_raw)
        if not start_date_m:
            continue

        start_date = start_date_m.group(1)
        all_day = bool(ev.get("allDay", False))

        end_date_m = _ISO_DATE_RE.match(end_raw)
        end_date = end_date_m.group(1) if end_date_m else start_date

        if all_day:
            start_time = "00:00"
            end_time = "23:59"
            # FullCalendar sender ofte eksklusiv midnat som slutdato for heldagsbegivenheder
            if end_date > start_date and (
                "T00:00:00" in end_raw or "T" not in end_raw
            ):
                try:
                    inclusive_end = date_type.fromisoformat(end_date) - timedelta(days=1)
                    if inclusive_end.isoformat() >= start_date:
                        end_date = inclusive_end.isoformat()
                except ValueError:
                    pass
        else:
            start_time_m = _ISO_TIME_RE.search(start_raw)
            end_time_m = _ISO_TIME_RE.search(end_raw)
            start_time = start_time_m.group(1) if start_time_m else "00:00"
            end_time = end_time_m.group(1) if end_time_m else start_time

        title = _clean_text(str(ev.get("title") or ev.get("lessonName") or ""))
        substitution = _clean_text(str(ev.get("substitutionExtraTitle") or ""))
        description = _html_to_text(str(ev.get("description") or ""))
        location = _format_event_location(ev.get("location"))

        ev_type = ev.get("type")
        source = (
            _CALENDAR_EVENT_TYPE_MAP.get(ev_type, source_fallback)
            if isinstance(ev_type, int)
            else source_fallback
        ) or "other"

        item: dict[str, Any] = {
            "id": str(ev.get("id") or ""),
            "summary": title,
            "date": start_date,
            "end_date": end_date,
            "start": start_time,
            "end": end_time,
            "all_day": all_day,
            "source": source,
        }
        if location:
            item["location"] = location
        if description:
            item["description"] = description
        if substitution:
            item["substitution"] = substitution
        class_name = _clean_text(str(ev.get("lessonClassName") or ""))
        if class_name:
            item["class_name"] = class_name

        parsed.append(item)

    return parsed
