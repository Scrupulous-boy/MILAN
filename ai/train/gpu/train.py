#!/usr/bin/env python3
"""Fortloom LoRA fine-tune (GPU box): Qwen/Qwen3.5-2B + teacher data -> OUT/lora and merged HF model in OUT/merged.
Loss is on the assistant reply only; the prompt uses the official chat template with thinking disabled (as served)."""
import argparse, json, os, random, time
import torch, transformers
from transformers import AutoTokenizer, Trainer, TrainingArguments, TrainerCallback
from peft import LoraConfig, get_peft_model
DT = torch.bfloat16


class DS(torch.utils.data.Dataset):
    def __init__(s, rows): s.rows = rows
    def __len__(s): return len(s.rows)
    def __getitem__(s, i): return s.rows[i]


class Deadline(TrainerCallback):
    def __init__(s, t): s.t = t
    def on_step_end(s, args, state, control, **k):
        if time.time() > s.t:
            print("deadline reached at step %d, stopping early" % state.global_step, flush=True)
            control.should_training_stop = True


def load_model(name):
    for cls in ("AutoModelForImageTextToText", "AutoModelForMultimodalLM", "AutoModelForCausalLM"):
        C = getattr(transformers, cls, None)
        if C is None: continue
        try:
            m = C.from_pretrained(name, dtype=DT, device_map={"": 0})
            print("loaded with", cls, type(m).__name__, flush=True)
            return m
        except Exception as e:
            print(cls, "failed:", str(e)[:300], flush=True)
    raise SystemExit("could not load base model")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="Qwen/Qwen3.5-2B"); ap.add_argument("--data", required=True); ap.add_argument("--out", required=True)
    ap.add_argument("--epochs", type=float, default=2.0); ap.add_argument("--max-len", type=int, default=1024); ap.add_argument("--deadline", type=float, default=0); ap.add_argument("--fp16", action="store_true")
    a = ap.parse_args()
    global DT
    DT = torch.float16 if a.fp16 else torch.bfloat16
    tok = AutoTokenizer.from_pretrained(a.base)
    pad = tok.pad_token_id if tok.pad_token_id is not None else tok.eos_token_id
    end = tok("<|im_end|>\n", add_special_tokens=False)["input_ids"]
    rows, skipped = [], 0
    for line in open(a.data, encoding="utf-8"):
        m = json.loads(line)["messages"]
        p = tok(tok.apply_chat_template(m[:-1], tokenize=False, add_generation_prompt=True, enable_thinking=False), add_special_tokens=False)["input_ids"]
        r = tok(m[-1]["content"].strip(), add_special_tokens=False)["input_ids"] + end
        if len(p) + len(r) > a.max_len:
            skipped += 1; continue
        rows.append({"input_ids": p + r, "labels": [-100] * len(p) + r})
    random.Random(7).shuffle(rows)
    print("examples %d (skipped %d too long)" % (len(rows), skipped), flush=True)

    def collate(b):
        L = max(len(x["input_ids"]) for x in b)
        ids = torch.full((len(b), L), pad); lab = torch.full((len(b), L), -100); att = torch.zeros((len(b), L), dtype=torch.long)
        for i, x in enumerate(b):
            n = len(x["input_ids"]); ids[i, :n] = torch.tensor(x["input_ids"]); lab[i, :n] = torch.tensor(x["labels"]); att[i, :n] = 1
        return {"input_ids": ids, "labels": lab, "attention_mask": att}

    model = load_model(a.base)
    model.config.use_cache = False
    model.enable_input_require_grads()
    model = get_peft_model(model, LoraConfig(r=16, lora_alpha=32, lora_dropout=0.05, target_modules="all-linear",
                                             exclude_modules=r".*(visual|vision|merger|mtp).*", task_type="CAUSAL_LM"))
    model.print_trainable_parameters()
    if a.fp16:
        for p_ in model.parameters():
            if p_.requires_grad: p_.data = p_.data.float()
    args = TrainingArguments(output_dir=os.path.join(a.out, "ckpt"), per_device_train_batch_size=4, gradient_accumulation_steps=4, learning_rate=2e-4,
                             num_train_epochs=a.epochs, warmup_steps=30, lr_scheduler_type="cosine", bf16=not a.fp16, fp16=a.fp16, logging_steps=20, save_strategy="no",
                             report_to=[], gradient_checkpointing=True, gradient_checkpointing_kwargs={"use_reentrant": False},
                             remove_unused_columns=False, dataloader_num_workers=2)
    tr = Trainer(model=model, args=args, train_dataset=DS(rows), data_collator=collate, callbacks=[Deadline(a.deadline)] if a.deadline else [])
    t0 = time.time(); tr.train(); print("train minutes %.1f" % ((time.time() - t0) / 60), flush=True)
    model.save_pretrained(os.path.join(a.out, "lora"))
    merged = model.merge_and_unload(); merged.config.use_cache = True
    md = os.path.join(a.out, "merged"); merged.save_pretrained(md, safe_serialization=True); tok.save_pretrained(md)
    try: transformers.AutoProcessor.from_pretrained(a.base).save_pretrained(md)
    except Exception as e: print("processor copy skipped:", str(e)[:200])
    print("MERGED OK ->", md, flush=True)


if __name__ == "__main__":
    main()
