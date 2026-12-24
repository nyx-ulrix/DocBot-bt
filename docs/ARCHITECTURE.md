# Architecture: DocBot BT

One Unity scene, eight gameplay scripts and one behaviour-tree file. This page explains how they connect. For the tree itself see [Implementation](IMPLEMENTATION.md).

## Own code and third-party code

| Folder | Whose | What |
|---|---|---|
| [`Assets/Script/`](../Doc-Bot_BT/Assets/Script) | This project | Eight C# scripts and `Doc.BT.txt` |
| [`Assets/Editor/`](../Doc-Bot_BT/Assets/Editor) | This project | The WebGL build script |
| [`Assets/Panda.BT.free/`](../Doc-Bot_BT/Assets/Panda.BT.free) | Third party (Eric Begue) | The behaviour-tree parser, runtime, inspector and its own samples |
| `Assets/TextMesh Pro/` | Third party (Unity) | Font resources |

## Layers

```mermaid
flowchart TB
    subgraph Logic["Decisions"]
        BT["Doc.BT.txt<br/>5 trees"]
        PB["PandaBehaviour<br/>ticks once per Update"]
    end
    subgraph Actions["Actions"]
        TASKS["Doc_Bot<br/>15 [Task] methods"]
    end
    subgraph World["World and data"]
        DB["Database<br/>queue, beds, stock"]
        NAV["NavMeshAgents"]
        UI["Canvas panels"]
        KEY["Keyboard"]
    end
    BT --> PB
    PB -- "calls the active task" --> TASKS
    TASKS -- "Succeed or Fail" --> PB
    TASKS --> DB
    TASKS --> NAV
    TASKS --> UI
    KEY --> TASKS
```

| Component | Responsibility | Source |
|---|---|---|
| `PandaBehaviour` | Parses the tree and ticks it on every `Update`. "Repeat Root" is on, so a finished tree starts again | Panda BT |
| `Doc_Bot` | Every task: walking, checks, dice rolls and prompts | [Doc_Bot.cs](../Doc-Bot_BT/Assets/Script/Doc_Bot.cs) |
| `Database` | Shared data: patient queue, six beds, five stock counts | [Database.cs](../Doc-Bot_BT/Assets/Script/Database.cs) |
| `PatientManager` | Creates patients and gives each a bed | [PatientManager.cs](../Doc-Bot_BT/Assets/Script/PatientManager.cs) |
| `SpawnManager` | Closes the check-in panel and resets the bed counter | [SpawnManager.cs](../Doc-Bot_BT/Assets/Script/SpawnManager.cs) |
| `PatientMovement` | Steers one patient towards its current waypoint | [PatientMovement.cs](../Doc-Bot_BT/Assets/Script/PatientMovement.cs) |
| `PatientBed` | Swaps the walking patient for a sleeping model | [PatientBed.cs](../Doc-Bot_BT/Assets/Script/PatientBed.cs) |
| `PlayerMovement` | Moves the player sphere | [PlayerMovement.cs](../Doc-Bot_BT/Assets/Script/PlayerMovement.cs) |
| `MonitoringInfo` | Writes the stock panel every frame | [MonitoringInfo.cs](../Doc-Bot_BT/Assets/Script/MonitoringInfo.cs) |

## What happens in one frame

1. `PandaBehaviour.Update` ticks the tree.
2. Panda calls the task that is currently running. If it finishes, Panda moves on according to the parent node.
3. The task may set a NavMesh destination, change a stock count, show a panel or read a key.
4. Each patient's `PatientMovement.Update` re-sends its own destination, so a changed waypoint takes effect straight away.
5. `MonitoringInfo.Update` rewrites the HUD text.

Physics runs separately: bed triggers and player movement happen on physics steps.

## One patient, end to end

A Camera fault with one Camera in stock, where the repair succeeds:

```mermaid
sequenceDiagram
    actor Player
    participant PM as PatientManager
    participant DB as Database
    participant BT as Behaviour tree
    participant DOC as Doc_Bot tasks
    participant PAT as Patient
    Player->>PM: Camera button, Spawn("Camera")
    PM->>DB: add to patientlist
    PM->>PAT: setWaypoint(next bed)
    BT->>DOC: idle
    DOC-->>BT: succeed, queue not empty
    BT->>DOC: moveToPatient
    DOC-->>BT: succeed within 1 unit
    BT->>DOC: virus
    DOC-->>BT: fail, so try BrokenPart
    BT->>DOC: checkStatus, goToStorage
    DOC-->>BT: succeed at Supply
    BT->>DOC: checkItem
    DOC->>DB: Camera 1 to 0
    DOC-->>BT: succeed
    BT->>DOC: repair
    DOC-->>BT: succeed, currentPatientFix = true
    BT->>DOC: release
    DOC->>PAT: gotoWaypoint(returnPoint)
    DOC->>DB: remove patient
    DOC-->>BT: fail, so the cycle ends
```

## Shared state

| Data | Where | Written by | Read by |
|---|---|---|---|
| `patientlist` | `Database` | `PatientManager`, `Doc_Bot.removePatient` | Tasks, HUD |
| Stock counts | `Database` | `checkItem`, `restockItem`, `recycle` | `checkItem`, HUD |
| `bed` | `Database`, set in the scene | nobody at run time | `PatientManager` |
| `numberOfPatients` | `PatientManager` | `Spawn`, `SpawnManager.close` | `Spawn` |
| `currentPatientLive`, `currentPatientFix` | `Doc_Bot` | `idle`, repair tasks, `restockItem` | `checkStatus`, `release`, `isBroken` |
| `broken` | `Doc_Bot` | `virus`, `checkStatus` | Stock tasks, `recycle`, HUD |

The patient being treated is always `patientlist[0]`. Its problem is its Unity tag, and its kind is its GameObject name: `Patient(Clone)` or `VirusPatient(Clone)`.

## Build and hosting

[`WebGLBuild.cs`](../Doc-Bot_BT/Assets/Editor/WebGLBuild.cs) builds `Hospital.unity` into `webgl/` with Brotli and no decompression fallback. The result is static files, so any server works if it sends `Content-Encoding: br` for `.br` files, as [`tools/serve-webgl.js`](../tools/serve-webgl.js) does. The game makes no network calls and saves nothing.
