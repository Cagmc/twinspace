# Twinspace

Twinspace renders JSON factory descriptions in Angular and Three.js. The two included facilities are a [bakery](Twinspace.Api/Data/factories/bakery.json) with two floors and a [frozen vegetable line](Twinspace.Api/Data/factories/vegetables.json) with one. Both have ten selectable machines. Readings are simulated locally every three seconds.

## Run and explore

Install the .NET 11 SDK, Aspire CLI 17, Node.js 24.2+ and npm. From the repository root run `aspire run`. Open [Twinspace](http://localhost:4200/) in a browser with WebGL 2. Stop the application with Ctrl+C.

- **Twinspace.AppHost** starts the API and Angular dev server and installs frontend dependencies.
- **Twinspace.Api** serves JSON from its writable `Data` directory using .NET 11 Minimal APIs.
- **Twinspace.Web** contains the Angular viewer, editor, preview images and validation scripts. Its development proxy forwards `/api/**` to Aspire's `API_HTTP` endpoint, defaulting to `http://localhost:5191` for standalone development.
- **Twinspace.Api.Tests** runs integration tests in temporary directories.

This single-user demo allows writes without authentication. Keep it local.

### Viewer controls

- Drag to rotate, right-drag to pan and scroll to zoom. On touchscreens use one finger to rotate and two to pan or pinch.
- Select a floor to isolate it. Reset restores the camera for the current view.
- Select equipment to inspect readings. Press Escape, close the panel or select empty space to clear it.

## Manage descriptors

Open [Manage descriptors](http://localhost:4200/manage/descriptors) and choose **Factories** or **Models**. Open an existing descriptor or choose **New**. The viewport, inspector and live JSON share one draft. **JSON only** expands the text editor. If the JSON is invalid, the viewport keeps the last valid scene until you fix the error. **Undo** and **Redo** work across both editors.

### Build a model

1. Enter a name such as `equipment/motor` without the extension. Select the starter box in the scene tree to edit its dimensions and material. Use **+ Part** to add shapes, groups, lights and effects. Drag a saved model from the library to reuse it.
2. Select a part in the viewport or tree. Drag the move, rotate or scale handles, or use the inspector for precise values. **Focus** frames the selection. **Snap** uses 0.1 units for translation and scale and 15 degrees for rotation.
3. For an extrusion, choose **Outline**, **Redraw**, click points on the local XY plane, then **Finish** to close the outline. For a mesh, use **Vertices** to move points and **+ Face** to enter three zero-based vertex indices.
4. Select the model root to add named parameters. Bind numeric fields using the dropdown below each supported value. Select a reference to override its defaults. Use **+ repeat** to arrange linked copies.
5. Choose a part or the model root and use **+ Track**. Select a timeline row to edit it. Drag keyframe diamonds to retime them or use **Path** to edit motion points in 3D. Scrub or play the animation, then select **Edit pose** to return to the authored transforms.
6. **Save** writes the model to disk. Existing names are fixed.

### Lay out a factory

Set the factory `id` and title in the inspector. Select a floor in the tree or create one with **+ Floor**. Choose **Object** for scenery or **Machine** for selectable equipment with metrics. Drag a model onto the floor or click its library entry to place it at the origin. Use **Top** for an orthographic layout view. Capture a factory or floor camera, then choose **Preview** to try the unsaved draft. **Open factory** loads the saved version.

The editor validates the draft and its references before saving. The API checks structure and identifiers independently. Deleting a model or changing its parameters can break other descriptors that reference it. Run full catalog validation after editing shared models.

| Path | Operations |
| --- | --- |
| `/api/factories` | GET card metadata, floor totals and machine counts |
| `/api/models` | GET model names including nested paths |
| `/api/factories/{id}` | GET, PUT or DELETE a factory |
| `/api/models/{name}` | GET, PUT or DELETE a model, including names with slashes |

PUT accepts the entire JSON document. Creation returns 201, replacement and deletion return 204, invalid input returns 400 and missing descriptors return 404.

## Add a factory

Try the working two-motor example from the repository root.

```sh
cp Twinspace.Api/Data/examples/motor.json Twinspace.Api/Data/models/motor.json
cp Twinspace.Api/Data/examples/demo.json Twinspace.Api/Data/factories/demo.json
```

Open the new **Motor workshop** card or visit `/demo`. Both motors use [one model](Twinspace.Api/Data/examples/motor.json). The [factory](Twinspace.Api/Data/examples/demo.json) places them separately, overrides the second motor's radius and rotation speed, and gives each its own readings. Move the descriptor out of `Twinspace.Api/Data/factories` and refresh to remove its card.

1. Put one JSON file named `<id>.json` per factory directly in `Twinspace.Api/Data/factories/`. Use the example's `$schema` for editor completion. The unique `id` becomes the URL. Use lowercase letters, digits, underscores and hyphens, beginning with a letter or digit.
2. Set `title`, `category` and `description`. Optional `icon` is `cube`, `wheat` or `leaf`. An optional `preview` such as `previews/plant.png` is relative to `Twinspace.Web/public/`. Missing images use the Twinspace mark.
3. Set the overview `camera` with a target, nonzero direction from the target toward the camera, distance and width. The viewer uses the larger of distance and width divided by canvas aspect ratio. A floor can override the entire camera.
4. Give each floor a unique ID, unique display name and Y elevation. The label `All floors` is reserved. Put scenery in `objects` and selectable equipment in `machines`. Both are arrays of model placements. Coordinates are relative to the floor. Use empty arrays for unused sections.
5. Give each machine a factory-wide unique ID, name and metrics array. A metric has a unique label, base `value`, `unit` and nonnegative `variation`. A variation of zero holds the reading steady. Telemetry and animations are configured independently.
6. Refresh the homepage after adding or removing files or editing card metadata. The catalog is ordered by filename. Floor and machine totals are calculated from the descriptor.

## Build a model

Store models below `Twinspace.Api/Data/models/`. A reference such as `"model": "equipment/mixer"` always starts from this directory and omits the extension. Models can contain other models. Use `"$schema": "../../schemas/model.json"` one directory down or `"../schemas/model.json"` at the models root.

A version 1 model has a nonempty `children` array. Nodes accept local `position`, XYZ `rotation` in degrees, `scale` as three numbers, `castShadow`, `repeat` and `animations`. Y points up. Nest nodes inside a `group` to give them a common pivot. Numeric defaults in the model's `parameters` can be overridden on any reference. Use `{"param":"radius"}` in parameter-enabled numeric fields. See the [conveyor](Twinspace.Api/Data/models/components/conveyor.json) for parameterized dimensions.

| Node type | Geometry or behavior |
| --- | --- |
| `box` | `size` as width, height, depth and optional corner `radius` |
| `cylinder`, `cone` | `radius` and `height`. Cylinders accept a separate `top` radius. |
| `sphere`, `icosahedron`, `torus` | `radius`, plus `tube` for a torus |
| `plane` | `size` as width and height in XY |
| `extrude` | `profile` of XY pairs and extrusion `depth` along Z |
| `mesh` | XYZ `vertices` and a flat array of zero-based triangle `indices` |
| `light` | Point light with hex `color`, `intensity` and `distance` |
| `flow` | Instanced low-poly products moving along X or Z. See [hopper](Twinspace.Api/Data/models/equipment/hopper.json). |
| `particles` | Soft drifting points. See [steam](Twinspace.Api/Data/models/equipment/blancher.json) and [cold mist](Twinspace.Api/Data/models/equipment/iqf.json). |

Use a preset material (`steel`, `white`, `dark`, `orange`, `yellow`, `blue`, `black`, `glass`, `concrete`, `green`, `heat`), a six-digit hex color, or an object with `color` and optional `opacity`, `metalness`, `roughness`, `emissive` and `emissiveIntensity`.

Use `repeat` with `count` and a vector `step` for a line, `grid` counts and `step` for a lattice, `count` and `radius` for an XZ circle, or `positions` for explicit offsets. All offsets are added to the node position. A count alone creates coincident copies, useful with different phases.

### Animate a model or node

Animation time is in seconds. Use `phase` on an animation for a time offset or inside `repeat` for an additional offset per copy. For example, this group moves four boxes one unit apart along a conveyor.

```json
{
  "type": "group",
  "children": [{ "type": "box", "size": [0.6, 0.3, 0.5], "material": "orange" }],
  "repeat": { "count": 4, "phase": 2 },
  "animations": [
    { "type": "path", "points": [[-2, 1, 0], [2, 1, 0]], "speed": 0.5 }
  ]
}
```

- `rotate` uses an axis and `degreesPerSecond`. `move` uses an axis and signed `speed`. `oscillate` uses an axis, `amplitude` and `frequency` in Hz.
- `path` follows a polyline of offsets at constant speed and wraps to the start. Repeat the first point at the end for a closed path. Optional `taper` shrinks the object along the specified axis near either end.
- `keyframes` uses `frames` of increasing [time, value] pairs starting at zero. Numeric values interpolate linearly. `visible` steps between booleans. Other properties are `position.x`, `rotation.y`, `scale.z` (any axis), `opacity`, `metalness`, `roughness` and `emissiveIntensity`. Set `loop` to false to hold the final value. See the [warning light](Twinspace.Api/Data/models/components/warning-light.json).
- Use separate nested groups for motions that would write the same property. The renderer interprets only the operations in the [model schema](Twinspace.Api/Data/schemas/model.json).

## Validation and tests

Run these commands from the repository root.

```sh
dotnet build
dotnet test
cd Twinspace.Web
npm ci
npm run validate
npm test -- --watch=false
npm run build
```

Validation checks the [factory schema](Twinspace.Api/Data/schemas/factory.json), all models, parameters, IDs, filenames, missing references and cycles. The npm test command runs validation before scene and Angular tests. Startup and production builds skip validation so you can work on incomplete descriptors.

The Angular build in `Twinspace.Web/dist/bakery/browser` requires a running API under `/api` and an index.html fallback for client routes.

The home page uses only catalog metadata and previews. Opening a route loads its descriptor, fetches each referenced model once per visit and builds the scene. Static geometry is batched per material within each selectable or animated group. The viewer disposes of WebGL resources when leaving the route.
