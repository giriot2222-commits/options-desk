# Options Desk server - runs 24/7 with your phone switched off

Runs the SAME app code (`www/`) inside a virtual browser on an always-on computer. It scans signals, places paper orders
(or broker orders if you enabled them), books targets / stop-losses / weekly close, and sends Telegram alerts.
You can watch it from any phone browser on a read-only, password-protected page. EDUCATIONAL TOOL, not advice.

A phone that is powered off or offline cannot run anything - this server is the only way to keep trading with the phone off.

## What you need
An always-on machine with Node 18+ (Node 20 recommended): a small cloud server (many providers have a free or ~Rs 300-500/month tier),
a Raspberry Pi, an old PC, or a spare Android phone running Termux.

## Setup (Linux / Raspberry Pi / cloud VM)
```
sudo apt update && sudo apt install -y git curl
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - && sudo apt install -y nodejs
git clone https://github.com/YOUR-NAME/options-desk.git
cd options-desk/server && npm install
cp settings.example.json settings.json      # then edit it: token, Telegram, execMode ...
DASH_PASS=choose-a-password node run.js
```
Open `http://SERVER-IP:8080` on your phone (login: admin / your password). Tabs: Watch, Agents, Orders, Positions, History, More.
Without `DASH_PASS` the page is only reachable on the server itself. Prefer an HTTPS reverse proxy (Caddy / nginx) if it is on the internet.

## Keep it running (systemd)
```
sudo tee /etc/systemd/system/optionsdesk.service >/dev/null <<UNIT
[Unit]
Description=Options Desk server
After=network-online.target
[Service]
WorkingDirectory=/home/USER/options-desk/server
Environment=DASH_PASS=choose-a-password
ExecStart=/usr/bin/node run.js
Restart=always
User=USER
[Install]
WantedBy=multi-user.target
UNIT
sudo systemctl enable --now optionsdesk
```
Cloud Run: see server/CLOUD-RUN.md.
Or Docker: `docker build -f server/Dockerfile -t optionsdesk . && docker run -d --restart always -p 8080:8080 -v optionsdesk:/data -e DASH_PASS=choose-a-password optionsdesk` (run from the repo root; put settings in environment variables or mount a settings file with `-e SETTINGS_FILE=/data/settings.json`).

## Settings
`server/settings.json` holds any setting of the app (same names as in More > Settings). It is re-read every minute, so you can change a value or paste a fresh token without restarting.
Secrets can also come from environment variables: `UPSTOX_TOKEN`, `BROKER_TOKEN`, `TG_TOKEN`, `TG_CHAT`.
State (positions, orders, logs) is saved in `server/data/state.json` and survives restarts. Do not commit `settings.json` or `data/`.

## Important
- Data feed token: the Upstox Analytics token (read-only) lasts about a year. A broker TRADING token expires every day, so live broker orders need a fresh token each morning (edit settings.json). Paper mode + Telegram alerts needs no daily action.
- Broker orders from the server: use `execMode: "auto"` (confirm-each cannot work without a screen). Keep `dryRun: true` until you have tested with 1 lot. Same warnings as the app apply.
- The server page is read-only; change settings by editing settings.json.
