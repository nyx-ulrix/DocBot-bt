# DocBot: Behaviour Tree

A robot doctor that runs a small 3D hospital for robots, driven by a **behaviour tree** (Panda BT) in Unity. DocBot walks between beds, the parts store, recycling and disposal on a NavMesh. It repairs, restocks, quarantines, recycles or scraps each patient. This is the second half of a pair: the same agent was first built as a hand-written **finite state machine** in [DocBot-FSM](https://github.com/nyx-ulrix/DocBot-FSM), and this README compares the two.

> **Skills demonstrated:** C#, Unity 2020.3, game AI with behaviour trees. That covers Panda BT sequence, fallback and repeat nodes, subtrees and `[Task]` methods that run over many frames. The world uses NavMesh pathfinding for the NPC and patients, trigger colliders, and a uGUI HUD with modal prompts. The design is compared side by side with an FSM version of the same NPC.

| | |
|---|---|
| **Engine** | Unity 2020.3.26f1 (LTS), built-in render pipeline |
| **Language** | C# plus the Panda BT script language |
| **AI technique** | Behaviour tree ([Panda BT Free](https://assetstore.unity.com/packages/tools/ai/panda-bt-free-33057)), NavMesh agents |
| **Target** | WebGL (Brotli), Windows editor |
| **Origin** | Game AI module assignment, 2022 |
| **Live demo** | [https://docbot-bt.liewjiaen.com](https://docbot-bt.liewjiaen.com) (WebGL, desktop browser) |

![DocBot walking to a patient in the hospital](docs/media/hospital.png)

## Contents

- [What it does](#what-it-does)
- [Demo](#demo)
- [How to play](#how-to-play)
- [The behaviour tree](#the-behaviour-tree)
- [Architecture](#architecture)
- [BT vs finite state machine](#bt-vs-finite-state-machine)
- [Building and running](#building-and-running)
- [Deploying](#deploying)
- [Documentation](#documentation)
- [Troubleshooting](#troubleshooting)

## What it does

You play a small sphere at the hospital entrance. Walk up to DocBot to open the check-in panel and send in up to six patients. Each one walks to its own bed on the NavMesh. Virus patients get a green quarantine wall around their bed.

DocBot then works through the queue:

- **Broken part** (Motor, Camera, Sensor or CPU): walk to the **Supply** room and take the part. If it is out of stock, ask you whether to restock (+3). Then walk back and repair on a dice roll.
- **Virus**: walk to the patient and check whether the virus is contagious. A *Viral* patient infects DocBot, which reboots itself before treating. Then it reboots the patient on a dice roll.
- **Fixed** patients walk back out to the entrance and leave.
- **Dead** patients are walked to **Recycle**. There you choose to recycle them (+1 of every working part) or skip it, and then dispose of them at **Disposal**.

The HUD shows DocBot's current task (top right), plus the patient count, stock and current problem (top left).

## Demo

![DocBot BT: repairing a Camera fault while a Viral patient waits in quarantine](docs/media/demo.gif)

Full recording (50 s, WebGL build in Edge): [docs/media/demo.mp4](docs/media/demo.mp4). The player walks to DocBot and checks in two Camera faults and a Viral patient. DocBot fetches the part from storage and repairs it, walks the fixed robot out, and asks to restock for the second Camera. It then runs the virus check on the quarantined patient. The screenshot at the top is from the original 2022 build.

| Check-in panel | Going to storage |
|---|---|
| ![](docs/media/checkin.png) | ![](docs/media/going-to-storage.png) |
| **Out of stock: Restock? Y/N** | **Virus check** |
| ![](docs/media/restock.png) | ![](docs/media/virus-check.png) |

The HUD panels were laid out in constant pixel size for a large editor window, so they look oversized at small resolutions. The game still plays normally.

## How to play

| Input | When | Effect |
|---|---|---|
| `WASD` / arrow keys | any time | Move the player sphere |
| Walk next to DocBot | DocBot idle, no patients | Opens the check-in panel |
| **Motor / Camera / Sensor / CPU** | check-in panel | Send in a robot with that broken part |
| **Virus** / **Virus (Viral)** | check-in panel | Send in a robot with a plain or a contagious virus |
| **Close** | check-in panel | Close the panel and let DocBot start |
| `Y` / `N` | "Restock? Y/N" | Restock the part (+3) and repair, or let the patient die |
| `R` / `D` | "Recycle? R/D" | Recycle the dead robot's working parts, or skip straight to disposal |
| `Space` | "Your bot cannot be fixed" | Dispose of the dead robot |

Stock starts at 1 of each part (Motor, Sensor, Camera, CPU, Motherboard), so the restock prompt comes up early. Repairs and virus reboots succeed 5 times in 9.

## The behaviour tree

The whole decision logic is [`Assets/Script/Doc.BT.txt`](Doc-Bot_BT/Assets/Script/Doc.BT.txt). Every leaf is a `[Task]` method in [`Doc_Bot.cs`](Doc-Bot_BT/Assets/Script/Doc_Bot.cs).

```mermaid
flowchart TD
    ROOT["tree Root<br/>repeat"] --> SEQ{{"sequence"}}
    SEQ --> IDLE["idle<br/><i>wait at return point until a patient exists</i>"]
    SEQ --> FB{{"fallback"}}
    FB --> S1{{"sequence"}}
    S1 --> PAT["tree Patient"]
    S1 --> REL["release<br/><i>walk patient out, then Fail to end the cycle</i>"]
    FB --> DIS["tree Disposal"]

    PAT --> PFB{{"fallback"}}
    PFB --> VIR["tree Virus"]
    PFB --> BRK["tree BrokenPart"]

    VIR --> VS{{"sequence"}}
    VS --> MTP["moveToPatient"]
    VS --> VS2{{"sequence"}}
    VS2 --> VCHK["virus?<br/><i>Fail if not a virus patient</i>"]
    VS2 --> W2["Wait 2.0"]
    VS2 --> VFB{{"fallback"}}
    VFB --> SI["selfInfected?<br/><i>Succeed unless tag is Viral</i>"]
    VFB --> FS{{"sequence"}}
    FS --> FIX["fixSelf"]
    FS --> W05a["Wait 0.5"]
    VS2 --> RV{{"sequence"}}
    RV --> REPV["repairVirus<br/><i>5/9 success</i>"]
    RV --> W1a["Wait 1.0"]

    BRK --> BS{{"sequence"}}
    BS --> CS["checkStatus?"]
    BS --> GTS["goToStorage"]
    BS --> IFB{{"fallback"}}
    IFB --> CI["checkItem<br/><i>take 1 if in stock</i>"]
    IFB --> RS{{"sequence"}}
    RS --> RST["restockItem<br/><i>Y: +3, N: patient dies</i>"]
    RS --> W05b["Wait 0.5"]
    BS --> RP{{"sequence"}}
    RP --> REP["repair<br/><i>5/9 success</i>"]
    RP --> W1b["Wait 1.0"]

    DIS --> DS{{"sequence"}}
    DS --> ISB["isBroken?<br/><i>Succeed if the patient died</i>"]
    DS --> RC{{"sequence"}}
    RC --> RCY["recycle<br/><i>R: +1 of other parts, D: skip</i>"]
    RC --> W05c["Wait 0.5"]
    DS --> DSP["dispose<br/><i>Space</i>"]
```

How to read it: a **sequence** runs its children in order and fails as soon as one fails. A **fallback** tries its children in order until one succeeds. **repeat** restarts the tree forever. A task that hasn't called `Task.current.Succeed()` or `Fail()` yet stays *running* and is ticked again next frame. That is how "walk to the storage room" spans many frames without any state variable.

The control flow comes from failures. A non-virus patient makes `virus?` fail, so the Virus subtree fails and the fallback tries BrokenPart. A failed repair makes BrokenPart fail, so `Patient` fails and the root fallback runs Disposal.

## Architecture

```mermaid
flowchart LR
    subgraph Scene["Hospital.unity"]
        PL["Player<br/>PlayerMovement (Rigidbody)"]
        DOC["Doc_bot<br/>NavMeshAgent + PandaBehaviour + Doc_Bot"]
        DB["Database<br/>patientlist, beds, stock"]
        PM["PatientManager<br/>Spawn(tag)"]
        HUD["Canvas<br/>MonitoringInfo, prompts, check-in"]
        BEDS["Beds ×6<br/>PatientBed triggers"]
        WP["Waypoints<br/>Supply, Recycle, Dispose, return point"]
    end
    BT["Doc.BT.txt"] -- "parsed by Panda BT" --> DOC
    PL -- "near DocBot → opens" --> HUD
    HUD -- "button → Spawn(tag)" --> PM
    PM -- "Instantiate Patient / VirusPatient<br/>add to patientlist, assign bed" --> DB
    DOC -- "[Task] methods read/write" --> DB
    DOC -- "SetDestination" --> WP
    DOC -- "gotoWaypoint" --> PAT["Patient<br/>NavMeshAgent + PatientMovement"]
    PAT -- "OnTriggerEnter" --> BEDS
    HUD -- "MonitoringInfo.Update" --> DB
```

- **`Doc_Bot`** holds every `[Task]`. The `PandaBehaviour` component on the same object ticks `Doc.BT.txt` every frame and calls them.
- **`Database`** is the shared blackboard: the patient queue, the six bed waypoints, and the part stock.
- **`PatientManager.Spawn(tag)`** creates a `Patient` or `VirusPatient` prefab, tags it and sends it to the next bed.
- **`PatientMovement`** drives each patient's NavMeshAgent toward its current waypoint (bed, exit, recycle or disposal).
- **`PatientBed`** trigger colliders hide the patient mesh and show a sleeping model, plus a quarantine wall for virus patients.
- **`MonitoringInfo`** writes the stock HUD every frame. **`SpawnManager.close()`** hides the check-in panel.

Full reference: [docs/REFERENCE.md](docs/REFERENCE.md).

## BT vs finite state machine

The [FSM version](https://github.com/nyx-ulrix/DocBot-FSM) has the same job in a log-only scene. Each step is a C# class, and every transition is written inside the state it leaves:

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

| | FSM ([DocBot-FSM](https://github.com/nyx-ulrix/DocBot-FSM)) | Behaviour tree (this repo) |
|---|---|---|
| **Where the logic lives** | 12 C# state classes, each choosing its successors | One text tree plus 14 small `[Task]` methods |
| **Adding a behaviour** | New class, plus edits to every state that leads to it | New `[Task]`, plus one line in the tree; no other task changes |
| **Failure handling** | An explicit transition per outcome | Implicit: a failing task fails its sequence, and the fallback picks the next branch |
| **Multi-frame actions** | The state stays current until its exit condition | The task stays *running* until it succeeds or fails |
| **Reuse** | States are tied to their successors | Subtrees (`tree("Virus")`) are reusable blocks |
| **Debugging** | One `m_currentState` field to watch | Panda's inspector shows the live tree with running, succeeded and failed nodes |
| **World** | Log only, no movement | NavMesh hospital, beds, facilities, HUD |

My takeaway: the BT made the 3D version manageable. Walking somewhere is just a task that keeps running, and "try this, otherwise that" is a fallback, not another transition. The FSM was simpler to reason about for a short flow, but it grew a transition for every outcome. Its one real logic bug, an outbreak reboot loop, was a missing transition.

## Building and running

**Requirements:** Unity Hub plus **Unity 2020.3.26f1** (changeset `7298b473bc1a`) with **WebGL Build Support**. Panda BT Free and TextMesh Pro are already in `Assets/`.

**In the editor:** open `Doc-Bot_BT/` in Unity Hub, open `Assets/Scenes/Hospital.unity` and press Play.

**WebGL build (menu):** *Build → WebGL (Brotli)*. **Headless:**

```powershell
& "C:\Program Files\Unity\Hub\Editor\2020.3.26f1\Editor\Unity.exe" -batchmode -quit -projectPath Doc-Bot_BT -executeMethod WebGLBuild.Build -logFile -
```

Both write a Brotli-compressed build to `webgl/` at the repo root. Commit it, since that is what gets deployed. To serve it locally, see [docs/GUIDE.md](docs/GUIDE.md#run-the-webgl-build-locally).

## Deploying

[`deploy/deployer.json`](deploy/deployer.json) describes the static WebGL site (type `webgl`, output `webgl/`) for Malcolm's self-hosted deployer. It starts the site on visit and shuts it down when idle. The build (about 4 to 5 MB, Brotli) is committed in `webgl/` because the deploy host has no Unity licence. Rebuild and recommit it after changing the game. There are no API keys or environment variables.

## Documentation

- [docs/REFERENCE.md](docs/REFERENCE.md): every task, script, scene object and tree node
- [docs/GUIDE.md](docs/GUIDE.md): tutorials (trace a patient, add a task), building, local WebGL hosting, recording the demo
- [docs/FAQ.md](docs/FAQ.md): troubleshooting, FAQ and known limitations

## Troubleshooting

| Problem | Fix |
|---|---|
| The check-in panel won't open | Walk closer to DocBot (within 5 units) while it is idle and no patients are waiting |
| DocBot stands still | It is waiting for a key: check the prompt (Restock Y/N, Recycle R/D, Space to dispose) |
| WebGL page stuck loading | The server isn't sending `Content-Encoding: br` for `.br` files; see [docs/FAQ.md](docs/FAQ.md) |
| Batch build exits with a licence error | Sign in to Unity Hub and activate a Personal licence once |

More in [docs/FAQ.md](docs/FAQ.md).

## Changes since the original submission

- Added a headless WebGL build script, a deploy manifest and these docs.
- Repo: Unity's generated `Library/`, `Logs/`, `obj/` and `UserSettings/` were removed from tracking. The root `.gitignore` pointed at the repo root, not the project folder. History is unchanged.
