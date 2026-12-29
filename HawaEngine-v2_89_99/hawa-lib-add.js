/* Hawa — إضافة لعبة لمكتبة «ألعابي». مصدر واحد لزر «رفع لعبة» في my-games.html
 * ولزر «إضافة لمكتبة الألعاب» بعد «تحويل إلى لعبة» — عشان الاتنين يعملوا نفس الحاجة بالظبط. */
(function (global) {
  'use strict';
  var lib = { onMsg: null };
  function say(t, ok) { if (lib.onMsg) lib.onMsg(t, ok); }

  /* ===== مكتبة موبايل (localStorage) عند غياب Electron ===== */
  var MobLib = {
    STORES_KEY: 'hawa_lib_stores',
    ACTIVE: 'hawa_lib_store_active',
    loadStores: function(){
      try {
        var a = JSON.parse(localStorage.getItem(this.STORES_KEY)||'[]');
        if (Array.isArray(a) && a.length) return a;
      } catch(_){}
      var def=[{id:'default',name:'التخزين الافتراضي',kind:'local'}];
      this.saveStores(def); return def;
    },
    saveStores: function(a){ try{ localStorage.setItem(this.STORES_KEY, JSON.stringify(a)); }catch(_){} },
    active: function(){ try{ return localStorage.getItem(this.ACTIVE)||'default'; }catch(_){ return 'default'; } },
    setActive: function(id){ try{ localStorage.setItem(this.ACTIVE, id); }catch(_){} },
    gamesKey: function(sid){ return 'hawa_lib_games_'+sid; },
    dataKey: function(sid,gid){ return 'hawa_lib_game_'+sid+'_'+gid; },
    list: function(){
      var sid=this.active();
      try { return JSON.parse(localStorage.getItem(this.gamesKey(sid))||'[]')||[]; } catch(_){ return []; }
    },
    saveList: function(arr){
      var sid=this.active();
      try { localStorage.setItem(this.gamesKey(sid), JSON.stringify(arr)); } catch(e){ throw e; }
    },
    getGame: function(gid){
      var sid=this.active();
      try { return JSON.parse(localStorage.getItem(this.dataKey(sid,gid))||'null'); } catch(_){ return null; }
    },
    putGame: function(meta, data){
      var sid=this.active();
      var arr=this.list().filter(function(g){ return g.id!==meta.id; });
      arr.unshift(meta);
      this.saveList(arr);
      try { localStorage.setItem(this.dataKey(sid,meta.id), JSON.stringify(data)); } catch(e){ throw e; }
    },
    /* اللعبة المحفوظة في مجلد على الموبايل: الملف هو المصدر، وهنا بنحفظ بيانات الكارت بس (من غير نسخة تانية من اللعبة) */
    putMeta: function(meta){
      var arr=this.list().filter(function(g){ return g.id!==meta.id; });
      arr.unshift(meta);
      this.saveList(arr);
      this.dropData(meta.id);
    },
    dropData: function(gid){
      try { localStorage.removeItem(this.dataKey(this.active(),gid)); } catch(_){}
    },
    delGame: function(gid){
      var sid=this.active();
      this.saveList(this.list().filter(function(g){ return g.id!==gid; }));
      try { localStorage.removeItem(this.dataKey(sid,gid)); } catch(_){}
    },
    isMobileMode: function(){
      return !(window.hawaDesktop && window.hawaDesktop.libraryList);
    },
    pickStoreUI: async function(){
      var self = this;
      if (window.HawaDeviceFS && HawaDeviceFS.pickDirectory) {
        try {
          var r = await HawaDeviceFS.pickDirectory();
          if (!r) return null;
          var stores = self.loadStores();
          // أعد استخدام نفس الـ URI لو موجود
          var existing = stores.find(function(s){ return s.uri && r.uri && s.uri === r.uri; });
          var entry;
          if (existing) {
            entry = existing;
            self.setActive(existing.id);
          } else {
            var id = 'dir_' + Date.now().toString(36);
            entry = { id: id, name: '📁 ' + (r.name || r.path || 'مجلد'), kind: r.kind || 'device', path: r.path || r.name, uri: r.uri || null };
            stores.push(entry);
            self.saveStores(stores);
            self.setActive(id);
          }
          // أنشئ offline / online فور اختيار التخزين
          if (entry.uri && HawaDeviceFS.ensureGamesLibraryStructure) {
            try {
              await HawaDeviceFS.ensureGamesLibraryStructure(entry.uri);
              try { say('تم تجهيز مجلدات offline و online في «' + (r.name||'') + '»', true); } catch(_){}
            } catch (ex) {
              console.warn(ex);
              try { say('تم اختيار المجلد لكن فشل إنشاء المجلدات: ' + (ex.message||ex), false); } catch(_){}
            }
          }
          return entry;
        } catch (e) {
          console.warn(e);
          var msg = String((e && e.message) || e || '');
          if (/cancel/i.test(msg)) return null;
          try { say(msg || 'فشل اختيار المجلد — ابنِ APK جديد بعد تحديث HawaDir', false); } catch(_){}
          return null;
        }
      }
      try {
        say('اختيار المجلد غير مفعّل. امسح التطبيق وثبّت APK جديد من build-android.bat', false);
      } catch(_){}
      return null;
    },
    activeEntry: function(){
      var id = this.active();
      return this.loadStores().find(function(s){ return s.id === id; }) || null;
    },
    hasDeviceStore: function(){
      var e = this.activeEntry();
      return !!(e && e.uri);
    }

  };

  function metaExtras(data, thumb){
    return {
      thumbnail: thumb || '',
      authorName: (data && data.authorName && String(data.authorName).trim()) || '',
      progressEnabled: (data && typeof data.progressEnabled === 'boolean') ? !!data.progressEnabled : !!(data && data.progressScripts && data.progressScripts.length)
    };
  }

  function detectPlayNet(data){
    if(!data||typeof data!=='object') return 'offline';
    if(data.playNet==='online'||data.playNet==='offline') return data.playNet;
    if(data.meta&&(data.meta.playNet==='online'||data.meta.playNet==='offline')) return data.meta.playNet;
    if((data.onlineSpawns||[]).length>0) return 'online';
    if((data.objs||[]).some(function(o){ return o&&o.type==='online_spawn'; })) return 'online';
    return 'offline';
  }

  /* بيرجّع { ok, message, playNet } — وبيرمي خطأ لو مقدرش يحفظ خالص.
     ok = false معناها اللعبة اتحفظت محلياً بس الكتابة في مجلد المكتبة فشلت. */
  async function addGame(data, opts) {
    opts = opts || {};
    var api = global.hawaDesktop;
    var playNet = opts.playNet || detectPlayNet(data);
    var name = opts.name || data.name || 'لعبة';
    var thumb = (typeof data.thumbnail === 'string' && data.thumbnail.indexOf('data:image') === 0) ? data.thumbnail : '';
    var extras = opts.extras || metaExtras(data, thumb);
    var netLabel = playNet === 'online' ? 'أونلاين' : 'أوفلاين';
    function done(message, ok) { return { ok: ok !== false, message: message, playNet: playNet }; }

    if (api && api.libraryImport) {
      var r = await api.libraryImport({ name: name, playNet: playNet, gameJson: data, fileName: opts.fileName || '' });
      if (!r || !r.ok) throw new Error((r && r.error) || 'فشل الحفظ');
      return done('تم رفع «' + name + '» (' + netLabel + ')');
    }

    var gid = 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    var meta = Object.assign({ id: gid, name: name, playNet: playNet, description: data.description || '', updatedAt: Date.now() }, extras);
    // لو مكان تخزين قائمة الألعاب محدد مسبقاً — لا نسأل تاني
    var store = MobLib.activeEntry && MobLib.activeEntry();
    if (!store || !store.uri) store = await MobLib.pickStoreUI();
    if (!store || !store.uri) {
      // fallback محلي بدون مجلد جهاز
      MobLib.putGame(meta, data);
      return done('تم حفظ «' + name + '» داخل التطبيق بس — مفيش مجلد ألعاب متحدد. من «ألعابي» حدّد «مجلد الألعاب»', false);
    }
    if (!global.HawaDeviceFS || !HawaDeviceFS.saveGameToLibrary) {
      MobLib.putGame(meta, data);
      return done('تم رفع «' + name + '» (' + netLabel + ') — حدّد مكان تخزين لقائمة الألعاب للحفظ في offline/online');
    }
    // كتابة فعلية أولاً: offline|online/اسم/game.json + progress/
    try {
      if (HawaDeviceFS.ensureGamesLibraryStructure) await HawaDeviceFS.ensureGamesLibraryStructure(store.uri);
      var wr = await HawaDeviceFS.saveGameToLibrary(store.uri, meta, data);
      meta.folderName = (wr && wr.name) || name;
      meta.relPath = (wr && wr.path) || (playNet + '/' + meta.folderName);
      MobLib.putMeta(meta);
      return done('تم رفع «' + name + '» في ' + meta.relPath);
    } catch (werr) {
      console.warn(werr);
      MobLib.putGame(meta, data);
      return done('اتحفظت محلياً لكن فشل الكتابة في المجلد: ' + (werr.message || werr), false);
    }
  }

  lib.MobLib = MobLib;
  lib.metaExtras = metaExtras;
  lib.detectPlayNet = detectPlayNet;
  lib.addGame = addGame;
  global.HawaLib = lib;
})(window);
