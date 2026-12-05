# Run Options Desk on Google Cloud Run

Cloud Run can run the server, but it is built for request-driven web apps, so three settings are REQUIRED:

| Setting | Why |
|---|---|
| `--min-instances 1` | the trader must stay running (it scans on a timer, not on web requests) |
| `--no-cpu-throttling` | otherwise the CPU is paused between web requests and nothing is scanned |
| `--max-instances 1` | a second copy would place duplicate orders |

Because Cloud Run's disk is temporary, positions and orders are kept on a Cloud Storage bucket mounted at `/data`.
Cost: an always-on instance is billed continuously (roughly tens of US dollars per month for 1 vCPU / 1 GiB - check Google's current price calculator). A small VPS or the free VM options are cheaper; see README.md.

## One-time setup (Cloud Shell or any terminal with gcloud)
```
gcloud config set project YOUR_PROJECT_ID
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com
gcloud storage buckets create gs://YOUR_BUCKET --location=asia-south1
```

## Settings file `env.yaml` (keep it private, do not commit)
```
DASH_PASS: "choose-a-long-password"
UPSTOX_TOKEN: "analytics-token"
TG_TOKEN: "telegram-bot-token"
TG_CHAT: "your-chat-id"
SETTINGS_JSON: '{"autoTrade":true,"execMode":"paper","profitGoal":4500,"tradeStart":"09:30","tradeEnd":"15:10","weeklyClose":true}'
```
`SETTINGS_JSON` can hold any setting of the app (same names as More > Settings).

## Deploy (run from the repo root, where the Dockerfile is)
```
gcloud run deploy optionsdesk --source . --region asia-south1 \
  --execution-environment gen2 \
  --min-instances 1 --max-instances 1 --no-cpu-throttling \
  --cpu 1 --memory 1Gi --allow-unauthenticated \
  --add-volume name=state,type=cloud-storage,bucket=YOUR_BUCKET \
  --add-volume-mount volume=state,mount-path=/data \
  --env-vars-file env.yaml
```
Open the printed URL, log in as `admin` with DASH_PASS. The page is read-only; Telegram alerts arrive on your phone.

## Change a setting or token
Edit `env.yaml` and run the same deploy command again (a new revision starts; state is restored from the bucket).

## Stop it / save money
- Stop completely: `gcloud run services delete optionsdesk --region asia-south1`
- Pause outside market hours (state is kept): `gcloud run services update optionsdesk --region asia-south1 --min-instances 0`
  and `... --min-instances 1` before 09:00 IST. Open positions are only monitored while it is running, so keep it running whenever positions are open.

## Notes
- Not tested on a real Google Cloud project by me; the flags follow Google's Cloud Run documentation - read the deploy output for errors.
- Broker TRADING tokens expire daily, so live broker orders need a fresh token each morning (redeploy). Paper mode needs nothing daily.
- Educational tool, not investment advice.
