"""Narration script for "We Changed an Angle by 0.001°. Everything Changed." (written AFTER the experiments).

Every number here traces to datasets/ (see production/research.md). Lines: (speaker, spoken[, caption]).
Scene entries: id -> dict(lines=[...], lead=seconds before first line, tail=seconds after last line, min=minimum length).
L = Logic (narrator, en-US-AndrewNeural), B = Byte (curious voice, en-US-AvaNeural): existing Curious Byte voices.
"""
B, L = "byte", "logic"

EPISODE = [
 ("cold", dict(lead=1.2, tail=4.2, lines=[
   (L, "These two pendulums obey exactly the same laws of physics. Same gravity. Same mass. Same length."),
   (L, "We changed just one starting angle... by a thousandth of a degree.", "We changed just one starting angle… by a thousandth of a degree."),
   (L, "Watch what happens."),
 ])),
 ("title", dict(lead=0.0, tail=0.0, min=6.5, lines=[])),
 ("build", dict(lead=0.6, tail=0.8, lines=[
   (L, "A double pendulum is just a pendulum hanging from another pendulum."),
   (L, "Ours is a simulation. Two one-kilogram weights. Two one-metre rods. Earth's gravity. No friction, no air, and no randomness anywhere.",
       "Ours is a simulation. Two 1 kg weights. Two 1 m rods. Earth's gravity. No friction, no air, and no randomness anywhere."),
   (L, "Its motion follows exact equations. Give them a starting position, and they decide everything that happens next."),
   (B, "So if I know exactly how it starts, I know how it ends?"),
   (L, "That's the idea. Let's test it."),
 ])),
 ("challenge", dict(lead=0.4, tail=1.2, lines=[
   (L, "Two identical pendulums, released from rest. The top rod starts at a hundred and twenty degrees.",
       "Two identical pendulums, released from rest. The top rod starts at 120 degrees."),
   (L, "Pendulum B starts one thousandth of a degree further round. At the tip, that's a gap of seventeen thousandths of a millimetre.",
       "Pendulum B starts 0.001 degrees further round. At the tip, that's a gap of 0.017 millimetres."),
   (L, "So what happens? Do they stay together, drift apart slowly, or end up doing completely different things?"),
   (B, "Surely a difference that small can't matter much."),
 ])),
 ("release", dict(lead=4.0, tail=0.3, lines=[      # countdown 3.5 s, release at scene t = 3.5 (sim t = scene t - 3.5)
   (L, "For the first few seconds, they move as one. Pendulum B's ghost sits right on top of A."),
   (L, "Just after six seconds, the tips are one centimetre apart.", "Just after 6 seconds, the tips are 1 centimetre apart.", 9.55),
   (L, "At eight point eight seconds, ten centimetres.", "At 8.8 seconds, 10 centimetres.", 12.2),
 ])),
 ("separate", dict(lead=0.2, tail=1.0, lines=[
   (L, "They even drifted back together for a moment. Then, at around eleven and a half seconds, they really split. More than a metre apart.",
       "They even drifted back together for a moment. Then, at around 11.5 seconds, they really split. More than a metre apart."),
   (L, "Nothing changed in the laws of physics. That tiny difference at the start simply grew, until the two pendulums were doing completely different things."),
 ])),
 ("solvers", dict(lead=0.3, tail=0.8, lines=[
   (B, "Hang on. Couldn't that just be the computer rounding numbers?"),
   (L, "We checked. Eight different solver settings, from coarse to extremely precise, all agree on when they separate, to within a ten-thousandth of a second.",
       "We checked. Eight different solver settings, from coarse to extremely precise, all agree on when they separate, to within 1/10,000 of a second."),
   (L, "Rounding errors only catch up after seventeen seconds. Long after the pendulums have parted.", "Rounding errors only catch up after 17 seconds. Long after the pendulums have parted."),
 ])),
 ("replay", dict(lead=0.6, tail=0.8, lines=[
   (L, "Here it is again, at quarter speed."),
   (L, "The difference was there from the very first moment. It was just too small to see."),
   (L, "On this graph, each gridline is ten times bigger than the one below. The gap climbs in a rough straight line. That's exponential growth. On average, it doubles every seven tenths of a second.",
       "On this graph, each gridline is 10 times bigger than the one below. The gap climbs in a rough straight line. That's exponential growth. On average, it doubles every 0.7 seconds."),
 ])),
 ("sweep", dict(lead=0.4, tail=1.0, lines=[
   (B, "So how small does the difference have to be before it stops mattering?"),
   (L, "We tried starting differences from one degree, all the way down to a millionth of a degree. Plus one exact copy.",
       "We tried starting differences from 1 degree, all the way down to a millionth of a degree. Plus one exact copy."),
   (L, "The exact copy never separates. Not even slightly. Same start, same future. That's what deterministic means."),
   (L, "Everything else separates eventually. A millionth of a degree held out for sixteen seconds.", "Everything else separates eventually. A millionth of a degree held out for 16 seconds."),
   (L, "Each time we made the starting error ten times smaller, we gained only about two and a third seconds.",
       "Each time we made the starting error 10 times smaller, we gained only about 2⅓ seconds."),
 ])),
 ("butterfly", dict(lead=0.5, tail=6.0, lines=[
   (L, "Now, in the real world, nobody knows a starting angle perfectly."),
   (L, "So instead of one pendulum, we released five hundred. Their starting angles differ by just a few thousandths of a degree.",
       "So instead of one pendulum, we released 500. Their starting angles differ by just a few thousandths of a degree."),
   (L, "For six seconds, they look like a single pendulum."),
   (L, "Then they come apart. Every one follows the same equations. But their futures spread out across the space the pendulum can reach."),
 ])),
 ("regular", dict(lead=0.3, tail=1.0, lines=[
   (B, "So is every double pendulum chaotic?"),
   (L, "No. Release one gently, from ten degrees, and give it the same thousandth-of-a-degree nudge.",
       "No. Release one gently, from 10 degrees, and give it the same 0.001-degree nudge."),
   (L, "After a full minute, the tips are still less than three hundredths of a millimetre apart.",
       "After a full minute, the tips are still less than 0.03 millimetres apart."),
   (L, "A single pendulum drifts too, but slowly, and steadily. Chaos needs enough energy, and the right configuration."),
 ])),
 ("horizon", dict(lead=0.3, tail=0.8, lines=[
   (L, "So, can we predict chaos? The real question is: how accurately, and for how long?"),
   (L, "Say a prediction is useful while it stays within ten centimetres of the real thing. That's this ring.",
       "Say a prediction is useful while it stays within 10 centimetres of the real thing. That's this ring."),
   (L, "Start one thousandth of a degree off, and the prediction leaves the ring after eight point eight seconds.",
       "Start 0.001 degrees off, and the prediction leaves the ring after 8.8 seconds."),
   (L, "A better measurement buys time, but not much. A thousand times more precision adds about seven seconds. And if you ask for more accuracy, the horizon gets shorter.",
       "A better measurement buys time, but not much. A thousand times more precision adds about 7 seconds. And if you ask for more accuracy, the horizon gets shorter."),
 ])),
 ("atlas", dict(lead=0.6, tail=1.2, lines=[
   (L, "And different starting positions behave very differently. So we mapped sixty-five thousand of them.",
       "And different starting positions behave very differently. So we mapped 65,536 of them."),
   (L, "Each pixel is one start. Bright means tiny differences grew fast. Dark means they stayed small, at least for the twenty seconds we watched.",
       "Each pixel is one start. Bright means tiny differences grew fast. Dark means they stayed small, at least for the 20 seconds we watched."),
   (L, "Gentle starts sit in the dark, calm middle. Our hero starts out here, outside the calm island, where tiny differences grow."),
 ])),
 ("matters", dict(lead=0.4, tail=1.0, lines=[
   (L, "This sensitivity is part of why some systems are hard to forecast far ahead, even when we understand their physics."),
   (L, "In nineteen sixty-three, the meteorologist Edward Lorenz found the same behaviour in a tiny model of the atmosphere. That's where the butterfly effect gets its name.",
       "In 1963, the meteorologist Edward Lorenz found the same behaviour in a tiny model of the atmosphere. That's where the butterfly effect gets its name."),
   (L, "Real weather is far more complicated than a pendulum. So this experiment can't tell you how long forecasts last. It shows the mechanism. Small uncertainties, growing."),
 ])),
 ("payoff", dict(lead=1.5, tail=4.5, lines=[
   (L, "Chaos isn't the absence of rules. It's what can happen when precise rules make the future exquisitely sensitive to the past."),
 ])),
 ("outro", dict(lead=0.4, tail=2.5, lines=[
   (B, "So we can know the rules, and still lose track of the future?"),
   (L, "Exactly. That's what makes chaos so fascinating."),
   (L, "Try the experiment yourself in the Chaos Lab. Change the angle, and find out how long you can predict the future. The link is in the description."),
   (B, "Every episode, we take something familiar, challenge an assumption, and run a real experiment. If you're curious about how the world works, join Byte and Logic.",
       "Every episode, we take something familiar, challenge an assumption and run a real experiment. If you're curious about how the world works, join Byte and Logic."),
 ])),
]

