"""Scientific validation tests (unittest).  python3 -m unittest discover -s tests -v

Covers brief tests 1-5, 7, 8 (test 6, browser consistency, is tests/test_browser.py).
Results are also written to datasets/scientific_validation.json by tests/write_validation.py.
"""
import math, os, sys, unittest
import numpy as np
import sympy as sp

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from simulation.pendulum import (Params, deg2state, rhs, rhs_matrix, energy, cartesian, simulate, rk4,
                                 endpoint_separation, first_crossing, REF_SOLVER, TIGHT_SOLVER)

P = Params()
HERO = deg2state(120, -10)
HERO_B = deg2state(120.001, -10)


def lagrangian_accelerations():
    """Derive the equations of motion symbolically from L = T - V (independent of the hand-written rhs)."""
    t = sp.symbols("t"); m1, m2, L1, L2, g = sp.symbols("m1 m2 L1 L2 g", positive=True)
    th1, th2 = sp.Function("th1")(t), sp.Function("th2")(t)
    x1, y1 = L1 * sp.sin(th1), -L1 * sp.cos(th1)
    x2, y2 = x1 + L2 * sp.sin(th2), y1 - L2 * sp.cos(th2)
    T = sp.Rational(1, 2) * m1 * (sp.diff(x1, t) ** 2 + sp.diff(y1, t) ** 2) + \
        sp.Rational(1, 2) * m2 * (sp.diff(x2, t) ** 2 + sp.diff(y2, t) ** 2)
    V = m1 * g * y1 + m2 * g * y2
    L = T - V
    eqs = [sp.diff(sp.diff(L, sp.diff(q, t)), t) - sp.diff(L, q) for q in (th1, th2)]
    a1, a2, w1, w2, q1, q2 = sp.symbols("a1 a2 w1 w2 q1 q2")
    rep = {sp.diff(th1, t, 2): a1, sp.diff(th2, t, 2): a2}
    eqs = [e.subs(rep) for e in eqs]
    rep2 = {sp.diff(th1, t): w1, sp.diff(th2, t): w2}
    eqs = [e.subs(rep2).subs({th1: q1, th2: q2}) for e in eqs]
    sol = sp.solve(eqs, [a1, a2], dict=True)[0]
    f = sp.lambdify((q1, w1, q2, w2, m1, m2, L1, L2, g), [sol[a1], sol[a2]], "numpy")
    return f


class TestEquations(unittest.TestCase):
    def test_closed_form_matches_symbolic_lagrangian(self):
        f = lagrangian_accelerations()
        rng = np.random.default_rng(0)
        for _ in range(200):
            s = rng.uniform([-np.pi, -8, -np.pi, -8], [np.pi, 8, np.pi, 8])
            p = Params(*rng.uniform([0.3, 0.3, 0.4, 0.4, 1.0], [3, 3, 2, 2, 25]))
            ref = f(s[0], s[1], s[2], s[3], p.m1, p.m2, p.L1, p.L2, p.g)
            got = rhs(0, s, p)
            np.testing.assert_allclose(got[[1, 3]], ref, rtol=1e-9, atol=1e-9)
            np.testing.assert_allclose(rhs_matrix(0, s, p), got, rtol=1e-9, atol=1e-9)


