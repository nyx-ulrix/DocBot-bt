<h1 align="center">DocBot: Behaviour Tree</h1>
<p align="center"><strong>A robot doctor running a small 3D hospital, one behaviour tree at a time.</strong></p>
<p align="center">
  <a href="https://docbot-bt.liewjiaen.com">Live demo</a> ·
  <a href="docs/GUIDE.md">Guide</a> ·
  <a href="docs/ARCHITECTURE.md">Architecture</a> ·
  <a href="docs/IMPLEMENTATION.md">Implementation</a> ·
  <a href="docs/REFERENCE.md">Reference</a> ·
  <a href="docs/DECISIONS.md">Decisions</a> ·
  <a href="docs/FAQ.md">FAQ</a> ·
  <a href="https://github.com/nyx-ulrix/DocBot-FSM">State-machine version</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Unity-2020.3.26f1-000000?logo=unity&logoColor=white" alt="Unity 2020.3.26f1">
  <img src="https://img.shields.io/badge/Language-C%23-512BD4" alt="C#">
  <img src="https://img.shields.io/badge/AI-Panda_BT_behaviour_tree-2B825B" alt="Panda BT behaviour tree">
  <img src="https://img.shields.io/badge/Navigation-NavMesh-4169E1" alt="NavMesh">
  <img src="https://img.shields.io/badge/Target-WebGL-990000?logo=webgl&logoColor=white" alt="WebGL">
</p>

DocBot walks between beds, the parts store, recycling and disposal on a NavMesh. It repairs, restocks, quarantines, recycles or scraps each patient. A **behaviour tree** written in Panda BT makes every decision.

