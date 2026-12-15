#!/bin/bash
# Start the one-time Fortloom GPU training box. Run from WSL inside ~/MILAN:
#   bash ai/train/gpu/launch.sh --dry-run   check everything, start nothing (may create the free security group)
#   bash ai/train/gpu/launch.sh             start training: on-demand g5.xlarge (~$1.31/h), hard power-off + delete after 9 h
#   bash ai/train/gpu/launch.sh --spot      cheaper spot machine (~$0.62/h) that AWS may stop early
set -u
R=ap-southeast-2; TYPES="${FL_TYPES:-g5.xlarge g6.xlarge g4dn.xlarge}"; KEY=milan-2026-new; PEM=$HOME/.ssh/milan-2026-new.pem; SRV=ec2-user@52.62.44.225
NAME=fortloom-gpu-train; STATE=$HOME/.fortloom-gpu; DRY=0; SPOT=0
for x in "$@"; do case $x in --dry-run) DRY=1;; --spot) SPOT=1;; *) echo "unknown option $x"; exit 1;; esac; done
cd "$(dirname "$0")/../../.." || exit 1
SSHO="-i $PEM -o StrictHostKeyChecking=accept-new -o UserKnownHostsFile=$HOME/.ssh/fortloom_gpu_hosts -o ConnectTimeout=8"
RUN=$(aws ec2 describe-instances --region $R --filters Name=tag:Name,Values=$NAME Name=instance-state-name,Values=pending,running,stopping --query 'Reservations[].Instances[].InstanceId' --output text)
[ -n "$RUN" ] && { echo "STOP: a training box is already running: $RUN"; exit 1; }
QC=L-DB2E81BA; [ $SPOT = 1 ] && QC=L-3819A6DF
Q=$(aws service-quotas get-service-quota --region $R --service-code ec2 --quota-code $QC --query Quota.Value --output text 2>/dev/null); Q=${Q%.*}; Q=${Q:-0}
echo "GPU quota: $Q vCPU (needs 4)"
[ $DRY = 0 ] && [ "$Q" -lt 4 ] && { echo "STOP: AWS has not approved the GPU quota yet."; exit 1; }
read AMI ROOT AMINAME <<<"$(aws ec2 describe-images --region $R --owners amazon --filters 'Name=name,Values=Deep Learning OSS Nvidia Driver AMI GPU PyTorch*Ubuntu 2*' 'Name=architecture,Values=x86_64' 'Name=state,Values=available' --query 'sort_by(Images,&CreationDate)[-1].[ImageId,RootDeviceName,Name]' --output text)"
[ -n "$AMI" ] && [ "$AMI" != None ] || { echo "STOP: GPU image not found"; exit 1; }
echo "image: $AMI ($AMINAME)"
SG=$(aws ec2 describe-security-groups --region $R --filters Name=group-name,Values=fortloom-gpu-sg --query 'SecurityGroups[0].GroupId' --output text 2>/dev/null)
if [ -z "$SG" ] || [ "$SG" = None ]; then
  SG=$(aws ec2 create-security-group --region $R --group-name fortloom-gpu-sg --description "Fortloom GPU training box - SSH from the owner only" --query GroupId --output text) || exit 1
  echo "security group created: $SG"
