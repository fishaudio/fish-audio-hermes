import importlib.util
import logging
import socket
import sys

import pytest


@pytest.fixture(autouse=True)
def block_network(monkeypatch):
    def reject_connection(*args, **kwargs):
        pytest.fail("Dependency check and registration must not open connections")

    monkeypatch.setattr(socket, "create_connection", reject_connection)
    monkeypatch.setattr(socket.socket, "connect", reject_connection)
    monkeypatch.setattr(socket.socket, "connect_ex", reject_connection)


@pytest.mark.parametrize("missing, packages, subject", [
    ({"httpx"}, "httpx", "it is"),
    ({"websockets"}, "websockets", "it is"),
    ({"httpx", "websockets"}, "httpx and websockets", "they are"),
])
def test_missing_dependencies_fail_registration(plugin, fake_ctx, monkeypatch, caplog, missing, packages, subject):
    find_spec = importlib.util.find_spec
    monkeypatch.setattr(importlib.util, "find_spec", lambda name: None if name in missing else find_spec(name))
    message = (f"fish-audio needs {packages} (normally shipped with Hermes core); "
               f"{subject} missing from this Hermes environment")

    with pytest.raises(RuntimeError) as error:
        plugin.register(fake_ctx)

    assert str(error.value) == message
    assert caplog.record_tuples == [("fish_audio", logging.ERROR, message)]
    assert not any(vars(fake_ctx).values())


def test_dependency_check_does_not_import_packages(monkeypatch):
    for package in ("httpx", "websockets"):
        monkeypatch.delitem(sys.modules, package, raising=False)

    from fish_audio._dependencies import dependency_error

    assert dependency_error() is None
    assert "httpx" not in sys.modules
    assert "websockets" not in sys.modules


def test_present_dependencies_allow_registration(plugin, fake_ctx):
    plugin.register(fake_ctx)

    assert [provider.name for provider in fake_ctx.tts_providers] == ["fish-audio"]
    assert [provider.name for provider in fake_ctx.stt_providers] == ["fish-audio"]
    assert fake_ctx.tools and fake_ctx.hooks and fake_ctx.skills
    assert set(fake_ctx.commands) == set(fake_ctx.cli_commands) == {"fish"}


@pytest.mark.parametrize("missing", [("httpx",), ("websockets",), ("httpx", "websockets")])
def test_really_hidden_packages_fail_on_a_fresh_load(fake_ctx, monkeypatch, missing):
    """Block the imports themselves and load a fresh copy, so a top-level import or a moved check would fail."""
    from pathlib import Path
    root = Path(__file__).resolve().parents[1]
    for name in missing:
        monkeypatch.setitem(sys.modules, name, None)
    name = "hermes_plugins_fresh_" + "_".join(missing) + ".fish_audio"
    monkeypatch.setitem(sys.modules, name.split(".")[0], type(sys)(name.split(".")[0]))
    spec = importlib.util.spec_from_file_location(name, root / "__init__.py", submodule_search_locations=[str(root)])
    module = importlib.util.module_from_spec(spec)
    monkeypatch.setitem(sys.modules, name, module)
    spec.loader.exec_module(module)
    with pytest.raises(RuntimeError, match="fish-audio needs " + " and ".join(missing)):
        module.register(fake_ctx)
    assert not any(vars(fake_ctx).values())


def test_module_without_spec_counts_as_present(monkeypatch):
    from fish_audio._dependencies import dependency_error
    monkeypatch.setitem(sys.modules, "httpx", type(sys)("httpx"))
    assert dependency_error() is None
