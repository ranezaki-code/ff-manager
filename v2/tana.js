(function () {
  'use strict';

  const conflict = 'ほかの端末が変えました。';
  const available = (enabled, name) => Uriba.tabAvailable(enabled, name);
  const canLift = (editing, elapsed, dx, dy) => editing && elapsed >= 500 && Math.hypot(dx, dy) >= 8;

  function layout(count, width, minCellWidth = 48) {
    const capacity = Math.max(1, Math.min(13, Math.floor(width / minCellWidth)));
    const lines = Math.max(1, Math.ceil(count / capacity));
    const columns = Math.max(1, Math.ceil(count / lines));
    return { lines, columns, width: Math.min(width / columns, width * 3 / 8) };
  }

  function paste(text, rowCount) {
    if (!rowCount) return [];
    return text.split(/\r?\n/).flatMap(line => {
      const name = line.trim();
      if (!name) return [];
      const marked = name.match(/^(?:段\s*)?(\d+)(?:\s*[:：.、]\s*|\s+)(.+)$/);
      if (!marked) return [{ row: 0, name }];
      const row = Number(marked[1]) - 1;
      return [{ row: row >= 0 && row < rowCount ? row : 0, name: row >= 0 && row < rowCount ? marked[2].trim() : name }];
    });
  }

  function findBox(rows, id) {
    for (const [row, boxes] of rows.entries()) {
      const index = boxes.findIndex(box => box.id === id);
      if (index !== -1) return { row, index, box: boxes[index] };
    }
    return null;
  }

  function revise(data, action, args) {
    const [first, second] = args;
    const { rows, removed } = data;
    switch (action) {
      case 'add':
        if (!rows[first] || !second.trim()) return false;
        rows[first].push({ id: crypto.randomUUID(), name: second.trim() });
        return true;
      case 'row-add':
        rows.push([]);
        return true;
      case 'row-remove':
        if (!rows[first]) return false;
        if (rows[first].length) return '先に商品を動かしてください';
        rows.splice(first, 1);
        return true;
      case 'move': {
        const source = findBox(rows, first);
        if (!source || !second || !rows[second.row]) return false;
        if (source.row === second.row && source.index === second.index) return false;
        rows[source.row].splice(source.index, 1);
        rows[second.row].splice(second.index, 0, source.box);
        return true;
      }
      case 'remove': {
        const source = findBox(rows, first);
        if (!source) return false;
        rows[source.row].splice(source.index, 1);
        removed.push({ ...source.box, row: source.row, index: source.index, removedOn: second });
        return true;
      }
      case 'restore': {
        const index = removed.findIndex(box => box.id === first);
        if (index === -1) return false;
        const [{ id, name, row, index: position }] = removed.splice(index, 1);
        if (!rows.length) rows.push([]);
        rows[Math.min(row, rows.length - 1)].splice(position, 0, { id, name });
        return true;
      }
      default:
        return false;
    }
  }

  function ids(store, sid, zone) {
    return ['z:', 'b:', 'n:', 'bn:'].map(prefix => store.id('r', 'tana~' + sid, prefix + zone));
  }

  async function exportZones(store, sid, zones, cells = []) {
    const keys = new Set([...Object.keys(zones), ...cells.map(cell => String(cell.id))]);
    const entries = await Promise.all([...keys].map(async zone => {
      const [shelf, backup, next, nextBackup] = await Promise.all(ids(store, sid, zone).map(id => store.be.get(id)));
      if (!shelf && !backup && !next && !nextBackup) return null;
      const record = { backups: backup?.versions ?? [] };
      if (shelf) record.shelf = shelf;
      if (next) record.next = next;
      if (nextBackup) record.nextBackups = nextBackup.versions;
      return [zone, record];
    }));
    return Object.fromEntries(entries.filter(Boolean));
  }

  const tooLarge = 'この棚は大きすぎて保存できません。外した商品を減らしてください';
  const maxDocumentBytes = 900000;
  const documentBytes = value => new TextEncoder().encode(JSON.stringify(value)).length;
  const empty = () => ({ rows: [[]], removed: [] });
  const copy = value => JSON.parse(JSON.stringify(value));

  function open(store, sid, zone, options = {}) {
    const [id, backupId, nextId, nextBackupId] = ids(store, sid, zone);
    const today = options.today || Uriba.today;
    const readIds = [id, nextId, backupId, nextBackupId];
    const rev = doc => doc?.rev ?? 0;
    let backups = [];
    let current, previous, snapshot, busy = false, stale = false;

    function select(documents, date) {
      const next = documents[nextId];
      const from = Uriba.nextWeek(date);
      const due = next && !next.used && next.from <= date;
      const base = due ? next : documents[id];
      const draft = next && !next.used && next.from === from ? next : null;
      const doc = options.next ? draft : base;
      const data = base ? JSON.parse(base.d) : empty();
      return { from, due, doc, base, draft, data: options.next
        ? (draft ? JSON.parse(draft.d) : { rows: data.rows, removed: [] })
        : data };
    }

    async function read(withBackups = true) {
      if (busy) return false;
      busy = true;
      try {
        const keys = withBackups ? readIds : [id, nextId];
        snapshot = Object.fromEntries(await Promise.all(keys.map(async key => [key, await store.be.get(key)])));
        current = select(snapshot, today());
        const historyId = options.next || current.due ? nextBackupId : backupId;
        backups = options.next && !current.draft ? [] : snapshot[historyId]?.versions ?? [];
        stale = false;
        previous = undefined;
        return true;
      } finally {
        busy = false;
      }
    }

    async function save(next, undoing) {
      if (stale) return conflict;
      if (!current || busy) return false;
      const by = options.actor?.();
      if (options.actor && !by) return false;
      const at = Date.now();
      next = { ...next, removed: next.removed.slice(-60) };
      busy = true;
      try {
        const result = await store.be.txn(readIds, docs => {
          const date = today();
          const changedWeek = current.from !== Uriba.nextWeek(date);
          if (changedWeek || rev(docs[id]) !== rev(snapshot[id]) || rev(docs[nextId]) !== rev(snapshot[nextId])) {
            return { stale: true };
          }
          const target = options.next ? nextId : id;
          const history = options.next ? nextBackupId : backupId;
          const doc = { rev: rev(docs[target]) + 1, d: JSON.stringify(next), at };
          if (by) doc.by = by;
          if (options.next) doc.from = current.from;
          const archive = (key, ...items) => [
            ...items.filter(Boolean).map(item => ({
              rev: item.rev, d: item.d, at: item.editedAt ?? item.at ?? 0, ...(item.by ? { by: item.by } : {})
            })),
            ...(docs[key]?.versions ?? [])
          ].slice(0, 30);
          const writes = { [target]: doc };
          let kept;
          if (options.next) {
            kept = archive(history, current.draft, current.due && docs[nextId]);
            writes[history] = { versions: kept };
            if (current.due) {
              const promoted = docs[nextId];
              const { d, by } = promoted;
              doc.usedFrom = promoted.from;
              writes[id] = { rev: rev(docs[id]) + 1, d, ...(by ? { by } : {}), editedAt: promoted.at ?? 0 };
              writes[backupId] = { versions: archive(backupId, docs[id]) };
            }
          } else {
            const promoted = current.due ? { ...docs[nextId], rev: doc.rev++ } : null;
            kept = archive(history, promoted, docs[id]);
            if (kept.length) writes[history] = { versions: kept };
            if (promoted) writes[nextId] = { ...docs[nextId], rev: rev(docs[nextId]) + 1, used: true };
          }
          for (const key of [id, nextId]) {
            const value = writes[key];
            if (!value || documentBytes(value) <= maxDocumentBytes ||
                (key !== target && value.d === docs[key]?.d)) continue;
            if (!docs[key] || documentBytes(value) >= documentBytes(docs[key])) return { tooLarge: true };
          }
          for (const key of [backupId, nextBackupId]) {
            const history = writes[key];
            if (!history) continue;
            while (history.versions.length > 1 && documentBytes(history) > maxDocumentBytes) {
              history.versions.pop();
            }
            if (documentBytes(history) > maxDocumentBytes) return { tooLarge: true };
          }
          return { writes, versions: kept, date };
        });
        if (result.tooLarge) return tooLarge;
        if (result.stale) {
          stale = true;
          return conflict;
        }
        backups = result.versions;
        previous = undoing ? undefined : current.data;
        Object.assign(snapshot, result.writes);
        current = select(snapshot, result.date);
        return true;
      } finally {
        busy = false;
      }
    }

    return {
      read,
      get data() { return current?.data; },
      get registered() { return !!current?.doc; },
      get editor() { return current?.doc; },
      get backups() { return backups; },
      get comparison() {
        if (!options.next || !current) return null;
        return compare(current.base ? JSON.parse(current.base.d).rows : [[]], current.data.rows);
      },
      restoreVersion(rev) {
        const version = backups.find(item => item.rev === rev);
        return version ? save(JSON.parse(version.d), false) : false;
      },
      get undoable() { return !!previous; },
      change(action, ...args) {
        if (stale) return conflict;
        if (!current || busy) return false;
        const next = copy(current.data);
        const changed = revise(next, action, args);
        return changed === true ? save(next, false) : changed;
      },
      undo() { return previous ? save(previous, true) : false; }
    };
  }

  function compare(before, after) {
    const entries = rows => new Map(rows.flatMap((row, i) => row.map(box => [box.id, { box, i }])));
    const old = entries(before), next = entries(after);
    const added = new Set([...next.keys()].filter(id => !old.has(id)));
    const removed = [...old.values()].filter(({ box }) => !next.has(box.id)).map(({ box }) => box);
    const order = rows => new Map(rows.flatMap((row, i) => row.filter(({ id }) =>
      old.get(id)?.i === i && next.get(id)?.i === i).map(({ id }, j) => [id, j])));
    const oldOrder = order(before), nextOrder = order(after);
    const moved = new Set([...next].filter(([id, value]) => {
      const prior = old.get(id);
      return prior && (value.i !== prior.i || oldOrder.get(id) !== nextOrder.get(id) || value.box.name !== prior.box.name);
    }).map(([id]) => id));
    return { added, removed, moved, count: added.size + removed.length + moved.size + Math.abs(before.length - after.length) };
  }

  window.Tana = { available, layout, paste, canLift, open, exportZones, conflict };
})();
