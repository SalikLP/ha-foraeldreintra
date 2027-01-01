"""Login-flow: bevar rå percent-encoding ved SAML-redirects og håndtér relative actions / IdpError."""
import asyncio

import pytest

from custom_components.foraeldreintra.api import ForaldreIntraAuthError, ForaldreIntraClient

BASE = "https://skole.m.skoleintra.dk"
SAML_SSO_URL = (
    "https://idp.m.skoleintra.dk/sso/ssoservice"
    "?SAMLRequest=abc%2Fdef%3D%3D"
    "&SigAlg=http%3A%2F%2Fwww.w3.org%2F2000%2F09%2Fxmldsig%23rsa-sha1"
    "&Signature=sig%2B123%3D"
)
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
    def __init__(self, url: str, body: str = "", status: int = 200, location: str | None = None):
        self.url = url
        self._body = body
        self.status = status
        self.headers = {"Location": location} if location else {}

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
        assert kwargs.get("allow_redirects") is False
        self.calls.append(("GET", str(url), None))
        return self._get_responses.pop(0)

    def post(self, url, data=None, **kwargs):
        assert kwargs.get("allow_redirects") is False
        self.calls.append(("POST", str(url), data))
        return self._post_responses.pop(0)


class TestLoginFlow:
    def test_preserves_raw_saml_encoding_across_redirects_and_resolves_relative_saml_action(self):
        session = _FakeSession(
            get_responses=[
                _FakeResp(BASE, status=302, location=SAML_SSO_URL),
                _FakeResp(SAML_SSO_URL, status=302, location=LOGIN_URL_WITH_SP),
                _FakeResp(LOGIN_URL_WITH_SP, LOGIN_FORM_HTML),
                _FakeResp(
                    "https://idp.m.skoleintra.dk/sso/post",
                    SAML_FORM_HTML,
                ),
                _FakeResp(PARENT_URL, "<html>parent</html>"),
            ],
            post_responses=[
                _FakeResp(
                    LOGIN_URL_WITH_SP,
                    status=302,
                    location="https://idp.m.skoleintra.dk/sso/post",
                ),
                _FakeResp(
                    "https://idp.m.skoleintra.dk/sso/acs",
                    status=302,
                    location=PARENT_URL,
                ),
            ],
        )
        client = ForaldreIntraClient(session=session, username="u", password="p", school_url=BASE)
        asyncio.run(client.login())

        assert session.calls[0] == ("GET", BASE, None)
        # Rå percent-encoding (%3A, %2F, %2B, %3D) skal bevares uændret
        assert session.calls[1] == ("GET", SAML_SSO_URL, None)
        assert session.calls[2] == ("GET", LOGIN_URL_WITH_SP, None)
        assert session.calls[3][0] == "POST"
        assert session.calls[3][1] == LOGIN_URL_WITH_SP
        assert session.calls[4] == ("GET", "https://idp.m.skoleintra.dk/sso/post", None)
        assert session.calls[5] == (
            "POST",
            "https://idp.m.skoleintra.dk/sso/acs",
            {"SAMLResponse": "abc"},
        )
        assert session.calls[6] == ("GET", PARENT_URL, None)
        assert client._home_url == PARENT_URL

    def test_idp_error_form_raises_auth_error_instead_of_invalid_url(self):
        session = _FakeSession(
            get_responses=[
                _FakeResp(BASE, status=302, location=LOGIN_URL_WITH_SP),
                _FakeResp(LOGIN_URL_WITH_SP, LOGIN_FORM_HTML),
            ],
            post_responses=[_FakeResp(LOGIN_URL_WITH_SP, IDP_ERROR_FORM_HTML)],
        )
        client = ForaldreIntraClient(session=session, username="u", password="p", school_url=BASE)

        with pytest.raises(ForaldreIntraAuthError, match="IdP-fejl"):
            asyncio.run(client.login())

        assert len(session.calls) == 3

    def test_rejected_credentials_re_rendering_login_form_raises_auth_error(self):
        session = _FakeSession(
            get_responses=[
                _FakeResp(BASE, status=302, location=LOGIN_URL_WITH_SP),
                _FakeResp(LOGIN_URL_WITH_SP, LOGIN_FORM_HTML),
            ],
            post_responses=[_FakeResp(LOGIN_URL_WITH_SP, LOGIN_FORM_HTML)],
        )
        client = ForaldreIntraClient(session=session, username="u", password="bad", school_url=BASE)

        with pytest.raises(ForaldreIntraAuthError, match="Login afvist"):
            asyncio.run(client.login())

    def test_already_logged_in_base_url_skips_post(self):
        session = _FakeSession(
            get_responses=[
                _FakeResp(BASE, status=302, location=PARENT_URL),
                _FakeResp(PARENT_URL, "<html>parent</html>"),
            ],
            post_responses=[],
        )
        client = ForaldreIntraClient(session=session, username="u", password="p", school_url=BASE)
        asyncio.run(client.login())

        assert session.calls == [("GET", BASE, None), ("GET", PARENT_URL, None)]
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
