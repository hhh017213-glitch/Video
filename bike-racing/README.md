# Apex Rider

A dependency-free browser bike racing game with a procedural 3D-style road, hills, curves, roadside scenery, three AI rivals, dynamic weather, rain, shadows, engine audio, and touch controls.

## Run

From the repository root:

```bash
python3 -m http.server 8080
```

Open `http://localhost:8080/bike-racing/` in a modern browser.

You can also open `bike-racing/index.html` directly in most browsers.

## Controls

- `W` or `Up Arrow`: accelerate
- `S`, `Down Arrow`, or `Space`: brake
- `A` / `D` or `Left` / `Right Arrow`: steer
- `P` or `Escape`: pause / resume
- `R`: restart
- `M`: toggle sound

On touch devices, use the on-screen steering and pedal buttons.

## Weather

Choose Dynamic, Clear, Cloudy, or Rain before starting. Dynamic weather changes during the race. Rain makes the road darker and adds spray and rain particles.

## Files

- `index.html`: game UI
- `style.css`: responsive interface
- `game.js`: racing, rendering, AI, weather, audio, and input

The existing repository videos and root README are not used or modified by this game.
