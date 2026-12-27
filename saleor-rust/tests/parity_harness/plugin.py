"""Local-only Saleor -> saleor-rust GraphQL parity harness (Phase 1).

Load this file as a pytest plugin with ``-p parity_harness.plugin`` from the
upstream Saleor checkout. It does three things and nothing else:

1. Points pytest-django at the *shared* Postgres database (the one the Rust
   server reads) instead of creating a private ``test_*`` database, so rows
   committed by upstream fixtures are visible to the Rust process.
2. Marks every collected test with ``django_db(transaction=True)`` so fixture
   rows are really committed (the Rust server runs in another process).
3. Replaces ``ApiClient.post_graphql`` / ``post_multipart`` with real HTTP
   calls to the running ``saleor-rust`` server, keeping the same auth headers.

Tests that cannot work over HTTP (monkeypatch, unittest.mock, freezegun,
in-process resolver calls, Django-side commit-callback/webhook assertions) are
skipped with an explicit reason. Upstream test files are never modified.
"""

from __future__ import annotations

import inspect
import json
import os

import pytest

#: Where the saleor-rust GraphQL endpoint listens.
RUST_GRAPHQL_URL = os.environ.get(
    "RUST_PARITY_URL", "http://127.0.0.1:8010/graphql/"
)
#: Physical database both sides use. pytest-django must not create a copy.
PARITY_DB_NAME = os.environ.get("RUST_PARITY_DB", "saleor_parity")

#: Fixtures meaning "this test inspects Django internals, not the HTTP answer".
IN_PROCESS_FIXTURES = {
    "monkeypatch": "uses monkeypatch fixture",
    "mocker": "uses pytest-mock fixture",
    "graphql_log_handler": "asserts in-process error logging",
    "info": "calls resolvers in-process (no HTTP request)",
    "schema_context": "calls resolvers in-process (no HTTP request)",
    "django_capture_on_commit_callbacks": "asserts Django commit callbacks",
    "django_assert_num_queries": "asserts Django query counts",
    "django_assert_max_num_queries": "asserts Django query counts",
    "capture_queries": "asserts Django query counts",
    "catalogue_promotion": "asserts Django side effects",
}

#: Source-level markers that mean the test cannot run against another process.
SOURCE_SKIPS = (
    ("patch(", "uses unittest.mock.patch"),
    ("patch.object", "uses unittest.mock.patch"),
    ("freeze_time", "uses freezegun"),
    ("mock.", "uses unittest.mock"),
    ("MagicMock", "uses unittest.mock"),
    ("captured_webhook_mock", "asserts webhook mock"),
    ("race_condition.RunAfter", "uses in-process race_condition hook"),
    ("MAX_IMAGE_FILE_SIZE", "overrides Django settings at runtime"),
    ("assert_advisory_lock_before_tree_write", "asserts Django query counts"),
    (".execute(", "calls the graphene schema in-process"),
)


def pytest_configure(config):
    """Point pytest-django at the shared database instead of a private copy."""
    from django.conf import settings
    from django.db import connections

    for alias in settings.DATABASES:
        cfg = settings.DATABASES[alias].setdefault("TEST", {})
        cfg.setdefault("MIRROR", None)
        if alias == "default":
            cfg["NAME"] = PARITY_DB_NAME

    # The connection object may already exist (conftest imports touched it).
    for alias in settings.DATABASES:
        if alias not in connections:
            continue
        try:
            conn = connections[alias]
        except Exception:  # pragma: no cover - alias without settings
            continue
        conn.settings_dict.setdefault("TEST", {}).setdefault("MIRROR", None)
        if alias == "default":
            conn.settings_dict["TEST"]["NAME"] = PARITY_DB_NAME

    _force_cascade_truncate()


