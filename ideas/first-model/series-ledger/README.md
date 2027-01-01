# Series ledger: one-property numbering repair

Run from the [pinned repository root](https://github.com/blackmath88/climbing-the-matterhorn/tree/b008822ff6b574c1ac0ba1092ab066441b158540), with this package’s `ideas/` copied into it:

```sh
node ideas/experiments/run.mjs series-ledger
```

Requires Node 20, Linux Bubblewrap with user namespaces and Poppler’s `pdftoppm`. No dependencies are downloaded and no host fallback runs if isolation fails. The shared runner prints both splits with every condition. `evidence/results.json` contains those totals, all file-level outcomes, execution probes and repair comparisons. The two opaque PDFs alongside it are the repaired outputs.

## Result

| Split | Planted defects flagged | Correct-file alarms | Abstained on defects | Abstained on correct files |
|---|---:|---:|---:|---:|
| Tuning | 1 / 32 | 0 / 32 | 31 | 30 |
| Untouched | 1 / 33 | 0 / 44, including 11 controls | 32 | 43 |

Both errors are the `01-006` Decimal-to-Disc variant, one in each split. The rule was unchanged after the tuning run. Literature and fixture construction were visible to the investigator; “untouched” means no outcomes from those files were used to modify the rule, not that the fixture design was unknown.

An already tagged list with consecutive printed `1.`, `2.`, … under direct label children gives evidence against a disc declaration. The rule identifies one object-local change, without recreating the list. The evaluator writes it to a disposable copy, checks that the only altered parsed field is `ListNumbering`, and compares the output after predictions are fixed. Both repairs have identical before/after Poppler PPM at 120 dpi, match the correct twin’s parsed object graph and trailer, and reproduce the correct twin’s bytes. The repair never needs a second PDF to make its proposal or to write that one field.

Both bad twins carry the author’s ambiguity annotation: spoken literal labels can still be correct in some software even when the numbering declaration disagrees. This is a repeatable representation repair, not evidence of improved assistive-technology output. Missing numbering, Roman or alphabetic enumeration, labels embedded with body text, custom roles needing a legacy writer, and flattened lists are not repaired. Two planted examples establish feasibility in this serializer, not error rates in external documents.
