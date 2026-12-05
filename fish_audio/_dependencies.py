"""Check for the packages normally supplied by Hermes core."""

import importlib.util


def dependency_error() -> str | None:
    """Describe missing packages without importing them."""
    missing = [name for name in ("httpx", "websockets") if _absent(name)]
    if not missing:
        return None
    packages = " and ".join(missing)
    subject = "it is" if len(missing) == 1 else "they are"
    return (f"fish-audio needs {packages} (normally shipped with Hermes core); "
            f"{subject} missing from this Hermes environment")


def _absent(name: str) -> bool:
    try:
        return importlib.util.find_spec(name) is None
    except ValueError:  # an already-imported module without __spec__ is present
        return False
