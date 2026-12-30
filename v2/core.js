/* 新しいシステム（v2）の土台：保存と読み込みの共通部品　2026-10-05
   考え方
   ・本物のデータはネット上（Firestore）に「1件ずつ」の文書として置く。端末は窓。
   ・画面が「全部を保存」と言ったら、前の中身と比べて、変わった1件だけを送る。
   ・1件ごとに版の番号（rev）を持つ。送る時は必ず「自分が見ていた版」と比べる。相手が先に進んでいたら、
     自分が変えた項目だけを重ねる（3方向の合成）。古い状態の端末は、自分が変えていない項目を書き戻せない。
   ・消すのは「消した印」。消した記録は、古い端末の保存では戻らない（戻すのは履歴の画面からだけ）。
   ・変えるたびに、変える前の中身を履歴の文書に残す。負けた側の入力も履歴に残す。
   ・ネットが切れている間の変更は端末（IndexedDB）にため、つながったら送る。
   いまの決まり（keiei_stores の文書を1件ずつ get・create・update できる。一覧と削除はできない）の中だけで動く：
   ・記録の一覧は「索引」の文書で持つ（一覧の代わり）。ほかの端末の変更は索引1件を見張って知る。
   文書の名前： <場所>~i~<入れ物>            索引（記録の名前 → 版の番号）
                <場所>~r~<入れ物>~<記録>     記録1件（中身は文字列 d）
                <場所>~h~<入れ物>~<記録>~<版> 履歴（その版になる前の中身）
                <場所>~l~<入れ物>~<日付>     その日の変更の一覧
                <場所>~s~<入れ物>~<日付>     1日1回の全体の写し
   <場所> は合言葉から作る（いまのアプリの場所とは別の作り方なので、いまのデータの文書とは重ならない）。 */