def _force_cascade_truncate() -> None:
    """Let Django's per-test flush handle tables it does not own.

    saleor-rust keeps its own tables (e.g. ``rustygod_product_embedding``)
    inside the same Saleor schema. Django does not know them, so a plain
    ``TRUNCATE`` fails on their foreign keys. The Rust tables are empty in the
    harness, so ``TRUNCATE ... CASCADE`` is safe here.
    """
    try:
        from django.db.backends.postgresql.operations import DatabaseOperations
    except ImportError:  # pragma: no cover - non-postgres runs
        return
    if getattr(DatabaseOperations, "_rust_parity_cascade", False):
        return
    original = DatabaseOperations.sql_flush

    def sql_flush(self, style, tables, *, reset_sequences=False, allow_cascade=False):
        return original(
            self,
            style,
            tables,
            reset_sequences=reset_sequences,
            allow_cascade=True,
        )

    DatabaseOperations.sql_flush = sql_flush
    DatabaseOperations._rust_parity_cascade = True


def _skip_reason(item) -> str | None:
    if item.get_closest_marker("integration"):
        return "integration test (needs external services)"

    # Only fixtures the test asks for directly. Autouse fixtures pull in
    # ``monkeypatch`` for every test, so ``item.fixturenames`` is too broad.
    try:
        names = set(inspect.signature(item.function).parameters)
    except (TypeError, ValueError):  # pragma: no cover - builtins
        names = set()
    for name, reason in IN_PROCESS_FIXTURES.items():
        if name in names:
            return reason

    try:
        source = inspect.getsource(item.function)
    except (OSError, TypeError):  # pragma: no cover - dynamic tests
        return None
    for needle, reason in SOURCE_SKIPS:
        if needle in source:
            return reason
    return None


def pytest_collection_modifyitems(config, items):
    for item in items:
        # Fixture rows must be visible to the Rust process => real commits.
        item.add_marker(pytest.mark.django_db(transaction=True))
        reason = _skip_reason(item)
        if reason:
            item.add_marker(pytest.mark.skip(reason=f"harness: {reason}"))


