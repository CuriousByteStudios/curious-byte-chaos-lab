# We Changed an Angle by 0.001°. Everything Changed.

*Two identical double pendulums, one starting a thousandth of a degree further out. We simulated them properly and measured exactly when the future stops being predictable.*

<!-- DRAFT for Blogger (curiousbytestudios.blogspot.com). Do not publish without the user's go-ahead.
Post settings:
  Title: We Changed an Angle by 0.001°. Everything Changed.
  Search description: Two identical double pendulums start 0.001° apart. We simulated them and measured when prediction breaks: 8.8 s at a 10 cm tolerance.
  Labels: We Put It to the Test, Physics, Simulation
  After publishing: add the post to blog-theme/v3/src/registry.json (article URL) and rebuild the theme EP array.
Embed the episode video under the first section once it is live. -->

![Two pendulums, 0.001° apart](production/final/thumbnail_a.jpg)

### If physics has rules, why can't we predict this?

A pendulum is about as predictable as physics gets. Newton's laws, gravity, two rods and two weights, with no randomness anywhere. So if we build two identical double pendulums and release them from almost the same position, they should do almost the same thing.

We tested it.

**Watch the full experiment on YouTube:**
▶️ [We Changed an Angle by 0.001°. Everything Changed.](https://youtu.be/S2Az11VvbK4)

### Meet Byte and Logic

Curious Byte is a science and technology channel with two hand-drawn hosts: **Byte**, the curious one, and **Logic**, the engineer who builds the experiments. This time the experiment was a pendulum, and the question was whether you can predict its future if you know every rule it follows.

### The setup

Each pendulum has two 1 kg weights on two 1 m rods, with standard gravity (9.81 m/s²). There is no friction, no air and no randomness. The motion comes from the full equations of motion, derived from the pendulum's energy (the Lagrangian), and is solved with a high-precision method (DOP853 in SciPy).

Both pendulums start with the upper rod at 120° and the lower rod at −10°, at rest. The only difference is that pendulum B's upper rod starts **0.001°** further out. At the tip, that's a gap of **0.017 mm**, thinner than a human hair.

### What happened

For six seconds, nothing visible. Then:

- **6.38 s:** the tips are 1 cm apart
- **8.82 s:** 10 cm apart
- **11.65 s:** more than a metre apart

By then the two pendulums are doing completely different things. The separation also doesn't grow smoothly. At 9 s the tips are almost 10 cm apart, and at 10 s they have drifted back to 4 cm before they really split.

![Same physics, different futures](production/final/thumbnail_c.jpg)

### Was it a computer glitch?

That was our first worry. Computers round numbers, and rounding errors could be faking the divergence. So we ran the same pair with **eight different solver settings**: three precisions of DOP853, Radau, LSODA and three step sizes of classic RK4. All eight agree on when the pendulums split, to within a ten-thousandth of a second.

We also measured where the computer's own error catches up with the physics. For this pair, that happens after **17.2 seconds**. Everything we show stays inside that window.

🎬 *The slow-motion replay and the 500-pendulum version are much better as video:* https://youtu.be/S2Az11VvbK4

### How small does the difference have to be?

We tried starting differences from a full degree down to a millionth of a degree:

| starting difference | tips 10 cm apart after |
|---|---|
| 1° | 2.75 s |
| 0.1° | 5.69 s |
| 0.01° | 6.39 s |
| 0.001° | 8.82 s |
| 0.0001° | 11.51 s |
| 0.00001° | 13.84 s |
| 0.000001° | 16.16 s |
| exactly 0 | never |

Every time the difference gets 10× smaller, you gain only about **2.3 seconds** of prediction. Measuring the start a thousand times more precisely buys about seven more seconds. The reason is that a small difference doubles roughly every **0.7 seconds**. We estimated that with the standard method for this, a finite-time Lyapunov exponent of about 0.99 per second.

### One beginning, many futures

Then we released **500** pendulums whose starting angles differ by just a few thousandths of a degree. For six seconds they move as one. After that they spread out across the whole region the pendulum can reach.

### Not everything is chaotic

The same 0.001° nudge does almost nothing to a single pendulum: 2.9 mm apart at most over a minute. A double pendulum released gently, at 10° and 10°, stays within **0.027 mm** for the full minute. Chaos depends on the energy and on where you start. Our Chaos Atlas maps 65,536 starting positions and shows a calm island in the middle surrounded by sensitive territory.

![Chaos Atlas](production/stills/episode_0262.00.png)

### Why it matters

In 1963 the meteorologist Edward Lorenz found the same behaviour in a simple model of convection. Tiny differences in the starting numbers grew until his forecasts disagreed completely. Weather is vastly more complicated than a pendulum, but the mechanism is the same one we measured here. The rules can be perfectly known and the future can still slip out of reach.

**Deterministic does not always mean predictable.**

### What we didn't test

- Our pendulums are ideal: point masses, weightless rods, no friction and no air. A real pendulum loses energy and has more sources of difference, not fewer.
- Lyapunov values are finite-time estimates. They depend on how long you measure.
- The map covers starts at rest only, which is one slice of all possible starts.
- The weather shots in the video are illustrations, and they are labelled that way. The Lorenz attractor is a real simulation of his 1963 model.

### Try it yourself

Everything runs in your browser in the **Chaos Lab**: change the angle, the difference, even the gravity (Moon or Mars), and find out how long you can predict the future: https://curious-byte-chaos-lab.onrender.com

The methods, validation tests and datasets are all there too.

If you enjoy experiments like this, subscribe on YouTube: https://www.youtube.com/@CuriousByteStudios?sub_confirmation=1

**What should we explore next?** Tell us in the comments.

### Related experiments

- [How Many Times Should You Shuffle a Deck? We Shuffled a Million.](https://youtu.be/KKtIaYNKsJM)
- [How Does a Map App Find the Fastest Route? We Tested 3 Ways](https://youtu.be/pAR4YlYmrDI)
- [How Does GPS Know Where You Are? We Faked Four Satellites.](https://youtu.be/qhdyEiedwP4)

— Byte & Logic, Curious Byte

*All numbers come from our own simulations; sources: Lorenz (1963), Shinbrot et al. (1992), Levien & Tan (1993), Benettin et al. (1980), Virtanen et al. (2020). This article was written with AI assistance and checked against the simulation data.*
