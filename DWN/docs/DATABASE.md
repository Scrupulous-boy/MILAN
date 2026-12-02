# DWN storage

Each MILAN user gets their own DWN engine instance, and each engine keeps its data in
**LevelDB only** (no PostgreSQL). The path is set with `DWN_LEVELDB_PATH`.

## Key layout

| Key | Value |
|---|---|
| `tenant|<did>` | `1` when the DID's space exists |
| `message|<did>|<recordId>` | record metadata (JSON) |
| `data|<did>|<recordId>` | record data |
| `event|<did>|<seq>` | event log entry (JSON) |
| `blobmeta|<did>|<blobId>` | blob metadata (JSON) |
| `blob|<did>|<blobId>|<chunk>` | blob bytes, stored in chunks |
| `snapshot|<name>` | named JSON snapshot |

User accounts (email, password hash, DID, space ID, plan) live in the backend's
MariaDB/MySQL database `milan`, not in the DWN.
