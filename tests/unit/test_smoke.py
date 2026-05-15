"""Smoke test: package importa y versión válida."""

import solarscan_mx


def test_package_imports():
    assert solarscan_mx.__version__ == "0.1.0.dev0"


def test_subpackages_importable():
    from solarscan_mx import api, calibration, detection, economics, pv_calculation
    assert all(m is not None for m in (detection, pv_calculation, economics, api, calibration))


def test_pvlib_dependency_available():
    import pvlib
    assert pvlib.__version__
