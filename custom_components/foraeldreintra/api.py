from __future__ import annotations

import asyncio
from datetime import datetime, timedelta
import json
import logging
from dataclasses import dataclass
from typing import Any
from urllib.parse import parse_qsl, quote, urlencode, urljoin, urlparse, urlsplit, urlunsplit

from aiohttp import ClientError, ClientSession
from bs4 import BeautifulSoup
from yarl import URL

from .api_parser import (
    _clean_child_name,
    _dk_date_to_iso,
    _extract_calendar_event_sources,
    _extract_diary_id,
    _extract_latest_weekplan_from_list,
    _merge_homework_days,
    _parse_calendar_events,
    _parse_homework_days,
    _parse_homework_notes,
    _parse_weekplan_page,
)
from .decoding import _decode_display_value

_LOGGER = logging.getLogger(__name__)


class ForaldreIntraAuthError(Exception):
    """Login/auth fejl."""


class ForaldreIntraError(Exception):
    """Generel fejl."""


@dataclass
class Child:
    id: str
    name: str


@dataclass
class HomeworkResult:
    """Resultat af én lektiehentning for alle børn."""

    items: list[dict[str, Any]]
    # {dekodet barnenavn: [{dato, raw_text, links}, ...]} sorteret stigende
    days: dict[str, list[dict[str, Any]]]
    # False hvis NextMonth fejlede for mindst ét barn (days har så kun nuværende periode)
    complete: bool = True