class TestValidation(unittest.TestCase):
    # Test 1 - identical initial conditions
    def test_identical_initial_conditions(self):
        t, A = simulate(HERO, P, 30, 0.01)
        _, B = simulate(HERO.copy(), P, 30, 0.01)
        self.assertEqual(np.abs(A - B).max(), 0.0)   # deterministic: bit-for-bit identical

    # Test 2 - energy conservation
    def test_energy_conservation(self):
        t, S = simulate(HERO, P, 60, 0.01, TIGHT_SOLVER)
        E = energy(S, P); E0 = E[0]
        scale = P.m1 * P.g * P.L1 + P.m2 * P.g * (P.L1 + P.L2)   # E0 is ~0.15 J, so normalize by a physical scale
        drift = np.abs(E - E0).max()
        self.assertLess(drift / scale, 1e-6, f"max drift {drift:.3e} J")
        t, S = simulate(HERO, P, 60, 0.01, REF_SOLVER)
        self.assertLess(np.abs(energy(S, P) - E0).max() / scale, 1e-6)

    # Test 3 - small-angle behaviour: matches the linearized normal modes
    def test_small_angle_normal_modes(self):
        a = 1e-3
        # for m1 = m2, L1 = L2: modes w^2 = (2 -+ sqrt 2) g/L with shapes theta2/theta1 = +-sqrt 2
        for sign, w2 in ((+1, (2 - math.sqrt(2)) * P.g / P.L1), (-1, (2 + math.sqrt(2)) * P.g / P.L1)):
            s0 = np.array([a, 0, sign * math.sqrt(2) * a, 0])
            t, S = simulate(s0, P, 10, 0.01)
            pred = a * np.cos(math.sqrt(w2) * t)
            self.assertLess(np.abs(S[0] - pred).max(), 2e-3 * a + 1e-8)
        # low energy (10/10 deg): bounded, regular, perturbation stays tiny
        t, A = simulate(deg2state(10, 10), P, 60, 0.01, TIGHT_SOLVER)
        _, B = simulate(deg2state(10.001, 10), P, 60, 0.01, TIGHT_SOLVER)
        self.assertLess(np.abs(A[0]).max(), math.radians(25))
        self.assertLess(endpoint_separation(A, B, P).max(), 1e-3)

    # Test 4 - equilibrium
    def test_equilibrium(self):
        t, S = simulate(np.zeros(4), P, 60, 0.1)
        self.assertEqual(np.abs(S).max(), 0.0)
        t, S = rk4(np.zeros(4), P, 10, 1e-3, 0.1)
        self.assertEqual(np.abs(S).max(), 0.0)

    # Test 5 - convergence: the divergence is physical, not a solver artifact
    def test_convergence(self):
        dt = 0.01
        res = {}
        for name, solver in (("dop853_1e-10", REF_SOLVER), ("dop853_1e-12", TIGHT_SOLVER),
                             ("dop853_1e-13", dict(method="DOP853", rtol=1e-13, atol=1e-15)),
                             ("radau_1e-11", dict(method="Radau", rtol=1e-11, atol=1e-13))):
            t, A = simulate(HERO, P, 20, dt, solver)
            _, B = simulate(HERO_B, P, 20, dt, solver)
            res[name] = (A, B, first_crossing(t, endpoint_separation(A, B, P), 0.10))
        times = [v[2] for v in res.values()]
        self.assertTrue(all(x is not None for x in times))
        self.assertLess(max(times) - min(times), 0.02, f"10 cm crossing differs between solvers: {times}")
        # solver-to-solver error on the SAME initial condition is far below the physical separation
        A12 = res["dop853_1e-12"][0]; A13 = res["dop853_1e-13"][0]
        sep_phys = endpoint_separation(res["dop853_1e-13"][0], res["dop853_1e-13"][1], P)
        num = endpoint_separation(A12, A13, P)
        k = int(12 / dt)
        self.assertLess(num[:k].max(), 1e-4)
        self.assertGreater(sep_phys[k], 100 * num[:k].max())
        # fixed-step RK4 converges at 4th order on the hero pair before divergence
        e = []
        for h in (4e-3, 2e-3, 1e-3):       # (h = 8e-3 is unstable for this energetic state: browser uses 1e-3)
            _, R = rk4(HERO, P, 1, h, 0.1)
            e.append(np.abs(R[:, -1] - res["dop853_1e-13"][0][:, 100]).max())
        self.assertGreater(e[0] / e[1], 12); self.assertGreater(e[1] / e[2], 12)

    # Test 7 - coordinate conversion and constant rod lengths
    def test_coordinates(self):
        x1, y1, x2, y2 = cartesian(np.array([0, 0, 0, 0.0]), P)
        self.assertAlmostEqual(y2, -2.0); self.assertAlmostEqual(x2, 0.0)
        x1, y1, x2, y2 = cartesian(np.array([math.pi / 2, 0, 0, 0.0]), P)
        self.assertAlmostEqual(x1, 1.0); self.assertAlmostEqual(y2, -1.0)
        t, S = simulate(HERO, P, 30, 0.01)
        x1, y1, x2, y2 = cartesian(S, P)
        np.testing.assert_allclose(np.hypot(x1, y1), P.L1, atol=1e-12)
        np.testing.assert_allclose(np.hypot(x2 - x1, y2 - y1), P.L2, atol=1e-12)

    # Test 8 - frame-rate independence: physics step is decoupled from output/render rate
    def test_frame_rate_independence(self):
        h = 1e-3
        _, S30 = rk4(HERO, P, 6, h, 0.1)                     # 10 samples per second
        _, S60 = rk4(HERO, P, 6, h, 0.05)                    # 20 per second
        _, S120 = rk4(HERO, P, 6, h, 0.025)                  # 40 per second
        np.testing.assert_array_equal(S30[:, -1], S60[:, -1])
        np.testing.assert_array_equal(S60[:, -1], S120[:, -1])
        np.testing.assert_array_equal(S30[:, 1], S120[:, 4])


if __name__ == "__main__":
    unittest.main(verbosity=2)
