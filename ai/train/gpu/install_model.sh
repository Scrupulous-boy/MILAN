#!/bin/bash
# Put the trained Fortloom model live, run the same 60-question eval, keep it only if it scores at least as well as the old model.
# Run on the MILAN server. Progress: tail -f ~/MILAN/ai/train/eval/results/install-v1.log
set -u
cd ~/MILAN
VER=${FL_VER:-v1}; NEW=$PWD/ai/models/fortloom-$VER/fortloom-q4_k_m.gguf; U=/etc/systemd/system/fortloom-llm.service; RES=ai/train/eval/results
[ -s "$NEW" ] || { echo "STOP: $NEW missing"; exit 1; }
[ -s $RES/baseline-cpu.json ] || { echo "STOP: baseline result missing"; exit 1; }
PREVJ=$RES/baseline-cpu.json; [ "$VER" != v1 ] && [ -s $RES/after-v1.json ] && PREVJ=$RES/after-v1.json
grep -q "$NEW" $U && { echo "STOP: the new model is already live"; exit 1; }
exec > >(tee -a $RES/install-$VER.log) 2>&1
echo "=== $(date) install fortloom-$VER"
sudo cp $U /tmp/fortloom-llm.service.bak
health(){ for i in $(seq 1 90); do curl -sf http://127.0.0.1:7312/health >/dev/null && return 0; sleep 2; done; return 1; }
back(){ echo "ROLLBACK: $1"; sudo cp /tmp/fortloom-llm.service.bak $U; sudo systemctl daemon-reload; sudo systemctl restart fortloom-llm; health; sudo systemctl restart fortloom-agent; echo "old model restored"; exit 1; }
sudo sed -i -E "0,/[^ \"=]+\.gguf/s##${NEW}#" $U
grep -q "$NEW" $U || back "could not edit the service file"
sudo systemctl daemon-reload && sudo systemctl restart fortloom-llm && health || back "new model did not start"
sudo systemctl restart fortloom-agent; sleep 5
python3 -u ai/train/eval/run_eval.py --sample --out $RES/after-$VER.json || back "eval crashed"
PREVJ="$PREVJ" NEWJ="$RES/after-$VER.json" python3 - <<'PY' && KEEP=1 || KEEP=0
import json, os
b = json.load(open(os.environ["PREVJ"]))["summary"]["OVERALL"]
n = json.load(open(os.environ["NEWJ"]))["summary"]["OVERALL"]
print("before: correct + right language %d%%, avg %.1fs" % (b["both"], b["avg_s"]))
print("after : correct + right language %d%%, avg %.1fs" % (n["both"], n["avg_s"]))
raise SystemExit(0 if n["both"] >= b["both"] else 1)
PY
[ $KEEP = 1 ] || back "new model scored lower than the old one"
RU=$(git ls-files | grep -E '(^|/)fortloom-llm\.service$' | head -1)
if [ -n "$RU" ]; then cp $U $RU && git add $RU && git commit -q -m "Fortloom: trained model fortloom-$VER is live (eval not worse than before)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01X8MhtitDAeCQKmXg5Tyrgt" && echo "service file committed"; fi
echo "KEPT: the trained Fortloom model is live"
