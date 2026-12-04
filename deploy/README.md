# Server configuration (copies of what runs on the MILAN EC2)

These files are kept in git so the server can be rebuilt exactly. Secrets are NOT here:
`backend/.env` stays only on the server.

| File | Installed at |
|---|---|
| systemd/milan.service | /etc/systemd/system/milan.service (Node backend, port 5001) |
| systemd/milan-dwn@.service | /etc/systemd/system/milan-dwn@.service (one DWN engine per user) |
| nginx/*.conf | /etc/nginx/conf.d/ and /etc/nginx/nginx.conf |
| ../ai/crawler/milan-crawler.service | /etc/systemd/system/ (Go crawler, 127.0.0.1:7311) |
| ../ai/services/fortloom-*.service | /etc/systemd/system/ (Fortloom model 7312, embeddings 7313, agent 7314) |

Install a changed file: `sudo cp <file> <target> && sudo systemctl daemon-reload` (or `sudo nginx -t && sudo systemctl reload nginx`).
