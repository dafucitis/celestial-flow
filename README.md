# Celestial Flow

An animated backdrop mod for the Claude desktop app (Code tab).

Slow fractal currents of blue and green energy drift behind the chat. A narrow violet band rises from the bottom as Claude's context window fills, and reaches the top when it's full. And every so often, a shooting star crosses the window trailing gold pixie dust.

![Celestial Flow behind the Claude desktop app: blue and green currents either side of the chat, the violet context band along the bottom](media/window.jpg)

<p align="center">
  <img src="media/shooting-star.webp" width="300" alt="A shooting star crossing the backdrop, leaving a trail of gold sparkles">
  <br><em>A shooting star, close up</em>
</p>

Free to use, made by [Well Plaid](https://www.youtube.com/@wellplaid).

## Install

**In the Claude desktop app:** click **+** next to the prompt box, then **Plugins**, then **Add marketplace**, and enter:

```
dafucitis/celestial-flow
```

Then **Add plugin** and pick **celestial-flow**.

**From a Claude Code terminal session:**

```
/plugin install celestial-flow --marketplace dafucitis/celestial-flow
```

Answer `y` to add the marketplace, then pick a scope (user scope is the default).

**From a shell:**

```
claude plugin install celestial-flow --marketplace dafucitis/celestial-flow
```

## Notes

- The moving backdrop draws in the desktop and mobile apps. A terminal session has no backdrop to draw on, so there it does nothing.
- The first shooting star shows about 4 seconds after a session starts; after that, roughly 7 out of 10 twenty-second stretches get one.
- If your system is set to reduce motion, you get a still picture of the same scene.
- If your computer gets very busy, the app may pause the animation and show that still picture instead. Quit and reopen the Claude app to start it moving again.

## License

MIT
