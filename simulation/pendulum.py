"""Planar double pendulum: point masses, massless rigid rods, frictionless pivots, uniform gravity.

State vector  s = [theta1, omega1, theta2, omega2]  (SI: rad, rad/s). Angles from the downward vertical,
positive counter-clockwise. Degrees are converted to radians only at the input boundary (deg2state).

Equations of motion (Euler-Lagrange, see SCIENTIFIC_METHODOLOGY.md):
  (m1+m2) L1 a1 + m2 L2 cos(d) a2 = -m2 L2 w2^2 sin(d) - (m1+m2) g sin(t1)
  m2 L1 cos(d) a1 + m2 L2 a2      =  m2 L1 w1^2 sin(d) - m2 g sin(t2)          with d = t1 - t2
Solved in closed form below (rhs) and, independently, as a 2x2 linear system (rhs_matrix) for validation.
"""
from dataclasses import dataclass, asdict, field
import math
import numpy as np
from scipy.integrate import solve_ivp

VERSION = "1.0.0"


@dataclass(frozen=True)
class Params:
    m1: float = 1.0   # kg
    m2: float = 1.0   # kg
    L1: float = 1.0   # m
    L2: float = 1.0   # m
    g: float = 9.81   # m/s^2

    def as_dict(self):
        return asdict(self)


def deg2state(theta1_deg, theta2_deg, omega1=0.0, omega2=0.0):
    """Input boundary: degrees (angles) and rad/s (angular velocities) -> SI state vector."""
    return np.array([math.radians(theta1_deg), omega1, math.radians(theta2_deg), omega2], dtype=float)


def rhs(t, s, p: Params):
    """Closed-form angular accelerations. Works on shape (4,) or (4, N) arrays (vectorized ensembles)."""
    t1, w1, t2, w2 = s
    m1, m2, L1, L2, g = p.m1, p.m2, p.L1, p.L2, p.g
    d = t1 - t2
    sd, cd = np.sin(d), np.cos(d)
    den = 2 * m1 + m2 - m2 * np.cos(2 * d)
    a1 = (-g * (2 * m1 + m2) * np.sin(t1) - m2 * g * np.sin(t1 - 2 * t2)
          - 2 * sd * m2 * (w2 * w2 * L2 + w1 * w1 * L1 * cd)) / (L1 * den)
    a2 = (2 * sd * (w1 * w1 * L1 * (m1 + m2) + g * (m1 + m2) * np.cos(t1) + w2 * w2 * L2 * m2 * cd)) / (L2 * den)
    return np.array([w1, a1, w2, a2])


def rhs_matrix(t, s, p: Params):
    """Independent formulation: solve the Lagrangian mass-matrix system numerically (validation only)."""
    t1, w1, t2, w2 = s
    m1, m2, L1, L2, g = p.m1, p.m2, p.L1, p.L2, p.g
    d = t1 - t2
    M = np.array([[(m1 + m2) * L1, m2 * L2 * math.cos(d)],
                  [m2 * L1 * math.cos(d), m2 * L2]])
    f = np.array([-m2 * L2 * w2 * w2 * math.sin(d) - (m1 + m2) * g * math.sin(t1),
                  m2 * L1 * w1 * w1 * math.sin(d) - m2 * g * math.sin(t2)])
    a1, a2 = np.linalg.solve(M, f)
    return np.array([w1, a1, w2, a2])


def energy(s, p: Params):
    """Total mechanical energy (J). Zero of potential at the pivot. s: (4,) or (4, N...)."""
    t1, w1, t2, w2 = s
    m1, m2, L1, L2, g = p.m1, p.m2, p.L1, p.L2, p.g
    T = 0.5 * (m1 + m2) * L1 ** 2 * w1 ** 2 + 0.5 * m2 * L2 ** 2 * w2 ** 2 + m2 * L1 * L2 * w1 * w2 * np.cos(t1 - t2)
    V = -(m1 + m2) * g * L1 * np.cos(t1) - m2 * g * L2 * np.cos(t2)
    return T + V