It is the second half of a pair, built for a Game AI module assignment in 2022. The same agent was first built as a hand-written **finite state machine** in [DocBot-FSM](https://github.com/nyx-ulrix/DocBot-FSM), so the two repositories let you compare both techniques on one problem.

![DocBot BT: repairing a Camera fault while a Viral patient waits in quarantine](docs/media/demo.gif)

[Full recording](docs/media/demo.mp4) (50 s, WebGL build in Edge): the player checks in two Camera faults and a Viral patient. DocBot fetches the part from storage and repairs the first, walks the fixed robot out, and asks to restock for the second. It then runs the virus check on the quarantined patient.

## Contents

[Features](#features) · [Screens](#screens) · [How to play](#how-to-play) · [Skills demonstrated](#skills-demonstrated) · [System diagram](#system-diagram) · [The behaviour tree](#the-behaviour-tree) · [Data flow](#data-flow) · [BT vs finite state machine](#bt-vs-finite-state-machine) · [Engineering trade-offs](#engineering-trade-offs) · [Tech stack](#tech-stack) · [Quickstart](#quickstart) · [Testing](#testing) · [Deployment](#deployment) · [Known limitations](#known-limitations) · [Project structure](#project-structure) · [Documentation](#documentation) · [Credits](#credits)

## Features

You play a small sphere at the hospital entrance. Walk up to DocBot to open the check-in panel and send in up to six patients. Each one walks to its own bed.

| Area | What happens |
|---|---|
| Broken part | For a Motor, Camera, Sensor or CPU fault, DocBot walks to **Supply** and takes the part. If there is none it asks whether to restock (+3). It walks back and repairs on a dice roll |
| Virus | DocBot walks to the patient and checks whether the virus is contagious. A *Viral* patient infects DocBot, which reboots itself first. It then reboots the patient on a dice roll |
| Quarantine | Virus patients get a green wall around their bed |
| Fixed patients | Walk back to the entrance and leave |
| Dead patients | Are walked towards **Recycle**, where you choose to salvage their parts or skip it, and are then scrapped at **Disposal** |
| HUD | Shows DocBot's current task (top right), plus the patient count, stock and current problem (top left) |

## Screens

![DocBot walking to a patient in the hospital](docs/media/hospital.png)

The picture above is from the original 2022 build. The ones below are from the WebGL build.

| | |
|---|---|
| ![Check-in panel](docs/media/checkin.png) Check-in panel | ![DocBot walking to the store](docs/media/going-to-storage.png) Going to storage |
| ![Restock prompt](docs/media/restock.png) Out of stock: Restock? Y/N | ![Virus check](docs/media/virus-check.png) Virus check |

The HUD panels were laid out in constant pixel size for a large editor window, so they look oversized at small resolutions. The game still plays normally.

## How to play

| Input | When | Effect |
|---|---|---|
| `WASD` / arrow keys | any time | Move the player sphere |
| Walk next to DocBot | DocBot idle, no patients | Opens the check-in panel |
| **Motor / Camera / Sensor / CPU** | check-in panel | Send in a robot with that broken part |
| **Virus** / **Virus (Viral)** | check-in panel | Send in a robot with a plain or a contagious virus |
| **Close** | check-in panel | Close the panel. DocBot starts work as soon as the first patient is sent, so you don't have to close it first |
| `Y` / `N` | "Restock? Y/N" | Restock the part (+3) and repair, or let the patient die |
| `R` / `D` | "Recycle? R/D" | Recycle the dead robot's working parts, or skip to disposal |
| `Space` | "Your bot cannot be fixed" | Dispose of the dead robot |

Stock starts at 1 of each part (Motor, Sensor, Camera, CPU, Motherboard), so the restock prompt comes up early. Repairs and virus reboots succeed 5 times in 9.

## Skills demonstrated

| Skill | Where to see it |
|---|---|
| Behaviour-tree design | [`Doc.BT.txt`](Doc-Bot_BT/Assets/Script/Doc.BT.txt): five trees with sequence, fallback and repeat nodes, explained [node by node](docs/IMPLEMENTATION.md#node-by-node) |
| Multi-frame actions in C# | 15 `[Task]` methods in [`Doc_Bot.cs`](Doc-Bot_BT/Assets/Script/Doc_Bot.cs) that keep running until they succeed or fail |
| NavMesh navigation | DocBot and the patients each drive a `NavMeshAgent`; see [`PatientMovement.cs`](Doc-Bot_BT/Assets/Script/PatientMovement.cs) |
| Unity gameplay systems | Bed triggers in [`PatientBed.cs`](Doc-Bot_BT/Assets/Script/PatientBed.cs), a uGUI HUD in [`MonitoringInfo.cs`](Doc-Bot_BT/Assets/Script/MonitoringInfo.cs) and keyboard prompts |
| Comparing architectures | [BT vs finite state machine](#bt-vs-finite-state-machine), with both versions built |
| Build tooling | A headless WebGL build in [`WebGLBuild.cs`](Doc-Bot_BT/Assets/Editor/WebGLBuild.cs) |

## System diagram

```mermaid
flowchart LR
    subgraph Scene["Hospital.unity"]
        PL["Player<br/>PlayerMovement (Rigidbody)"]
        DOC["Doc_bot<br/>NavMeshAgent + PandaBehaviour + Doc_Bot"]
        DB["Database<br/>patientlist, beds, stock"]
        PM["PatientManager<br/>Spawn(tag)"]
        HUD["Canvas<br/>MonitoringInfo, prompts, check-in"]
        BEDS["6 beds<br/>PatientBed triggers"]
        WP["Waypoints<br/>Supply, Recycle, Dispose, return point"]
    end
    BT["Doc.BT.txt"] -- "parsed by Panda BT" --> DOC
    PL -- "near idle DocBot" --> DOC
    DOC -- "opens panels" --> HUD
    HUD -- "button: Spawn(tag)" --> PM
    PM -- "adds patient, assigns bed" --> DB
    DOC -- "[Task] methods read and write" --> DB
    DOC -- "SetDestination" --> WP
    DOC -- "gotoWaypoint" --> PAT["Patient<br/>NavMeshAgent + PatientMovement"]
    PAT -- "OnTriggerEnter" --> BEDS
    DB -- "counts, every frame" --> HUD
```

`Database` works as a shared blackboard: the queue, the beds and the stock. More in [Architecture](docs/ARCHITECTURE.md).

## The behaviour tree

The whole decision logic is [`Doc.BT.txt`](Doc-Bot_BT/Assets/Script/Doc.BT.txt). Every leaf is a method in [`Doc_Bot.cs`](Doc-Bot_BT/Assets/Script/Doc_Bot.cs), except `Wait`, which comes with Panda BT.

```mermaid
flowchart TD
    ROOT["tree Root<br/>repeat"] --> SEQ{{"sequence"}}
    SEQ --> IDLE["idle<br/><i>wait until a patient exists</i>"]
    SEQ --> FB{{"fallback"}}
    FB --> S1{{"sequence"}}
    S1 --> PAT["tree Patient"]
    S1 --> REL["release<br/><i>walk patient out, then fail</i>"]
    FB --> DIS["tree Disposal"]

    PAT --> PFB{{"fallback"}}
    PFB --> VIR["tree Virus"]
    PFB --> BRK["tree BrokenPart"]

    VIR --> VS{{"sequence"}}
    VS --> MTP["moveToPatient"]
    VS --> VS2{{"sequence"}}
    VS2 --> VCHK["virus?<br/><i>fail if not a virus patient</i>"]
    VS2 --> W2["Wait 2.0"]
    VS2 --> VS3{{"sequence"}}
    VS3 --> VFB{{"fallback"}}
    VFB --> SI["selfInfected?<br/><i>succeed unless tag is Viral</i>"]
    VFB --> FS{{"sequence"}}
    FS --> FIX["fixSelf"]
    FS --> W05a["Wait 0.5"]
    VS2 --> RV{{"sequence"}}
    RV --> REPV["repairVirus<br/><i>5 in 9</i>"]
    RV --> W1a["Wait 1.0"]

    BRK --> BS{{"sequence"}}
    BS --> CS["checkStatus?"]
    BS --> BS2{{"sequence"}}
    BS2 --> GTS["goToStorage"]
    BS2 --> IFB{{"fallback"}}
    IFB --> CI["checkItem<br/><i>take 1 if in stock</i>"]
    IFB --> RS{{"sequence"}}
    RS --> RST["restockItem<br/><i>Y: +3, N: patient dies</i>"]
    RS --> W05b["Wait 0.5"]
    BS2 --> RP{{"sequence"}}
    RP --> REP["repair<br/><i>5 in 9</i>"]
    RP --> W1b["Wait 1.0"]

    DIS --> DS{{"sequence"}}
    DS --> ISB["isBroken?<br/><i>succeed if the patient died</i>"]
    DS --> RC{{"sequence"}}
    RC --> RCY["recycle<br/><i>R: salvage, D: skip</i>"]
    RC --> W05c["Wait 0.5"]
    DS --> DSP["dispose<br/><i>Space</i>"]
```

How to read it: a **sequence** runs its children in order and fails as soon as one fails. A **fallback** tries its children in order until one succeeds. A task that hasn't called `Succeed()` or `Fail()` yet stays *running* and is ticked again next frame. That is how "walk to the storage room" spans many frames without a state variable.

The control flow comes from failures. A non-virus patient makes `virus?` fail, so the Virus tree fails and the fallback tries BrokenPart. A failed repair makes BrokenPart fail, so `Patient` fails and the root fallback runs Disposal.

After a **scrapped** patient the root sequence succeeds and `repeat` runs it again. After a **fixed** patient the whole tree fails, and the "Repeat Root" option on the Panda component starts it again. The player sees no difference. [Why that happens](docs/IMPLEMENTATION.md#how-a-cycle-ends)

## Data flow

1. **Check in.** A panel button calls `PatientManager.Spawn(tag)`, which creates a patient, adds it to `Database.patientlist` and gives it the next bed.
2. **Pick up.** `idle` succeeds when the queue isn't empty and resets the two outcome flags.
3. **Treat.** Tasks read `patientlist[0]`, walk DocBot with `SetDestination`, and change stock in `Database`.
4. **Branch.** A repair task sets `currentPatientFix` or `currentPatientLive`, then succeeds or fails. The tree uses the result to choose the next branch.
5. **Leave.** `release` or `dispose` destroys the patient and removes it from the queue.

## BT vs finite state machine

The [FSM version](https://github.com/nyx-ulrix/DocBot-FSM) does the same job in a log-only scene. Each step is a C# class, and every transition is written inside the state it leaves:

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Diagnosis: patient waiting
    Diagnosis --> Checking: hardware fault
    Diagnosis --> Quarantine: Virus or Outbreak
    Checking --> Treatment: part in stock
    Checking --> Restock: out of stock
    Restock --> Treatment: Y
    Restock --> Disposal: N
    Treatment --> Release: success
    Treatment --> Dismantle: fail, Y
    Treatment --> Disposal: fail, N
    Dismantle --> Disposal
    Quarantine --> VirusTreatment: Virus
    Quarantine --> QuarantineSelf: Outbreak
    QuarantineSelf --> VirusTreatment: reboot ok
    QuarantineSelf --> SelfTerminate: reboot fails
    VirusTreatment --> Release: cured
    VirusTreatment --> Disposal: failed
    Release --> Idle: C
    Disposal --> Idle: D
    SelfTerminate --> Idle: R
```

### How the techniques differ

| | FSM ([DocBot-FSM](https://github.com/nyx-ulrix/DocBot-FSM)) | Behaviour tree (this repo) |
|---|---|---|
| **Where the logic lives** | 12 C# state classes, each choosing its successors | One text tree plus 15 `[Task]` methods |
| **Adding a behaviour** | New class, plus edits to every state that leads to it | New `[Task]`, plus one line in the tree; no other task changes |
| **Failure handling** | An explicit transition per outcome | Implicit: a failing task fails its sequence, and the fallback picks the next branch |
| **Multi-frame actions** | The state stays current until its exit condition | The task stays *running* until it succeeds or fails |
| **Reuse** | States are tied to their successors | Subtrees (`tree("Virus")`) can be called from anywhere |
| **Memory** | The current state is the memory | The tree remembers its position, but the outcome still needs two flags on `Doc_Bot` |
| **Debugging** | One `m_currentState` field to watch | Panda's inspector shows the live tree |

### How the two games differ

| | FSM | Behaviour tree |
|---|---|---|
| **World** | Log only, no movement, no queue limit | NavMesh hospital, beds, HUD, six patients per check-in |
| **Parts** | Four; 10 of each at the start | Five (adds Motherboard); 1 of each at the start |
| **Restock** | +10, then the repair uses one | +3, and that repair doesn't use one |
| **DocBot's own reboot** | 5 in 9; failing means self-termination | Always succeeds |
| **Salvage** | Failed hardware repairs only | Any dead patient, viruses included |

My takeaway: the BT made the 3D version manageable. Walking somewhere is just a task that keeps running, and "try this, otherwise that" is a fallback, not another transition. The FSM was simpler to reason about for a short flow, but it grew a transition for every outcome. Its outbreak reboot loop came from one transition that pointed at the wrong state.

## Engineering trade-offs

| Choice | Benefit | Cost |
|---|---|---|
| [Panda BT for the logic](docs/DECISIONS.md#adr-1-write-the-logic-as-a-panda-bt-script) | The flow is a readable text file, with a live view in the inspector | A third-party runtime, and task names checked only when the tree is loaded |
| [One class holds every task](docs/DECISIONS.md#adr-2-keep-every-task-in-one-class) | Easy to find; tasks share references | `Doc_Bot.cs` is about 600 lines |
| [`Database` as a blackboard](docs/DECISIONS.md#adr-3-share-state-through-a-database-object) | The HUD, spawner and tasks see the same data | Any script can change it |
| [Outcome flags outside the tree](docs/DECISIONS.md#adr-4-record-the-outcome-in-two-flags) | Disposal and release know what happened | Success and failure are recorded twice |
| [Beds given out by a counter](docs/DECISIONS.md#adr-5-hand-out-beds-with-a-counter) | No occupancy tracking | A freed bed isn't reused until the next check-in |
| [Commit the WebGL build](docs/DECISIONS.md#adr-6-commit-a-brotli-webgl-build) | The host needs no Unity licence | About 5 MB of binaries, rebuilt by hand |

## Tech stack

| Layer | Technology |
|---|---|
| Engine | Unity 2020.3.26f1 (LTS), built-in render pipeline |
| Language | C# and the Panda BT script language |
| AI | [Panda BT Free](https://assetstore.unity.com/packages/tools/ai/panda-bt-free-33057) 1.4.4 (third party), Unity NavMesh |
| UI | uGUI |
| Build | WebGL with Brotli compression |
| Local server | Node.js, no packages ([`tools/serve-webgl.js`](tools/serve-webgl.js)) |

## Prerequisites

- To play: a desktop browser with WebGL. Use the [live demo](https://docbot-bt.liewjiaen.com).
- To run the committed build locally: Node.js.
- To open or rebuild the project: Unity Hub and **Unity 2020.3.26f1** (changeset `7298b473bc1a`) with **WebGL Build Support**. Panda BT Free and TextMesh Pro are already in `Assets/`.

## Quickstart

**Play the committed build:**

```bash
git clone https://github.com/nyx-ulrix/DocBot-bt.git
cd DocBot-bt
node tools/serve-webgl.js webgl 8080
```

Open <http://localhost:8080> and click the canvas so it gets keyboard focus.

**Open in Unity:** add `Doc-Bot_BT/` in Unity Hub, open `Assets/Scenes/Hospital.unity` and press Play.

**Rebuild for WebGL:** choose *Build → WebGL (Brotli)*, or run it headless as described in the [guide](docs/GUIDE.md#how-to-build-for-webgl).

There are no environment variables or API keys. Odds and stock levels are in code; the [guide](docs/GUIDE.md#how-to-change-odds-and-stock) says where.

## Testing

There are no automated tests. The WebGL build was played in Edge, and that run is the recording above. The [test checklist](docs/IMPLEMENTATION.md#testing) lists a path for each branch of the tree.

## Deployment

[`deploy/deployer.json`](deploy/deployer.json) describes the static site (type `webgl`, output `webgl/`) for a self-hosted deployer, which starts the site on visit and shuts it down when idle. The build in `webgl/` is committed because the deploy host has no Unity licence. Rebuild and recommit it after changing the game.

## Known limitations

- DocBot's own reboot always succeeds, so the "Doc_Bot has died, press F" branch never runs.
- `D` skips recycling and is also "move right", so walking right during that prompt answers it.
- Pressing a key early at a prompt can scrap a patient before it has walked to the facility.
- Motherboard stock exists, but no check-in button creates a Motherboard fault.

The full list, with causes, is in [Implementation](docs/IMPLEMENTATION.md#limitations).

## Changes since the original submission

- Added a headless WebGL build script, a deploy manifest, a committed WebGL build and these docs. The gameplay scripts and the tree are as submitted in 2022.
- Repo: Unity's generated `Library/`, `Logs/`, `obj/` and `UserSettings/` were removed from tracking. History is unchanged.

## Project structure

```text
Doc-Bot_BT/                   Unity project
  Assets/Scenes/              Hospital.unity and its baked NavMesh
  Assets/Script/              the project's own code
    Doc.BT.txt                the behaviour tree
    Doc_Bot.cs                every [Task] method
    Database.cs               queue, beds and stock
    PatientManager.cs         spawning and bed assignment
    ...                       patient, bed, player and HUD scripts
  Assets/Resources/           materials and the Bed, Patient and VirusPatient prefabs
  Assets/Editor/              headless WebGL build script
  Assets/Panda.BT.free/       third party: Panda BT Free
  Assets/TextMesh Pro/        third party: Unity's TextMesh Pro resources
webgl/                        committed WebGL build
tools/serve-webgl.js          local server that sends Brotli headers
deploy/deployer.json          hosting manifest
docs/                         documentation and media
```

## Documentation

| Document | What it covers |
|---|---|
| [Guide](docs/GUIDE.md) | Opening the project, tracing a patient, adding a task, building, local hosting |
| [Architecture](docs/ARCHITECTURE.md) | Scene objects, how a tick works, a patient visit as a sequence diagram |
| [Implementation](docs/IMPLEMENTATION.md) | The tree node by node, every task, the odds, edge cases, tests and limitations |
| [Reference](docs/REFERENCE.md) | Tasks, scripts, scene objects and tree nodes |
| [Decisions](docs/DECISIONS.md) | Why it is built this way and what each choice costs |
| [FAQ and troubleshooting](docs/FAQ.md) | Gameplay, build and browser problems |

## Credits

[Panda BT Free](Doc-Bot_BT/Assets/Panda.BT.free/README.md) is by Eric Begue and has its own [licence](Doc-Bot_BT/Assets/Panda.BT.free/LICENSE.md). TextMesh Pro is by Unity Technologies.
