"""Automatic SUAVE 2.5.2 + OpenVSP C++ compatibility layer for Python 3.12+ / SciPy 1.14+."""
import collections
import collections.abc
import sys
import warnings

warnings.filterwarnings("ignore")

for _attr in ("Iterable", "Iterator", "Mapping", "MutableMapping", "Sequence", "MutableSequence", "Callable", "Set", "MutableSet"):
    if not hasattr(collections, _attr) and hasattr(collections.abc, _attr):
        setattr(collections, _attr, getattr(collections.abc, _attr))

try:
    import numpy as _np
    for _k, _v in (("float", float), ("int", int), ("bool", bool), ("complex", complex), ("object", object)):
        if not hasattr(_np, _k):
            setattr(_np, _k, _v)
    if not hasattr(_np, "trapz") and hasattr(_np, "trapezoid"):
        _np.trapz = _np.trapezoid
except Exception:
    pass

try:
    import scipy.integrate as _si
    if not hasattr(_si, "cumtrapz") and hasattr(_si, "cumulative_trapezoid"):
        _si.cumtrapz = _si.cumulative_trapezoid
    if not hasattr(_si, "simps") and hasattr(_si, "simpson"):
        _si.simps = _si.simpson
    if not hasattr(_si, "trapz") and hasattr(_si, "trapezoid"):
        _si.trapz = _si.trapezoid
    import scipy.misc as _sm
    if not hasattr(_sm, "derivative"):
        def _derivative(func, x0, dx=1.0, n=1, args=(), order=3):
            return (func(x0 + dx, *args) - func(x0 - dx, *args)) / (2.0 * dx)
        _sm.derivative = _derivative
except Exception:
    pass
