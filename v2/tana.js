(function () {
  'use strict';

  const conflict = 'ほかの端末が変えました。';
  const available = (enabled, name) => Uriba.tabAvailable(enabled, name);
  const canLift = (editing, elapsed, dx, dy) => editing && elapsed >= 500 && Math.hypot(dx, dy) >= 8;

  function layout(count, width) {
    const capacity = Math.max(1, Math.min(13, Math.floor(width / 48)));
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
    const collection = 'tana~' + sid;
    return [store.id('r', collection, 'z:' + zone), store.id('r', collection, 'b:' + zone)];
  }

  async function exportZones(store, sid, zones) {
    const entries = await Promise.all(Object.keys(zones).map(async zone => {
      const [id, backupId] = ids(store, sid, zone);
      const [shelf, backup] = await Promise.all([store.be.get(id), store.be.get(backupId)]);
      return shelf && [zone, { shelf: { rev: shelf.rev, d: shelf.d }, backups: backup?.versions ?? [] }];
    }));
    return Object.fromEntries(entries.filter(Boolean));
  }

  function open(store, sid, zone) {
    // 売場直しの索引・全体保存を通さず、この店・この棚の文書だけを扱う。
    const [id, backupId] = ids(store, sid, zone);
    let backups = [];
    let current, previous, busy = false, stale = false;
    const copy = value => JSON.parse(JSON.stringify(value));

    async function read(withBackups = true) {
      if (busy) return false;
      busy = true;
      try {
        const [doc, backup] = await Promise.all([
          store.be.get(id), withBackups ? store.be.get(backupId) : null
        ]);
        backups = backup?.versions ?? [];
        current = doc ? { rev: doc.rev, d: JSON.parse(doc.d) } : { rev: 0, d: { rows: [[]], removed: [] } };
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
      busy = true;
      try {
        const rev = current.rev;
        const result = await store.be.txn([id, backupId], docs => {
          const doc = docs[id];
          if ((doc?.rev ?? 0) !== rev) return { stale: true };
          const writes = { [id]: { rev: rev + 1, d: JSON.stringify(next) } };
          const versions = rev > 0
            ? [{ rev, d: doc.d, at: doc.at ?? 0 }, ...(docs[backupId]?.versions ?? [])].slice(0, 10)
            : [];
          if (rev > 0) writes[backupId] = { versions };
          return { writes, versions };
        });
        if (result.stale) {
          stale = true;
          return conflict;
        }
        backups = result.versions;
        previous = undoing ? undefined : current.d;
        current = { rev: rev + 1, d: next };
        return true;
      } finally {
        busy = false;
      }
    }

    return {
      read,
      get data() { return current?.d; },
      get registered() { return (current?.rev ?? 0) > 0; },
      get backups() { return backups; },
      restoreVersion(rev) {
        const version = backups.find(item => item.rev === rev);
        return version ? save(JSON.parse(version.d), false) : false;
      },
      get undoable() { return !!previous; },
      change(action, ...args) {
        if (stale) return conflict;
        if (!current || busy) return false;
        const next = copy(current.d);
        const changed = revise(next, action, args);
        return changed === true ? save(next, false) : changed;
      },
      undo() { return previous ? save(previous, true) : false; }
    };
  }

  window.Tana = { available, layout, paste, canLift, open, exportZones, conflict };
})();
