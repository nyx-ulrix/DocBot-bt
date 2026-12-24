# Reference: DocBot BT

Scripts are in `Doc-Bot_BT/Assets/Script/`; the scene is `Assets/Scenes/Hospital.unity`. The behaviour tree is `Assets/Script/Doc.BT.txt`, and the Panda BT Free runtime is in `Assets/Panda.BT.free/`. For how these parts work together, see [Architecture](ARCHITECTURE.md) and [Implementation](IMPLEMENTATION.md).

## Scene objects

| Object | Role |
|---|---|
| `Doc_bot` | `NavMeshAgent`, `PandaBehaviour` (script: `Doc.BT.txt`), `Doc_Bot` |
| `Player` | Sphere with `Rigidbody` and `PlayerMovement` |
| `Database` | `Database` blackboard, with the six bed waypoints in `bed` |
| `Beds` | Six beds, each with a `PatientBed` trigger, sleeping model and quarantine wall |
| `SupplyWaypoint`, `RecycleWaypoint`, `DisposeWaypoint`, `reutrnPoint` | Navigation targets (`supplyFacility`, `recycleFacility`, `disposalFacility`, `returnPoint`) |
| `Canvas` | `Check in` panel (`Motor`, `Camera`, `Sensor`, `CPU`, `Virus`, `VIrus(Viral)`, `Close`), `Restock`, `Recycle?`, `BadEnd` ("cannot be fixed"), `DocBotDead`, `Collection`, `Information` (`MonitoringInfo`) and `notificationText` (current task) |

The patient tags are `Motor`, `Camera`, `Sensor`, `CPU`, `Virus` (not contagious) and `Viral` (contagious).

## Tree (`Doc.BT.txt`)

| Tree | Structure | Succeeds when |
|---|---|---|
| `Root` | `repeat` → `sequence(idle, fallback(sequence(tree Patient, release), tree Disposal))` | never: it loops after a scrapped patient, and fails after a fixed one. The component's "Repeat Root" option then restarts it |
| `Patient` | `fallback(tree Virus, tree BrokenPart)` | either treatment works |
| `Virus` | `sequence(moveToPatient, sequence(virus, Wait 2, sequence(fallback(selfInfected, sequence(fixSelf, Wait 0.5))), sequence(repairVirus, Wait 1)))` | a virus patient is cured |
| `BrokenPart` | `sequence(checkStatus, sequence(goToStorage, fallback(checkItem, sequence(restockItem, Wait 0.5)), sequence(repair, Wait 1)))` | a part patient is repaired |
| `Disposal` | `sequence(isBroken, sequence(recycle, Wait 0.5), dispose)` | a dead patient is disposed of |

## `[Task]` methods (`Doc_Bot.cs`)

"Running" means the task has not called `Succeed()` or `Fail()` yet, so it is ticked again next frame.

| Task | Behaviour | Result |
|---|---|---|
| `idle` | Walks to `returnPoint`. Opens the check-in panel if the player is within 5 units and the queue is empty | Succeed once a patient exists (resets `currentPatientLive = true`, `currentPatientFix = false`) |
| `moveToPatient` | `SetDestination(patientlist[0])` | Succeed within 1 unit |
| `virus` | Is `patientlist[0]` a `VirusPatient(Clone)`? Stores its tag in `broken` | Succeed for a virus patient, Fail otherwise |
| `selfInfected` | Checks for the `Viral` tag | Fail if contagious (so `fixSelf` runs), Succeed otherwise |
| `fixSelf` | Rolls `Random.Range(1,10) <= 9` | Succeed (always; see FAQ) |
| `repairVirus` | At the patient, rolls `>= 5` | Succeed: `currentPatientFix = true`; Fail: `currentPatientLive = false` |
| `checkStatus` | A part patient, alive and not yet fixed? Stores its tag in `broken` | Succeed / Fail |
| `goToStorage` | Walks to `supplyFacility` | Succeed within 0.5 units |
| `checkItem` | If `Database.<broken> > 0`, takes one | Succeed if in stock, Fail if not |
| `restockItem` | Shows the Restock panel. `Y`: +3 of `broken`, none of which the next repair uses; `N`: the patient dies | Succeed on `Y`, Fail on `N`, running otherwise |
| `repair` | At the patient, rolls `>= 5` | Succeed: fixed; Fail: dead |
| `release` | Sends the fixed patient and DocBot to `returnPoint`. Removes the patient once DocBot is within 2 units | **Fail** on arrival (ends this pass of the root fallback); running while walking |
| `isBroken` | Did the patient die? | Succeed if dead, Fail if fixed |
| `recycle` | Sends DocBot and the patient towards `recycleFacility` and shows the Recycle panel at once. `R`: +1 of every other part (all five for a virus patient); `D`: skip | Succeed on either key |
| `dispose` | Sends both towards `disposalFacility` and shows "cannot be fixed". `Space` removes the patient | Succeed on `Space` |

Helpers: `removePatient()` destroys and dequeues `patientlist[0]`; `changeText(s)` writes the current-task label.

## Other scripts

| Script | Members |
|---|---|
| `Database` | `List<GameObject> bed`, `patientlist`; `int Motor, Sensor, Camera, CPU, Motherboard` (each starts at 1) |
| `PatientManager` | `Spawn(string tag)`: while `numberOfPatients <= 5`, instantiate `Virus` (tags `Virus`/`Viral`) or `Patient`, tag it, enqueue it and send it to `bed[numberOfPatients]`. The 7th click hides the panel and resets the counter |
| `SpawnManager` | `close()`: hides the check-in panel and resets `numberOfPatients` |
| `PatientMovement` | `Update` → `SetDestination(WayPoint)`; `setWaypoint(bed)`; `gotoWaypoint(target)` re-shows the mesh and retargets |
| `PatientBed` | `OnTriggerEnter`: hides the patient mesh and shows the sleeping model (plus the quarantine wall for virus patients); `OnTriggerExit` hides both |
| `PlayerMovement` | `FixedUpdate`: `MovePosition` from the Horizontal/Vertical axes at `m_Speed` (5) |
| `MonitoringInfo` | `Update`: writes the patient count, stock and `bot.broken` to the info panel |

## `Editor/WebGLBuild` (editor only)

`WebGLBuild.Build()` (menu *Build → WebGL (Brotli)*) sets Brotli compression with no decompression fallback, and builds `Assets/Scenes/Hospital.unity` into `../webgl` (the repo root). In batch mode it exits with code 1 on failure.
