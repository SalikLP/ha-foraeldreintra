from __future__ import annotations

from datetime import datetime, timedelta, timezone
import logging
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from .api import ForaldreIntraClient, ForaldreIntraAuthError, ForaldreIntraError, HomeworkResult
from .const import (
    CONF_PASSWORD,
    CONF_SCHOOL_URL,
    CONF_USERNAME,
    DEFAULT_SCAN_INTERVAL_MINUTES,
    DOMAIN,
)

_LOGGER = logging.getLogger(__name__)


class ForaldreIntraCoordinator(DataUpdateCoordinator[dict[str, Any]]):
    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        self.entry = entry
        self.session = async_get_clientsession(hass)
        self.client = ForaldreIntraClient(
            session=self.session,
            username=entry.data[CONF_USERNAME],
            password=entry.data[CONF_PASSWORD],
            school_url=entry.data[CONF_SCHOOL_URL],
        )
        self._last_good_data: dict[str, Any] | None = None

        super().__init__(
            hass,
            _LOGGER,
            name=DOMAIN,
            update_interval=timedelta(minutes=DEFAULT_SCAN_INTERVAL_MINUTES),
        )

    async def async_update_options(self, new_entry: ConfigEntry) -> None:
        self.entry = new_entry
        self.async_set_updated_data(self.data)
        self.async_request_refresh()

    async def _async_update_data(self) -> dict[str, Any]:
        try:
            data = await self._fetch_children_homework_and_weekplans_with_retry()

            if self._is_valid_result(data):
                # Kun et fuldt vellykket login+parse flytter last_success; fallback-stierne
                # nedenfor returnerer _last_good_data med det gamle tidsstempel.
                if data.pop("days_complete", True):
                    data["last_success"] = datetime.now(timezone.utc).isoformat()
                else:
                    # NextMonth fejlede: behold nuværende periodes dage, men lad
                    # last_success stå, så en vedvarende NextMonth-fejl viser sig som forældet.
                    _LOGGER.warning("NextMonth kunne ikke hentes. last_success flyttes ikke.")
                    data["last_success"] = (self._last_good_data or {}).get("last_success")
                self._last_good_data = data
                return data

            _LOGGER.warning(
                "ForældreIntra returnerede tomt eller ugyldigt datasæt. "
                "Beholder sidste gyldige data."
            )

            if self._last_good_data is not None:
                return self._last_good_data

            raise UpdateFailed("Tomt datasæt modtaget og ingen tidligere data at falde tilbage på.")

        except (ForaldreIntraAuthError, ForaldreIntraError) as err:
            if self._last_good_data is not None:
                _LOGGER.warning(
                    "Fejl ved opdatering af ForældreIntra (%s). "
                    "Beholder sidste gyldige data.",
                    err,
                )
                return self._last_good_data
            raise UpdateFailed(str(err)) from err

        except Exception as err:
            if self._last_good_data is not None:
                _LOGGER.exception(
                    "Ukendt fejl ved opdatering af ForældreIntra. "
                    "Beholder sidste gyldige data."
                )
                return self._last_good_data
            raise UpdateFailed(f"Ukendt fejl: {err}") from err

    async def _fetch_children_homework_and_weekplans_with_retry(self) -> dict[str, Any]:
        # Første forsøg
        data = await self._fetch_children_and_homework()

        if self._is_valid_result(data):
            return data

        _LOGGER.warning(
            "ForældreIntra gav tomt/mistænkeligt resultat. Forsøger ny login og henter igen."
        )

        # Tvungen ny login + nyt forsøg
        await self.client.login()
        data_retry = await self._fetch_children_and_homework()

        return data_retry

    async def _fetch_children_and_homework(self) -> dict[str, Any]:
        children = await self.client.get_children()

        if not children:
            _LOGGER.debug("Ingen børn fundet i første forsøg. Logger ind igen.")
            await self.client.login()
            children = await self.client.get_children()

        homework = (
            await self.client.get_homework_and_days_for_children(children)
            if children else HomeworkResult(items=[], days={})
        )
        weeklyplans = await self.client.get_weekplans_for_children(children) if children else {}
        calendar_events = (
            await self.client.get_calendar_events_for_children(children)
            if children else {}
        )

        return {
            "children": [{"id": c.id, "name": c.name} for c in children],
            "items": homework.items,
            "days": homework.days,
            "days_complete": homework.complete,
            "weeklyplans": weeklyplans,
            "calendar_events": calendar_events,
        }

    def _is_valid_result(self, data: dict[str, Any] | None) -> bool:
        if not data or not isinstance(data, dict):
            return False

        children = data.get("children") or []
        weeklyplans = data.get("weeklyplans") or {}
        items = data.get("items") or []
        calendar_events = data.get("calendar_events") or {}

        # Hvis vi slet ikke har børn, er resultatet ikke brugbart
        if not children:
            return False

        # Hvis der er børn men både ugeplaner, lektier og kalender er helt tomme,
        # er det ofte tegn på udløbet session / fejlsvar snarere end reel "ingen data".
        has_calendar = any(bool(v) for v in calendar_events.values()) if isinstance(calendar_events, dict) else False
        if not weeklyplans and not items and not has_calendar:
            return False

        return True

    async def async_shutdown(self) -> None:
        return None
