# Deployment

The site runs on one Linux server, as three containers described in [`deploy/compose.yml`](../deploy/compose.yml):

- **caddy** receives the visitors, gets the HTTPS certificate by itself and compresses the pages. It is the only one reachable from the Internet.
- **app** is the Nuxt server, with the images mounted read-only.
- **db** is PostgreSQL, with no published port.

Each container has a memory limit (1 GB for the site, 1 GB for the database, 256 MB for Caddy), can write only in its volumes and has no right of root it does not need. The limit is about memory, not about the disk: the database can grow past it. A container that goes over is stopped and starts again alone; a write under way in the database is then undone, never half kept.

The PC stays the source of truth: the server only holds a copy of its database and images. Nothing edited on the server survives the next `server:data`.

## Everyday commands

From a checkout on the PC, with Docker running:

| Command                           | What it does                                                                                         |
| --------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `npm run server:data`             | Sends the images that are new or changed, then replaces the server's database with the local one     |
| `npm run server:data -- --remove` | The same, and removes the server's images that no longer exist on the PC                             |
| `npm run server:data -- --list`   | Only lists those images; changes nothing                                                             |
| `npm run server:deploy`           | Builds the code of `origin/main`, sends it and starts it. Uncommitted or unmerged work is never sent |
| `npm run server:deploy -- <ref>`  | The same with another branch or commit                                                               |

After a change of the data: check it on the local site, then run `npm run server:data`.

The code and the database online always have the same structure. `server:deploy` runs the migrations that the online database lacks, all or none, after saving it in `previous.dump`; when one fails, the site goes on with its current code. It refuses code older than the online database. `server:data` refuses to send a database of another structure than the online one: run `server:deploy` first.

Visitors see no error during either one: Caddy holds their requests for the few seconds the app takes to restart. The database is replaced in one transaction, so a transfer that fails leaves the online data as it was. Images deleted on the PC stay on the server unless `--remove` is given; they are then kept in `~/optcg/previous-images.tar` until the next `server:data`.

## First installation

### 1. Server

Ubuntu LTS with Docker and Docker Compose (`docker.io` and `docker-compose-v2`), and a user allowed to run `sudo` without a password. Before anything else:

- log in with an SSH key, check that it works, then turn off `PasswordAuthentication`, `KbdInteractiveAuthentication` and `PermitRootLogin` in `/etc/ssh/sshd_config.d/`;
- allow only ports 22, 80 and 443 in the firewall (`ufw`). Docker opens its published ports past `ufw`: never add `ports:` to `db` or `app`;
- keep `unattended-upgrades` on for the security updates;
- limit the container logs in `/etc/docker/daemon.json` (`max-size`, `max-file`).

### 2. PC

Set the server in `.env`, which is not in git (the repository is public: never write the real address in a tracked file):

```sh
DEPLOY_HOST=ubuntu@203.0.113.10
```

Each command opens up to four SSH connections. To type the passphrase of the key once instead of each time, load the key in the SSH agent. On Windows, in a PowerShell opened as administrator:

```powershell
Set-Service ssh-agent -StartupType Automatic; Start-Service ssh-agent
```

then, in a normal one, `ssh-add`. Windows remembers the key from then on, protected by the Windows session.

### 3. Site

```sh
npm run server:deploy
npm run server:data
```

The first deployment creates `~/optcg/.env` on the server with a random database password and admin token. Do not delete it: the database keeps the password it was created with. The first `server:data` sends all the images (about 2 GB).

### 4. Domain

At the registrar, two `A` records to the address of the server, `@` and `www`. No `AAAA` record: Caddy listens on IPv4 only.

Cloudflare is not in use. To put it in front of the site later, name it again in the privacy part of the About page, then:

1. In Cloudflare, add two `A` records to the address of the server, `@` and `www`, as **DNS only** (grey cloud). No `AAAA` record: Caddy listens on IPv4 only.
2. At the registrar, turn DNSSEC off if it is on (the domain stops answering otherwise), then replace the name servers with Cloudflare's.
3. Once `https://optcgrecords.com` opens with a valid certificate, set SSL/TLS to **Full (strict)**, then switch both records to **Proxied** (orange cloud).
4. Leave "Always Use HTTPS" off: Caddy redirects already, and needs plain HTTP to renew its certificate.
5. Visitors must reach the site, and programs the API, without a "verify you are human" page: keep **Under Attack Mode** and **Bot Fight Mode** off, and create no rule with a challenge. Cloudflare can still challenge a very suspicious connection by itself.

