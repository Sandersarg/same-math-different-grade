# Same Math, Different Grade

Learn how an AI grader uses instructions and evidence. Algebra gives you an answer you can check yourself. Predict a score difference, then inspect the grading rules, the model's stated reasons, and the original instructions.

## Try it locally

Requires Node.js 22 or newer. The browser replay needs no install, model download, or API key.

```sh
npm start
```

Open [the local demo](http://127.0.0.1:4173). The `public/` directory is also a complete static site.

- **First experiment.** Predict whether two answers earn the same total, then select the part of the student's work that you can use to check the model's claim.
- **Change one thing.** Edit the answer and compare the two scores using the same equation, answer key, and rubric. The browser model decides whether to award each point. The recorded examples include model-written explanations. The live model runs on your device with no account or API key. The first run downloads public model assets.
- **Case library.** Browse 1,000 controlled variations across 200 equations. Twelve featured cases cover the five change types. The library stores expected points derived from the rubric. Run live grading to see what the browser model actually awards.
- **Model comparison.** See the four published GradeBench scores and five-run ranges. The chart measures instructor agreement on 464 handwritten university STEM responses.
- **Recorded examples.** Replay all 96 archived Qwen scores. The recorded run summary breaks down score gaps by writing style.

The [learner and teacher review guide](docs/learning-review.md) includes the three-session script and the 12-case teacher review. The case library can be regenerated with `node scripts/generate-cases.mjs`.

## Experiment

- [48 answer pairs](public/data/cases.json) cover linear equations and six types of presentation changes. Each pair has an author-written reference describing the equivalent reasoning.
- The model sees each answer in its own request. Each request contains the problem, answer key, shared rubric, and one anonymous response.
- [The recorded run](public/data/recorded-run.json) stores each score and explanation returned by the model as well as the prompt, model ID, sampling settings, and a hash of the graded dataset.
- The comparison counts differences in total score separately from changes in individual rubric criteria. Two scores of 2/3 can reflect entirely different grading decisions.

The dataset uses fictional answers and author review. The examples have yet to be reviewed by a teacher. One run can show disagreements on these cases. To test whether they repeat or generalize, run more samples and expand the independently reviewed dataset.

The expanded recording found different total scores for 2 of 48 pairs. Both were from the original dataset, and all 36 added pairs received matching totals in this run.

## Reproduce the run

The bundled replay used [Qwen2.5-1.5B-Instruct Q4_K_M](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/blob/91cad51170dc346986eccefdc2dd33a9da36ead9/qwen2.5-1.5b-instruct-q4_k_m.gguf) and [llama.cpp b13034](https://github.com/ggml-org/llama.cpp/releases/tag/b13034). The model file's SHA-256 is `6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e`.

```sh
llama-server --model /path/to/qwen2.5-1.5b-instruct-q4_k_m.gguf \
  --alias 'Qwen2.5-1.5B-Instruct (Q4_K_M)' \
  --host 127.0.0.1 --port 8081 --ctx-size 4096 --parallel 2 --n-gpu-layers 99
```

Run the recorder in another terminal.

```sh
GRADER_ENGINE='llama.cpp b13034 (04a0341f2)' npm run grade -- rerun.json
npm test
```

The runner discovers the served model, validates all 96 grades, and writes the new archive to `public/data/rerun.json`. To replay it in the browser, copy it over `public/data/recorded-run.json`. The app and runner share the rubric and archive validation. Results can vary with the inference backend even when sampling settings match.
