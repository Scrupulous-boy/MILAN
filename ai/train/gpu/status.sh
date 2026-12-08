#!/bin/bash
# Progress and cost of the Fortloom GPU box. Run from WSL:  bash ai/train/gpu/status.sh
R=ap-southeast-2; PEM=$HOME/.ssh/milan-2026-new.pem; STATE=$HOME/.fortloom-gpu
[ -s $STATE ] || { echo "no training box recorded"; exit 0; }
read ID T0 SPOT IP < $STATE
ST=$(aws ec2 describe-instances --region $R --instance-ids $ID --query 'Reservations[0].Instances[0].State.Name' --output text 2>/dev/null)
RATE=1.31; [ "$SPOT" = 1 ] && RATE=0.70
H=$(awk "BEGIN{printf \"%.2f\", ($(date +%s)-$T0)/3600}")
echo "box $ID: $ST | running ${H} h | cost so far about \$$(awk "BEGIN{printf \"%.2f\", $H*$RATE}") (limit 9 h)"
[ "$ST" = running ] && ssh -i $PEM -o UserKnownHostsFile=$HOME/.ssh/fortloom_gpu_hosts -o StrictHostKeyChecking=accept-new -o ConnectTimeout=8 ubuntu@$IP \
  'echo "step: $(cat /data/STEP 2>/dev/null)"; [ -f /data/FAILED ] && echo "FAILED: $(cat /data/FAILED)"; [ -f /data/DONE ] && echo "DONE - now run: bash ai/train/gpu/collect.sh"; tail -n 6 /data/run.log 2>/dev/null'
