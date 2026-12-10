(function () {
  'use strict';

  function mount(root, shelf, options) {
    const make = (tag, text, cls) => {
      const node = document.createElement(tag);
      if (text) node.textContent = text;
      if (cls) node.className = cls;
      return node;
    };
    const button = (text, click) => {
      const node = make('button', text);
      node.type = 'button';
      node.onclick = click;
      return node;
    };
    const heading = make('h2', options.name);
    const status = make('div', '', 'tana-status');
    status.setAttribute('aria-live', 'polite');
    const rack = make('div', '', 'tana-rack');
    const controls = make('div', '', 'tana-controls');
    const meta = make('div', '', 'tana-meta');
    root.replaceChildren(heading, meta, status, rack, controls);
    let drafts = [], listText = '', entryRow = -1, entryName = '', selected = '', highlight = '';
    let pointer, skipClick = false, blocked = false, waiting = false, closed = false, message = '';
    const active = () => !closed && options.editing && options.allowed();
    const fit = () => {
      for (const grid of rack.querySelectorAll('.tana-grid')) {
        const width = grid.clientWidth;
        const boxes = [...grid.children].filter(box => box.matches('.tana-box, .tana-draft'));
        const { columns, width: cell } = Tana.layout(boxes.length, width, options.minCellWidth?.());
        grid.style.setProperty('--columns', columns);
        grid.style.setProperty('--cell', cell + 'px');
        grid.classList.toggle('has-space', boxes.length < 3);
        grid.classList.toggle('is-empty', boxes.length === 0);
      }
    };
    const observer = new ResizeObserver(fit);
    observer.observe(rack);

    function paintStatus() {
      status.replaceChildren(make('span', waiting ? '確かめています' : message));
      if (blocked && !waiting) status.append(button('読み直す', read));
    }

    async function read() {
      if (waiting || closed) return;
      waiting = true;
      paintStatus();
      try {
        await shelf.read(active());
        blocked = false;
        message = '';
        selected = highlight = '';
      } catch (_) {
        message = '棚を 読めませんでした';
        blocked = true;
      } finally {
        waiting = false;
        if (!closed) {
          options.show(shelf.registered || blocked);
          draw();
        }
      }
    }

    async function save(operation, done) {
      if (!active() || blocked || waiting) return false;
      waiting = true;
      for (const control of rack.querySelectorAll('button')) control.disabled = true;
      for (const control of controls.querySelectorAll('button, input, textarea')) control.disabled = true;
      try {
        if (options.ensureActor && !await options.ensureActor()) return false;
        if (!active()) return false;
        paintStatus();
        options.touch();
        const result = await operation();
        if (result === true) options.changed?.();
        blocked = result === Tana.conflict;
        message = typeof result === 'string' ? result : '';
        if (result === true) done?.();
        return result === true;
      } catch (_) {
        message = '棚を 保存できませんでした';
        return false;
      } finally {
        waiting = false;
        if (!closed) draw();
      }
    }

    function add(row, name, done) {
      return save(() => shelf.change('add', row, name), () => {
        highlight = shelf.data.rows[row].at(-1).id;
        done?.();
      });
    }

    function begin(event, node, box, row, index) {
      if (!active() || blocked || waiting || pointer || event.button !== 0 || !event.isPrimary) return;
      skipClick = false;
      pointer = { id: event.pointerId, node, box, row, index, x: event.clientX, y: event.clientY, at: event.timeStamp };
      node.setPointerCapture(event.pointerId);
    }

    function clearTarget(drag) {
      drag.section?.classList.remove('tana-target');
      drag.mark?.remove();
      drag.section = drag.mark = drag.destination = null;
    }

    function move(event) {
      const drag = pointer;
      if (!drag || drag.id !== event.pointerId) return;
      if (!active()) { stop(); return; }
      const { clientX: x, clientY: y } = event;
      if (!drag.ghost) {
        if (!Tana.canLift(true, event.timeStamp - drag.at, x - drag.x, y - drag.y)) return;
        options.touch();
        drag.node.classList.add('tana-origin');
        drag.ghost = make('div', drag.box.name, 'tana-ghost');
        document.body.append(drag.ghost);
        skipClick = true;
      }
      drag.ghost.style.left = x + 'px';
      drag.ghost.style.top = (y - 12) + 'px';
      clearTarget(drag);
      const section = document.elementFromPoint(x, y)?.closest('.tana-row');
      if (!section || !rack.contains(section)) {
        status.textContent = '棚の外';
        return;
      }
      const row = Number(section.dataset.row);
      const grid = section.querySelector('.tana-grid');
      const boxes = [...grid.querySelectorAll('.tana-box')].filter(box => box !== drag.node);
      let index = boxes.length;
      let anchor;
      for (const [i, box] of boxes.entries()) {
        const rect = box.getBoundingClientRect();
        if (y < rect.top || (y <= rect.bottom && x < rect.left + rect.width / 2)) {
          index = i;
          anchor = rect;
          break;
        }
      }
      const append = !anchor && boxes.length > 0;
      anchor ||= (boxes.at(-1) || grid).getBoundingClientRect();
      const gridRect = grid.getBoundingClientRect();
      const mark = make('span', '', 'tana-mark');
      mark.style.left = ((append ? anchor.right : anchor.left) - gridRect.left - 2) + 'px';
      mark.style.top = (anchor.top - gridRect.top) + 'px';
      mark.style.height = anchor.height + 'px';
      grid.append(mark);
      section.classList.add('tana-target');
      Object.assign(drag, { section, mark, destination: { row, index } });
      status.textContent = '段' + (row + 1) + ' の ' + (index + 1) + '番目';
    }

    function stop(event, drop = false) {
      const drag = pointer;
      if (!drag || (event && event.pointerId !== drag.id)) return;
      if (drop && drag.ghost) move(event);
      if (pointer !== drag) return;
      const destination = drag.destination;
      pointer = null;
      clearTarget(drag);
      drag.ghost?.remove();
      drag.node.classList.remove('tana-origin');
      paintStatus();
      if (drop && destination) save(() => shelf.change('move', drag.box.id, destination));
    }

    function drawRow(boxes, row) {
      const section = make('section', '', 'tana-row');
      section.dataset.row = row;
      const grid = make('div', '', 'tana-grid');
      for (const [index, box] of boxes.entries()) {
        const node = active() ? button(box.name, () => {
          if (skipClick) { skipClick = false; return; }
          if (!active() || blocked || waiting) return;
          selected = selected === box.id ? '' : box.id;
          draw();
        }) : make('div', box.name);
        node.className = 'tana-box';
        node.style.setProperty('--band', ['#b44b3c', '#23678a', '#946114', '#3c7550'][index % 4]);
        node.classList.toggle('tana-new', highlight === box.id);
        const comparison = shelf.comparison;
        if (comparison?.added.has(box.id) || comparison?.moved.has(box.id)) {
          node.classList.add('tana-next-change');
          node.append(make('small', comparison.added.has(box.id) ? '来週から' : '位置が変わる'));
        }
        if (active()) {
          node.setAttribute('aria-pressed', String(selected === box.id));
          node.onpointerdown = event => begin(event, node, box, row, index);
          node.onpointermove = move;
          node.onpointerup = event => stop(event, true);
          node.onpointercancel = node.onlostpointercapture = event => stop(event);
          node.oncontextmenu = event => event.preventDefault();
        }
        grid.append(node);
      }
      if (active()) for (const draft of drafts.filter(item => item.row === row)) {
        const preview = make('div', '', 'tana-draft');
        const confirmBox = button('確かめて入れる', () => add(row, draft.name, () => {
          drafts = drafts.filter(item => item !== draft);
          listText = drafts.map(item => (item.row + 1) + ' ' + item.name).join('\n');
        }));
        preview.append(make('span', draft.name), confirmBox);
        grid.append(preview);
      }
      grid.append(make('span', '空き', 'tana-space'));
      const label = make('div', '', 'tana-label');
      label.append(make('strong', '段' + (row + 1)));
      if (active()) {
        const plus = button('＋', () => {
          if (entryRow !== row) entryName = '';
          entryRow = row;
          draw();
          controls.querySelector('input')?.focus();
        });
        plus.setAttribute('aria-label', '段' + (row + 1) + ' に 商品を足す');
        const minus = button('−', () => {
          if (boxes.length) {
            message = '先に商品を動かしてください';
            paintStatus();
          } else if (confirm('段' + (row + 1) + ' を減らしますか？')) {
            save(() => shelf.change('row-remove', row), () => {
              entryRow = -1;
              drafts = drafts.map(item => ({ ...item, row: item.row > row ? item.row - 1 : Math.max(0, Math.min(item.row, shelf.data.rows.length - 1)) }));
            });
          }
        });
        minus.setAttribute('aria-label', '段' + (row + 1) + ' を減らす');
        minus.title = '段を減らす';
        label.append(plus, minus);
      }
      section.append(label, grid);
      return section;
    }

    function drawRack() {
      if (!shelf.data?.rows.length) {
        rack.replaceChildren(...(shelf.data ? [make('p', '段がありません')] : []));
        return;
      }
      shelf.data.rows.forEach((boxes, row) => {
        const current = rack.children[row];
        const state = JSON.stringify([boxes, active(), boxes.find(box => box.id === selected)?.id,
          boxes.find(box => box.id === highlight)?.id]);
        const hasDraft = active() && drafts.some(item => item.row === row);
        if (current?.dataset.state === state && !hasDraft && !current.querySelector('.tana-draft')) return;
        const next = drawRow(boxes, row);
        next.dataset.state = state;
        if (current) current.replaceWith(next);
        else rack.append(next);
      });
      while (rack.children.length > shelf.data.rows.length) rack.lastElementChild.remove();
      fit();
    }

    function editorDate(at) {
      return new Date(at).toLocaleString('ja-JP', {
        month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit'
      });
    }

    function draw() {
      paintStatus();
      meta.replaceChildren();
      const editor = shelf.editor;
      const editedAt = editor?.editedAt ?? editor?.at;
      if (options.editing && editor?.by && editedAt) {
        meta.append(make('p', '最後に変えた人：' + editorDate(editedAt) + ' ' + editor.by));
      }
      const comparison = shelf.comparison;
      if (comparison) {
        if (!shelf.registered) meta.append(make('p', '今週の写しから 始まります'));
        meta.append(make('p', '今週とちがう所 ' + comparison.count, 'tana-next-summary'));
        for (const box of comparison.removed) {
          meta.append(make('p', '− 外す ' + box.name, 'tana-next-removed'));
        }
      }
      drawRack();
      controls.replaceChildren();
      if (!shelf.data || !active()) return;

      const actions = make('div', '', 'tana-actions');
      actions.append(button('＋ 段を足す', () => save(() => shelf.change('row-add'))));
      if (shelf.undoable) actions.append(button('元に戻す', () => save(() => shelf.undo(), () => {
        selected = highlight = '';
        entryRow = -1;
      })));
      const selectedBox = shelf.data.rows.flat().find(box => box.id === selected);
      if (selectedBox) actions.append(button('棚から外す', () => {
        if (confirm(selectedBox.name + ' を棚から外しますか？')) {
          save(() => shelf.change('remove', selected, Uriba.today()), () => { selected = ''; });
        }
      }));
      controls.append(actions);
      if (shelf.data.rows[entryRow]) {
        const form = make('form', '', 'tana-actions');
        const input = make('input');
        input.required = true;
        input.value = entryName;
        input.oninput = () => { entryName = input.value; };
        input.placeholder = '商品名';
        input.setAttribute('aria-label', '段' + (entryRow + 1) + ' の商品名');
        const submit = make('button', '足す');
        form.onsubmit = event => {
          event.preventDefault();
          add(entryRow, input.value, () => { entryRow = -1; entryName = ''; });
        };
        form.append(input, submit, button('閉じる', () => { entryRow = -1; entryName = ''; draw(); }));
        controls.append(form);
      }
      const list = make('label', '一覧を貼る');
      const textarea = make('textarea');
      textarea.value = listText;
      textarea.placeholder = '1行1品。段の番号を先頭に付けられます';
      textarea.oninput = () => {
        listText = textarea.value;
        drafts = Tana.paste(listText, shelf.data.rows.length);
        drawRack();
      };
      list.append(textarea);
      controls.append(list);
      const archive = make('section', '', 'tana-archive');
      archive.append(make('h3', '外した商品'));
      if (!shelf.data.removed.length) archive.append(make('div', 'なし'));
      for (const box of shelf.data.removed) {
        const row = make('div', '', 'tana-actions');
        row.append(make('span', box.name + '　' + box.removedOn),
          button('棚に戻す', () => save(() => shelf.change('restore', box.id))));
        archive.append(row);
      }
      controls.append(archive);
      const history = make('section', '', 'tana-history');
      history.append(make('h3', '前の版に戻す'));
      if (!shelf.backups.length) history.append(make('div', '控えは ありません'));
      for (const version of shelf.backups) {
        const data = JSON.parse(version.d);
        const date = version.at ? editorDate(version.at) : '日時不明';
        const row = make('div', '', 'tana-actions');
        row.append(make('span', date + '　' + (version.by || '名前なし') + '　' + data.rows.length + '段・' + data.rows.flat().length + '品'),
          button('戻す', () => {
            if (!active() || blocked || waiting) return;
            if (confirm(date + ' の棚に戻します。今の棚は控えに残ります。')) {
              save(() => shelf.restoreVersion(version.rev), () => {
                selected = highlight = entryName = listText = '';
                drafts = [];
                entryRow = -1;
              });
            }
          }));
        history.append(row);
      }
      controls.append(history);
      for (const node of root.querySelectorAll('button, input, textarea')) {
        if (!status.contains(node)) node.disabled = blocked || waiting;
      }
    }

    read();
    return () => {
      closed = true;
      stop();
      observer.disconnect();
      root.replaceChildren();
    };
  }

  Tana.mount = mount;
})();
