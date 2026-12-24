# Implementation: DocBot BT

How the agent works, node by node, written from [`Doc.BT.txt`](../Doc-Bot_BT/Assets/Script/Doc.BT.txt) and [`Doc_Bot.cs`](../Doc-Bot_BT/Assets/Script/Doc_Bot.cs). For the scene and data see [Architecture](ARCHITECTURE.md); for a flat list of members see [Reference](REFERENCE.md).

## Contents

- [The problem](#the-problem)
- [Behaviour-tree rules used here](#behaviour-tree-rules-used-here)
- [The tree](#the-tree)
- [Node by node](#node-by-node)
- [How a cycle ends](#how-a-cycle-ends)
- [What each patient does to the tree](#what-each-patient-does-to-the-tree)
- [Supporting systems](#supporting-systems)
- [Dice rolls and odds](#dice-rolls-and-odds)
- [Edge cases](#edge-cases)
- [Complexity](#complexity)
- [Compared with the state machine](#compared-with-the-state-machine)
- [Testing](#testing)
- [Limitations](#limitations)

## The problem

An NPC doctor has to run a small hospital. Patients arrive with broken parts or viruses, and each needs a different procedure. Most steps take time: walking to a bed, waiting for a key, fetching a part. Steps can also fail, and a failure changes what should happen next.

A behaviour tree suits this because each step only reports *running*, *succeeded* or *failed*. The tree decides what that means.

## Behaviour-tree rules used here

| Node | Runs its children | Succeeds | Fails |
|---|---|---|---|
| `sequence` | in order | when all succeed | when one fails |
| `fallback` | in order | when one succeeds | when all fail |
| `repeat` (no count) | its one child, again and again | never | when the child fails |
| `tree("X")` | the tree named X | when X succeeds | when X fails |
| `[Task]` method | – | on `Task.current.Succeed()` | on `Task.current.Fail()` |
| `Wait n` | – | after *n* seconds | never |

A task that calls neither is still running and is called again on the next tick. The Panda component ticks in `Update`, so that means once per frame.

## The tree

This is the file without its comments:

```text
tree("Root")
	repeat
		sequence
			idle
			fallback
				sequence
					tree("Patient")
					release
				tree("Disposal")

tree("Patient")
	fallback
		tree("Virus")
		tree("BrokenPart")

tree("Virus")
	sequence
		moveToPatient
		sequence
			virus
			Wait 2.0
			sequence
				fallback
					selfInfected
					sequence
						fixSelf
						Wait 0.5
			sequence
				repairVirus
				Wait 1.0

tree("BrokenPart")
	sequence
		checkStatus
		sequence
			goToStorage
			fallback
				checkItem
				sequence
					restockItem
					Wait 0.5
			sequence
				repair
				Wait 1.0

tree("Disposal")
	sequence
		isBroken
		sequence
			recycle
			Wait 0.5
		dispose
```

The `Wait` nodes are there so the player can read the task label; the file's comments call them "just for aesthetic". Several nested sequences only group lines. For example, the sequence around the `selfInfected` fallback has one child and changes nothing.

## Node by node

### Root

**`idle`** sends DocBot to its return point. If the player is within 5 units and the queue is empty, it opens the check-in panel. Once the queue has a patient, it sets `currentPatientLive = true` and `currentPatientFix = false` and succeeds. It doesn't wait for DocBot to reach the return point first.

**The root fallback** holds the main plan and the backup plan. The main plan is "treat the patient, then release it". The backup is `Disposal`.

**`release`** handles a fixed patient. Each frame it sends both DocBot and the patient to the return point. When DocBot is within 2 units it removes the patient and **fails**. It checks DocBot's distance, not the patient's, so a patient that is still walking disappears at that moment.

### Patient

A fallback of two procedures. There is no "which kind is it?" node: `Virus` is tried first and fails quickly for anything that isn't a virus.

### Virus

1. **`moveToPatient`** follows the patient until it is less than 1 unit away. This runs for every patient, which is why part patients are visited here too.
2. **`virus`** compares the GameObject name with `VirusPatient(Clone)`. It copies the tag into `broken` in both cases, then succeeds or fails.
3. **`Wait 2.0`**.
4. **`selfInfected`** fails when the tag is `Viral`. The name reads backwards at first: succeeding means "I'm fine", so the fallback stops there. Failing means "I'm infected", so the fallback runs the next child.
5. **`fixSelf`** rolls 1 to 9 and succeeds on `<= 9`, so it always succeeds.
6. **`repairVirus`** walks to the patient, rolls, and sets one flag. A pass sets `currentPatientFix = true` and succeeds. A miss sets `currentPatientLive = false` and fails.

### BrokenPart

1. **`checkStatus`** succeeds only for a `Patient(Clone)` that is alive and not fixed. It also acts as a guard. When a virus treatment fails, the `Patient` fallback tries BrokenPart next, and this check makes it fail at once.
2. **`goToStorage`** walks to Supply, to within 0.5 units.
3. **`checkItem`** takes one part of the type in `broken`, or fails if there are none.
4. **`restockItem`** shows the prompt and waits. `Y` adds 3 and succeeds. `N` marks the patient dead and fails.
5. **`repair`** walks back to the patient and rolls in the same way as `repairVirus`.

After `restockItem` succeeds, the fallback has succeeded and the tree goes straight to `repair`. `checkItem` isn't run again, so the repair that follows a restock uses no stock.

### Disposal

1. **`isBroken`** succeeds if the patient is dead and fails if it was fixed. It decides whether the rest of the branch runs.
2. **`recycle`** sends DocBot to the patient, then both towards Recycle, and shows the prompt straight away. `R` adds one of every part except the broken one, or one of all five for a virus patient. `D` skips. Both succeed.
3. **`dispose`** sends both towards Disposal and shows "cannot be fixed". `Space` removes the patient and succeeds.

## How a cycle ends

There are two ways round the loop:

```mermaid
flowchart TD
    A["idle succeeds"] --> B{"Was the patient fixed?"}
    B -- "yes" --> C["release removes the patient<br/>and fails"]
    C --> D["Disposal: isBroken fails"]
    D --> E["fallback, sequence, repeat<br/>and Root all fail"]
    E --> F["Repeat Root on the component<br/>starts the tree again"]
    B -- "no, it died" --> G["Disposal: recycle, dispose succeed"]
    G --> H["fallback and sequence succeed"]
    H --> I["repeat runs its child again"]
    F --> A
    I --> A
```

- **Scrapped patient.** `dispose` succeeds, so the root sequence succeeds and `repeat` loops.
- **Fixed patient.** `release` fails on purpose, `isBroken` then fails too, and the failure travels up through `repeat`, which also fails. The Panda component has "Repeat Root" switched on in the scene, so it restarts the finished tree.

`release` could simply succeed. The root sequence would then succeed and `repeat` would loop, without the detour through Disposal. The current version works because of the component setting: with "Repeat Root" off, DocBot would stop after the first fixed patient.

## What each patient does to the tree

| Patient | Path through the leaves |
|---|---|
| Part, in stock, repaired | `idle`, `moveToPatient`, `virus` ✗, `checkStatus`, `goToStorage`, `checkItem`, `repair`, `release` ✗, `isBroken` ✗ |
| Part, in stock, repair fails | … `checkItem`, `repair` ✗, `isBroken`, `recycle`, `dispose` |
| Part, out of stock, `Y` | … `checkItem` ✗, `restockItem`, `repair`, then as above |
| Part, out of stock, `N` | … `checkItem` ✗, `restockItem` ✗, `isBroken`, `recycle`, `dispose` |
| Virus, cured | `idle`, `moveToPatient`, `virus`, `selfInfected`, `repairVirus`, `release` ✗, `isBroken` ✗ |
| Virus, treatment fails | … `repairVirus` ✗, `checkStatus` ✗, `isBroken`, `recycle`, `dispose` |
| Viral | As Virus, with `selfInfected` ✗, `fixSelf` before `repairVirus` |

✗ marks a leaf that fails.

## Supporting systems

### Check-in and beds

[`PatientManager.Spawn(tag)`](../Doc-Bot_BT/Assets/Script/PatientManager.cs) runs on each button click:

```text
if numberOfPatients <= 5:
    prefab = VirusPatient if tag is Virus or Viral, else Patient
    create it near the entrance and set its tag
    append it to Database.patientlist
    send it to bed[numberOfPatients]
    numberOfPatients += 1
else if numberOfPatients == 6:
    hide the panel
    numberOfPatients = 0
```

The seventh click sends nobody in: it only closes the panel. **Close** does the same through [`SpawnManager`](../Doc-Bot_BT/Assets/Script/SpawnManager.cs).

### Patient movement

[`PatientMovement`](../Doc-Bot_BT/Assets/Script/PatientMovement.cs) sets its NavMeshAgent's destination to `WayPoint` on every frame. `setWaypoint` is used for the first walk to bed. `gotoWaypoint` does the same and turns the mesh back on, because the patient was hidden while in bed.

### Beds

[`PatientBed`](../Doc-Bot_BT/Assets/Script/PatientBed.cs) is a trigger. When a patient enters, it hides the patient's mesh and shows a sleeping model, plus the quarantine wall for a virus patient. The real patient object stays active, so its tag and position are still available to the tasks. When the patient leaves the trigger, both models are hidden.

### Player and HUD

[`PlayerMovement`](../Doc-Bot_BT/Assets/Script/PlayerMovement.cs) moves a Rigidbody at 5 units per second from the input axes. [`MonitoringInfo`](../Doc-Bot_BT/Assets/Script/MonitoringInfo.cs) rebuilds the stock text every frame. Tasks write the current-task label themselves through `changeText`.

### Agent settings

| Agent | Speed | Acceleration |
|---|---|---|
| DocBot | 7 | 20 |
| Patients | 8 | 8 |

## Dice rolls and odds

`repair` and `repairVirus` use `Random.Range(1, 10)` and pass on `>= 5`. With integers the upper bound is excluded, so the roll is 1 to 9 and five values of nine pass: about 55.6%.

The odds are the same for every patient type, since `fixSelf` never fails.

**Stock balance.** Taking a part from stock costs 1. If you always recycle, a failed part repair returns 4 parts, so the average is −1 + 4/9 × 4 ≈ +0.8 parts per patient. Virus patients cost nothing and return 5 parts when they die, about +2.2 each. Stock therefore tends to grow, and most restock prompts come early, while there is only one of each part.

## Edge cases

| Case | What happens |
|---|---|
| Patient still walking when DocBot arrives | `moveToPatient` updates its target every frame, so DocBot follows |
| More than six clicks | The seventh closes the panel |
| Clicks while DocBot is working | The patient joins the end of the queue, as long as the panel is still open |
| Virus treatment fails | `checkStatus` rejects the patient, so it isn't sent for a part |
| Recycle prompt answered early | The prompt is live from the first frame, so a key press succeeds before anyone reaches Recycle |
| Patient destroyed inside a bed trigger | Unity doesn't call `OnTriggerExit` for a destroyed object, so the sleeping model or wall can stay visible until the bed's next patient leaves |

## Complexity

Each tick does a fixed amount of work: at most a few comparisons and one distance check, so O(1) per task. NavMesh path-finding is done by Unity. Removing the first patient is O(n) in the queue length, with n at most 6 per check-in.

## Compared with the state machine

[DocBot-FSM](https://github.com/nyx-ulrix/DocBot-FSM) solves the same problem with 12 state classes.

| Question | State machine | Behaviour tree |
|---|---|---|
| Where is "a failed repair goes to disposal" written? | In `DocTreatment`, as a call to `ChangeState` | Nowhere directly: `repair` fails, and the root `fallback` tries its second child |
| How is a long walk written? | It would need its own state | A task that keeps running |
| What decides virus or part? | `DocDiagnosis` checks the tag | The Virus tree is tried first and fails |
| How is the outcome remembered? | By being in Release or Disposal | By two flags on `Doc_Bot` |
| How many explicit transitions? | 20 | None; there are 5 trees |
| How do you add a step? | New class, plus every state leading to it | New method, plus one line in the tree |

The tree isn't free of hidden state. The flags in [ADR 4](DECISIONS.md#adr-4-record-the-outcome-in-two-flags) do part of the work that "being in a state" does in the FSM. The two games also differ in their rules; the [README](../README.md#bt-vs-finite-state-machine) lists those differences.

## Testing

There are no automated tests. The recorded evidence is a play-through of the WebGL build in Edge ([video](media/demo.mp4)). To cover each branch by hand:

| Path | How to trigger it |
|---|---|
| Repair from stock | Send one **Motor**; its count drops from 1 to 0 |
| Restock | Send a second **Motor**. Press `Y`: the count should rise to 3 and stay there after the repair |
| Declined restock | Press `N`: the Recycle prompt follows |
| Recycle | After a death press `R`: every other part rises by 1 |
| Skip recycling | Press `D`: stock doesn't change |
| Virus | Send **Virus**: a wall appears round the bed and "fixing self" never shows |
| Viral | Send **Virus (Viral)**: "self fixed" shows before "Rebooting" |
| Release, then next patient | Send two patients; the second is picked up after the first is released |
| Bed limit | Click seven times; the seventh closes the panel |

In the editor, the Panda inspector on `Doc_bot` shows which nodes succeed and fail while you do this.

## Limitations

- **Unreachable branch.** `fixSelf` always succeeds, so "Doc_Bot has died, press F" and the code that clones DocBot never run.
- **Held keys.** Prompts read `Input.GetKey`, which is true for as long as a key is held. The FSM version had the same problem and was changed to `GetKeyDown`.
- **A shared key.** `D` answers the Recycle prompt and also moves the player right.
- **Free restock repair.** The repair straight after a restock uses no part.
- **Early answers.** `recycle` and `dispose` don't check that anyone has arrived before accepting a key.
- **No Motherboard patients.** Tasks and stock support the part, but no button sends that tag.
- **Names as types.** Tasks compare GameObject names such as `VirusPatient(Clone)`, so renaming a prefab would break them.
- **Unused members.** `currentPatient` and `returnUI` aren't used by any task.
- **Old API.** Panels are toggled with `GameObject.active`, which Unity has deprecated in favour of `SetActive`.
- **HUD scale.** Panels have a constant pixel size and look too large in a small window.
