# Replication of the archived reading marker experiment

The initial experiment at seed 731 was inspected before this follow-up. The large change from target to uniform could follow from a change in random draws when the role table grows. Compare only the matched uniform and distinct policies within each initialization. Use all initialization seeds 732, 733, 734, 735, in addition to 731. These are repetitions on the same visible development inputs. They give no independent estimate on new speakers.

Keep the shared initial archive, two additional roles, data order seed 731, optimizer, masks and five passes fixed. Change only the initial torch seed. The trainer requires the same initial parameter hash within each pair and different hashes across initializations. Report all repetitions, with the range and median paired difference in correct current-question pointers at replies 6, 10 and 15, and correct profile directions out of the 540 scheduled replies and final stored directions. Keep missing readings, blocked slots, earlier wrong closings and the first inspected pair visible. No choice of best seed.

Submit each mode through pworker, then use the existing visitor and pending evaluators with each archive and fresh result paths.

```sh
python -Bu tools/simulation/history-seeds.py runs/history-seeds-v1 toolVSS
python -Bu tools/simulation/history-seeds.py runs/history-seeds-v1 wireVSS
```
