# Keyed edition: audit role with a marker and its target

```sh
node ideas/experiments/run.mjs keyed-edition
```

Run at the [pinned repository root](https://github.com/blackmath88/climbing-the-matterhorn/tree/b008822ff6b574c1ac0ba1092ab066441b158540) with Node 20 and Bubblewrap. The rule finds one independently painted parenthesized numeric or bracketed short marker next to the text of its hosting paragraph. It requires a unique line starting with that literal marker. In its deliberately narrow grammar, it checks whether the parenthesized entry has a Note role or whether the bracketed pointer has a Reference role. It produces a role witness, not a link or patch.

| Split | Planted defects flagged | Correct-file alarms | Abstained on defects | Abstained on correct files |
|---|---:|---:|---:|---:|
| Tuning | 2 / 32 | 0 / 32 | 29 | 29 |
| Untouched | 2 / 33 | 0 / 44, including 11 controls | 30 | 41 |

Each split contained one detected bad `19-001` and one detected bad `19-002` (1/1 of each). It abstained on the bracketed cabinet code without a matching source entry. The observed precision and coverage are for these forms only. The method does not check IDTree destinations or preservation of navigability; a unique-looking token can be wrong and a repeated token can be valid within a section. Two citation variants and two note variants are too little to establish a working document-wide namespace rule. Next test duplicate keys, inline superscripts not painted separately, explanatory bracketed notes, and author-generated explicit destination links. All per-file witnesses and condition counts are in `evidence/results.json`.
