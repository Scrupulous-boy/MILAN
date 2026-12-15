#!/bin/bash
# Bring the trained model from the GPU box to the MILAN server (copy also on D:), check sha256, then let the box power off.
# Run from WSL:  bash ai/train/gpu/collect.sh
set -u
R=ap-southeast-2; PEM=$HOME/.ssh/milan-2026-new.pem; SRV=ec2-user@52.62.44.225; STATE=$HOME/.fortloom-gpu; VER=${FL_VER:-v1}; BK=/mnt/d/MILAN-models/fortloom-$VER
[ -s $STATE ] || { echo "STOP: no training box recorded"; exit 1; }
read ID T0 SPOT IP < $STATE
G="ssh -i $PEM -o UserKnownHostsFile=$HOME/.ssh/fortloom_gpu_hosts -o StrictHostKeyChecking=accept-new -o ConnectTimeout=8 ubuntu@$IP"
$G 'test -f /data/DONE' || { echo "STOP: training not finished yet (step: $($G 'cat /data/STEP' 2>/dev/null))"; exit 1; }
mkdir -p $BK; ssh -n -i $PEM $SRV "mkdir -p ~/MILAN/ai/models/fortloom-$VER"
$G 'cd /data && tar -czf out/lora.tgz -C out lora && cp gen/train.jsonl out/train-data.jsonl && cp run.log out/run.log'
for f in fortloom-q4_k_m.gguf eval-base.json eval-new.json lora.tgz train-data.jsonl run.log; do
  $G "test -s /data/out/$f" || { echo "not on box: $f"; continue; }
  S1=$($G "sha256sum /data/out/$f" | cut -c1-64)
  $G "cat /data/out/$f" | tee "$BK/$f" | ssh -i $PEM $SRV "cat > ~/MILAN/ai/models/fortloom-$VER/$f"
  S2=$(ssh -n -i $PEM $SRV "sha256sum ~/MILAN/ai/models/fortloom-$VER/$f" | cut -c1-64)
  [ "$S1" = "$S2" ] && echo "copied $f OK" || { echo "STOP: $f arrived damaged - box stays on, run collect.sh again"; exit 1; }
done
ssh -n -i $PEM $SRV "test -s ~/MILAN/ai/models/fortloom-$VER/fortloom-q4_k_m.gguf" || { echo "STOP: trained model missing - box stays on"; exit 1; }
ssh -i $PEM $SRV "VER=$VER python3 -" <<'PY'
import json, os
for n in ("base", "new"):
    try:
        s = json.load(open("/home/ec2-user/MILAN/ai/models/fortloom-%s/eval-%s.json" % (os.environ.get("VER", "v1"), n)))["summary"]["OVERALL"]
        print("GPU eval %-4s: correct %d%%, right language %d%%, both %d%% (%d questions)" % (n, s["correct"], s["script"], s["both"], s["n"]))
    except Exception as e:
        print("GPU eval %s: no result (%s)" % (n, e))
PY
$G 'touch /data/COLLECTED'; echo "box told to power off - waiting"
aws ec2 wait instance-terminated --region $R --instance-ids $ID && echo "GPU box $ID deleted - billing stopped" || echo "check: aws ec2 describe-instances --region $R --instance-ids $ID"
mv $STATE $STATE.done
echo "NEXT: put it live with: ssh -i $PEM $SRV 'FL_VER=$VER setsid nohup bash ~/MILAN/ai/train/gpu/install_model.sh > /dev/null 2>&1 < /dev/null &'"
