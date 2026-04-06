const state = {
  records: [],
  activeRecordId: null,
};

const elements = {
  queryInput: document.getElementById("queryInput"),
  entitySelect: document.getElementById("entitySelect"),
  actionSelect: document.getElementById("actionSelect"),
  actorInput: document.getElementById("actorInput"),
  filtersForm: document.getElementById("filtersForm"),
  resetButton: document.getElementById("resetButton"),
  recordList: document.getElementById("recordList"),
  resultCount: document.getElementById("resultCount"),
  totalChanges: document.getElementById("totalChanges"),
  createChanges: document.getElementById("createChanges"),
  updateChanges: document.getElementById("updateChanges"),
  deleteChanges: document.getElementById("deleteChanges"),
  detailEmpty: document.getElementById("detailEmpty"),
  detailContent: document.getElementById("detailContent"),
  detailEntity: document.getElementById("detailEntity"),
  detailEntityId: document.getElementById("detailEntityId"),
  detailAction: document.getElementById("detailAction"),
  detailActor: document.getElementById("detailActor"),
  detailRole: document.getElementById("detailRole"),
  detailCreatedAt: document.getElementById("detailCreatedAt"),
  detailRecordId: document.getElementById("detailRecordId"),
  oldSnapshot: document.getElementById("oldSnapshot"),
  newSnapshot: document.getElementById("newSnapshot"),
};

function debounce(fn, delay = 220) {
  let timeoutId;
  return (...args) => {
    window.clearTimeout(timeoutId);
    timeoutId = window.setTimeout(() => fn(...args), delay);
  };
}

function formatDate(value) {
  if (!value) {
    return "Unknown";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatJson(value) {
  if (value === null || value === undefined) {
    return "null";
  }
  return JSON.stringify(value, null, 2);
}

function getRecordId(record) {
  return record?._id?.$oid || "unknown";
}

function getActionClass(action) {
  return `action-pill action-${(action || "").toLowerCase()}`;
}

function createRecordCard(record) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "record-card";
  button.dataset.recordId = getRecordId(record);
  button.innerHTML = `
    <div class="record-top">
      <div>
        <p class="record-entity">${record.entity}</p>
        <p class="record-target">${record.entity_id}</p>
      </div>
      <span class="${getActionClass(record.action)}">${record.action}</span>
    </div>
    <div class="record-meta">
      <span>${record.action_by?.name || "Unknown actor"}</span>
      <span>${formatDate(record.created_at)}</span>
    </div>
  `;
  button.addEventListener("click", () => selectRecord(getRecordId(record)));
  return button;
}

function renderSummary(summary) {
  elements.totalChanges.textContent = summary.total_changes ?? 0;
  elements.createChanges.textContent = summary.created_count ?? 0;
  elements.updateChanges.textContent = summary.updated_count ?? 0;
  elements.deleteChanges.textContent = summary.deleted_count ?? 0;
}

function renderRecords(records) {
  elements.recordList.innerHTML = "";
  elements.resultCount.textContent = `${records.length} record${records.length === 1 ? "" : "s"}`;

  if (!records.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "No changelog entries matched the current filters.";
    elements.recordList.appendChild(empty);
    showEmptyDetails();
    return;
  }

  records.forEach((record) => {
    elements.recordList.appendChild(createRecordCard(record));
  });

  const activeId = state.activeRecordId && records.some((record) => getRecordId(record) === state.activeRecordId)
    ? state.activeRecordId
    : getRecordId(records[0]);
  selectRecord(activeId);
}

function showEmptyDetails() {
  state.activeRecordId = null;
  elements.detailContent.classList.add("hidden");
  elements.detailEmpty.classList.remove("hidden");
}

function selectRecord(recordId) {
  const record = state.records.find((item) => getRecordId(item) === recordId);
  if (!record) {
    showEmptyDetails();
    return;
  }

  state.activeRecordId = recordId;
  elements.detailEmpty.classList.add("hidden");
  elements.detailContent.classList.remove("hidden");

  document.querySelectorAll(".record-card").forEach((card) => {
    card.classList.toggle("active", card.dataset.recordId === recordId);
  });

  elements.detailEntity.textContent = record.entity;
  elements.detailEntityId.textContent = record.entity_id;
  elements.detailAction.textContent = record.action;
  elements.detailAction.className = getActionClass(record.action);
  elements.detailActor.textContent = record.action_by?.name || "Unknown";
  elements.detailRole.textContent = record.action_by?.role || "Not provided";
  elements.detailCreatedAt.textContent = formatDate(record.created_at);
  elements.detailRecordId.textContent = getRecordId(record);
  elements.oldSnapshot.textContent = formatJson(record.old_snapshot);
  elements.newSnapshot.textContent = formatJson(record.new_snapshot);
}

function buildQueryParams() {
  const params = new URLSearchParams();
  const values = {
    query: elements.queryInput.value,
    entity: elements.entitySelect.value,
    action: elements.actionSelect.value,
    actor: elements.actorInput.value,
  };

  Object.entries(values).forEach(([key, value]) => {
    if (value) {
      params.set(key, value);
    }
  });

  return params;
}

async function loadRecords() {
  const url = `${window.dashboardConfig.apiUrl}?${buildQueryParams().toString()}`;
  const response = await fetch(url);
  const payload = await response.json();

  state.records = payload.records || [];
  renderSummary(payload.summary || {});
  renderRecords(state.records);
}

const debouncedLoad = debounce(() => {
  loadRecords().catch((error) => {
    console.error("Failed to load changelogs", error);
  });
});

elements.filtersForm.addEventListener("input", debouncedLoad);
elements.filtersForm.addEventListener("change", () => {
  loadRecords().catch((error) => {
    console.error("Failed to load changelogs", error);
  });
});

elements.resetButton.addEventListener("click", () => {
  elements.filtersForm.reset();
  loadRecords().catch((error) => {
    console.error("Failed to load changelogs", error);
  });
});

loadRecords().catch((error) => {
  console.error("Failed to load changelogs", error);
});
