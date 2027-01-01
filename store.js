// Data layer. Two modes, one API:
//  - Supabase mode (config.js has real keys): Postgres + Realtime sync.
//  - Demo mode (default): localStorage on this device only.
// The UI only talks to window.BEStore, so swapping backends later
// (or adding tables for a new year of topics) does not touch app.js.
(function () {
  "use strict";
  var cfg = window.BE_CONFIG || {};
  var supabaseReady = cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY &&
    cfg.SUPABASE_URL.indexOf("YOUR-PROJECT") === -1 &&
    cfg.SUPABASE_ANON_KEY.indexOf("YOUR-ANON") === -1 &&
    window.supabase && typeof window.supabase.createClient === "function";
  var sb = supabaseReady ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;

  var listeners = [];
  function emit(type, payload) { listeners.forEach(function (fn) { try { fn(type, payload); } catch (e) {} }); }
  function uid(p) { return p + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8); }
  function today() { var d=new Date(); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); }

  // ---------- local storage helpers ----------
  function read(key, fallback) {
    try { var v = localStorage.getItem("be:" + key); return v ? JSON.parse(v) : fallback; }
    catch (e) { return fallback; }
  }
  function write(key, value) { try { localStorage.setItem("be:" + key, JSON.stringify(value)); } catch (e) {} }

  // Local state shape mirrors the Supabase tables in supabase/schema.sql.
  var local = {
    students: read("students", []),          // {id,name,created_at}
    attendance: read("attendance", []),      // {id,student_id,student_name,date,status}
    progress: read("progress", []),          // {id,student_id,student_name,topic_id,item_id,score,max_score,stars,completed_at}
    notifications: read("notifications", []),// {id,audience,title,body,created_at,read_by:[]}
    topicState: read("topicState", {}),      // {topicId:{published,date}}
    customTopics: read("customTopics", [])   // teacher-added topics (full topic objects)
  };
  function persist() {
    write("students", local.students); write("attendance", local.attendance);
    write("progress", local.progress); write("notifications", local.notifications);
    write("topicState", local.topicState); write("customTopics", local.customTopics);
  }

  // Remote caches (Supabase mode). Seeded from local so UI renders instantly.
  var remote = { topics: null, students: null, attendance: null, progress: null, notifications: null };

  function allTopics() {
    var base = (window.BE_TOPICS || []).concat(local.customTopics);
    var byId = {};
    base.forEach(function (t) { byId[t.id] = JSON.parse(JSON.stringify(t)); });
    if (remote.topics) {
      remote.topics.forEach(function (rt) {
        if (byId[rt.id]) { byId[rt.id].published = rt.published; if (rt.lesson_date) byId[rt.id].date = rt.lesson_date; }
        else if (rt.content) { var c = rt.content; c.published = rt.published; c.date = rt.lesson_date || c.date || ""; byId[rt.id] = c; }
      });
    }
    Object.keys(local.topicState).forEach(function (id) {
      if (byId[id]) { byId[id].published = local.topicState[id].published; if (local.topicState[id].date) byId[id].date = local.topicState[id].date; }
    });
    return Object.keys(byId).map(function (k) { return byId[k]; });
  }

  async function refreshRemote() {
    if (!sb) return;
    try {
      var results = await Promise.all([
        sb.from("topics").select("*"),
        sb.from("students").select("*").order("name"),
        sb.from("attendance").select("*").order("date", { ascending: false }).limit(1000),
        sb.from("progress").select("*").order("completed_at", { ascending: false }).limit(2000),
        sb.from("notifications").select("*").order("created_at", { ascending: false }).limit(200)
      ]);
      if (!results[0].error) remote.topics = results[0].data;
      if (!results[1].error) remote.students = results[1].data;
      if (!results[2].error) remote.attendance = results[2].data;
      if (!results[3].error) remote.progress = results[3].data;
      if (!results[4].error) remote.notifications = results[4].data;
      emit("refresh", {});
    } catch (e) { /* offline: keep cached/local view */ }
  }

  function subscribeRealtime() {
    if (!sb) return;
    // One channel for everything the UI reacts to live:
    //  - progress insert  -> teacher sees "X finished, N points"
    //  - notifications    -> students see "new material" alerts
    //  - topics update    -> a newly published topic appears
    sb.channel("bible-explorers")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "progress" }, function (p) {
        emit("progress", p.new); refreshRemote();
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications" }, function (p) {
        emit("notification", p.new); refreshRemote();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "topics" }, function (p) {
        emit("topics", p.new); refreshRemote();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "attendance" }, function () { refreshRemote(); })
      .subscribe();
  }

  var Store = {
    mode: sb ? "supabase" : "demo",
    today: today,
    on: function (fn) { listeners.push(fn); },
    init: async function () { if (sb) { await refreshRemote(); subscribeRealtime(); } },
    refresh: refreshRemote,

    // ----- identity -----
    currentStudent: function () { return read("currentStudent", null); },
    setCurrentStudent: function (s) { write("currentStudent", s); },
    async ensureStudent(name) {
      name = String(name || "").trim().replace(/\s+/g, " ");
      if (!name) return null;
      var existing = Store.students().filter(function (s) { return s.name.toLowerCase() === name.toLowerCase(); })[0];
      if (existing) { Store.setCurrentStudent(existing); return existing; }
      var student = { id: uid("stu"), name: name, created_at: new Date().toISOString() };
      local.students.push(student); persist(); Store.setCurrentStudent(student);
      if (sb) {
        var r = await sb.from("students").insert({ id: student.id, name: name }).select().single();
        if (!r.error && r.data) { student = r.data; Store.setCurrentStudent(student); }
        refreshRemote();
      }
      return student;
    },

    // ----- reads (remote cache wins in Supabase mode) -----
    topics: allTopics,
    students: function () { return (sb && remote.students) ? remote.students : local.students; },
    attendance: function () { return (sb && remote.attendance) ? remote.attendance : local.attendance; },
    progress: function () { return (sb && remote.progress) ? remote.progress : local.progress; },
    notifications: function () { return (sb && remote.notifications) ? remote.notifications : local.notifications; },

    // ----- attendance -----
    async checkIn(student) {
      return Store.markAttendance(student, today(), "present");
    },
    async markAttendance(student, date, status) {
      var row = { id: uid("att"), student_id: student.id, student_name: student.name, date: date, status: status };
      local.attendance = local.attendance.filter(function (a) { return !(a.student_id === student.id && a.date === date); });
      local.attendance.push(row); persist(); emit("refresh", {});
      if (sb) {
        await sb.from("attendance").upsert(
          { student_id: student.id, student_name: student.name, date: date, status: status },
          { onConflict: "student_id,date" });
        refreshRemote();
      }
      return row;
    },

    // ----- progress / scores -----
    async saveProgress(student, topicId, itemId, score, maxScore) {
      var stars = maxScore ? (score / maxScore >= 0.9 ? 3 : score / maxScore >= 0.6 ? 2 : 1) : 1;
      var row = { id: uid("prg"), student_id: student.id, student_name: student.name,
        topic_id: topicId, item_id: itemId, score: score, max_score: maxScore, stars: stars,
        completed_at: new Date().toISOString() };
      // Keep the best attempt per item locally.
      var prev = local.progress.filter(function (p) {
        return p.student_id === student.id && p.topic_id === topicId && p.item_id === itemId;
      })[0];
      if (!prev || score >= prev.score) {
        local.progress = local.progress.filter(function (p) { return p !== prev; });
        local.progress.push(row); persist();
      }
      emit("progress", row);
      if (sb && (!prev || score >= prev.score)) {
        await sb.from("progress").upsert(
          { student_id: student.id, student_name: student.name, topic_id: topicId, item_id: itemId,
            score: score, max_score: maxScore, stars: stars, completed_at: row.completed_at },
          { onConflict: "student_id,topic_id,item_id" });
        refreshRemote();
      }
      return row;
    },

    // ----- notifications -----
    async notify(audience, title, body) {
      var row = { id: uid("ntf"), audience: audience, title: title, body: body,
        created_at: new Date().toISOString(), read_by: [] };
      local.notifications.unshift(row); local.notifications = local.notifications.slice(0, 200); persist();
      emit("notification", row);
      if (sb) {
        await sb.from("notifications").insert({ audience: audience, title: title, body: body });
        refreshRemote();
      }
      return row;
    },
    // ----- Web Push subscription (closed-app phone alerts) -----
    async savePushSubscription(sub, audience) {
      if (!sb || !sub) return { error: { message: "sync not connected" } };
      var json = typeof sub.toJSON === "function" ? sub.toJSON() : sub;
      var me = Store.currentStudent();
      var row = {
        endpoint: json.endpoint,
        p256dh: json.keys && json.keys.p256dh,
        auth: json.keys && json.keys.auth,
        audience: audience || (Store.teacherUnlocked() ? "teacher" : "students"),
        student_id: me ? me.id : null,
        student_name: me ? me.name : null,
        user_agent: (navigator && navigator.userAgent || "").slice(0, 300),
        updated_at: new Date().toISOString()
      };
      if (!row.endpoint || !row.p256dh || !row.auth) return { error: { message: "incomplete subscription" } };
      var r = await sb.from("push_subscriptions").upsert(row, { onConflict: "endpoint" });
      return r;
    },
    markNotificationsRead: function (who) {
      local.notifications.forEach(function (n) {
        n.read_by = n.read_by || [];
        if (n.read_by.indexOf(who) === -1) n.read_by.push(who);
      });
      persist(); emit("refresh", {});
      // Supabase mode: read-state is kept per device in localStorage (simple,
      // avoids anon UPDATE policies). See README "Notifications" section.
      write("notifReadAt", new Date().toISOString());
    },
    unreadCount: function (who) {
      var readAt = read("notifReadAt", null);
      return Store.notifications().filter(function (n) {
        var mine = who === "teacher" ? n.audience === "teacher" : (n.audience === "students" || n.audience === "all");
        if (!mine) return false;
        if (sb && readAt) return n.created_at > readAt;
        return !(n.read_by || []).includes(who);
      }).length;
    },

    // ----- teacher: topics -----
    async setTopicPublished(topic, published, date) {
      local.topicState[topic.id] = { published: published, date: date || topic.date || today() };
      persist(); emit("refresh", {});
      if (sb) {
        await sb.from("topics").upsert({
          id: topic.id, title: topic.title, subtitle: topic.subtitle || "", portion: topic.portion || "",
          lesson_date: date || topic.date || null, published: published, content: topic
        }, { onConflict: "id" });
        refreshRemote();
      }
      if (published) {
        await Store.notify("students", "New material is ready!",
          topic.title + " is now open. Tap Topics to start.");
      }
    },
    async addTopic(topic) {
      local.customTopics.push(topic); persist(); emit("refresh", {});
      if (sb) {
        await sb.from("topics").insert({
          id: topic.id, title: topic.title, subtitle: topic.subtitle || "", portion: topic.portion || "",
          lesson_date: topic.date || null, published: !!topic.published, content: topic
        });
        refreshRemote();
      }
      if (topic.published) {
        await Store.notify("students", "New material is ready!", topic.title + " is now open. Tap Topics to start.");
      }
      return topic;
    },
    async addStudentByTeacher(name) { return Store.ensureStudent(name); },

    // ----- teacher auth -----
    teacherUnlocked: function () { return sessionStorage.getItem("be:teacher") === "1"; },
    unlockTeacherDemo: function (pin) {
      if (String(pin) === String(cfg.TEACHER_PIN || "2468")) {
        sessionStorage.setItem("be:teacher", "1"); return true;
      }
      return false;
    },
    async teacherSignIn(email, password) {
      if (!sb) return { error: { message: "Supabase is not connected yet." } };
      var r = await sb.auth.signInWithPassword({ email: email, password: password });
      if (!r.error) { sessionStorage.setItem("be:teacher", "1"); await refreshRemote(); }
      return r;
    },
    async teacherSession() {
      if (!sb) return null;
      var r = await sb.auth.getSession();
      return r.data ? r.data.session : null;
    },
    lockTeacher: function () {
      sessionStorage.removeItem("be:teacher");
      if (sb) sb.auth.signOut();
    }
  };

  window.BEStore = Store;
})();
