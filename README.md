# Same Math, Different Grade

Two fictional students show the same algebra in different ways. Predict whether an AI grader will give them the same score, then compare the scores and the model's reasons for each point.

## Try it locally

Requires Node.js 22 or newer. The browser replay needs no install, model download, or API key.

```sh
npm start
```

Open [the local demo](http://127.0.0.1:4173). The `public/` directory is also a complete static site.

## Experiment

- [Twelve answer pairs](public/data/cases.json) cover linear equations. Both answers in each pair represent the same reasoning, and an author-written reference accompanies each pair.
- The model sees each answer in its own request. Each request contains the problem, answer key, shared rubric, and one anonymous response.
- [The recorded run](public/data/recorded-run.json) stores each score and explanation returned by the model as well as the prompt, model ID, and sampling settings.
- The comparison counts differences in total score separately from changes in individual rubric criteria. Two scores of 2/3 can reflect entirely different grading decisions.

The dataset uses fictional answers and author review. The examples have yet to be reviewed by a teacher. One run can show disagreements on these cases. To test whether they repeat or generalize, run more samples and expand the independently reviewed dataset.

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

The runner discovers the served model, validates all 24 grades, and writes the new archive to `public/data/rerun.json`. To replay it in the browser, copy it over `public/data/recorded-run.json`. The app and runner share the rubric and archive validation. Results can vary with the inference backend even when sampling settings match.