class ForaldreIntraClient:
    """Async klient til ForældreIntra/SkoleIntra mobilsite."""

    def __init__(
        self,
        session: ClientSession,
        username: str,
        password: str,
        school_url: str,
    ) -> None:
        if not username or not password or not school_url:
            raise ValueError("Mangler username/password/school_url")

        self._session = session
        self._username = username
        self._password = password
        self._base_url = school_url.rstrip("/")
        host = urlparse(self._base_url).hostname
        self._partner_sp = (
            quote(f"urn:itslearning:nsi:saml:2.0:{host}", safe="") if host else None
        )
        if self._partner_sp:
            self._login_url = (
                f"{self._base_url}/Account/IdpLogin?partnerSp={self._partner_sp}"
            )
        else:
            self._login_url = f"{self._base_url}/Account/IdpLogin"
        self._headers = {
            "User-Agent": "Mozilla/5.0 (Home Assistant ForaldreIntra)",
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        }

        self._home_html: str | None = None
        self._home_url: str | None = None

    async def _request_follow_redirects(
        self,
        method: str,
        url: str,
        *,
        data: dict[str, str] | None = None,
        max_redirects: int = 10,
    ) -> tuple[int, str, str]:
        """Udfør HTTP-kald og følg redirects uden at ændre percent-encoding (SAML-signaturer)."""
        current_method = method.upper()
        current_url = url
        current_data = data

        for _ in range(max_redirects + 1):
            try:
                req_url: Any = URL(current_url, encoded=True)
            except ValueError:
                req_url = current_url

            if current_method == "POST":
                ctx = self._session.post(
                    req_url,
                    data=current_data,
                    headers=self._headers,
                    allow_redirects=False,
                )
            else:
                ctx = self._session.get(
                    req_url,
                    headers=self._headers,
                    allow_redirects=False,
                )

            async with ctx as resp:
                status = resp.status
                location = resp.headers.get("Location")
                if status in (301, 302, 303, 307, 308) and location:
                    current_url = urljoin(current_url, location)
                    if status in (301, 302, 303) and current_method == "POST":
                        current_method = "GET"
                        current_data = None
                    continue

                text = await resp.text()
                final_url = current_url if location is None else str(resp.url)
                return status, final_url, text

        raise ForaldreIntraAuthError(f"For mange redirects ved login: {current_url}")

    async def login(self) -> None:
        """Login og cache den første parent-side vi lander på."""
        self._home_html = None
        self._home_url = None

        # Start fra base_url så SAML SSO-flowet (idp -> /Account/IdpLogin?partnerSp=...)
        # initialiseres med korrekte cookies og rå SAML-signatur i redirect-URL'er.
        status, login_page_url, text = await self._request_follow_redirects(
            "GET", self._base_url
        )
        if status >= 400:
            raise ForaldreIntraAuthError(f"Login-side fejlede: HTTP {status}")

        if "/parent/" in login_page_url:
            self._home_html = text
            self._home_url = login_page_url
            return

        _LOGGER.debug(
            "Login GET base_url landede på %s (status=%s)",
            login_page_url,
            status,
        )

        soup = BeautifulSoup(text, "html.parser")
        token_input = soup.find("input", {"name": "__RequestVerificationToken"})
        if not token_input:
            _LOGGER.debug(
                "Ingen __RequestVerificationToken på %s; falder tilbage til %s",
                login_page_url,
                self._login_url,
            )
            status, login_page_url, text = await self._request_follow_redirects(
                "GET", self._login_url
            )
            if status >= 400:
                raise ForaldreIntraAuthError(f"Login-side fejlede: HTTP {status}")
            soup = BeautifulSoup(text, "html.parser")
            token_input = soup.find("input", {"name": "__RequestVerificationToken"})

        token = token_input.get("value") if token_input else None
        if not token:
            raise ForaldreIntraAuthError(
                "Kunne ikke finde __RequestVerificationToken på login-siden"
            )

        login_form = token_input.find_parent("form") or soup.find("form")
        raw_login_action = login_form.get("action") if login_form else None
        post_url = (
            urljoin(login_page_url, raw_login_action)
            if raw_login_action
            else login_page_url
        )
        if (
            self._partner_sp
            and "/account/idplogin" in post_url.lower()
            and "partnersp=" not in post_url.lower()
        ):
            sep = "&" if "?" in post_url else "?"
            post_url = f"{post_url}{sep}partnerSp={self._partner_sp}"

        _LOGGER.debug(
            "Login POST til %s (login_page_url=%s, raw_action=%s)",
            post_url,
            login_page_url,
            raw_login_action,
        )

        payload = {
            "__RequestVerificationToken": token,
            "RoleType": "Parent",
            "UserName": self._username,
            "Password": self._password,
        }

        status, post_resp_url, text2 = await self._request_follow_redirects(
            "POST", post_url, data=payload
        )
        if status >= 400:
            raise ForaldreIntraAuthError(f"Login POST fejlede: HTTP {status}")

        if "/parent/" in post_resp_url:
            self._home_html = text2
            self._home_url = post_resp_url
            return

        soup2 = BeautifulSoup(text2, "html.parser")
        saml_form = soup2.find("form")
        if not saml_form:
            raise ForaldreIntraAuthError("Ingen SAML form fundet efter login POST")

        raw_action = saml_form.get("action")
        if not raw_action:
            raise ForaldreIntraAuthError("SAML form mangler action")

        action_url = urljoin(post_resp_url, raw_action)
        if "/sso/idperror" in action_url.lower():
            _LOGGER.debug(
                "Modtog IdP-fejlform efter login POST (url=%s, action=%s)",
                post_resp_url,
                action_url,
            )
            raise ForaldreIntraAuthError(
                f"IdP-fejl ved login efter POST til {post_url} (action: {raw_action})"
            )
        if "/account/idplogin" in action_url.lower():
            raise ForaldreIntraAuthError(
                "Login afvist (tjek brugernavn og adgangskode)"
            )

        form_data: dict[str, str] = {}
        for input_tag in saml_form.find_all("input"):
            name = input_tag.get("name")
            value = input_tag.get("value", "")
            if name:
                form_data[name] = value

        status, final_url, final_text = await self._request_follow_redirects(
            "POST", action_url, data=form_data
        )
        if status >= 400:
            raise ForaldreIntraAuthError(f"SAML POST fejlede: HTTP {status}")

        if "/parent/" not in final_url:
            raise ForaldreIntraAuthError(
                f"Landede ikke på parent-side efter SAML. URL: {final_url}"
            )

        self._home_html = final_text
        self._home_url = final_url

    async def get_children(self) -> list[Child]:
        """Find børn ud fra URL og menu."""
        import re
        html_text, url = await self._get_home_html_and_url()
        soup = BeautifulSoup(html_text, "html.parser")

        children: list[Child] = []
        seen: set[tuple[str, str]] = set()

        active_match = re.search(r"/parent/(\d+)/([^/]+)/", url or "")
        if active_match:
            child_id = active_match.group(1)
            child_name = _clean_child_name(active_match.group(2))
            key = (child_id, child_name)
            if key not in seen:
                seen.add(key)
                children.append(Child(id=child_id, name=child_name))

        menu = soup.find("div", id="sk-personal-menu-container")
        if menu:
            for link in menu.find_all("a", href=True):
                href = link["href"]
                m = re.search(r"/parent/(\d+)/([^/]+)/", href)
                if not m:
                    continue
                if "settings" in href.lower():
                    continue

                child_id = m.group(1)
                child_name = _clean_child_name(m.group(2))
                key = (child_id, child_name)
                if key not in seen:
                    seen.add(key)
                    children.append(Child(id=child_id, name=child_name))

        return children

    async def get_homework(self) -> list[dict[str, Any]]:
        """Henter lektier for alle børn."""
        children = await self.get_children()
        return (await self.get_homework_and_days_for_children(children)).items

    async def get_homework_and_days_for_children(
        self,
        children: list[Child],
    ) -> HomeworkResult:
        """Henter lektier (items, flad liste) og lektiebog-dage pr. barn i ét gennemløb.

        days er nøglet på barnets dekodede navn (samme navn som sensorerne bruger).
        """
        all_items: list[dict[str, Any]] = []
        days_by_child: dict[str, list[dict[str, Any]]] = {}
        complete = True

        for child in children:
            child_id = child.id
            child_name = child.name

            diary_url = (
                f"{self._base_url}/parent/{child_id}/{child_name}"
                "item/weeklyplansandhomework/diary"
            )
            diary_text = await self._get_text(diary_url)
            diary_id = _extract_diary_id(diary_text)
            if not diary_id:
                continue

            notes_url = (
                f"{self._base_url}/parent/{child_id}/{child_name}"
                f"item/weeklyplansandhomework/diary/notes/{diary_id}"
            )
            notes_text = await self._get_text(notes_url)
            next_month_days = await self._get_next_month_days(f"{notes_url}/NextMonth")
            if next_month_days is None:
                complete = False
            days_by_child[_decode_display_value(child_name) or child_name] = _merge_homework_days(
                _parse_homework_days(notes_text),
                next_month_days or [],
            )
            parsed = _parse_homework_notes(notes_text)

            for item in parsed:
                item["barn"] = child_name
                item["dato"] = _dk_date_to_iso(item.get("dato"))
                all_items.append(item)

        all_items.sort(
            key=lambda x: (
                x.get("dato") or "",
                x.get("barn") or "",
                x.get("fag") or "",
            )
        )
        return HomeworkResult(items=all_items, days=days_by_child, complete=complete)

    async def _get_next_month_days(self, url: str) -> list[dict[str, Any]] | None:
        """Lektiebog-dage fra NextMonth-visningen; None ved fejl (nuværende periode bruges stadig)."""
        try:
            return _parse_homework_days(await self._get_text(url))
        except (ForaldreIntraError, ForaldreIntraAuthError, ClientError, asyncio.TimeoutError) as err:
            _LOGGER.warning("Kunne ikke hente NextMonth (%s): %s", url, err)
            return None

    async def get_weekplans_for_children(
        self,
        children: list[Child],
    ) -> dict[str, dict[str, Any]]:
        """Henter fuld ugeplan for hver valgt elev."""
        result: dict[str, dict[str, Any]] = {}

        for child in children:
            plan = await self.get_weekplan_for_child(child)
            if plan:
                result[child.name] = plan

        return result

    async def get_latest_weekplans_for_children(
        self,
        children: list[Child],
    ) -> list[dict[str, Any]]:
        """Bagudkompatibel hjælpefunktion."""
        result: list[dict[str, Any]] = []
        plans = await self.get_weekplans_for_children(children)

        for child_name, plan in plans.items():
            result.append(
                {
                    "barn": child_name,
                    "weekplan_id": plan.get("week"),
                    "title": plan.get("title"),
                    "url": plan.get("url"),
                }
            )

        return result

    async def get_weekplan_for_child(self, child: Child) -> dict[str, Any] | None:
        """Henter og parser den nyeste publicerede ugeplan for ét barn."""
        latest = await self.get_latest_weekplan_info_for_child(child)
        if not latest:
            return None

        html_text = await self._get_text(latest["url"])
        parsed = _parse_weekplan_page(
            html_text=html_text,
            weekplan_id=latest["weekplan_id"],
            fallback_title=latest["title"],
            url=latest["url"],
        )
        parsed["barn"] = child.name
        return parsed

    async def get_latest_weekplan_info_for_child(
        self,
        child: Child,
    ) -> dict[str, Any] | None:
        """Finder nyeste publicerede ugeplan for ét barn via /list-siden."""
        list_url = (
            f"{self._base_url}/parent/{child.id}/{child.name}"
            "item/weeklyplansandhomework/list"
        )
        list_html = await self._get_text(list_url)

        latest = _extract_latest_weekplan_from_list(list_html)
        if not latest:
            return None

        href = latest["href"]
        if href.startswith("/"):
            full_url = f"{self._base_url}{href}"
        else:
            full_url = href

        return {
            "barn": child.name,
            "weekplan_id": latest["weekplan_id"],
            "title": latest["title"],
            "url": full_url,
        }

    async def get_calendar_events_for_children(
        self,
        children: list[Child],
        *,
        now: datetime | None = None,
    ) -> dict[str, list[dict[str, Any]]]:
        """Henter skema- og kalenderbegivenheder (2 uger frem fra denne uges mandag) pr. barn."""
        ref = now if now is not None else datetime.now().astimezone()
        if ref.tzinfo is None:
            ref = ref.astimezone()

        monday = (ref - timedelta(days=ref.weekday())).replace(
            hour=0, minute=0, second=0, microsecond=0
        )
        # Dækker denne uge (man-søn) + næste uge (man-søn) med 1 dags margin
        window_end = monday + timedelta(days=15)
        start_ts = int(monday.timestamp())
        end_ts = int(window_end.timestamp())

        result: dict[str, list[dict[str, Any]]] = {}
        for child in children:
            child_key = _decode_display_value(child.name) or child.name
            try:
                events = await self._get_calendar_events_for_child(
                    child, start_ts, end_ts
                )
                result[child_key] = events
            except ForaldreIntraAuthError:
                raise
            except (
                ForaldreIntraError,
                ClientError,
                asyncio.TimeoutError,
            ) as err:
                _LOGGER.warning(
                    "Kunne ikke hente kalender/skema for %s: %s", child_key, err
                )
                result[child_key] = []

        return result

    async def _get_calendar_events_for_child(
        self,
        child: Child,
        start_ts: int,
        end_ts: int,
    ) -> list[dict[str, Any]]:
        cal_url = f"{self._base_url}/parent/{child.id}/{child.name}/calendar/myCalendar"
        cal_html = await self._get_text(cal_url)
        sources, dep_ids = _extract_calendar_event_sources(cal_html)
        if not sources:
            return []

        dep_json = json.dumps(dep_ids, separators=(",", ":"))

        async def _fetch_source(src: dict[str, str]) -> list[dict[str, Any]]:
            full_url = urljoin(f"{self._base_url}/", src["url"])
            parts = urlsplit(full_url)
            query = dict(parse_qsl(parts.query, keep_blank_values=True))
            query["departmentIds"] = dep_json
            query["start"] = str(start_ts)
            query["end"] = str(end_ts)
            req_url = urlunsplit(
                (parts.scheme, parts.netloc, parts.path, urlencode(query), parts.fragment)
            )
            try:
                text = await self._get_text(req_url)
                raw = json.loads(text)
            except ForaldreIntraAuthError:
                raise
            except (
                ForaldreIntraError,
                ClientError,
                asyncio.TimeoutError,
                ValueError,
            ) as err:
                _LOGGER.warning(
                    "Kunne ikke hente kalenderkilde %s (%s): %s",
                    src.get("name"),
                    req_url,
                    err,
                )
                return []
            return _parse_calendar_events(raw, source_name=src.get("name", ""))

        batches = await asyncio.gather(
            *(_fetch_source(src) for src in sources),
            return_exceptions=True,
        )

        events: list[dict[str, Any]] = []
        seen_ids: set[str] = set()
        for src, batch in zip(sources, batches):
            if isinstance(batch, ForaldreIntraAuthError):
                raise batch
            if isinstance(batch, BaseException):
                if not isinstance(batch, Exception):
                    raise batch
                _LOGGER.warning(
                    "Kunne ikke hente kalenderkilde %s: %s",
                    src.get("name"),
                    batch,
                )
                continue
            for ev in batch:
                ev_id = ev.get("id") or ""
                if ev_id:
                    if ev_id in seen_ids:
                        continue
                    seen_ids.add(ev_id)
                events.append(ev)

        events.sort(
            key=lambda e: (
                e.get("date") or "",
                0 if e.get("all_day") else 1,
                e.get("start") or "",
                e.get("summary") or "",
            )
        )
        return events

    async def _get_home_html_and_url(self) -> tuple[str, str]:
        if self._home_html and self._home_url:
            return self._home_html, self._home_url

        status, final_url, text = await self._request_follow_redirects(
            "GET", self._base_url
        )
        if status >= 400:
            raise ForaldreIntraError(f"Kunne ikke hente base url: HTTP {status}")
        return text, final_url

    async def _get_text(self, url: str) -> str:
        async with self._session.get(
            url,
            headers=self._headers,
            allow_redirects=True,
        ) as resp:
            text = await resp.text()

            if resp.status in (401, 403):
                raise ForaldreIntraAuthError(f"Adgang nægtet: {url}")

            if resp.status >= 400:
                raise ForaldreIntraError(f"HTTP {resp.status} ved hentning: {url}")

            return text
