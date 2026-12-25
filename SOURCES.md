# Source register

The active repositories are wireVM-webmeet (models, tools and checks), sop-llm-dataset (data, schemas and worlds), nlu-demo (browser build and evaluation) and soplang-nlu (syntax).

| Additional source explicitly requested by the owner | Purpose and boundary |
|---|---|
| [sop-wireVM at 37df9e28](https://github.com/ml-circuits-research/sop-wireVM/tree/37df9e28) | One-time recovery of project history, the original evaluation, and four validation tools for steps 1 and 2. No dependency on a legacy checkout for normal builds. |
| `webmeet-dataset/corpus-annotations/train`, user turns of ten public corpora of requests to assistants (SGD, Taskmaster, PRESTO, SMCalFlow, TOPv2, CLINC150, MultiWOZ, TreeDST, NLU++, the SNIPS benchmark) | Models of phrasing for the writer of training conversations: 36 lines a call for `conv-12*` to `conv-15*` of batch `starts162`; the lines stand in `briefs/round10-*` and `briefs/round11-*` there. Allowed by the owner's rule of 25 December, 16:46, below. Boundary: the lines are given to the writer only, never to a model or a tool; a conversation that repeats five words in a row of a line is left out. |

Use pworker to schedule model jobs. Its job records and temporary build directories are execution infrastructure. Do not take model parameters, training data or benchmark inputs from them. Obtain owner approval before adding another source. One kind of source needs none (owner, 25 December 2026, 16:46, after the review of 16:05 asked): lines shown to a writer of training data as models of how people phrase things may come from any source that fits; approval is needed only where a source with an unusual licence is used whole. The aim is as much real variety as possible in the training data.

## Existing references and dependencies under review

Inventory of previously recorded sources. Listing a legacy dependency is not permission to fetch it, repeat the experiment or introduce it into VSS. None of the following external resources was accessed for the continuity replay. The bundled files are already in the four repositories.

| Source | Original purpose | Dependency of the two VSS policies |
|---|---|---|
| Open Psychometrics archives under local-data/webmeet-profile/sources | Rating and text validation in the old profile experiment | None. Do not load or retrain from the external directory. |
| Hugging Face MiniLM | Embeddings for text_probe.py and the distinct profile experiment | None. A previously packaged encoder is in the repository. |
| PersonaChat, EmpatheticDialogues | Earlier credibility conversation references | None. Historical records only. |
| Qwen via pworker | Prior synthetic utterances, a dialogue judge and named-pole ratings for the new interview | The interview uses offline Qwen4-35B-A3B labels for synthetic replies by two Codex agents. Raw ratings, prompts, job IDs and failures are in sop-llm-dataset/datasets/profiling/interview-v1. No calls from VSS at inference. |
| external-data/wirevm | Legacy compression and reader panels in nlu-demo | None. Those old fixtures are unavailable to the current run. |
| goal-to-tool, sop-knowledge-worlds, webmeet-dataset | Old documentation links and descriptions of the previous system | No checkout or retrieval. |
| pro-formaliser, Natural Earth and other providers credited in the knowledge catalog licences | Provenance of previously assembled knowledge | The executor reads the packaged catalog and its licensed data from sop-llm-dataset. No live retrieval. |
| SODA and CLINC in editor-circuits-v1 | Earlier social and intent examples | Historical weights and the frozen comparison only. No external corpus retrieval. |

The owner-requested recovery at 37df9e28 includes the dependencies needed to interpret the historical grader, the paired fixture generator in experiments/editor/transfer.py and reference results in experiments/world_context/results. The comparison with the old browser uses nlu-demo at 915f6d1. The active reader and the compiled menu have the same file hashes as that build.

## Training annotation via the owner's designated SOL worker

The owner authorized SOL agents to prepare training data. Use the registered pworker route openai-sol only for the training label task and its calibration on the published axes. Source texts come from sop-llm-dataset. No user messages, sealed material, VSS predictions, or credentials are sent. The rater never judges the benchmark, writes visitor replies for this experiment, or runs in the demo. Record the returned model, request count and job IDs with the labels.

## Fictional development and training interviews

The owner authorized Opus and SOL through pworker. The declared anthropic-opus worker writes fictional training replies only, given the public question, fictional brief and preceding fictional turns. SOL annotates the anonymous replies through its existing pworker job. Neither grades the VSS benchmark. Independent Codex agents author the additional development replies, outside the training split. No service receives private user data or a sealed item.

## Independent training annotations under review 18

The same registered anthropic-opus upstream may also supply blind *training annotations* in a separate pworker job. It receives the public definitions, the question and the fictional reply only. Its requests are stateless and independent from the author, with no character sheet, goals, previous labels, predictions or sealed data. Check agreement against SOL. Record that one family also authored some training material. Neither of these upstreams judges VSS benchmark predictions. The independent reviewer owns sealed evaluation.

## Matched fictional visitors for review 19

The training roster pairs 50 manually written settings with opposite private preferences. The same authorized anthropic-opus route receives one fictional sheet and 54 public bank questions. The openai-sol route reads shuffled anonymous questions and replies without the sheets, writer hints or other labels. These are registered external pworker jobs with raw completions and no fallback. Their output belongs exclusively to training. Neither upstream scores predictions. A prepared answer is visitor input for building a training trajectory, never a program or a response resolved on behalf of VSS.

### Diagram training through Claude Code

The owner authorized the installed Claude Code agent under the Claude subscription on 22 December. Run the `claude` command with Opus as an explicit pworker job for offline synthetic diagram training only. The agent gets fictional boards, the writer brief and the required output format. It cannot use project tools, read evaluation cases, grade VSS predictions or run in the demo. Keep the job, returned model, failed attempts, request, response and token record alongside the data. Preserve the original Opus API pilot separately. Do not fall back to a paid provider.

### Conversation continuations and verification

The same owner-approved Claude Code subscription via pworker supplies fictional workflows, English messages and a separate blind reconstruction from a previous conversation and a proposed next message. The mixed profiling pilot also uses the independent subscription reader for the question-bank inquiry. Store the original prompts, receipts, incomplete attempts and interpreter verdicts in sop-llm-dataset. The interrupted local Qwen reading is retained for audit and excluded from admission. The owner-approved Codex agents contribute synthetic mixed training examples and, in a separate role, independent development stories and perturbations. Their outputs are identified in the respective manifests. No external agent makes a tool choice during VSS inference.

### Independent edits, review 65

The owner authorized multiple writers on the same fictional plans. For composition60 use Opus, Sonnet and Haiku through the installed Claude Code subscription as pworker jobs. Use the registered pworker upstreams openai-sol, openai-terra and openai-luna without fallback. Log the actual model and attempt, including failures. Each writer gets just the writing brief and ordered edits on synthetic labels. A separate brief is reserved for each writer on disjoint development boards. No writer grades either VSS policy, supplies a runtime answer, or receives independent review cases.

### Drawing in the middle of an interview, review 70

The same six registered pworker writers receive a real tool question, a fictional response direction, a writing brief and one or two changes to a synthetic board. No real profile or visitor message is sent. Claude uses the subscription command. Other writers use their named upstreams without fallback. No author judges the result. Numeric self-ratings are assigned separately from inferences. Retain both sources and their identities.

### Browser checks

The existing nlu-demo test harness imports the installed Playwright Core dependency from external-data/wirevm/browser-tools/node_modules/playwright-core and drives system Chromium. These are test tools only. The files under test come from nlu-demo/docs or the published Pages release. No outside model, data, fixture or code from sop-wireVM enters the demo.

### Contrasting diagram assignments, reviews 74 and 77

Each verified scene and ordered action sequence belongs to a single subscription author. The retained first 109 batches are Claude Code Opus. After that boundary use disjoint Sonnet, Haiku and Opus batches on the same subscription through pworker. No reruns of a dispatched request. The controlling register is datasets/common/simulation/batches/contrasts74/revision77/assignments.jsonl. Use the associated order file for packet IDs. All data are synthetic training inputs. No writer sees sealed prompts or scores a policy.
