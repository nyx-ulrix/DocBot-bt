# Guide: DocBot BT

How to open, play, change, build and host the project. For how it works inside, see [Implementation](IMPLEMENTATION.md).

## Open the project

1. Install Unity Hub, sign in, and activate a Personal licence (*Preferences → Licenses*).
2. Install **2020.3.26f1** with **WebGL Build Support** (Hub → Installs → Install Editor → Archive, or open `unityhub://2020.3.26f1/7298b473bc1a` in a browser).
3. Hub → Projects → Add → choose the `Doc-Bot_BT` folder. The first open rebuilds `Library/`.
4. Open `Assets/Scenes/Hospital.unity` and press Play.

## Tutorial: trace one patient through the tree

1. Press Play, walk the sphere up to DocBot, click **Camera**, then **Close**.
2. Select `Doc_bot` in the Hierarchy. The **Panda Behaviour** inspector shows the tree live: green for succeeded, red for failed, blue for running.
3. `idle` succeeds and `tree Virus` starts. `moveToPatient` runs while DocBot walks, then `virus` **fails** (it's a camera fault). The `Patient` fallback moves on to `tree BrokenPart`.
4. `goToStorage` runs, then `checkItem` takes the only Camera (stock 1 → 0) and `repair` rolls.
5. **Success:** `release` walks the patient out and then *fails* on purpose, so `tree Disposal` runs. `isBroken` fails because the patient was fixed, the whole tree fails, and the component's "Repeat Root" option starts it again.
6. Send another **Camera**. Stock is now 0, so `checkItem` fails and the fallback runs `restockItem`. Press `Y`: stock goes to 3 and stays there, because this repair doesn't take a part.
7. **Failure** (any repair): `Patient` fails, so `tree Disposal` runs. `isBroken` succeeds, `recycle` waits for `R`/`D`, and `dispose` waits for `Space`.

## Tutorial: add a task

Example: DocBot scans the patient before repairing.

1. In `Doc_Bot.cs`:

   ```csharp
   [Task]
   void scan()
   {
       changeText("scanning");
       Task.current.Succeed();
   }
   ```

2. In `Doc.BT.txt`, put it in the `BrokenPart` sequence before `goToStorage`:

   ```
   tree("BrokenPart")
   	sequence
   		checkStatus
   		scan
   		sequence
   			goToStorage
   			...
   ```

That's the whole change: no other task knows `scan` exists. Compare this with [adding a state in the FSM version](https://github.com/nyx-ulrix/DocBot-FSM/blob/main/docs/GUIDE.md#tutorial-add-a-new-state). There, every state that leads to the new one has to be edited. Panda finds `[Task]` methods by name through reflection, so a typo in the tree file shows as an error in the Panda inspector.

A task that takes time (walking, waiting for a key) just returns without calling `Succeed()`/`Fail()`, and Panda ticks it again next frame.

## How-to: change odds and stock

- Repair and virus odds: the `fixedChance >= 5` checks in `repair()` and `repairVirus()`. The roll is 1 to 9.
- DocBot's own reboot: `fixSelf()` (`<= 9`, so it always succeeds; see the FAQ).
- Starting stock: the `Database` field initialisers, or the `Database` object in the inspector. The restock amount (+3) is in `restockItem()`.

## How-to: build for WebGL

From the editor: *Build → WebGL (Brotli)*. Headless, from the repo root:

```powershell
& "C:\Program Files\Unity\Hub\Editor\2020.3.26f1\Editor\Unity.exe" -batchmode -quit -projectPath Doc-Bot_BT -executeMethod WebGLBuild.Build -logFile build.log
```

The output goes to `webgl/`.

## Run the WebGL build locally

Unity's loader requests the Brotli files by name (`Build/webgl.wasm.br` and so on), so the server has to send `Content-Encoding: br` with the inner MIME type. Browsers only decode Brotli on `https://` or `localhost`. Unity's *Build And Run* does this for you. From the repo root, the bundled zero-dependency server (Node.js) does too:

```powershell
node tools/serve-webgl.js webgl 8080
```

Then open <http://localhost:8080> and click the canvas so it gets keyboard focus. Any other server works if it maps `.wasm.br` → `application/wasm`, `.js.br` → `application/javascript` and `.data.br` → `application/octet-stream`, each with `Content-Encoding: br`.

## Record the demo

1. Serve the build on localhost. Use Playwright with `recordVideo` at 1280×720: click the canvas, hold the arrow keys to walk to DocBot, click a few patient buttons and **Close**, then press the prompted keys.
2. `ffmpeg -i video.webm -c:v libx264 -crf 28 -pix_fmt yuv420p docs/media/demo.mp4`
3. `ffmpeg -i docs/media/demo.mp4 -vf "fps=10,scale=640:-1" -t 12 docs/media/demo.gif`

## Deploy

`deploy/deployer.json` points the deployer at `webgl/` as a static site. Commit `webgl/` after building.
