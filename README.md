# Changelog Dashboard

A small Flask dashboard for viewing changelog and audit records from a JSON file.

## Features

- Filter by entity, action, actor, and free-text search
- Summary cards for create, update, and delete counts
- Timeline list with record metadata
- Detail panel with old and new snapshots
- Seeded demo data inspired by your sample payload

## Run locally

```powershell
py -m pip install -r requirements.txt
py app.py
```

Then open `http://127.0.0.1:5051`.