Caddy reads the visitor's address from `CF-Connecting-IP`, only when the request comes from Cloudflare, so the API limit counts each visitor. Cloudflare's addresses are listed in [`deploy/caddy/Caddyfile`](../deploy/caddy/Caddyfile), to compare now and then with <https://www.cloudflare.com/ips-v4>.

## On the server

After `ssh`, from `~/optcg`:

| Need                        | Command                                                                                                                                                                                                                       |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| State                       | `sudo docker compose ps`                                                                                                                                                                                                      |
| Last errors                 | `tail -n 20 app-logs/app.log`                                                                                                                                                                                                 |
| Last log lines              | `sudo docker compose logs --tail 50 app`                                                                                                                                                                                      |
| Memory used and its limit   | `sudo docker stats --no-stream`                                                                                                                                                                                               |
| Restart the site            | `sudo docker compose restart app`                                                                                                                                                                                             |
| Back to the previous code   | `sudo docker tag optcg-records:previous optcg-records:latest && sudo docker compose up -d --wait app`                                                                                                                         |
| Back to the previous data   | `sudo docker compose exec -T db pg_restore -U optcg -d optcg --clean --if-exists --no-owner --no-privileges --single-transaction < previous.dump && tar -xf previous-images.tar -C images && sudo docker compose restart app` |
| Update Caddy and PostgreSQL | `sudo docker compose pull db caddy && sudo docker compose up -d --wait`                                                                                                                                                       |
| Does Ubuntu need a restart? | `ls /var/run/reboot-required`, then `sudo reboot`; the site starts again by itself                                                                                                                                            |

Only the previous version is kept, for the code and for the data. After a deployment that ran migrations, go back to both: the previous code does not know the new structure.

### Application log

The site writes its own errors and warnings with Winston, one JSON line each, in `~/optcg/app-logs/app.log` and in the container's output. The files outlive the container; past 5 MB a new one is started and the last 10 are kept.

| Level   | What                                                                                                                                                     |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `error` | Every 500 of the API and the pages with its route and stack, what fails outside a request, and the loss of the database                                  |
| `warn`  | A successful answer that took 3 seconds or more, a client that reaches the rate limit (once per window), a call to the admin API without the right token |
| `info`  | The start of the server, the return of the database                                                                                                      |

Paths are cut at 300 characters. When the file cannot be written, the lines still go to the container's output.

Never log an IP address, a token or another header; the About page tells visitors what this log holds: change both together. In server code, use `logger` ([`server/utils/logger.ts`](../server/utils/logger.ts)), not `console`. In development, the lines only go to the terminal unless `LOG_DIR` is set.

### Statistics

Caddy writes one JSON line per request in `~/optcg/logs/requests.log` (time, path, query, status, duration, size). Images and static files are left out. Every day at midnight UTC the file is closed and compressed under the time it was closed; it is also closed past 50 MB. The last 1,500 files are kept, ten years at most.

Addresses, cookies and other headers are never written. Three fields say who asks, all declared by the client and so not proofs:

| Field        | Values                                                                                                 |
| ------------ | ------------------------------------------------------------------------------------------------------ |
| `agent`      | `browser:desktop`, `browser:mobile`, `bot:<name>`, `tool:<name>` (curl, python-requests…) or `unknown` |
| `fetch_site` | `Sec-Fetch-Site`, sent by browsers: `same-origin` for the calls the site's own pages make to the API   |
| `referrer`   | `site`, `api-docs`, or the domain of the other site the request comes from                             |

Calls made by the server to itself while rendering a page do not go through Caddy and are not logged. The About page tells visitors what is recorded: change both together.

The most called API routes, without the calls of the site's own pages:

```sh
sudo cat logs/requests.log | grep -v '"fetch_site":"same-origin"' | grep -o '"uri":"/api/[^"?]*' | sort | uniq -c | sort -rn | head -20
```

## Reporting a flaw

[`public/.well-known/security.txt`](../public/.well-known/security.txt) ([RFC 9116](https://www.rfc-editor.org/rfc/rfc9116)) sends whoever finds a flaw to the private form of GitHub, which "Private vulnerability reporting" opens in the settings of the repository. Before its `Expires` date, move it forward by less than a year and deploy: past it, the file no longer counts.

## Backup and lost server

The server is not a backup of the PC. Run `npm run export-all -- --images` now and then and copy the folder to another disk (see [card-data.md](card-data.md)). If the server is lost, repeat the first installation on a new one.
