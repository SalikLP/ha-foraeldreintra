"""Login-flow: bevar partnerSp fra SSO-redirect og håndtér relative form-actions / IdpError."""
import asyncio

import pytest

from custom_components.foraeldreintra.api import ForaldreIntraAuthError, ForaldreIntraClient

BASE = "https://skole.m.skoleintra.dk"
LOGIN_URL_WITH_SP = (
    f"{BASE}/Account/IdpLogin"
    "?partnerSp=urn%3Aitslearning%3Ansi%3Asaml%3A2.0%3Askole.m.skoleintra.dk"
)
PARENT_URL = f"{BASE}/parent/1/Barnitem/Index"

LOGIN_FORM_HTML = (
    '<form action="/Account/IdpLogin'
    '?partnerSp=urn%3Aitslearning%3Ansi%3Asaml%3A2.0%3Askole.m.skoleintra.dk" method="post">'
    '<input name="__RequestVerificationToken" type="hidden" value="tok123" />'
    '<input name="RoleType" type="hidden" value="Parent" />'
    "</form>"
)
SAML_FORM_HTML = (
    '<form action="/sso/acs" method="post">'
    '<input name="SAMLResponse" value="abc" />'
    "</form>"
)
IDP_ERROR_FORM_HTML = (
    '<form action="/sso/IdpError" method="post">'
    '<input name="error" value="missing_partner_sp" />'
    "</form>"
)


class _FakeResp:
    def __init__(self, url: str, body: str, status: int = 200):
        self.url = url
        self._body = body
        self.status = status

    async def text(self) -> str:
        return self._body

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc, tb):
        return False


class _FakeSession:
    def __init__(self, get_responses, post_responses):
        self._get_responses = list(get_responses)
        self._post_responses = list(post_responses)
        self.calls: list[tuple[str, str, dict | None]] = []

    def get(self, url, **kwargs):
        self.calls.append(("GET", url, None))
        return self._get_responses.pop(0)

    def post(self, url, data=None, **kwargs):
        self.calls.append(("POST", url, data))
        return self._post_responses.pop(0)


class TestLoginFlow:
    def test_posts_to_redirected_action_with_partner_sp_and_resolves_relative_saml_action(self):
        session = _FakeSession(
            get_responses=[_FakeResp(LOGIN_URL_WITH_SP, LOGIN_FORM_HTML)],
            post_responses=[
                _FakeResp("https://idp.m.skoleintra.dk/sso/post", SAML_FORM_HTML),
                _FakeResp(PARENT_URL, "<html>parent</html>"),
            ],
        )
        client = ForaldreIntraClient(session=session, username="u", password="p", school_url=BASE)
        asyncio.run(client.login())

        assert session.calls[0] == ("GET", BASE, None)
        assert session.calls[1][0] == "POST"
        assert session.calls[1][1] == LOGIN_URL_WITH_SP
        assert session.calls[2] == (
            "POST",
            "https://idp.m.skoleintra.dk/sso/acs",
            {"SAMLResponse": "abc"},
        )
        assert client._home_url == PARENT_URL

    def test_idp_error_form_raises_auth_error_instead_of_invalid_url(self):
        session = _FakeSession(
            get_responses=[_FakeResp(LOGIN_URL_WITH_SP, LOGIN_FORM_HTML)],
            post_responses=[_FakeResp(LOGIN_URL_WITH_SP, IDP_ERROR_FORM_HTML)],
        )
        client = ForaldreIntraClient(session=session, username="u", password="p", school_url=BASE)

        with pytest.raises(ForaldreIntraAuthError, match="IdP-fejl"):
            asyncio.run(client.login())

        assert len(session.calls) == 2

    def test_rejected_credentials_re_rendering_login_form_raises_auth_error(self):
        session = _FakeSession(
            get_responses=[_FakeResp(LOGIN_URL_WITH_SP, LOGIN_FORM_HTML)],
            post_responses=[_FakeResp(LOGIN_URL_WITH_SP, LOGIN_FORM_HTML)],
        )
        client = ForaldreIntraClient(session=session, username="u", password="bad", school_url=BASE)

        with pytest.raises(ForaldreIntraAuthError, match="Login afvist"):
            asyncio.run(client.login())

    def test_already_logged_in_base_url_skips_post(self):
        session = _FakeSession(
            get_responses=[_FakeResp(PARENT_URL, "<html>parent</html>")],
            post_responses=[],
        )
        client = ForaldreIntraClient(session=session, username="u", password="p", school_url=BASE)
        asyncio.run(client.login())

        assert session.calls == [("GET", BASE, None)]
        assert client._home_url == PARENT_URL

    def test_fallback_and_bare_action_still_include_partner_sp(self):
        bare_form_html = (
            '<form action="/Account/IdpLogin" method="post">'
            '<input name="__RequestVerificationToken" type="hidden" value="tok123" />'
            "</form>"
        )
        session = _FakeSession(
            get_responses=[
                _FakeResp(BASE, "<html>no token here</html>"),
                _FakeResp(LOGIN_URL_WITH_SP, bare_form_html),
            ],
            post_responses=[
                _FakeResp("https://idp.m.skoleintra.dk/sso/post", SAML_FORM_HTML),
                _FakeResp(PARENT_URL, "<html>parent</html>"),
            ],
        )
        client = ForaldreIntraClient(session=session, username="u", password="p", school_url=BASE)
        asyncio.run(client.login())

        assert session.calls[0] == ("GET", BASE, None)
        assert session.calls[1] == ("GET", LOGIN_URL_WITH_SP, None)
        assert session.calls[2][0] == "POST"
        assert session.calls[2][1] == LOGIN_URL_WITH_SP
