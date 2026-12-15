#!/bin/bash
# Fortloom GPU pipeline - runs on the g5.xlarge started by launch.sh (files in ~/train, work in /data).
# setup -> teacher data -> LoRA training -> GGUF Q4_K_M -> eval base vs new -> wait for collect -> power off.
# Power off = terminate (set at launch). The launch user-data also sets a hard 9-hour power off.
set -u
W=/data; T=$HOME/train; export HF_HOME=$W/hf PIP_CACHE_DIR=$W/pipcache
mkdir -p $W/gen $W/out
exec >> $W/run.log 2>&1
step(){ echo "=== $(date -u +%H:%M:%S) $* ==="; echo "$*" > $W/STEP; }
off(){ step "power off: $1"; sudo shutdown -h now; exit 0; }
die(){ echo "$*" > $W/FAILED; step "FAILED: $* (machine powers off in 30 min)"; sleep 1800; off failed; }
qcheck(){ $W/env/bin/python -c "from transformers import AutoConfig; AutoConfig.from_pretrained('Qwen/Qwen3.5-2B')" >/dev/null 2>&1; }
BOOT=$(( $(date +%s) - $(cut -d. -f1 /proc/uptime) ))
HRS=$(cat $T/hours 2>/dev/null || echo 9); DL=$((BOOT + HRS*3600 - 3300)); DL6=$((BOOT + 6*3600 + 1800)); [ $DL -gt $DL6 ] && DL=$DL6

step "1/6 setup"
nvidia-smi --query-gpu=name,memory.total --format=csv,noheader || die "no GPU visible"
GPUN=$(nvidia-smi --query-gpu=name --format=csv,noheader); GEN_X=""; TR_X=""
case "$GPUN" in *T4*) GEN_X="--teacher Qwen/Qwen2.5-7B-Instruct-AWQ --per 6"; TR_X="--fp16"; echo "T4 mode: AWQ teacher, fp16 training";; esac
python3 -m venv $W/env || die "venv"
$W/env/bin/pip install -q -U pip && $W/env/bin/pip install -q vllm peft accelerate || die "pip install vllm/peft"
$W/env/bin/pip install -q flash-linear-attention || echo "flash-linear-attention not installed (training slower)"

step "2/6 teacher data (Qwen2.5-7B-Instruct)"
$W/env/bin/python $T/gpu/gen_data.py --out $W/gen/train.jsonl --eval $T/eval/questions.jsonl $GEN_X || die "teacher data"
[ -s $T/prev.jsonl ] && { cat $T/prev.jsonl >> $W/gen/train.jsonl; echo "added $(wc -l < $T/prev.jsonl) examples from the previous round"; }
N=$(wc -l < $W/gen/train.jsonl); echo "examples: $N"; [ "$N" -ge 3000 ] || die "too few examples ($N)"

step "3/6 LoRA training (Qwen3.5-2B)"
qcheck || $W/env/bin/pip install -q -U transformers; qcheck || die "transformers cannot read Qwen3.5-2B"
$W/env/bin/python $T/gpu/train.py --data $W/gen/train.jsonl --out $W/out --deadline $DL $TR_X || die "training"

step "4/6 GGUF export (llama.cpp $(cut -c1-10 $T/llama_commit))"
git clone -q https://github.com/ggml-org/llama.cpp $W/llama.cpp && git -C $W/llama.cpp checkout -q "$(cat $T/llama_commit)" || die "llama.cpp clone"
$W/env/bin/pip install -q sentencepiece protobuf gguf >/dev/null 2>&1 || true
if ! $W/env/bin/python $W/llama.cpp/convert_hf_to_gguf.py $W/out/merged --outtype f16 --outfile $W/out/fortloom-f16.gguf; then
  echo "convert with the training env failed - trying the llama.cpp env with the tokenizer class pinned"
  python3 -m venv $W/cv && $W/cv/bin/pip install -q -r $W/llama.cpp/requirements/requirements-convert_hf_to_gguf.txt || die "convert deps"
  sed -i 's/"Qwen3_5TokenizerFast"/"Qwen2TokenizerFast"/; s/"Qwen3_5Tokenizer"/"Qwen2Tokenizer"/' $W/out/merged/tokenizer_config.json
  $W/cv/bin/python $W/llama.cpp/convert_hf_to_gguf.py $W/out/merged --outtype f16 --outfile $W/out/fortloom-f16.gguf || die "convert"
fi
cmake -S $W/llama.cpp -B $W/llama.cpp/build -DGGML_CUDA=OFF -DLLAMA_CURL=OFF >/dev/null && cmake --build $W/llama.cpp/build --target llama-quantize -j4 >/dev/null || die "build quantize"
$W/llama.cpp/build/bin/llama-quantize $W/out/fortloom-f16.gguf $W/out/fortloom-q4_k_m.gguf Q4_K_M || die "quantize"

step "5/6 eval: base vs new (200 questions each)"
serve(){ $W/env/bin/vllm serve "$1" --served-model-name fortloom --port 8000 --max-model-len 4096 --gpu-memory-utilization 0.85 > $W/vllm-$2.log 2>&1 & VP=$!
  for i in $(seq 1 120); do curl -s localhost:8000/v1/models >/dev/null && return 0; sleep 5; done; return 1; }
for M in base:Qwen/Qwen3.5-2B new:$W/out/merged; do n=${M%%:*}; p=${M#*:}
  if serve "$p" "$n"; then $W/env/bin/python $T/eval/run_eval.py --mode raw --url http://127.0.0.1:8000/v1/chat/completions --out $W/out/eval-$n.json | tail -19
  else echo "eval $n: model server did not start"; fi
  kill $VP 2>/dev/null; wait $VP 2>/dev/null; sleep 5
done

step "6/6 DONE - waiting up to 90 min for collect.sh"
ls -la $W/out; touch $W/DONE
for i in $(seq 1 180); do [ -f $W/COLLECTED ] && off collected; sleep 30; done
off "collect timeout"
