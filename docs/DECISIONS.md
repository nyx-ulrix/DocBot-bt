# Architecture decision records: DocBot BT

The decisions that shape the code, with what each one costs. They were written up on 24 December 2026 from the code and commit history. Where the original reason wasn't recorded in 2022, the record says so and describes only the effects.

| # | Decision | Status |
|---|---|---|
| [1](#adr-1-write-the-logic-as-a-panda-bt-script) | Write the logic as a Panda BT script | Accepted |
| [2](#adr-2-keep-every-task-in-one-class) | Keep every task in one class | Accepted |
| [3](#adr-3-share-state-through-a-database-object) | Share state through a `Database` object | Accepted |
| [4](#adr-4-record-the-outcome-in-two-flags) | Record the outcome in two flags | Accepted |
| [5](#adr-5-hand-out-beds-with-a-counter) | Hand out beds with a counter | Accepted |
| [6](#adr-6-commit-a-brotli-webgl-build) | Commit a Brotli WebGL build | Accepted |

## ADR 1: Write the logic as a Panda BT script

**July 2022**

- **Context.** The assignment covered the same agent as a state machine and as a behaviour tree. This version also needed long actions, such as walking across a hospital. Why Panda BT was picked over other libraries wasn't recorded.
- **Decision.** Describe the flow in `Doc.BT.txt` and implement each leaf as a C# method marked `[Task]`.
- **Consequences.** The whole flow fits in about 80 lines of text, can be changed without touching C#, and shows live in the inspector. In return, the project depends on a third-party runtime, tasks are matched by name when the tree loads rather than by the compiler, and code stripping must stay low in WebGL builds.

## ADR 2: Keep every task in one class

**July 2022**

- **Context.** Panda BT finds tasks on any MonoBehaviour of the same GameObject, so they could be split up.
- **Decision.** Put all 15 tasks in `Doc_Bot`.
- **Consequences.** One file to read, and the tasks share references to waypoints, panels and data. In return, the class is about 600 lines, mixes navigation, rules, UI and input, and repeats an `if / else if` chain per part in `checkItem`, `restockItem` and `recycle`.

## ADR 3: Share state through a `Database` object

**July 2022**

- **Context.** The spawner, the tasks and the HUD all need the queue and the stock.
- **Decision.** Keep them as public fields on one `Database` component that the others reference.
- **Consequences.** Nothing has to be passed around or kept in sync. In return, any script can change any value, and nothing announces a change, so the HUD rewrites its text every frame.

## ADR 4: Record the outcome in two flags

**July 2022**

- **Context.** `release` and `isBroken` run after the treatment and must know how it ended. A task result only reaches its parent node.
- **Decision.** Store the result in `currentPatientLive` and `currentPatientFix` as well as in `Succeed()` or `Fail()`.
- **Consequences.** Later branches can check the outcome. In return, the same fact is held twice, and the two must agree: `release` and `isBroken` handle "fixed and alive" and "dead and not fixed", and would wait forever on any other mix. The current tree never produces one.

## ADR 5: Hand out beds with a counter

**July 2022**

- **Context.** There are six beds. A code comment in `SpawnManager` notes that the panel "can only open when there are no more patients".
- **Decision.** Give patient *n* bed *n*, and reset the counter when the panel closes.
- **Consequences.** Beds never clash, because a new group only starts once the hospital is empty. In return, a bed freed while the panel is still open isn't reused, so each check-in is limited to six patients in total.

## ADR 6: Commit a Brotli WebGL build

**20 December 2026**

- **Context.** The deploy host serves static files and has no Unity licence.
- **Decision.** Build headless with `WebGLBuild.Build`, compress with Brotli, turn off the decompression fallback and commit the result in `webgl/`.
- **Consequences.** Deployment is a file copy. In return, the build must be refreshed by hand after a change, and any server must send `Content-Encoding: br` over HTTPS or localhost.
