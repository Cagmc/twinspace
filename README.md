# Twinspace

Angular 22.3.3 and Three.js factory demos. Home cards use renders of the procedural scenes. Each viewer loads on demand and requires WebGL 2. All readings are simulated locally.

- /bakery shows two floors of bakery equipment. Select a floor to isolate it.
- /vegetables shows a single U-shaped pea processing line. Start at the rear left hopper and follow the green conveyors clockwise through washing, blanching, cooling, draining, individual quick freezing, weighing, packaging and frozen storage.

## Run locally

Use Node.js 24 and npm. Run `npm ci`, then `npm start` and open http://localhost:4200/.

- Drag to rotate, right-drag to pan and scroll to zoom. Touch supports single-finger rotation and two-finger pan and pinch.
- Reset returns to the starting angle for the current floor.
- Click or tap equipment to see readings that update every three seconds. Press Escape, close the panel or select empty space to clear the selection.

## Development

Run `npm test -- --watch=false` for the Angular tests and `npm run build` for a production build. Serve `dist/bakery/browser` with an index.html fallback for direct navigation.

Each route resolves a Facility defined in `src/app/plant.ts` or `src/app/vegetables.ts`. Both use the shared Angular Twin component, viewer controls and model primitives. Telemetry lives in `data.ts` and `vegetable-data.ts`.
