# FAQ and troubleshooting: DocBot BT

**Why does `release` fail on purpose?**
It doesn't need to. After it fails, the root `fallback` tries `Disposal`, where `isBroken` also fails because the patient was fixed. The whole tree then fails, and the Panda component's "Repeat Root" option starts it again. If `release` succeeded, the root sequence would succeed and `repeat` would start the next pass by itself. See [How a cycle ends](IMPLEMENTATION.md#how-a-cycle-ends).

**DocBot never gets the "Doc_Bot has died, press F" ending. Why?**
`fixSelf()` rolls `Random.Range(1, 10)`, which returns 1 to 9, and succeeds when it is `<= 9`. So self-repair always succeeds, and the respawn branch (freeze time, press F, clone DocBot) never runs. I left it as submitted. Making it reachable means testing the respawn path, which clones DocBot while `Time.timeScale` is 0.

**Where's the Motherboard button?**
The stock and `checkItem`/`restockItem` support a `Motherboard` part, but the check-in panel has no button for it. Motherboard stock only changes through recycling.

**Why can't I send more patients when beds are free again?**
`PatientManager` picks beds with a counter (`numberOfPatients`), not by checking which beds are free. Each time the check-in panel opens you can send six patients; the seventh click only closes it. Closing resets the counter. The panel opens again once every patient has left, so two patients never share a bed.

**The check-in panel doesn't open.**
It only opens while DocBot is idle, the queue is empty, and the player is within 5 units of DocBot. DocBot walks to its return point when idle, so that is the easiest place to find it.

**DocBot stands still mid-task.**
It's waiting for a key: `Y`/`N` (Restock), `R`/`D` (Recycle) or `Space` (cannot be fixed). In the browser, click the canvas first so it has keyboard focus.

**WebGL loads forever or says "Unable to parse Build/….br".**
`.br` files must be served with `Content-Encoding: br` over HTTPS or localhost; see [GUIDE.md](GUIDE.md#run-the-webgl-build-locally). As a last resort, rebuild with *Decompression Fallback* on.

**Restocking gave me 3 parts and the repair didn't use one. Is that right?**
That is how the tree behaves. After `restockItem` succeeds the tree goes on to `repair` without running `checkItem` again. The FSM version does use one of the restocked parts.

**The Recycle prompt answered itself.**
`D` skips recycling, and it is also "move right". Let go of `D` before a patient dies, or use the arrow keys to move.

**Does Panda BT work in WebGL?**
Yes. `PandaBT.dll` is managed code and works with IL2CPP. Panda finds `[Task]` methods through reflection, and the default *Managed Stripping Level* (Low) keeps `Assembly-CSharp` intact. Don't raise stripping to Medium/High without a `link.xml` that preserves `Doc_Bot`.

**Batch build fails with "No valid Unity Editor license found".**
Sign in to Unity Hub once and activate a free Personal licence, then rerun.

**Why is `webgl/` committed?**
The deployer serves static files and has no Unity licence, so the built player has to live in the repo.