def cartesian(s, p: Params):
    """Positions of both bobs. y is up (pivot at origin, hanging bob has y<0). Returns x1, y1, x2, y2."""
    t1, t2 = s[0], s[2]
    x1 = p.L1 * np.sin(t1)
    y1 = -p.L1 * np.cos(t1)
    x2 = x1 + p.L2 * np.sin(t2)
    y2 = y1 - p.L2 * np.cos(t2)
    return x1, y1, x2, y2


def wrap(a):
    """Wrap angle(s) into (-pi, pi]."""
    return np.arctan2(np.sin(a), np.cos(a))


REF_SOLVER = dict(method="DOP853", rtol=1e-10, atol=1e-12)
TIGHT_SOLVER = dict(method="DOP853", rtol=1e-12, atol=1e-14)


def simulate(s0, p: Params, t_end, dt_out, solver=None, formulation="closed"):
    """Reference integration with SciPy (DOP853 by default). Returns t (n,), S (4, n)."""
    solver = dict(REF_SOLVER if solver is None else solver)
    f = rhs if formulation == "closed" else rhs_matrix
    n = int(round(t_end / dt_out)) + 1
    t_eval = np.linspace(0.0, n * dt_out - dt_out, n)
    sol = solve_ivp(f, (0.0, t_eval[-1]), np.asarray(s0, float), t_eval=t_eval, args=(p,), dense_output=False, **solver)
    if not sol.success:
        raise RuntimeError(sol.message)
    return sol.t, sol.y


def rk4(s0, p: Params, t_end, h, dt_out):
    """Fixed-step classical RK4 (the browser integrator, mirrored in app/js/physics.js). Vectorized over (4, N)."""
    s = np.array(s0, float)
    steps_per_out = int(round(dt_out / h))
    n_out = int(round(t_end / dt_out)) + 1
    out = np.empty((n_out,) + s.shape)
    out[0] = s
    for k in range(1, n_out):
        for _ in range(steps_per_out):
            k1 = rhs(0, s, p)
            k2 = rhs(0, s + 0.5 * h * k1, p)
            k3 = rhs(0, s + 0.5 * h * k2, p)
            k4 = rhs(0, s + h * k3, p)
            s = s + (h / 6.0) * (k1 + 2 * k2 + 2 * k3 + k4)
        out[k] = s
    t = np.arange(n_out) * dt_out
    return t, np.moveaxis(out, 0, -1)   # (4, [N,] n_out)


def endpoint_separation(SA, SB, p: Params):
    """Distance (m) between the two outer bobs over time."""
    _, _, xa, ya = cartesian(SA, p)
    _, _, xb, yb = cartesian(SB, p)
    return np.hypot(xa - xb, ya - yb)


def state_distance(SA, SB, p: Params):
    """Normalized phase-space distance used for sensitivity metrics (dimensionless).
    Angles are compared after wrapping; angular velocities are scaled by the small-oscillation
    frequency scale w0 = sqrt(g / L1) so all four components are O(1) quantities."""
    w0 = math.sqrt(p.g / p.L1)
    d1 = wrap(SA[0] - SB[0]); d2 = wrap(SA[2] - SB[2])
    e1 = (SA[1] - SB[1]) / w0; e2 = (SA[3] - SB[3]) / w0
    return np.sqrt(d1 * d1 + d2 * d2 + e1 * e1 + e2 * e2)


def first_crossing(t, x, thr):
    """First time x >= thr, linearly interpolated; None if never reached."""
    idx = np.nonzero(x >= thr)[0]
    if len(idx) == 0:
        return None
    i = idx[0]
    if i == 0:
        return float(t[0])
    f = (thr - x[i - 1]) / (x[i] - x[i - 1])
    return float(t[i - 1] + f * (t[i] - t[i - 1]))
