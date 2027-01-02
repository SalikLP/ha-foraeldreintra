"""Tests for SkoleIntra FullCalendar EventSources extraction and JSON parsing."""
import asyncio
from datetime import datetime, timedelta, timezone
import json
from unittest.mock import MagicMock, patch
from urllib.parse import parse_qsl, urlsplit

import pytest

from custom_components.foraeldreintra.api import (
    Child,
    ForaldreIntraAuthError,
    ForaldreIntraClient,
    ForaldreIntraError,
)
from custom_components.foraeldreintra.api_parser import (
    _extract_calendar_event_sources,
    _parse_calendar_events,
)
from custom_components.foraeldreintra.sensor import (
    ForaeldreIntraChildCalendarSensor,
    ForaeldreIntraChildWeekplanScheduleSensor,
)


SAMPLE_CALENDAR_HTML = """
<html><body>
<div id="sk-filterpane" data-clientlogic-settings-CalendarFilter='{"CalendarFilterClientLogicModel":{"DepId":["0","2"]}}'></div>
<script>
NewSkoleIntra.Calendar.Init({"CalendarModel":{"EventSources":[
  {"EventSourceType":1,"Name":"Lessons","Url":"/parent/3051/Minik/calendareventsource/LessonsEvents?className=04C","RequestType":"GET"},
  {"EventSourceType":0,"Name":"Activity","Url":"/parent/3051/Minik/calendareventsource/ActivitiesEvents","RequestType":"GET"},
  {"EventSourceType":6,"Name":"School","Url":"/parent/3051/Minik/calendareventsource/SchoolEvents","RequestType":"GET"}
]},"OtherKey":"value"});
</script>
</body></html>
"""


class TestExtractCalendarEventSources:
    def test_extracts_sources_and_department_ids(self):
        sources, dep_ids = _extract_calendar_event_sources(SAMPLE_CALENDAR_HTML)
        assert [s["name"] for s in sources] == ["Lessons", "Activity", "School"]
        assert sources[0]["url"] == "/parent/3051/Minik/calendareventsource/LessonsEvents?className=04C"
        assert dep_ids == ["0", "2"]

    def test_empty_html_returns_defaults(self):
        sources, dep_ids = _extract_calendar_event_sources("")
        assert sources == []
        assert dep_ids == ["0"]


class TestParseCalendarEvents:
    def test_parses_lesson_event(self):
        raw = [
            {
                "id": "1_abc",
                "type": 1,
                "title": "IDR",
                "lessonName": "IDR",
                "lessonClassName": "4C",
                "location": ["Hal"],
                "description": "",
                "substitutionExtraTitle": "",
                "allDay": False,
                "start": "2027-01-11T08:15:00.0000000",
                "end": "2027-01-11T09:00:00.0000000",
            }
        ]
        events = _parse_calendar_events(raw, source_name="Lessons")
        assert len(events) == 1
        assert events[0] == {
            "id": "1_abc",
            "summary": "IDR",
            "date": "2027-01-11",
            "end_date": "2027-01-11",
            "start": "08:15",
            "end": "09:00",
            "all_day": False,
            "source": "lessons",
            "location": "Hal",
            "class_name": "4C",
        }

    def test_parses_all_day_event_with_exclusive_midnight_end(self):
        raw = [
            {
                "id": "6_hol",
                "type": 6,
                "title": "Juleferie",
                "description": "<p>God ferie</p>",
                "location": [""],
                "allDay": True,
                "start": "2027-01-04T00:00:00.0000000",
                "end": "2027-01-05T00:00:00.0000000",
            }
        ]
        events = _parse_calendar_events(raw, source_name="School")
        assert len(events) == 1
        assert events[0]["date"] == "2027-01-04"
        assert events[0]["end_date"] == "2027-01-04"
        assert events[0]["all_day"] is True
        assert events[0]["source"] == "school"
        assert events[0]["description"] == "God ferie"
        assert "location" not in events[0]

    def test_parses_multiday_all_day_event(self):
        raw = [
            {
                "id": "0_trip",
                "type": 0,
                "title": "Lejrskole",
                "allDay": True,
                "start": "2027-01-06T00:00:00.0000000",
                "end": "2027-01-09T00:00:00.0000000",
            }
        ]
        events = _parse_calendar_events(raw, source_name="Activity")
        assert events[0]["date"] == "2027-01-06"
        assert events[0]["end_date"] == "2027-01-08"

    def test_non_list_returns_empty(self):
        assert _parse_calendar_events(None) == []
        assert _parse_calendar_events({}) == []


