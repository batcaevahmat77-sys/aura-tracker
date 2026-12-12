const tg = window.Telegram ? window.Telegram.WebApp : null;
if (tg) {
  tg.ready();
  tg.expand();
}

const jsDay = new Date().getDay();
const todayIdx = jsDay === 0 ? 6 : jsDay - 1;

const STAGES = [
  { minLvl: 1, icon: "👤", title: "Спящая тень", theme: "theme-1" },
  { minLvl: 3, icon: "🕯️", title: "Ищущий свет", theme: "theme-2" },
  { minLvl: 5, icon: "🧘", title: "Адепт потока", theme: "theme-3" },
  { minLvl: 8, icon: "🔮", title: "Просветленный", theme: "theme-4" },
  { minLvl: 11, icon: "👑", title: "Высший Гуру", theme: "theme-5" }
];

const EMOJI_MAP = [
  { keys: ["книг", "чит", "литератур", "стать"], icon: "📚" },
  { keys: ["тренир", "зал", "спорт", "бег", "отжим", "подтяг", "пресс", "зарядк", "фитнес"], icon: "💪" },
  { keys: ["медит", "тишин", "дыхан", "йог", "осознан"], icon: "🧘" },
  { keys: ["вод", "пить", "стакан"], icon: "💧" },
  { keys: ["код", "програм", "работ", "проект", "бизнес", "задач"], icon: "💻" },
  { keys: ["англ", "язык", "уч", "курс", "урок", "слов"], icon: "🧠" },
  { keys: ["сон", "спать", "подъем", "встать", "режим"], icon: "🌙" },
  { keys: ["уборк", "поряд", "чист", "комнат"], icon: "🧹" },
  { keys: ["еда", "питан", "сахар", "фастфуд", "диет", "овощ"], icon: "🥗" },
  { keys: ["деньг", "финанс", "бюджет", "трат", "коп"], icon: "💰" },
  { keys: ["прогул", "шаг", "улиц", "воздух"], icon: "🚶" }
];

function autoEmoji(text) {
  const low = text.toLowerCase();
  for (let i = 0; i < EMOJI_MAP.length; i++) {
    const entry = EMOJI_MAP[i];
    for (let j = 0; j < entry.keys.length; j++) {
      if (low.indexOf(entry.keys[j]) !== -1) {
        return entry.icon + " " + text;
      }
    }
  }
  return "⚡ " + text;
}

function getDateKey(dateObj) {
  const d = dateObj || new Date();
  return d.toISOString().slice(0, 10);
}

let state = {
  xp: 0,
  streak: 0,
  start_hour: 8,
  end_hour: 23,
  last_checked_date: getDateKey(),
  notes: "",
  logs: [],
  habits: [
    { id: 1, name: "🧘 Зарядка / Медитация", mins: 10, xp: 5, days: [false, false, false, false, false, false, false] },
    { id: 2, name: "📚 Чтение книги", mins: 30, xp: 15, days: [false, false, false, false, false, false, false] },
    { id: 3, name: "💪 Тренировка / Учеба", mins: 60, xp: 30, days: [false, false, false, false, false, false, false] }
  ]
};

function initSelects() {
  const s1 = document.getElementById("startHourSelect");
  const s2 = document.getElementById("endHourSelect");
  for (let h = 0; h < 24; h++) {
    const label = String(h).padStart(2, "0") + ":00";
    const opt1 = document.createElement("option");
    opt1.value = h;
    opt1.textContent = label;
    s1.appendChild(opt1);

    const opt2 = document.createElement("option");
    opt2.value = h;
    opt2.textContent = label;
    s2.appendChild(opt2);
  }
}
initSelects();
function showMsg(text) {
  if (tg && tg.showAlert) {
    tg.showAlert(text);
  } else {
    alert(text);
  }
}

function evaluateDay(dayIndex, labelStr) {
  const missed = state.habits.filter(function (h) {
    return !h.days[dayIndex];
  });
  if (missed.length > 0) {
    const penalty = missed.reduce(function (sum, h) {
      return sum + h.xp;
    }, 0);
    state.xp = Math.max(0, state.xp - penalty);
    state.streak = 0;
    state.logs.unshift({
      type: "neg",
      text: "🌑 " + labelStr + ": пропущено " + missed.length + " задач. Серия сброшена. Штраф -" + penalty + " XP"
    });
    showMsg(labelStr + ": пропущено " + missed.length + " задач. Списано -" + penalty + " XP, серия сброшена!");
  } else if (state.habits.length > 0) {
    state.streak = (state.streak || 0) + 1;
    state.xp += 50;
    state.logs.unshift({
      type: "pos",
      text: "🔥 " + labelStr + ": 100% дня! Серия: " + state.streak + " дн. Бонус +50 XP!"
    });
    showMsg("Идеальный день (" + labelStr + ")! Серия: " + state.streak + " дн. Начислено +50 XP!");
  }
}

function checkDailyPenalty() {
  const now = new Date();
  const todayStr = getDateKey(now);
  const currentHour = now.getHours();

  const shouldCheckYesterday =
    state.last_checked_date &&
    state.last_checked_date < todayStr &&
    !state.last_checked_date.endsWith("_done");
  const shouldCheckToday =
    state.last_checked_date === todayStr && currentHour >= state.end_hour;

  if (shouldCheckYesterday) {
    const yest = new Date(now);
    yest.setDate(now.getDate() - 1);
    const yestIdx = yest.getDay() === 0 ? 6 : yest.getDay() - 1;
    evaluateDay(yestIdx, "Вчера (" + state.last_checked_date + ")");
    state.last_checked_date = todayStr;
    saveState();
  } else if (shouldCheckToday) {
    evaluateDay(todayIdx, "Итог дня (" + todayStr + ")");
    state.last_checked_date = todayStr + "_done";
    saveState();
  }
}