fi
if [ $DRY = 0 ]; then
  MYIP=$(curl -s https://checkip.amazonaws.com | tr -d '[:space:]')
  aws ec2 authorize-security-group-ingress --region $R --group-id $SG --protocol tcp --port 22 --cidr $MYIP/32 >/dev/null 2>&1; echo "SSH allowed only from $MYIP"
fi
LC=$(ssh -n -i $PEM $SRV 'd=~/MILAN/ai/llama.cpp; if [ -d $d/.git ]; then git -C $d rev-parse HEAD; else $d/build/bin/llama-server --version 2>&1 | grep -oE "\([0-9a-f]{7,40}\)" | tr -d "()" | head -1; fi' 2>/dev/null); LC=${LC:-master}
echo "llama.cpp version on the CPU server: $LC"
HRS=${FL_HOURS:-9}; UD=$(mktemp); printf '#!/bin/bash\nshutdown -h +%d "Fortloom hard %d-hour limit"\nmkdir -p /data && chown ubuntu:ubuntu /data\n' $((HRS*60)) $HRS > $UD
MARKET=(); [ $SPOT = 1 ] && MARKET=(--instance-market-options '{"MarketType":"spot","SpotOptions":{"SpotInstanceType":"one-time","InstanceInterruptionBehavior":"terminate"}}')
ID=""
for TYPE in $TYPES; do for AZ in ap-southeast-2a ap-southeast-2b ap-southeast-2c; do
  SUB=$(aws ec2 describe-subnets --region $R --filters Name=availability-zone,Values=$AZ Name=default-for-az,Values=true --query 'Subnets[0].SubnetId' --output text)
  { [ -z "$SUB" ] || [ "$SUB" = None ]; } && { echo "no default subnet in $AZ"; continue; }
  ARGS=(--region $R --image-id $AMI --instance-type $TYPE --key-name $KEY --security-group-ids $SG --subnet-id $SUB --instance-initiated-shutdown-behavior terminate
        --block-device-mappings "[{\"DeviceName\":\"$ROOT\",\"Ebs\":{\"VolumeSize\":200,\"VolumeType\":\"gp3\",\"DeleteOnTermination\":true}}]"
        --user-data file://$UD --tag-specifications "ResourceType=instance,Tags=[{Key=Name,Value=$NAME}]" "ResourceType=volume,Tags=[{Key=Name,Value=$NAME}]" "${MARKET[@]}")
  if [ $DRY = 1 ]; then echo "dry-run in $AZ: $(aws ec2 run-instances "${ARGS[@]}" --dry-run 2>&1 | tail -1)"; rm -f $UD; echo "DRY RUN DONE - nothing started, no cost"; exit 0; fi
  ID=$(aws ec2 run-instances "${ARGS[@]}" --query 'Instances[0].InstanceId' --output text 2>/tmp/fl_launch_err) && break 2
  echo "could not start $TYPE in $AZ: $(tail -1 /tmp/fl_launch_err | cut -c1-150)"; ID=""
done; done
rm -f $UD
[ -n "$ID" ] || { echo "STOP: no GPU machine could be started"; exit 1; }
echo "$ID $(date +%s) $SPOT -" > $STATE; echo "STARTED $ID ($TYPE in $AZ) - waiting for it to boot"
aws ec2 wait instance-running --region $R --instance-ids $ID
IP=$(aws ec2 describe-instances --region $R --instance-ids $ID --query 'Reservations[0].Instances[0].PublicIpAddress' --output text)
echo "$ID $(date +%s) $SPOT $IP" > $STATE
for i in $(seq 1 60); do ssh $SSHO ubuntu@$IP true 2>/dev/null && break; sleep 10; done
ssh $SSHO ubuntu@$IP 'sudo mkdir -p /data && sudo chown ubuntu:ubuntu /data && mkdir -p ~/train' || { echo "STOP: cannot reach the box - deleting it"; aws ec2 terminate-instances --region $R --instance-ids $ID >/dev/null; exit 1; }
tar -C ai/train --exclude=results -czf - gpu eval | ssh $SSHO ubuntu@$IP 'tar -xzf - -C ~/train'
echo "$LC" | ssh $SSHO ubuntu@$IP 'cat > ~/train/llama_commit'
echo "$HRS" | ssh $SSHO ubuntu@$IP 'cat > ~/train/hours'
ssh -n -i $PEM $SRV 'cat ~/MILAN/ai/models/fortloom-v1/train-data.jsonl 2>/dev/null' | ssh $SSHO ubuntu@$IP 'cat > ~/train/prev.jsonl'
echo "hard limit: $HRS h | previous training examples sent: $(ssh $SSHO ubuntu@$IP 'wc -l < ~/train/prev.jsonl')"
ssh $SSHO ubuntu@$IP 'setsid nohup bash ~/train/gpu/run.sh > /dev/null 2>&1 < /dev/null &'
sleep 25; ssh $SSHO ubuntu@$IP 'echo "GPU: $(nvidia-smi --query-gpu=name --format=csv,noheader)"; echo "step: $(cat /data/STEP 2>/dev/null)"'
echo "TRAINING STARTED on $ID ($IP). Progress: bash ai/train/gpu/status.sh"
