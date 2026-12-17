# FAQ and troubleshooting: DocBot BT

**Why does `release` fail on purpose?**
The root is `fallback(sequence(Patient, release), Disposal)`. If `release` succeeded, the root sequence would succeed straight away. Failing after the patient leaves sends the tree through `Disposal`, where `isBroken` fails because the patient was fixed. That ends the pass cleanly, and `repeat` starts the next one. It works, but a cleaner tree would be `fallback(sequence(Patient, release), sequence(isBroken, …))` with `release` succeeding.

**DocBot never gets the "Doc_Bot has died, press F" ending. Why?**
`fixSelf()` rolls `Random.Range(1, 10)`, which returns 1 to 9, and succeeds when it is `<= 9`. So self-repair always succeeds, and the respawn branch (freeze time, press F, clone DocBot) never runs. I left it as submitted. Making it reachable means testing the respawn path, which clones DocBot while `Time.timeScale` is 0.

**Where's the Motherboard button?**
The stock and `checkItem`/`restockItem` support a `Motherboard` part, but the check-in panel has no button for it. Motherboard stock only changes through recycling.

**Sending a second wave doubles patients up on beds.**
`PatientManager` picks beds with a counter (`numberOfPatients`), not by checking which beds are free. `Close` resets the counter, so a later wave starts again at bed 0. It's a known limitation; the queue logic is unaffected.

**The check-in panel doesn't open.**
It only opens while DocBot is idle at its return point, the queue is empty, and the player is within 5 units.

**DocBot stands still mid-task.**
It's waiting for a key: `Y`/`N` (Restock), `R`/`D` (Recycle) or `Space` (cannot be fixed). In the browser, click the canvas first so it has keyboard focus.

**WebGL loads forever or says "Unable to parse Build/….br".**
`.br` files must be served with `Content-Encoding: br` over HTTPS or localhost; see [GUIDE.md](GUIDE.md#run-the-webgl-build-locally). As a last resort, rebuild with *Decompression Fallback* on.

**Does Panda BT work in WebGL?**
Yes. `PandaBT.dll` is managed code and works with IL2CPP. Panda finds `[Task]` methods through reflection, and the default *Managed Stripping Level* (Low) keeps `Assembly-CSharp` intact. Don't raise stripping to Medium/High without a `link.xml` that preserves `Doc_Bot`.

**Batch build fails with "No valid Unity Editor license found".**
Sign in to Unity Hub once and activate a free Personal licence, then rerun.

**Why is `webgl/` committed?**
The deployer serves static files and has no Unity licence, so the built player has to live in the repo.
