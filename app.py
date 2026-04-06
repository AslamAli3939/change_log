from __future__ import annotations

import json
import os
from collections import Counter
from datetime import datetime
from pathlib import Path
from typing import Any

from flask import Flask, jsonify, render_template, request


BASE_DIR = Path(__file__).resolve().parent
DATA_FILE = BASE_DIR / "data" / "changelogs.json"

app = Flask(__name__)


def load_changelogs() -> list[dict[str, Any]]:
    with DATA_FILE.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def parse_timestamp(value: str | None) -> datetime:
    if not value:
        return datetime.min
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def record_timestamp(record: dict[str, Any]) -> datetime:
    return parse_timestamp(record.get("created_at") or record.get("updated_at"))


def normalize_value(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, bool):
        return str(value).lower()
    return str(value).strip().lower()


def filter_records(
    records: list[dict[str, Any]],
    entity: str | None = None,
    action: str | None = None,
    actor: str | None = None,
    query: str | None = None,
) -> list[dict[str, Any]]:
    entity_filter = normalize_value(entity)
    action_filter = normalize_value(action)
    actor_filter = normalize_value(actor)
    query_filter = normalize_value(query)

    filtered: list[dict[str, Any]] = []
    for record in records:
        action_by = record.get("action_by", {})
        haystack = " ".join(
            normalize_value(part)
            for part in [
                record.get("entity"),
                record.get("entity_id"),
                record.get("action"),
                action_by.get("name"),
                action_by.get("email"),
                json.dumps(record.get("old_snapshot"), default=str),
                json.dumps(record.get("new_snapshot"), default=str),
            ]
        )

        if entity_filter and normalize_value(record.get("entity")) != entity_filter:
            continue
        if action_filter and normalize_value(record.get("action")) != action_filter:
            continue
        if actor_filter and actor_filter not in normalize_value(action_by.get("name")):
            continue
        if query_filter and query_filter not in haystack:
            continue
        filtered.append(record)

    return sorted(filtered, key=record_timestamp, reverse=True)


def build_summary(records: list[dict[str, Any]]) -> dict[str, Any]:
    action_counts = Counter(normalize_value(item.get("action")) for item in records)
    entity_counts = Counter(normalize_value(item.get("entity")) for item in records)
    actor_counts = Counter(
        normalize_value(item.get("action_by", {}).get("name")) or "unknown"
        for item in records
    )

    latest = sorted(records, key=record_timestamp, reverse=True)[:5]

    return {
        "total_changes": len(records),
        "created_count": action_counts.get("create", 0),
        "updated_count": action_counts.get("update", 0),
        "deleted_count": action_counts.get("delete", 0),
        "top_entity": entity_counts.most_common(1)[0][0] if entity_counts else None,
        "top_actor": actor_counts.most_common(1)[0][0] if actor_counts else None,
        "latest_changes": latest,
    }


@app.route("/")
def dashboard() -> str:
    records = load_changelogs()
    entities = sorted({item.get("entity", "") for item in records if item.get("entity")})
    actions = sorted({item.get("action", "") for item in records if item.get("action")})
    return render_template("index.html", entities=entities, actions=actions)


@app.get("/api/changelogs")
def changelogs() -> Any:
    records = load_changelogs()
    filtered = filter_records(
        records,
        entity=request.args.get("entity"),
        action=request.args.get("action"),
        actor=request.args.get("actor"),
        query=request.args.get("query"),
    )
    return jsonify(
        {
            "summary": build_summary(filtered),
            "records": filtered,
            "filters": {
                "entity": request.args.get("entity"),
                "action": request.args.get("action"),
                "actor": request.args.get("actor"),
                "query": request.args.get("query"),
            },
        }
    )


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5051"))
    debug = os.environ.get("FLASK_DEBUG", "").lower() in {"1", "true", "yes"}
    print(f"Starting changelog dashboard at http://127.0.0.1:{port}")
    app.run(debug=debug, port=port, use_reloader=False)
