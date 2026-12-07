# Same Math, Different Grade

Qwen gave two correct solutions to the same equation **3/3** and **0/3**. It claimed the second answer never gave the value of `x`, even though the answer ends with `x = 5`.

**[Play the 30-second experiment](https://sandersarg.github.io/same-math-different-grade/)**. Guess the score, reveal Qwen’s reason, then click the evidence in the answer. The replay works in your browser without an account or a model download.

![The recorded grading result. Answer A earned 3/3. Answer B earned 0/3 and contains the highlighted evidence x = 5.](docs/first-experiment.png)

## What the recording shows

For each of [48 fictional answer pairs](public/data/cases.json), Qwen received the same equation, answer key, and three-point rubric, with each answer sent in its own request. The three criteria award points for a valid first transformation, isolation of `x`, and the correct final answer.

The [archived run](public/data/recorded-run.json) records the prompts, model, settings, and explanations. Qwen gave different totals to **2 of 48 pairs**. This is a single run on a small, author-reviewed set. Teacher review and learner testing are pending. The [review guide](docs/learning-review.md) contains the classroom tasks and the teacher’s 12-case checklist.

## Explore further

- **[Change one thing](https://sandersarg.github.io/same-math-different-grade/#answer-lab)**. Edit a solution and compare the points. The live lab runs Qwen2.5 0.5B on your device. The first run downloads roughly 483–512 MB of model files.
- **[Browse cases](https://sandersarg.github.io/same-math-different-grade/#case-library)**. The library has 1,000 controlled variations across 200 equations, with rubric-derived expected points for each pair. The recorded model grades cover the separate 48-pair set.
- **[Compare models](https://sandersarg.github.io/same-math-different-grade/#gradebench)**. View published GradeBench results and five-run ranges for four models on 464 handwritten university STEM responses.

## Run locally

Requires Node.js 22 or newer and no package install.

```sh
npm start
```

Open [the local demo](http://127.0.0.1:4173/). Run `npm test` in another terminal. `public/` is the complete static site. Generate the expanded library with `node scripts/generate-cases.mjs`.

## Reproduce the recording

The archived run used [Qwen2.5-1.5B-Instruct Q4_K_M](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/blob/91cad51170dc346986eccefdc2dd33a9da36ead9/qwen2.5-1.5b-instruct-q4_k_m.gguf) and [llama.cpp b13034](https://github.com/ggml-org/llama.cpp/releases/tag/b13034). The model file’s SHA-256 is `6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e`.

```sh
llama-server --model /path/to/qwen2.5-1.5b-instruct-q4_k_m.gguf \
  --alias 'Qwen2.5-1.5B-Instruct (Q4_K_M)' \
  --host 127.0.0.1 --port 8081 --ctx-size 4096 --parallel 2 --n-gpu-layers 99
```

Run the recorder in a second terminal.

```sh
GRADER_ENGINE='llama.cpp b13034 (04a0341f2)' npm run grade -- rerun.json
```

The recorder validates all 96 grades and writes `public/data/rerun.json`. To replay the new grades in a local checkout, copy the file over `public/data/recorded-run.json`. Results can vary by inference backend even when sampling settings match.

## Publish a site update

GitHub Pages serves the root of `gh-pages`. After committing changes in `public/`, push that directory to the deployment branch. Replace `same-math` with your Git remote name if needed.

```sh
site_commit=$(git subtree split --prefix=public HEAD)
git push same-math "${site_commit}:refs/heads/gh-pages"
```