class TestGetCalendarEventsForChildren:
    def test_fetches_and_merges_sources(self):
        client = ForaldreIntraClient(
            session=MagicMock(),
            username="u",
            password="p",
            school_url="https://holbaekrealskolen.m.skoleintra.dk",
        )
        requested_urls: list[str] = []

        async def fake_get_text(url: str) -> str:
            requested_urls.append(url)
            if url.endswith("/calendar/myCalendar"):
                return SAMPLE_CALENDAR_HTML
            if "LessonsEvents" in url:
                return json.dumps([
                    {
                        "id": "1_1",
                        "type": 1,
                        "title": "DAN",
                        "lessonClassName": "4C",
                        "location": ["4c"],
                        "allDay": False,
                        "start": "2027-01-05T08:15:00.0000000",
                        "end": "2027-01-05T09:00:00.0000000",
                    }
                ])
            if "SchoolEvents" in url:
                return json.dumps([
                    {
                        "id": "6_1",
                        "type": 6,
                        "title": "Terminsprøve",
                        "allDay": True,
                        "start": "2027-01-05T00:00:00.0000000",
                        "end": "2027-01-06T00:00:00.0000000",
                    }
                ])
            return "[]"

        client._get_text = fake_get_text  # type: ignore[method-assign]
        now = datetime(2027, 1, 2, 14, 0, tzinfo=timezone.utc)
        result = asyncio.run(
            client.get_calendar_events_for_children([Child(id="3051", name="Minik")], now=now)
        )

        assert "Minik" in result
        events = result["Minik"]
        assert len(events) == 2
        # All-day event sorts before timed event on same date
        assert events[0]["summary"] == "Terminsprøve"
        assert events[0]["all_day"] is True
        assert events[1]["summary"] == "DAN"
        assert any("className=04C" in u and "start=" in u and "end=" in u for u in requested_urls)

    def test_local_monday_window_does_not_shift_back_on_monday_morning(self):
        client = ForaldreIntraClient(
            session=MagicMock(),
            username="u",
            password="p",
            school_url="https://holbaekrealskolen.m.skoleintra.dk",
        )
        requested_urls: list[str] = []

        async def fake_get_text(url: str) -> str:
            requested_urls.append(url)
            if url.endswith("/calendar/myCalendar"):
                return SAMPLE_CALENDAR_HTML
            return "[]"

        client._get_text = fake_get_text  # type: ignore[method-assign]
        # Monday 2027-01-04 00:30 CET (UTC+1) == Sunday 2027-01-03 23:30 UTC
        cet = timezone(timedelta(hours=1))
        now = datetime(2027, 1, 4, 0, 30, tzinfo=cet)
        asyncio.run(
            client.get_calendar_events_for_children([Child(id="3051", name="Minik")], now=now)
        )

        source_urls = [u for u in requested_urls if "LessonsEvents" in u]
        assert len(source_urls) == 1
        query = dict(parse_qsl(urlsplit(source_urls[0]).query))
        expected_monday = datetime(2027, 1, 4, 0, 0, tzinfo=cet)
        expected_end = expected_monday + timedelta(days=15)
        assert int(query["start"]) == int(expected_monday.timestamp())
        assert int(query["end"]) == int(expected_end.timestamp())

    def test_auth_error_on_calendar_page_propagates(self):
        client = ForaldreIntraClient(
            session=MagicMock(),
            username="u",
            password="p",
            school_url="https://holbaekrealskolen.m.skoleintra.dk",
        )

        async def fake_get_text(url: str) -> str:
            raise ForaldreIntraAuthError("Adgang nægtet")

        client._get_text = fake_get_text  # type: ignore[method-assign]
        with pytest.raises(ForaldreIntraAuthError):
            asyncio.run(
                client.get_calendar_events_for_children([Child(id="3051", name="Minik")])
            )

    def test_auth_error_on_event_source_propagates(self):
        client = ForaldreIntraClient(
            session=MagicMock(),
            username="u",
            password="p",
            school_url="https://holbaekrealskolen.m.skoleintra.dk",
        )

        async def fake_get_text(url: str) -> str:
            if url.endswith("/calendar/myCalendar"):
                return SAMPLE_CALENDAR_HTML
            if "ActivitiesEvents" in url:
                raise ForaldreIntraAuthError("Session udløbet")
            return "[]"

        client._get_text = fake_get_text  # type: ignore[method-assign]
        with pytest.raises(ForaldreIntraAuthError):
            asyncio.run(
                client.get_calendar_events_for_children([Child(id="3051", name="Minik")])
            )

    def test_non_auth_error_on_single_source_returns_other_sources(self):
        client = ForaldreIntraClient(
            session=MagicMock(),
            username="u",
            password="p",
            school_url="https://holbaekrealskolen.m.skoleintra.dk",
        )

        async def fake_get_text(url: str) -> str:
            if url.endswith("/calendar/myCalendar"):
                return SAMPLE_CALENDAR_HTML
            if "SchoolEvents" in url:
                raise ForaldreIntraError("HTTP 500")
            if "LessonsEvents" in url:
                return json.dumps([
                    {
                        "id": "1_1",
                        "type": 1,
                        "title": "MAT",
                        "allDay": False,
                        "start": "2027-01-05T08:15:00.0000000",
                        "end": "2027-01-05T09:00:00.0000000",
                    }
                ])
            return "[]"

        client._get_text = fake_get_text  # type: ignore[method-assign]
        result = asyncio.run(
            client.get_calendar_events_for_children([Child(id="3051", name="Minik")])
        )
        assert [ev["summary"] for ev in result["Minik"]] == ["MAT"]


class TestChildWeekplanHelper:
    def test_decodes_only_matching_child_and_resolves_class_fallback(self):
        coordinator = MagicMock()
        coordinator.data = {
            "weeklyplans": {
                "Minik": {"week": "Uge 1", "class_or_group": "4C"},
                "AndetBarn": {"week": "Uge 1", "class_or_group": "2A"},
            },
            "calendar_events": {"Minik": []},
            "last_success": "2027-01-04T08:00:00+00:00",
        }
        entry = MagicMock(entry_id="e1", options={})

        cal_sensor = ForaeldreIntraChildCalendarSensor(coordinator, entry, "Minik")
        sched_sensor = ForaeldreIntraChildWeekplanScheduleSensor(coordinator, entry, "Minik")

        with patch(
            "custom_components.foraeldreintra.sensor._decode_weekplan",
            side_effect=lambda p: dict(p),
        ) as decode_mock:
            assert cal_sensor._get_class_or_group([]) == "4C"
            assert decode_mock.call_count == 1

            raw_plan = sched_sensor._get_raw_plan()
            assert raw_plan["class_or_group"] == "4C"
            assert decode_mock.call_count == 2

        # Event class_name takes precedence over weekplan fallback
        assert cal_sensor._get_class_or_group([{"class_name": "4C-ev"}]) == "4C-ev"