(function (g) {
  'use strict';
  var S = JSON.stringify;
  function clone(x) { return x === undefined ? undefined : JSON.parse(S(x)); }
  function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function enc(s) { return encodeURIComponent(String(s)).replace(/~/g, '%7E').replace(/\./g, '%2E'); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dayStr(t) { var d = t ? new Date(t) : new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function sha256hex(str) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(str)).then(function (buf) {
      return Array.prototype.map.call(new Uint8Array(buf), function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    });
  }
  function spaceOf(pass) { return sha256hex('keiei-v2-space::' + pass); }   // いまのアプリ（'keiei::'）とは別の場所になる
  function rid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

  // ---------- 3方向の合成 ----------
  // b＝自分が見ていた中身、m＝自分の今の中身、t＝相手（ネット上）の今の中身。
  // 片方だけが変えた項目は変えた側。両方が変えた項目は、あとから入力したほう（mineWins）。負けた側は lost に入れる。
  function idMap(a) {       // 全部が「重ならない id を持つ物」の並びなら id→物 の表。そうでなければ null
    var o = {};
    for (var i = 0; i < a.length; i++) { var x = a[i]; if (!isObj(x) || x.id == null || typeof x.id === 'object') return null; var k = String(x.id); if (k in o) return null; o[k] = x; }
    return o;
  }
  // x が ba の物を同じ順に全部ふくみ、ほかは「間や後ろに足しただけ」なら、ba の物のあいだごとに足した物を分けて返す（ba.length+1 個）。そうでなければ null
  function insGaps(ba, x) {
    var g = [[]], j = 0, bs = ba.map(function (e) { return S(e); });
    for (var i = 0; i < x.length; i++) { if (j < ba.length && S(x[i]) === bs[j]) { j++; g.push([]); } else g[g.length - 1].push(x[i]); }
    return j === ba.length ? g : null;
  }
  // ins＝続きの送り（基準が「画面が見ていた中身」）の時だけ true。足すだけの並びを「間に足した」まで広げて合わせる（下の注）
  function merge3(b, m, t, mineWins, depth, path, lost, ins) {
    var ms = S(m), ts = S(t), bs = S(b);
    if (ms === ts) return m;
    if (ms === bs) return t;
    if (ts === bs) return m;
    if (depth > 0 && Array.isArray(m) && Array.isArray(t)) {
      // id を持つ物の並び（タスクの一覧など）は、id で突き合わせて1件ずつ合成する：片方が足した物は足す、片方が消した物は消す
      var ba = Array.isArray(b) ? b : [], im = idMap(m), it = idMap(t), ib = idMap(ba);
      if (im && it && ib && (m.length || t.length)) {
        var out2 = [], pos = {};
        t.forEach(function (x) {
          var k = String(x.id);
          if (k in im) { var v2 = merge3(ib[k], im[k], x, mineWins, depth - 1, path + '[' + k + ']', lost, ins); if (v2 !== undefined) { pos[k] = out2.length; out2.push(v2); } }
          else if (k in ib) { if (S(x) !== S(ib[k])) { lost.push({ path: path + '[' + k + ']', mine: null, theirs: x, kept: 'theirs', kind: 'delete-vs-edit' }); out2.push(x); } }   // 自分は消したが、相手が先に変えていた → 残す
          else out2.push(x);                                                                                    // 相手が足した
        });
        var prevKey = null;
        m.forEach(function (x) {
          var k = String(x.id);
          if (k in it) { prevKey = k; return; }
          if (k in ib) { if (S(x) !== S(ib[k])) lost.push({ path: path + '[' + k + ']', mine: x, theirs: null, kept: 'theirs', kind: 'edit-vs-delete' }); return; }   // 相手が消した → 消したまま
          var at = -1; if (prevKey !== null) { for (var i2 = 0; i2 < out2.length; i2++) { if (String(out2[i2].id) === prevKey) { at = i2; break; } } }
          if (prevKey === null) out2.unshift(x); else out2.splice(at + 1, 0, x);                               // 自分が足した（自分の並びの位置に）
          prevKey = k;
        });
        return out2;
      }
      // 重なりの無い「文字の一覧」（従業員の名前・カテゴリなど）：片方が足した物は足す、片方が消した物は消す
      var strSet = function (a) { var o = {}; for (var i3 = 0; i3 < a.length; i3++) { if (typeof a[i3] !== 'string' || (a[i3] in o)) return null; o[a[i3]] = 1; } return o; };
      var sm = strSet(m), st2 = strSet(t), sb = strSet(ba);
      if (sm && st2 && sb && (m.length || t.length) && Array.isArray(b)) {
        var res = t.filter(function (x) { return (x in sm) || !(x in sb); }).concat(m.filter(function (x) { return !(x in st2) && !(x in sb); }));
        var sorted = function (a) { return S(a) === S(a.slice().sort()); };
        return (sorted(m) && sorted(t)) ? res.sort() : res;
      }
      // 後ろに足していくだけの並び（記録の一覧など）：両方が足していたら、両方の分を残す
      if (Array.isArray(b) && ba.length < m.length && ba.length < t.length && S(m.slice(0, ba.length)) === S(ba) && S(t.slice(0, ba.length)) === S(ba)) return t.concat(m.slice(ba.length));
      // （続きの送りの時だけ）両方が「前の並びの間や後ろに足しただけ」なら、両方の分を残す（足した場所ごとに、相手の分 → 自分の分の順）。
      //   続きの送りの基準（画面が見ていた並び＝自分の1つ目の中身）は、保存先ではほかの端末の分が自分の1つ目より前に入っていて、
      //   「後ろに足しただけ」の形にならないため（例：基準 [前,B1]・自分 [前,B1,B2]・保存先 [前,A1,B1] → [前,A1,B1,B2]）
      if (ins && Array.isArray(b) && ba.length < m.length && ba.length < t.length) {
        var gm = insGaps(ba, m), gt = gm && insGaps(ba, t);
        if (gm && gt) { var o3 = []; for (var i4 = 0; i4 <= ba.length; i4++) { o3 = o3.concat(gt[i4], gm[i4]); if (i4 < ba.length) o3.push(ba[i4]); } return o3; }
      }
    }
    if (depth > 0 && Array.isArray(m) && Array.isArray(t) && Array.isArray(b) && m.length === t.length && b.length === m.length) {
      // 同じ長さの並び（客数の表など）は、マスごとに合成する
      return m.map(function (x, i) { var v = merge3(b[i], x, t[i], mineWins, depth - 1, path + '[' + i + ']', lost, ins); return v === undefined ? null : v; });
    }
    if (depth > 0 && isObj(m) && isObj(t)) {
      var bb = isObj(b) ? b : {}, out = {}, seen = {};
      Object.keys(t).concat(Object.keys(m)).forEach(function (k) {
        if (seen[k]) return; seen[k] = 1;
        var v = merge3(bb[k], m[k], t[k], mineWins, depth - 1, path ? path + '.' + k : k, lost, ins);
        if (v !== undefined) out[k] = v;
      });
      return out;
    }
    lost.push({ path: path, mine: m, theirs: t, kept: mineWins ? 'mine' : 'theirs' });
    return mineWins ? m : t;
  }
  // op＝{base:{rev,d,del}|null, next:文字列|null(＝消す), t:入力した時刻}、remote＝ネット上の今の記録（無ければ null）
  //   base.rev が -1 ＝続きの送りの基準が「画面が見ていた中身」（flush の後の付けかえで作る）。保存先のどの版とも同じにならないので、必ず合わせる
  // 戻り値 {write:文字列|null} ＝書く／{noop:true} ＝書かない。lost＝負けた側の入力（履歴に残す）
  // fixBase＝入れ物ごとの決まり（spec.mergeBase。無ければ今までどおり）。合わせる前に「元の数」を補う
  function resolve(op, remote, fixBase) {
    var baseRev = op.base ? op.base.rev : 0, rRev = remote ? remote.rev : 0;
    var rDel = !remote || !!remote.del;
    if (op.force) { if (op.next === null) return rDel ? { noop: true } : { write: null }; return (!rDel && remote.d === op.next) ? { noop: true } : { write: op.next }; }
    if (op.cancelled) return { noop: true };
    if (rRev === baseRev) {                                   // 相手は進んでいない → そのまま書ける
      if (op.next === null) return rDel ? { noop: true } : { write: null };
      if (!rDel && remote.d === op.next) return { noop: true };
      return { write: op.next };
    }
    if (op.next === null) {                                   // 自分は「消す」、相手は先に変えていた → 相手の変更を残す
      if (rDel) return { noop: true };
      return { noop: true, lost: { kind: 'delete-vs-edit' } };
    }
    if (rDel) {                                               // 相手が先に消していた → 消したまま。自分の入力は履歴へ
      if (rRev === 0) return { write: op.next };
      return { noop: true, lost: { kind: 'edit-vs-delete', mine: op.next } };
    }
    if (remote.d === op.next) return { noop: true };
    var b, m, t;
    try { b = (op.base && !op.base.del) ? JSON.parse(op.base.d) : undefined; m = JSON.parse(op.next); t = JSON.parse(remote.d); }
    catch (e) { return { noop: true, lost: { kind: 'unreadable', mine: op.next } }; }
    if (fixBase) b = fixBase(op.rec, b, m, t);
    var lost = [], mineWins = (op.t || 0) > (remote.ct || 0);
    var out = S(merge3(b, m, t, mineWins, 9, '', lost, !!(op.base && op.base.rev === -1)));
    var L = lost.length ? { kind: 'field', items: lost } : null;
    if (out === remote.d) return { noop: true, lost: L };
    return { write: out, lost: L };
  }

  // ---------- 端末の中の置き場所（IndexedDB。試験ではメモリ） ----------
  function MemKV() { this.m = {}; }
  MemKV.prototype.get = function (k) { return Promise.resolve(this.m[k] === undefined ? undefined : clone(this.m[k])); };
  MemKV.prototype.set = function (k, v) { this.m[k] = clone(v); return Promise.resolve(); };
  MemKV.prototype.del = function (k) { delete this.m[k]; return Promise.resolve(); };
  MemKV.prototype.keys = function () { return Promise.resolve(Object.keys(this.m)); };
  function IdbKV(name) { this.name = name; this.dbp = null; }
  IdbKV.prototype._db = function () {
    var self = this;
    if (!this.dbp) this.dbp = new Promise(function (res, rej) {
      var r = indexedDB.open(self.name, 1);
      r.onupgradeneeded = function () { if (!r.result.objectStoreNames.contains('kv')) r.result.createObjectStore('kv'); };
      r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); };
    });
    return this.dbp;
  };
  IdbKV.prototype._tx = function (mode, fn) {
    return this._db().then(function (db) { return new Promise(function (res, rej) {
      var tx = db.transaction('kv', mode), out, rq = fn(tx.objectStore('kv'));
      if (rq) rq.onsuccess = function () { out = rq.result; };
      tx.oncomplete = function () { res(out); }; tx.onerror = function () { rej(tx.error); }; tx.onabort = function () { rej(tx.error); };
    }); });
  };
  IdbKV.prototype.get = function (k) { return this._tx('readonly', function (s) { return s.get(k); }); };
  IdbKV.prototype.set = function (k, v) { return this._tx('readwrite', function (s) { s.put(v, k); }); };
  IdbKV.prototype.del = function (k) { return this._tx('readwrite', function (s) { s.delete(k); }); };
  IdbKV.prototype.keys = function () { return this._tx('readonly', function (s) { return s.getAllKeys(); }); };

  // ---------- 保存先その1：試験用（ネットにつながない。何台ぶんでも同じ「ネット上」を共有できる） ----------
  function MemoryCloud() { this.docs = {}; this.watchers = []; this.chain = Promise.resolve(); this.reads = 0; this.writes = 0; }
  MemoryCloud.prototype.device = function () { return new MemoryBackend(this); };
  function MemoryBackend(cloud) { this.cloud = cloud; this.online = true; this.reads = 0; this.writes = 0; this.subs = []; }
  MemoryBackend.prototype._chk = function () { if (!this.online) { var e = new Error('offline'); e.offline = true; e.unsent = true; throw e; } };
  MemoryBackend.prototype.get = function (id) {
    var self = this;
    return Promise.resolve().then(function () { self._chk(); self.reads++; self.cloud.reads++; var d = self.cloud.docs[id]; return d ? clone(d) : null; });
  };
  MemoryBackend.prototype.txn = function (readIds, fn) {
    var self = this, c = this.cloud;
    var p = c.chain.then(function () {
      self._chk();
      var docs = {}; readIds.forEach(function (id) { self.reads++; c.reads++; docs[id] = c.docs[id] ? clone(c.docs[id]) : null; });
      var r = fn(docs) || {}, w = r.writes || {}, now = Date.now();
      Object.keys(w).forEach(function (id) { var d = clone(w[id]); d.at = now; c.docs[id] = d; self.writes++; c.writes++; });
      var ids = Object.keys(w);
      setTimeout(function () { c.watchers.forEach(function (x) { if (ids.indexOf(x.id) >= 0 && x.be.online) x.cb(clone(c.docs[x.id])); }); }, 0);
      return r;
    });
    c.chain = p.catch(function () {});
    return p;
  };
  MemoryBackend.prototype.watch = function (id, cb) {
    var self = this, c = this.cloud, w = { id: id, cb: cb, be: this };
    c.watchers.push(w); this.subs.push(w);
    setTimeout(function () { if (self.online) { self.reads++; c.reads++; cb(c.docs[id] ? clone(c.docs[id]) : null); } }, 0);
    return function () { var i = c.watchers.indexOf(w); if (i >= 0) c.watchers.splice(i, 1); };
  };
  MemoryBackend.prototype.setOnline = function (on) {
    var self = this, c = this.cloud; this.online = !!on;
    if (on) this.subs.forEach(function (w) { if (c.watchers.indexOf(w) >= 0) setTimeout(function () { self.reads++; c.reads++; w.cb(c.docs[w.id] ? clone(c.docs[w.id]) : null); }, 0); });
    if (this.onOnline) this.onOnline(on);
  };

  // ---------- 保存先その2：本番（Firestore。いまと同じプロジェクト・同じ入れ物の中の、別の名前の文書） ----------
  function FirestoreBackend(db, collection) { this.db = db; this.col = db.collection(collection); this.reads = 0; this.writes = 0; this.online = true; }
  function fsOffline(e) { var c = (e && e.code) || ''; return c === 'unavailable' || c === 'deadline-exceeded' || c === 'cancelled' || /offline|network/i.test((e && e.message) || ''); }
  function strip(d) { if (d && d.at !== undefined) { var t = d.at; d.at = t && t.toMillis ? t.toMillis() : (t || 0); } return d; }
  FirestoreBackend.prototype.get = function (id) {
    var self = this;
    return this.col.doc(id).get({ source: 'server' }).then(function (s) { self.reads++; return s.exists ? strip(s.data()) : null; })
      .catch(function (e) { if (fsOffline(e)) e.offline = true; throw e; });
  };
  FirestoreBackend.prototype.txn = function (readIds, fn) {
    var self = this, col = this.col, out = null, nw = 0;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) { var e0 = new Error('offline'); e0.offline = true; e0.unsent = true; return Promise.reject(e0); }
    return this.db.runTransaction(function (tx) {
      return Promise.all(readIds.map(function (id) { return tx.get(col.doc(id)); })).then(function (snaps) {
        var docs = {}; snaps.forEach(function (s, i) { docs[readIds[i]] = s.exists ? strip(s.data()) : null; });
        self.reads += readIds.length;
        out = fn(docs) || {}; var w = out.writes || {}; nw = Object.keys(w).length;
        Object.keys(w).forEach(function (id) { var d = clone(w[id]); d.at = firebase.firestore.FieldValue.serverTimestamp(); tx.set(col.doc(id), d); });
      });
    }).then(function () { self.writes += nw; return out; })
      .catch(function (e) { if (fsOffline(e)) e.offline = true; throw e; });
  };
  FirestoreBackend.prototype.watch = function (id, cb, onErr) {
    var self = this;
    return this.col.doc(id).onSnapshot(function (s) {
      if (s.metadata && s.metadata.hasPendingWrites) return;
      self.reads++; cb(s.exists ? strip(s.data()) : null);
    }, function (e) { if (onErr) onErr(e); });
  };

  // ---------- 入れ物ごとの「分け方・組み立て方」 ----------
  var SPECS = {};
  function defineSpec(name, spec) { SPECS[name] = spec; }
  // 一覧（配列）を1件ずつに分ける時の、並び順の番号 o の付け方：前の番号をできるだけ保つ（1件足しても、ほかの記録は書き換えない）
  function splitList(list, prefix, idOf, prev, out) {
    var last = -1, used = {};
    (list || []).forEach(function (item, i) {
      var id = idOf(item, i), key = prefix + id, n = 2;
      while (used[key]) { key = prefix + id + '#' + (n++); }
      used[key] = 1;
      var po; try { po = prev && prev[key] ? JSON.parse(prev[key]).o : undefined; } catch (e) { po = undefined; }
      var o = (typeof po === 'number' && po > last) ? po : last + 1;
      last = o; out[key] = S({ o: o, v: item });
    });
  }
  function joinList(recs, prefix) {
    var a = [];
    Object.keys(recs).forEach(function (k) { if (k.indexOf(prefix) === 0) { var r = JSON.parse(recs[k]); a.push([r.o, k, r.v]); } });
    a.sort(function (x, y) { return x[0] !== y[0] ? x[0] - y[0] : (x[1] < y[1] ? -1 : 1); });
    return a.map(function (x) { return x[2]; });
  }
  // カレンダー：予定1件＝記録1件。予定の一覧のほかに項目があれば「_rest」の1件にまとめる
  defineSpec('cal', {
    split: function (st, prev) {
      var out = {}; st = st || {};
      splitList(Array.isArray(st.events) ? st.events : [], 'e:', function (e, i) { return (e && e.id) ? e.id : 'noid' + i; }, prev, out);
      var rest = {}; Object.keys(st).forEach(function (k) { if (k !== 'events') rest[k] = st[k]; });
      if (Object.keys(rest).length) out._rest = S(rest);
      return out;
    },
    join: function (recs) { var st = { events: joinList(recs, 'e:') }; if (recs._rest) { var r = JSON.parse(recs._rest); Object.keys(r).forEach(function (k) { st[k] = r[k]; }); } return st; },
    label: function (key, d) { try { var v = JSON.parse(d); return key === '_rest' ? '設定' : ((v.v.date || '') + ' ' + (v.v.title || '')).slice(0, 40); } catch (e) { return key; } }
  });
  // 全体の設定（店舗の一覧など）：項目1つ＝記録1件
  defineSpec('meta', {
    split: function (st) { var out = {}; Object.keys(st || {}).forEach(function (k) { out[k] = S(st[k]); }); return out; },
    join: function (recs) { var st = {}; Object.keys(recs).forEach(function (k) { st[k] = JSON.parse(recs[k]); }); return st; },
    label: function (key) { return key; }
  });

  // ---------- 本体 ----------
  // opt＝{backend, space, device, kv, snapshot:true|false}
  function Store(opt) {
    this.be = opt.backend; this.space = opt.space; this.device = opt.device || ('dev_' + rid());
    this.kv = opt.kv || new MemKV(); this.tab = rid(); this.colls = {}; this.outbox = []; this.busy = false;
    this.sentDays = {};   // 変更の id → 入力した日とちがう日に送った時の「送った日」。閉じた画面の古い控えにだけ残った同じ変更が、後で戻った時に、その日の一覧を見るため
    this.snapshot = opt.snapshot !== false; this.listeners = []; this.error = ''; this.retryT = null; this.loaded = null; this.lastOk = 0;
    this.offline = false;
    var self = this;
    if (this.be instanceof MemoryBackend) this.be.onOnline = function (on) { if (on) self.flush(); self._emit(); };
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('online', function () { self.offline = false; self.flush(); });
      document.addEventListener('visibilitychange', function () { if (!document.hidden) self.flush(); });
    }
  }
  Store.prototype.id = function (kind, coll, rec, extra) {
    return this.space + '~' + kind + '~' + enc(coll) + (rec !== undefined ? '~' + enc(rec) : '') + (extra !== undefined ? '~' + enc(extra) : '');
  };
  Store.prototype.onStatus = function (cb) { this.listeners.push(cb); };
  Store.prototype.status = function () {
    var n = this.outbox.length, on = this.be.online !== false && !this.offline && (typeof navigator === 'undefined' || navigator.onLine !== false);
    return { pending: n, online: on, error: this.error, busy: this.busy, state: this.error ? 'err' : (!on ? 'off' : (n || this.busy ? 'saving' : 'ok')) };
  };
  Store.prototype._emit = function () { var s = this.status(); this.listeners.forEach(function (cb) { try { cb(s); } catch (e) { console.error(e); } }); };
  Store.prototype._loadOutbox = function () {
    var self = this, old = [];
    if (!this.loaded) this.loaded = this.kv.keys().then(function (keys) {
      return Promise.all((keys || []).filter(function (k) { return String(k).indexOf('o:') === 0; }).map(function (k) {
        return self.kv.get(k).then(function (v) {   // 前に送れなかった分（閉じたタブの分も）を引き取る。2重に送っても中身が同じなら書かれない
          //   同じ変更（id）が2つの控えにあって中身がちがう時は、あとから入れたほう（t）を使う（前の版は、開き直した後の入力を同じ id に上書きして残す）
          //   sent＝ほかの控えにも写しがある・送ったかもしれない変更。中身はもう変えず、次の入力は「続きの変更」にする（setRecs）
          if (v && Array.isArray(v.ops)) v.ops.forEach(function (op) {
            op.inflight = false; op.sent = true;
            var i = self.outbox.findIndex(function (x) { return x.id === op.id; });
            if (i < 0) self.outbox.push(op); else if ((op.t || 0) > (self.outbox[i].t || 0)) self.outbox[i] = op;
          });
          if (v && v.days) Object.keys(v.days).forEach(function (id) { (v.days[id] || []).forEach(function (day) { self._sentOn(id, day); }); });
          if (k !== 'o:' + self.tab && (!v || Date.now() - (v.ts || 0) > 120000)) old.push(k);
        });
      }));
    }).then(function () {
      Object.keys(self.sentDays).forEach(function (id) { if (!self.outbox.some(function (o) { return o.id === id; })) delete self.sentDays[id]; });   // どの控えにも残っていない変更の分は、もう要らない
      self.outbox.sort(function (a, b) { return (a.t || 0) - (b.t || 0); }); return self._saveOutbox(); })
      .then(function (ok) { if (ok) return Promise.all(old.map(function (k) { return self.kv.del(k); })); })   // 自分の控えに入ってから、古い控えを片づける
      .catch(function (e) { console.warn('v2 outbox load', e); });
    return this.loaded;
  };
  // 送った日を覚える（新しい3つまで。それより前の日は、次に送る時に「入っていない」と確かめ終わっている）。増えたら true
  Store.prototype._sentOn = function (id, day) {
    var a = this.sentDays[id] || []; if (a.indexOf(day) >= 0) return false;
    this.sentDays[id] = a.concat(day).slice(-3); return true;
  };
  Store.prototype._saveOutbox = function () { return this.kv.set('o:' + this.tab, { ts: Date.now(), days: this.sentDays, ops: this.outbox.map(function (o) { var c = Object.assign({}, o); delete c.inflight; delete c.sent; return c; }) }).then(function () { return true; }, function (e) { console.warn('v2 outbox save', e); }); };

  // 入れ物を開く。name＝'cal~<店舗>' など、specName＝分け方の名前
  Store.prototype.open = function (name, specName) {
    var self = this;
    if (this.colls[name]) return this.colls[name].ready;
    var c = new Coll(this, name, SPECS[specName]);
    this.colls[name] = c;
    c.ready = this._loadOutbox().then(function () { return self.kv.get('c:' + name); }).then(function (saved) {
      if (saved && saved.recs) { c.recs = saved.recs; c.synced = !!saved.synced; }
      c.loaded = true;
      return new Promise(function (res) {
        var done = false, fin = function () { if (!done) { done = true; res(c); } };
        c.unsub = self.be.watch(self.id('i', name), function (idx) { c._onIndex(idx).then(fin, fin); }, function (e) { self.error = '受信できません（' + ((e && e.code) || e) + '）'; self._emit(); fin(); });
        c.unsub = (function (stop) { return function () { clearTimeout(c._initT); c._initTurn = (c._initTurn || 0) + 1; return stop.call(this); }; })(c.unsub);
        setTimeout(fin, c.synced ? 300 : 6000);     // 端末に前の中身があればすぐ開く。無ければ最初の受信を待つ（最大6秒）
      });
    }).then(function () { self.flush(); return c; });
    return c.ready;
  };

  function Coll(store, name, spec) { this.store = store; this.name = name; this.spec = spec; this.recs = {}; this.synced = false; this.subs = []; this._view = null; this._state = null; this.idxSeq = -1; this.local = {}; }
  Coll.prototype.onChange = function (cb) { var s = this.subs; s.push(cb); return function () { var i = s.indexOf(cb); if (i >= 0) s.splice(i, 1); }; };
  Coll.prototype._changed = function (remote) { this._view = null; this._state = null; var self = this; this.store.kv.set('c:' + this.name, { recs: this.recs, synced: this.synced }).catch(function (e) { console.warn('v2 cache save', e); }); this.subs.forEach(function (cb) { try { cb(!!remote); } catch (e) { console.error(e); } }); };
  // いま見えている中身（ネットから受け取った分＋まだ送っていない自分の変更）。記録の名前 → 文字列
  Coll.prototype.view = function () {
    if (this._view) return this._view;
    var v = {}, self = this;
    Object.keys(this.recs).forEach(function (k) { if (!self.recs[k].del) v[k] = self.recs[k].d; });
    this.store.outbox.forEach(function (op) { if (op.coll !== self.name) return; if (op.next === null) delete v[op.rec]; else v[op.rec] = op.next; });
    return (this._view = v);
  };
  Coll.prototype.getState = function () { if (!this._state) this._state = S(this.spec.join(this.view(), this)); return JSON.parse(this._state); };
  Coll.prototype.pending = function () { var n = this.name; return this.store.outbox.filter(function (o) { return o.coll === n; }).length; };
  // 画面からの「全部を保存」。変わった記録だけを送る列に入れる
  Coll.prototype.setState = function (state, why) { return this.setRecs(this.spec.split(state, this.view(), this), { deleteMissing: true, why: why || 'edit' }); };
  // map＝記録の名前 → 文字列（null は消す）。deleteMissing＝map に無い記録を消す
  Coll.prototype.setRecs = function (map, o) {
    o = o || {}; var self = this, st = this.store, view = this.view(), clock = Date.now(), n = 0;
    var put = function (rec, next) {
      var cur = view[rec]; if ((next === null && cur === undefined) || next === cur) return;
      var ops = st.outbox.filter(function (x) { return x.coll === self.name && x.rec === rec; }), lastOp = ops[ops.length - 1];
      var label = ''; try { label = self.spec.label ? self.spec.label(rec, next === null ? (cur || '') : next) : rec; } catch (e) { label = rec; }
      var now = lastOp ? Math.max(clock, (lastOp.t || 0) + 1) : clock;   // 同じ記録の続きの入力は、必ず前の入力より後の時刻にする（ほかの記録の時刻は動かさない）
      if (lastOp && !lastOp.inflight && !lastOp.sent) {
        var remote = self.recs[rec], base = lastOp.base;
        // 送った中身が受信で届いていたら、その版を基準に取り消す
        if (remote && (lastOp.next === null ? remote.del : !remote.del && remote.d === lastOp.next) &&
            (!base || (!base.chain && base.rev < remote.rev))) lastOp.base = { rev: remote.rev, d: remote.d, del: !!remote.del };
        lastOp.next = next; lastOp.t = now; lastOp.label = label; if (o.force) lastOp.force = true;
        // 前の中身に戻った変更は、送る列から外す。ただし基準が「画面が見ていた中身」（rev -1）の続きの変更は外さない
        // （保存先にはほかの端末の分が入っているので、送って合わせ、その結果を画面に知らせる）
        var b = lastOp.base, same = b && !b.chain && b.rev !== -1 && ((next === null && b.del) || (next !== null && !b.del && b.d === next));
        // 届いた版が進んでいたら、元の基準で送って合わせ、画面にも知らせる
        lastOp.cancelled = (same || (!b && next === null)) && !lastOp.force;
        if (lastOp.cancelled && (!remote || remote.rev === (b ? b.rev : 0))) {
          st.outbox.splice(st.outbox.indexOf(lastOp), 1);
        }
      } else {
        var base = lastOp ? { chain: lastOp.id, d: cur === undefined ? '' : cur, del: cur === undefined } :   // d＝画面が見ていた中身（別のタブが前の変更を直していても、正しく合わせるため）
           (self.recs[rec] ? { rev: self.recs[rec].rev, d: self.recs[rec].d, del: !!self.recs[rec].del } : null);
        st.outbox.push({ id: rid(), coll: self.name, rec: rec, base: base, next: next, t: now, why: o.why || 'edit', label: label, force: !!o.force });
      }
      n++;
    };
    Object.keys(map).forEach(function (rec) { put(rec, map[rec]); });
    if (o.deleteMissing) Object.keys(view).forEach(function (rec) { if (!(rec in map)) put(rec, null); });
    if (n) { this._view = null; this._state = null; st._saveOutbox(); st._emit(); this.subs.forEach(function (cb) { try { cb(false); } catch (e) { console.error(e); } }); clearTimeout(st.flushT); st.flushT = setTimeout(function () { st.flush(); }, o.now ? 0 : 150); }
    return n;
  };
  // 索引が届いた：版が進んだ記録だけ取りに行く
  Coll.prototype._onIndex = function (idx, retry) {
    var self = this, st = this.store; idx = idx || { recs: {}, dels: {} };
    var cold = !self.synced, turn, step = retry || 0, got = cold && (self._got || (self._got = Object.create(null)));
    if (cold) { clearTimeout(self._initT); turn = self._initTurn = (self._initTurn || 0) + 1;
      Object.keys(got).forEach(function (k) { if (!(got[k].rev >= (idx.recs || {})[k])) delete got[k]; });
    }
    var need = Object.keys(idx.recs || {}).filter(function (k) { return !self.recs[k] || self.recs[k].rev < idx.recs[k]; });
    var failed = false;
    return Promise.all(need.map(function (k) {
      if (got && got[k] && got[k].rev >= idx.recs[k]) return got[k];
      var read;
      try { read = st.be.get(st.id('r', self.name, k)); } catch (e) { read = Promise.reject(e); }
      return read.catch(function (e) {
        if (!failed && !(e && e.offline)) console.warn('v2 index', e);
        failed = true; return null;
      });
    })).then(function (docs) {
      if (cold && !self.synced) docs.forEach(function (d, i) {
        var k = need[i]; if (d && d.rev >= idx.recs[k] && (!got[k] || got[k].rev < d.rev)) got[k] = d;
      });
      if (cold && ((failed && turn < self._initDone) || (retry && turn !== self._initTurn))) return;
      if (failed && !self.synced) {
        if (turn !== self._initTurn) return;
        self._initDone = turn;
        return void (self._initT = setTimeout(function () { if (!self.synced && turn === self._initTurn && st.status().online) self._onIndex(idx, Math.min(step + 1, 5)); }, [2000, 5000, 15000, 30000, 60000, 300000][step]));
      }
      if (cold && !failed) { if (self._initDone) self._initDone = turn; clearTimeout(self._initT); self._got = null; }
      var added = false;
      docs.forEach(function (d, i) {
        var k = need[i];
        if (d && (!self.recs[k] || self.recs[k].rev < d.rev)) {
          self.recs[k] = { rev: d.rev, d: d.d, del: !!d.del, ct: d.ct || 0 }; added = true;
        }
      });
      if (failed) { if (added) self._changed(true); return; }
      var first = !self.synced; self.synced = true; self.idxSeq = idx.seq || 0; st.lastOk = Date.now();
      if (st.error && /受信/.test(st.error)) st.error = '';
      if (need.length || first) self._changed(true);
      st._emit();
      if (first || need.length) self._maybeSnapshot();
    }).catch(function (e) { if (!(e && e.offline)) console.warn('v2 index', e); });
  };
  // 1日1回の全体の写し（その日の最初に開いた端末が残す。すでにあれば何もしない）
  Coll.prototype._maybeSnapshot = function () {
    var self = this, st = this.store; if (!st.snapshot || !this.synced) return;
    var alive = Object.keys(this.recs).filter(function (k) { return !self.recs[k].del; }); if (!alive.length) return;
    var day = dayStr(); if (this._snapDay === day) return; this._snapDay = day;
    var body = {}; alive.forEach(function (k) { body[k] = self.recs[k].d; });
    var text = S(body), parts = []; for (var i = 0; i < text.length; i += 200000) parts.push(text.slice(i, i + 200000));
    var sid = st.id('s', this.name, day);
    st.be.txn([sid], function (docs) {
      if (docs[sid]) return {};
      var w = {}; w[sid] = { day: day, n: alive.length, parts: parts.length, by: st.device, ct: Date.now() };
      parts.forEach(function (p, i) { w[sid + '~p' + i] = { d: p }; });
      return { writes: w };
    }).catch(function (e) { self._snapDay = null; if (!(e && e.offline)) console.warn('v2 snapshot', e); });
  };

  // たまった変更を送る（入れ物ごとに1回のまとめ書き。途中で切れたら全部が無かったことになり、あとで送り直す）
  // 開いていない入れ物の分も、分け方が分かれば（名前の ~ の前）送る。分からない物・送れなかった物（skip）は飛ばして列に残し、ほかの入れ物の分を先に送る
  Store.prototype._specOf = function (name) { var c = this.colls[name]; return c ? (c.loaded ? c.spec || {} : null) : SPECS[name.split('~')[0]]; };
  Store.prototype.flush = function (skip) {
    var self = this; skip = skip || {};
    if (this.busy) return Promise.resolve();
    var first = this.outbox.filter(function (o) { return !(o.base && o.base.chain) && !skip[o.coll] && self._specOf(o.coll); })[0];
    if (!first) { this._emit(); return Promise.resolve(); }
    var cname = first.coll, spec = this._specOf(cname), seen = {};
    var ops = this.outbox.filter(function (o) { if (o.coll !== cname || (o.base && o.base.chain) || seen[o.rec]) return false; seen[o.rec] = 1; return true; }).slice(0, 40);
    var again = ops.filter(function (o) { return o.sent; });   // 前に送ったかもしれない変更：その日・前の日・入力した日の一覧で、もう入っていないかを見る
    ops.forEach(function (o) { o.inflight = true; o.sent = true; });
    this.busy = true; this._emit();
    var idxId = this.id('i', cname), today = dayStr(), logId = this.id('l', cname, today), results = [];
    var logIds = [logId]; if (again.length) [Date.now() - 86400000].concat(again.map(function (o) { return o.t || 0; })).forEach(function (t) { var x = self.id('l', cname, dayStr(t)); if (logIds.indexOf(x) < 0) logIds.push(x); });
    again.forEach(function (o) { (self.sentDays[o.id] || []).forEach(function (day) { var x = self.id('l', cname, day); if (logIds.indexOf(x) < 0) logIds.push(x); }); });   // 入力した日とちがう日に送っていたら、その日の一覧も
    var readIds = [idxId].concat(logIds, ops.map(function (o) { return self.id('r', cname, o.rec); }));
    return this.be.txn(readIds, function (docs) {
      results = [];
      var idx = docs[idxId] || { recs: {}, dels: {}, seq: 0 }, log = docs[logId] || { e: [] }, w = {}, touched = false, noted = false;
      idx.recs = idx.recs || {}; idx.dels = idx.dels || {}; log.e = log.e || [];
      var past = []; logIds.forEach(function (x) { if (docs[x] && docs[x].e) past = past.concat(docs[x].e); });
      ops.forEach(function (op) {
        var rId = self.id('r', cname, op.rec), remote = docs[rId], had = log.e.length;
        // もう入っている変更（返事が届かなかった・ほかのタブが送った・古い控えから戻った）は、2回目を合わせない（消した物が戻る・足した物が2つになるのを防ぐ）
        var done = past.some(function (e) { return e.id === op.rec && e.t === op.t && (e.x ? e.x === op.id : again.indexOf(op) >= 0 && e.by === self.device); });
        var r = done ? { noop: true } : resolve(op, remote, spec.mergeBase);
        if (r.write !== undefined) {
          var rev = (remote ? remote.rev : 0) + 1, del = r.write === null, d = del ? (remote ? remote.d : '') : r.write;
          w[rId] = { rev: rev, d: d, del: del, ct: op.t, by: self.device };
          w[self.id('h', cname, op.rec, rev)] = { rev: rev, prev: remote ? { rev: remote.rev, d: remote.d, del: !!remote.del, ct: remote.ct || 0, by: remote.by || '' } : null, by: self.device, ct: op.t, why: op.why || 'edit', lost: r.lost ? S(r.lost) : '' };
          idx.recs[op.rec] = rev; if (del) idx.dels[op.rec] = 1; else delete idx.dels[op.rec];
          log.e.push({ id: op.rec, rev: rev, op: del ? 'del' : (remote && !remote.del ? 'edit' : 'add'), by: self.device, t: op.t, s: op.label || '', why: op.why || 'edit', lost: r.lost ? 1 : 0, x: op.id });
          results.push({ op: op, fin: { rev: rev, d: d, del: del, ct: op.t } }); touched = true;
        } else {
          if (r.lost) {   // 負けた側の入力だけを履歴に残す（記録そのものは変えない）
            w[self.id('h', cname, op.rec, (remote ? remote.rev : 0) + '-lost-' + op.id)] = { rev: remote ? remote.rev : 0, lostOnly: true, mine: op.next === null ? '' : op.next, mineDel: op.next === null, by: self.device, ct: op.t, lost: S(r.lost) };
            log.e.push({ id: op.rec, rev: remote ? remote.rev : 0, op: 'lost', by: self.device, t: op.t, s: op.label || '', why: op.why || 'edit', lost: 1, x: op.id, h: (remote ? remote.rev : 0) + '-lost-' + op.id });
            w[logId] = log;
          } else if (op.force && !done) {   // 「戻す」が保存先ともう同じだった：入った事だけを残す（後で古い控えから戻っても、2回目を書かない）。履歴の画面には出さない
            log.e.push({ id: op.rec, rev: remote ? remote.rev : 0, op: 'same', by: self.device, t: op.t, s: op.label || '', why: op.why || 'edit', lost: 0, x: op.id, h: 'same' });
            w[logId] = log;
          }
          results.push({ op: op, fin: remote ? { rev: remote.rev, d: remote.d, del: !!remote.del, ct: remote.ct || 0 } : null });
        }
        if (log.e.length > had && dayStr(op.t || 0) !== today && self._sentOn(op.id, today)) noted = true;
      });
      if (touched) { idx.seq = (idx.seq || 0) + 1; w[idxId] = { recs: idx.recs, dels: idx.dels, seq: idx.seq }; if (log.e.length > 1500) log.e = log.e.slice(-1500); w[logId] = { e: log.e }; }
      if (noted) self._saveOutbox();   // 保存先へ書く前に、端末の控えへ（送った直後に閉じても残る）
      return { writes: w };
    }).then(function () {
      var c = self.colls[cname]; if (c && !c.loaded) c = null;
      if (!c) self._cacheFin(cname, results);
      results.forEach(function (r) {
        if (c && r.fin && (!c.recs[r.op.rec] || c.recs[r.op.rec].rev <= r.fin.rev)) c.recs[r.op.rec] = r.fin;
        var i = self.outbox.indexOf(r.op); if (i >= 0) self.outbox.splice(i, 1);
        // 続きの変更（送っている途中に、同じ記録へ足した物）の基準を付けかえる。続きの変更は「送った中身」（画面が見ていた中身）の上に作ってある。
        // ・送った中身のまま保存先に入った時：今までどおり、入った版を基準にする（そのまま書ける）
        // ・ほかの端末の分と合わさった・負けた・相手が消していた時（入った中身が送った中身とちがう）：送った中身を基準にして、
        //   次の送りで保存先の中身と合わせる（rev -1＝保存先のどの版とも同じにならない）。入った版を基準にすると、合わせずにそのまま書いて、ほかの端末の分を消す
        var asSent = function (sent) { return r.fin ? (r.fin.del ? sent === null : (sent !== null && r.fin.d === sent)) : sent === null; };
        self.outbox.forEach(function (o) {
          if (!(o.base && o.base.chain === r.op.id)) return;
          var sent = o.base.d === undefined ? r.op.next : (o.base.del ? null : o.base.d);
          o.base = asSent(sent) ? (r.fin ? { rev: r.fin.rev, d: r.fin.d, del: r.fin.del } : null) : { rev: -1, d: sent === null ? '' : sent, del: sent === null };
        });
      });
      self.busy = false; if (!Object.keys(skip).length) self.error = ''; self.offline = false; self.lastOk = Date.now(); self.backoff = 0;
      if (c) c._changed(true); self._saveOutbox(); self._emit();
      return self.flush(skip);
    }).catch(function (e) {
      ops.forEach(function (o) { o.inflight = false; if (e && e.unsent && again.indexOf(o) < 0) o.sent = false; });
      self.busy = false;
      if (e && e.offline) self.offline = true; else { self.error = '保存できません（' + ((e && (e.code || e.message)) || e) + '）'; console.error('v2 flush', e); }
      self._emit();
      clearTimeout(self.retryT); self.backoff = Math.min(30000, (self.backoff || 1000) * 2);
      if (!(self.be instanceof MemoryBackend)) self.retryT = setTimeout(function () { self.offline = false; self.flush(); }, self.backoff);
      if (!(e && e.offline)) { skip[cname] = 1; return self.flush(skip); }   // この入れ物だけが送れない → ほかの入れ物の分は送る
    });
  };
  // 開いていない入れ物の分を送った時：端末の控えにも入れておく（次に電波の無い所で開いても、送った分が見える）
  Store.prototype._cacheFin = function (name, results) {
    var kv = this.kv;
    return kv.get('c:' + name).then(function (v) {
      if (!v || !v.recs) return;
      results.forEach(function (r) { if (r.fin && (!v.recs[r.op.rec] || v.recs[r.op.rec].rev < r.fin.rev)) v.recs[r.op.rec] = r.fin; });
      return kv.set('c:' + name, v);
    }).catch(function (e) { console.warn('v2 cache save', e); });
  };
  // 送り終わるまで待つ（試験・写す道具用）
  Store.prototype.settle = function (ms) {
    var self = this, t0 = Date.now();
    return new Promise(function (res, rej) {
      (function loop() {
        if (!self.outbox.length && !self.busy) return res();
        if (Date.now() - t0 > (ms || 20000)) return rej(new Error('送信が終わりません（残り ' + self.outbox.length + ' 件）' + (self.error || '')));
        if (!self.busy) self.flush();
        setTimeout(loop, 40);
      })();
    });
  };

  // ---------- 履歴 ----------
  // 直近 days 日ぶんの「変更の一覧」（新しい順）
  Coll.prototype.changes = function (days) {
    var self = this, st = this.store, out = [], ps = [];
    for (var i = 0; i < (days || 7); i++) (function (i) { ps.push(st.be.get(st.id('l', self.name, dayStr(Date.now() - i * 86400000))).then(function (d) { if (d && d.e) d.e.forEach(function (x) { if (x.op !== 'same') out.push(x); }); })); })(i);
    return Promise.all(ps).then(function () { return out.sort(function (a, b) { return (b.t || 0) - (a.t || 0); }); });
  };
  Coll.prototype.historyOf = function (rec, revOrKey) { return this.store.be.get(this.store.id('h', this.name, rec, revOrKey)); };
  // その変更の「前の状態」に戻す（戻すことも1つの変更として履歴に残る＝戻したのを取り消せる）
  Coll.prototype.restoreBefore = function (rec, rev) {
    var self = this;
    return this.historyOf(rec, rev).then(function (h) {
      if (!h) throw new Error('履歴が見つかりません');
      var m = {}; if (h.lostOnly) m[rec] = h.mineDel ? null : h.mine; else m[rec] = (h.prev && !h.prev.del) ? h.prev.d : null;
      return self.setRecs(m, { why: 'restore', force: true, now: true });
    });
  };
  Coll.prototype.snapshots = function (days) {
    var self = this, st = this.store, out = [], ps = [];
    for (var i = 0; i < (days || 30); i++) (function (i) { var day = dayStr(Date.now() - i * 86400000); ps.push(st.be.get(st.id('s', self.name, day)).then(function (d) { if (d) out.push({ day: day, n: d.n, parts: d.parts, by: d.by, ct: d.ct }); })); })(i);
    return Promise.all(ps).then(function () { return out.sort(function (a, b) { return a.day < b.day ? 1 : -1; }); });
  };
  Coll.prototype.readSnapshot = function (day) {
    var st = this.store, sid = st.id('s', this.name, day);
    return st.be.get(sid).then(function (m) {
      if (!m) throw new Error('その日の写しがありません');
      var ps = []; for (var i = 0; i < m.parts; i++) ps.push(st.be.get(sid + '~p' + i));
      return Promise.all(ps).then(function (a) { return JSON.parse(a.map(function (x) { return (x && x.d) || ''; }).join('')); });
    });
  };
  Coll.prototype.restoreSnapshot = function (day) { var self = this; return this.readSnapshot(day).then(function (body) { return self.setRecs(body, { deleteMissing: true, why: 'restore-day', force: true, now: true }); }); };
  // ネット上の中身を、端末の控えを通さずに全部読み直す（写した後の突き合わせ用）
  Coll.prototype.readServer = function () {
    var self = this, st = this.store;
    return st.be.get(st.id('i', this.name)).then(function (idx) {
      var keys = Object.keys((idx && idx.recs) || {}), out = {};
      return Promise.all(keys.map(function (k) { return st.be.get(st.id('r', self.name, k)).then(function (d) { if (d && !d.del) out[k] = d.d; }); })).then(function () { return out; });
    });
  };

  // ---------- 本番の Firestore につなぐ（いまのアプリと同じプロジェクト。値は app.html と同じ公開の設定） ----------
  var FIREBASE_CONFIG = { apiKey: 'AIzaSyDy49I2DYxIgiUZKtqG9GJZUIjuxlwENvg', authDomain: 'keiei-system.firebaseapp.com', projectId: 'keiei-system', storageBucket: 'keiei-system.firebasestorage.app', messagingSenderId: '89836927404', appId: '1:89836927404:web:074eb4a13c04b5b6ec2209' };
  function deviceId() {
    var d = null; try { d = localStorage.getItem('v2_device'); } catch (e) {}
    if (!d) { d = 'dev_' + rid(); try { localStorage.setItem('v2_device', d); } catch (e) {} }
    return d;
  }
  function connect(pass, opt) {
    opt = opt || {};
    if (!g.firebase) return Promise.reject(new Error('Firebase を読み込めませんでした（ネットを確かめてください）'));
    var app = firebase.apps.length ? firebase.app() : firebase.initializeApp(FIREBASE_CONFIG);
    return firebase.auth().signInAnonymously().then(function () { return spaceOf(pass); }).then(function (space) {
      var be = new FirestoreBackend(firebase.firestore(), 'keiei_stores');
      return new Store({ backend: be, space: space, device: opt.device || deviceId(), kv: opt.kv || new IdbKV('v2_' + space.slice(0, 12)), snapshot: opt.snapshot });
    });
  }

  g.V2 = { Store: Store, MemoryCloud: MemoryCloud, MemKV: MemKV, IdbKV: IdbKV, FirestoreBackend: FirestoreBackend, connect: connect, spaceOf: spaceOf,
    sha256hex: sha256hex, merge3: merge3, resolve: resolve, defineSpec: defineSpec, splitList: splitList, joinList: joinList, SPECS: SPECS, dayStr: dayStr, rid: rid, deviceId: deviceId };
})(window);