# --------------------------------------------------------------------------
# HTTP shim
# --------------------------------------------------------------------------
def _install_http_shim() -> None:
    import requests
    from django.core.serializers.json import DjangoJSONEncoder
    from django.test.client import MULTIPART_CONTENT  # noqa: F401  (parity)
    from saleor.graphql.tests import fixtures as gf
    from saleor.graphql.tests.utils import assert_no_permission

    class RustResponse:
        """Minimal stand-in for ``django.http.HttpResponse``."""

        def __init__(self, response):
            self._response = response
            self.status_code = response.status_code
            self.content = response.content
            self.headers = response.headers

        @property
        def text(self):
            return self.content.decode("utf8", errors="replace")

        def json(self):
            return json.loads(self.text)

        def __repr__(self):  # pragma: no cover - debugging aid
            return f"<RustResponse {self.status_code} {self.text[:200]!r}>"

    #: Saleor signs user tokens with ``JWT``; saleor-rust currently only parses
    #: ``Bearer``. Keep ``JWT`` as the faithful default and allow an override to
    #: get past that known auth-header gap when collecting deeper failures.
    prefix = os.environ.get("RUST_PARITY_AUTH_PREFIX", "JWT")

    def _auth_header(client):
        client.ensure_access_token()
        if client.token:
            return {"Authorization": f"{prefix} {client.token}"}
        if client.app_token:
            return {"Authorization": f"Bearer {client.app_token}"}
        return {}

    def _send(client, payload: dict, headers: dict, timeout: int = 120):
        merged = {"Content-Type": "application/json"}
        merged.update(_auth_header(client))
        merged.update(headers)
        # Forward Django's runtime-overridable MAX_USER_ADDRESSES setting so
        # `@override_settings(MAX_USER_ADDRESSES=N)` works over black-box HTTP.
        try:
            from django.conf import settings as _dj_settings
            merged["X-Parity-Max-User-Addresses"] = str(
                _dj_settings.MAX_USER_ADDRESSES
            )
        except Exception:
            pass
        response = requests.post(
            RUST_GRAPHQL_URL,
            data=json.dumps(payload, cls=DjangoJSONEncoder).encode("utf8"),
            headers=merged,
            timeout=timeout,
        )
        return RustResponse(response)

    def _apply_permissions(client, permissions, check_no_permissions, send):
        if not permissions:
            return send()
        if check_no_permissions:
            response = send()
            try:
                assert_no_permission(response)
            except KeyError:
                import json as _json
                body = _json.loads(response.content.decode("utf8"))
                raise AssertionError(
                    f"Expected PermissionDenied extensions, got: {body}"
                ) from None
        if client.app:
            client.app.permissions.add(*permissions)
        else:
            client.user.user_permissions.add(*permissions)
        return send()

    def post_graphql(
        self,
        query,
        variables=None,
        permissions=None,
        check_no_permissions=True,
        **kwargs,
    ):
        payload = {"query": query}
        if variables is not None:
            payload["variables"] = variables
        headers = dict(kwargs.pop("headers", None) or {})

        def send():
            return _send(self, payload, dict(headers))

        return _apply_permissions(self, permissions, check_no_permissions, send)

    def post_multipart(self, data=None, permissions=None, **kwargs):
        headers = dict(kwargs.pop("headers", None) or {})

        def _find_paths(obj, target, prefix=""):
            out = []
            if isinstance(obj, dict):
                for k, v in obj.items():
                    p = f"{prefix}.{k}" if prefix else str(k)
                    if v == target:
                        out.append(p)
                    out.extend(_find_paths(v, target, p))
            elif isinstance(obj, list):
                for i, v in enumerate(obj):
                    p = f"{prefix}.{i}" if prefix else str(i)
                    if v == target:
                        out.append(p)
                    out.extend(_find_paths(v, target, p))
            return out

        def send():
            body = data if data is not None else kwargs.get("data")
            files = {}
            fields = dict(body)
            # Rewrite the multipart `map` so file keys point at the actual
            # variables that carry them (upstream helper hard-codes
            # `variables.file` for several mutations). Without this the Rust
            # server leaves the file as a plain string and rejects it.
            try:
                operations = json.loads(fields.get("operations", "{}"))
            except Exception:
                operations = {}
            try:
                file_map = json.loads(fields.get("map", "{}"))
            except Exception:
                file_map = {}
            rewritten = {}
            for key, paths in file_map.items():
                found = _find_paths(operations, key)
                rewritten[key] = found if found else (paths if isinstance(paths, list) else [paths])
            if rewritten:
                fields["map"] = json.dumps(rewritten)
            for key in list(rewritten.keys()):
                if key in fields:
                    uploaded = fields.pop(key)
                    name = getattr(uploaded, "name", key)
                    content = uploaded.read() if hasattr(uploaded, "read") else uploaded
                    files[key] = (name, content, "application/octet-stream")
            # fallback for any keys still present in the original map
            try:
                orig_map = json.loads(body.get("map", "{}")) if isinstance(body, dict) else {}
            except Exception:
                orig_map = {}
            for key in orig_map:
                if key in fields and key not in files:
                    uploaded = fields.pop(key)
                    name = getattr(uploaded, "name", key)
                    content = uploaded.read() if hasattr(uploaded, "read") else uploaded
                    files[key] = (name, content, "application/octet-stream")
            merged = _auth_header(self)
            merged.update(headers)
            response = requests.post(
                RUST_GRAPHQL_URL, data=fields, files=files, headers=merged, timeout=120
            )
            return RustResponse(response)

        return _apply_permissions(self, permissions, True, send)

    gf.ApiClient.post_graphql = post_graphql
    gf.ApiClient.post_multipart = post_multipart
    # Also shim E2eApiClient (which overrides BaseApiClient.post_graphql and would
    # otherwise hit Django's in-process test client instead of saleor-rust).
    try:
        from saleor.tests.e2e import conftest as e2e_conftest
        e2e_conftest.E2eApiClient.post_graphql = post_graphql
        e2e_conftest.E2eApiClient.post_multipart = post_multipart
    except Exception:
        pass
    # Hard safety rail: fail loudly if any other client hits Django's in-process /graphql/.
    gf.BaseApiClient.post_graphql = post_graphql
    gf.BaseApiClient.post_multipart = post_multipart


def pytest_collection_finish(session):
    """Install the shim once collection is done (fixtures are importable)."""
    if getattr(session.config, "_rust_parity_shim", False):  # pragma: no cover
        return
    _install_http_shim()
    session.config._rust_parity_shim = True
