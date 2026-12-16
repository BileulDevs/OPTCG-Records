# Deployment

The site runs on one Linux server, as three containers described in [`deploy/compose.yml`](../deploy/compose.yml):

- **caddy** receives the visitors, gets the HTTPS certificate by itself and compresses the pages. It is the only one reachable from the Internet.
- **app** is the Nuxt server, with the images mounted read-only.
- **db** is PostgreSQL, with no published port.

The PC stays the source of truth: the server only holds a copy of its database and images. Nothing edited on the server survives the next `server:data`.

## Everyday commands

From a checkout on the PC, with Docker running:

| Command                          | What it does                                                                                         |
| -------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `npm run server:data`            | Sends the images that are new or changed, then replaces the server's database with the local one     |
| `npm run server:deploy`          | Builds the code of `origin/main`, sends it and starts it. Uncommitted or unmerged work is never sent |
| `npm run server:deploy -- <ref>` | The same with another branch or commit                                                               |

After a change made in the back office: send it to the local site, check it there, then run `npm run server:data`. A release that changes the database schema needs both, `server:deploy` then `server:data`, as the migrations travel with the data.

Visitors see no error during either one: Caddy holds their requests for the few seconds the app takes to restart. The database is replaced in one transaction, so a transfer that fails leaves the online data as it was. Images deleted on the PC are only reported, not deleted on the server.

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

Each command opens two or three SSH connections. To type the passphrase of the key once instead of each time, load the key in the SSH agent. On Windows, in a PowerShell opened as administrator:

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

### 4. Domain, with Cloudflare

1. In Cloudflare, add two `A` records to the address of the server, `@` and `www`, as **DNS only** (grey cloud). No `AAAA` record: Caddy listens on IPv4 only.
2. At the registrar, turn DNSSEC off if it is on (the domain stops answering otherwise), then replace the name servers with Cloudflare's.
3. Once `https://optcgrecords.com` opens with a valid certificate, set SSL/TLS to **Full (strict)**, then switch both records to **Proxied** (orange cloud).
4. Leave "Always Use HTTPS" off: Caddy redirects already, and needs plain HTTP to renew its certificate.
5. Visitors must reach the site, and programs the API, without a "verify you are human" page: keep **Under Attack Mode** and **Bot Fight Mode** off, and create no rule with a challenge. Cloudflare can still challenge a very suspicious connection by itself.

Caddy reads the visitor's address from `CF-Connecting-IP`, only when the request comes from Cloudflare, so the API limit counts each visitor. Cloudflare's addresses are listed in [`deploy/caddy/Caddyfile`](../deploy/caddy/Caddyfile), to compare now and then with <https://www.cloudflare.com/ips-v4>.

## On the server

After `ssh`, from `~/optcg`:

| Need                        | Command                                                                                                                                                                              |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| State                       | `sudo docker compose ps`                                                                                                                                                             |
| Last log lines              | `sudo docker compose logs --tail 50 app`                                                                                                                                             |
| Restart the site            | `sudo docker compose restart app`                                                                                                                                                    |
| Back to the previous code   | `sudo docker tag optcg-records:previous optcg-records:latest && sudo docker compose up -d --wait app`                                                                                |
| Back to the previous data   | `sudo docker compose exec -T db pg_restore -U optcg -d optcg --clean --if-exists --no-owner --no-privileges --single-transaction < previous.dump && sudo docker compose restart app` |
| Update Caddy and PostgreSQL | `sudo docker compose pull db caddy && sudo docker compose up -d --wait`                                                                                                              |
| Does Ubuntu need a restart? | `ls /var/run/reboot-required`, then `sudo reboot`; the site starts again by itself                                                                                                   |

Only the previous version is kept, for the code and for the data.

### Statistics

Caddy writes one JSON line per request in `~/optcg/logs/requests.log` (path, query, status, duration). A file is closed at 50 MB and deleted 90 days later, with ten closed files at most. Addresses, cookies and other headers are never written; images and static files are left out. The most called API routes:

```sh
sudo cat logs/requests.log | grep -o '"uri":"/api/[^"?]*' | sort | uniq -c | sort -rn | head -20
```

## Backup and lost server

The server is not a backup of the PC. Run `npm run export-all -- --images` now and then and copy the folder to another disk (see [card-data.md](card-data.md)). If the server is lost, repeat the first installation on a new one.