function loadState() {
  if (tg && tg.CloudStorage) {
    tg.CloudStorage.getItem("aura_rpg_v4", function (err, val) {
      if (!err && val) {
        state = Object.assign({}, state, JSON.parse(val));
      }
      applyLoaded();
    });
  } else {
    const saved = localStorage.getItem("aura_rpg_v4");
    if (saved) {
      state = Object.assign({}, state, JSON.parse(saved));
    }
    applyLoaded();
  }
}

function applyLoaded() {
  document.getElementById("startHourSelect").value = state.start_hour;
  document.getElementById("endHourSelect").value = state.end_hour;
  document.getElementById("notesInput").value = state.notes || "";
  checkDailyPenalty();
  render();
}

function saveState() {
  state.start_hour = parseInt(document.getElementById("startHourSelect").value, 10);
  state.end_hour = parseInt(document.getElementById("endHourSelect").value, 10);
  state.notes = document.getElementById("notesInput").value;
  const raw = JSON.stringify(state);
  if (tg && tg.CloudStorage) {
    tg.CloudStorage.setItem("aura_rpg_v4", raw);
  }
  localStorage.setItem("aura_rpg_v4", raw);
}

function toggleCube(id, dayIdx) {
  const h = state.habits.find(function (x) {
    return x.id === id;
  });
  if (!h) return;
  h.days[dayIdx] = !h.days[dayIdx];
  state.xp = Math.max(0, state.xp + (h.days[dayIdx] ? h.xp : -h.xp));
  if (tg && tg.HapticFeedback) {
    tg.HapticFeedback.impactOccurred("light");
  }
  render();
  saveState();
}

function addHabit() {
  const inp = document.getElementById("habitInput");
  const minsInp = document.getElementById("habitMins");
  const rawName = inp.value.trim();
  const mins = Math.max(5, parseInt(minsInp.value, 10) || 10);
  if (!rawName) return;

  const xp = Math.max(5, Math.round(mins / 10) * 5);
  const finalName = autoEmoji(rawName);

  state.habits.push({
    id: Date.now(),
    name: finalName,
    mins: mins,
    xp: xp,
    days: [false, false, false, false, false, false, false]
  });
  inp.value = "";
  minsInp.value = "";
  render();
  saveState();
}

function delHabit(id) {
  state.habits = state.habits.filter(function (x) {
    return x.id !== id;
  });
  render();
  saveState();
}

function resetWeek() {
  state.habits.forEach(function (h) {
    h.days = [false, false, false, false, false, false, false];
  });
  render();
  saveState();
  showMsg("Кубики новой недели очищены! Уровень и XP сохранены.");
}

function getStage(lvl) {
  const rev = STAGES.slice().reverse();
  return (
    rev.find(function (s) {
      return lvl >= s.minLvl;
    }) || STAGES[0]
  );
}

function render() {
  const lvl = Math.floor(state.xp / 1000) + 1;
  const remXp = state.xp % 1000;
  const stage = getStage(lvl);

  document.body.className = stage.theme;
  document.getElementById("avatarOrb").textContent = stage.icon;
  document.getElementById("stageTitle").textContent = stage.title;
  document.getElementById("lvlText").textContent = "Уровень " + lvl + " • " + state.xp + " XP";
  document.getElementById("streakText").textContent = "🔥 Серия: " + (state.streak || 0) + " дн.";

  document.getElementById("xpCounter").textContent = remXp + " / 1000 XP";
  document.getElementById("xpFill").style.width = remXp / 10 + "%";

  const total = state.habits.length;
  const done = state.habits.filter(function (h) {
    return h.days[todayIdx];
  }).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  document.getElementById("syncPercent").textContent = pct + "%";
  const offset = 226 - (226 * pct) / 100;
  document.getElementById("syncRing").style.strokeDashoffset = offset;

  const list = document.getElementById("habitsList");
  list.innerHTML = "";
  state.habits.forEach(function (h) {
    const row = document.createElement("div");
    row.className = "habit-row";

    const nameDiv = document.createElement("div");
    nameDiv.className = "habit-name";
    nameDiv.textContent = h.name;

    const xpSpan = document.createElement("span");
    xpSpan.className = "habit-xp";
    const timeLabel = h.mins ? h.mins + " мин • " : "";
    xpSpan.textContent = timeLabel + "+" + h.xp + " / -" + h.xp + " XP";
    nameDiv.appendChild(xpSpan);
    row.appendChild(nameDiv);

    for (let i = 0; i < 7; i++) {
      const cube = document.createElement("div");
      cube.className = "cube" + (h.days[i] ? " done" : "") + (i === todayIdx ? " today" : "");
      cube.onclick = function () {
        toggleCube(h.id, i);
      };
      row.appendChild(cube);
    }

    const delBtn = document.createElement("button");
    delBtn.className = "del-btn";
    delBtn.textContent = "×";
    delBtn.onclick = function () {
      delHabit(h.id);
    };
    row.appendChild(delBtn);

    list.appendChild(row);
  });

  if (state.logs && state.logs.length > 0) {
    const logsBox = document.getElementById("logsList");
    logsBox.innerHTML = "";
    state.logs.forEach(function (l) {
      const item = document.createElement("div");
      item.className = "log-item " + (l.type || "");
      item.textContent = l.text || l;
      logsBox.appendChild(item);
    });
  }
}

function switchTab(name, btn) {
  document.querySelectorAll(".tab").forEach(function (t) {
    t.classList.remove("active");
  });
  document.querySelectorAll(".nav-btn").forEach(function (b) {
    b.classList.remove("active");
  });
  document.getElementById("tab-" + name).classList.add("active");
  btn.classList.add("active");
}

loadState();
