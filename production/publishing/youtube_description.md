# We Changed an Angle by 0.001°. Everything Changed.

```
Two identical double pendulums. Same mass, same rods, same gravity, same equations. The only difference: one starts 0.001° further out. That's a gap of 0.017 mm at the tip. After 8.8 seconds they're 10 cm apart, and a few seconds later they're doing completely different things.

We simulated it properly and measured how long a prediction survives. Then we ran 500 pendulums at once, swept the starting difference from a millionth of a degree to a full degree, and mapped 65,536 starting positions to see where the pendulum is calm and where it's chaotic.

▶ Try the experiment yourself in the Chaos Lab: https://curious-byte-chaos-lab.onrender.com

What we found
• 0.001° difference → tips 10 cm apart after 8.82 s, more than 1 m apart after 11.7 s
• 0.000001° (a thousand times smaller) → still only 16.2 s
• Each 10× improvement in precision bought about 2.3 extra seconds of prediction
• Eight different solver settings agree on the timing to within 0.0001 s, so it's physics, not a computer glitch
• A gently released double pendulum stays predictable: 0.027 mm apart after a full minute

Fine print
Idealized model: point masses, massless rods, no friction or air. Simulated with SciPy DOP853 (rtol 1e-10/1e-12) and checked against seven other solver settings. Trajectories are shown only within the validated interval (17.2 s). The weather and turbulence shots are conceptual illustrations, labelled on screen; the Lorenz scene is a real simulation of the 1963 model. All numbers come from our own simulations; methods, validation and datasets are in the Chaos Lab.

Chapters
0:00 Two identical pendulums, 0.001° apart
0:23 Building the experiment
0:49 Make your prediction
1:11 The release
1:27 Watching them separate
1:44 Is it a computer glitch?
2:02 Slow-motion replay
2:21 How small can the change be?
2:50 500 pendulums, one tiny difference
3:16 Not everything is chaotic
3:37 How long can we predict?
4:04 The Chaos Atlas
4:26 Why chaos matters
4:52 Deterministic ≠ predictable
5:05 Try the Chaos Lab

Sources
• Lorenz (1963), Deterministic nonperiodic flow, J. Atmos. Sci. https://doi.org/10.1175/1520-0469(1963)020%3C0130:DNF%3E2.0.CO;2
• Shinbrot et al. (1992), Chaos in a double pendulum, Am. J. Phys. https://doi.org/10.1119/1.16860
• Levien & Tan (1993), Double pendulum: an experiment in chaos, Am. J. Phys. https://doi.org/10.1119/1.17335
• Benettin et al. (1980), Lyapunov characteristic exponents, Meccanica https://doi.org/10.1007/BF02128236
• Virtanen et al. (2020), SciPy 1.0, Nature Methods https://doi.org/10.1038/s41592-019-0686-2

Continue exploring:
▶ How Many Times Should You Shuffle a Deck? We Shuffled a Million.: https://youtu.be/KKtIaYNKsJM
▶ How Does a Map App Find the Fastest Route? We Tested 3 Ways: https://youtu.be/pAR4YlYmrDI
▶ How Does GPS Know Where You Are? We Faked Four Satellites.: https://youtu.be/qhdyEiedwP4

About Curious Byte:
Curious Byte explores science, technology and artificial intelligence through original experiments, simulations and illustrated storytelling.
We don't just explain technology. We put it to the test.
Discover. Experiment. Understand.

Subscribe: https://www.youtube.com/@CuriousByteStudios?sub_confirmation=1
Instagram: https://www.instagram.com/curiousbyte.studios/
Website: https://curiousbytestudios.blogspot.com/

#CuriousByte #physics #chaos
```