SHORTS = {
 # Short 1: release happens exactly at the start of scene s1run (after "One.")
 "short1": [
  ("s1hook", dict(lead=0.2, tail=0.25, lines=[
    (L, "We changed this pendulum's starting angle by just zero point zero zero one degrees.", "We changed this pendulum's starting angle by just 0.001 degrees."),
    (L, "Same mass. Same rods. Same gravity."),
    (L, "Three. Two. One.", "3. 2. 1."),
  ])),
  ("s1run", dict(lead=1.2, tail=0.0, min=13.6, lines=[     # sim t = time since s1run start
    (L, "For six seconds, nothing."),
    (L, "Then...", "Then…", 7.6),
  ])),
  ("s1end", dict(lead=0.2, tail=2.6, lines=[
    (L, "Same physics. Different futures."),
  ])),
 ],
 # Short 2: the ensemble starts moving at the start of s2run
 "short2": [
  ("s2hook", dict(lead=0.2, tail=0.6, lines=[
    (L, "These pendulums started almost exactly the same."),
    (L, "Not one pendulum. A hundred. Their starts differ by a few thousandths of a degree.", "Not one pendulum. 100. Their starts differ by a few thousandths of a degree."),
    (L, "Same equations. No randomness. Watch."),
  ])),
  ("s2run", dict(lead=0.0, tail=0.0, min=14.5, lines=[])),
  ("s2end", dict(lead=0.2, tail=5.5, lines=[
    (L, "Twelve seconds later, they're everywhere. This is why tiny uncertainties can matter.", "12 seconds later, they're everywhere. This is why tiny uncertainties can matter."),
  ])),
 ],
 # Short 3: the double pendulum is released at the start of s3double; s3gone starts at the 10 cm crossing (8.82 s)
 "short3": [
  ("s3hook", dict(lead=0.2, tail=0.5, lines=[
    (B, "If physics follows rules, why can't we always predict what happens next?"),
  ])),
  ("s3simple", dict(lead=0.3, tail=2.6, lines=[
    (L, "A simple pendulum is easy. Nudge its start, and the prediction stays close for a whole minute."),
  ])),
  ("s3double", dict(lead=0.3, tail=0.0, min=8.82, lines=[
    (L, "Hang a second pendulum on the first, and nudge it by a thousandth of a degree.", "Hang a second pendulum on the first, and nudge it by 0.001 degrees."),
    (L, "Our prediction is useful while it stays inside this ten-centimetre ring.", "Our prediction is useful while it stays inside this 10-centimetre ring."),
  ])),
  ("s3gone", dict(lead=0.5, tail=2.4, lines=[
    (L, "Eight point eight seconds. Gone.", "8.8 seconds. Gone."),
  ])),
  ("s3better", dict(lead=0.3, tail=2.4, lines=[
    (L, "Measure a thousand times better, and you buy about seven more seconds.", "Measure 1,000 times better, and you buy about 7 more seconds."),
  ])),
  ("s3weather", dict(lead=0.3, tail=2.6, lines=[
    (L, "Weather has the same problem, on a much bigger scale. Tiny errors in today's measurements grow."),
  ])),
  ("s3end", dict(lead=0.3, tail=3.0, lines=[
    (L, "Knowing the rules doesn't always mean knowing the future."),
  ])),
 ],
}
