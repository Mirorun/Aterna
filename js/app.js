import { characters, catalog, categories } from "./characters.js";
import {
  $,
  $$,
  escapeHTML as e,
  storage,
  toast,
  openDialog,
  initDialogs,
  setPortrait,
  bindPortraits,
} from "./utils.js";
import { ArchiveAudio } from "./audio.js";
import { ArchiveEffects } from "./animations.js";
import { Particles } from "./particles.js";
import { Simulators } from "./simulators.js";
import { Dialogues } from "./dialogues.js";
import { initRelationships } from "./relationships.js";
import { initDocuments } from "./documents.js";
const ids = Object.keys(characters),
  audio = new ArchiveAudio(),
  effects = new ArchiveEffects(audio),
  particles = new Particles($("#particles"), effects),
  simulators = new Simulators({ audio, particles }),
  dialogues = new Dialogues();
let currentId = ids[0],
  tabIndex = 0,
  unlocked = false,
  currentView = "faculty",
  type = "all",
  affiliation = "all",
  query = "",
  customPortrait = storage.get("aeterna_custom_portrait", "off") === "on";
const symbols = { ward: "⬡", feather: "❧", sun: "☼" };
let explored = {};
try {
  explored = JSON.parse(storage.get("aeterna_exploration", "{}")) || {};
} catch {}
const readTabs = {};
// 설정이 제공되지 않은 추가 인물과 사건은 비어 있는 확장 슬롯으로 남깁니다.
export const hiddenRecords = [
  { id: "margin-rune", kind: "interface", lore: null },
  { id: "future-dark-record", kind: "placeholder", lore: null, enabled: false },
];
initDialogs();
function meta(id) {
  return {
    symbol: "ward",
    color: "#7bbbc8",
    secondary: "#729c99",
    motif: "hexagon",
    image: id + ".png",
    type: "other",
    affiliation: "미등록",
    ...catalog[id],
    id,
  };
}
$("#typeFilter").innerHTML = categories
  .map(
    (c) =>
      `<option value="${e(c.id)}">${e(c.label)}${c.id !== "all" && !ids.some((id) => meta(id).type === c.id) ? " · 미등록" : ""}</option>`,
  )
  .join("");
$("#affiliationFilter").innerHTML =
  '<option value="all">전체 소속</option>' +
  [...new Set(ids.map((id) => meta(id).affiliation))]
    .map((a) => `<option value="${e(a)}">${e(a)}</option>`)
    .join("");
function filteredIds() {
  const q = query
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase();
  return ids.filter((id) => {
    const c = characters[id],
      m = meta(id);
    return (
      (type === "all" || type === m.type) &&
      (affiliation === "all" || affiliation === m.affiliation) &&
      (!q ||
        (c.koreanName + " " + c.englishName)
          .normalize("NFD")
          .replace(/\p{Diacritic}/gu, "")
          .toLocaleLowerCase()
          .includes(q))
    );
  });
}
function renderCards() {
  const list = filteredIds();
  $("#characterCards").innerHTML = list
    .map((id) => {
      const c = characters[id],
        m = meta(id);
      return `<button class="character-card" data-character-id="${e(id)}" style="--card-accent:${m.color}" aria-pressed="${id === currentId}" aria-label="${e(c.koreanName)} · ${e(m.subject || m.affiliation)} 기록 선택"><img class="card-thumb" data-portrait="${e(id)}" alt="" width="68" height="78"><span class="card-information"><span class="eyebrow">${e(c.englishName)}</span><strong>${e(c.koreanName)}</strong><small>${e(m.subject || m.affiliation)}</small></span><span class="card-symbol" aria-hidden="true">${symbols[m.symbol] || "✧"}</span><span class="selected-mark" aria-hidden="true" ${id === currentId ? "" : "hidden"}>✧</span></button>`;
    })
    .join("");
  bindPortraits($("#characterCards"), characters, catalog);
  $("#recordCount").textContent = list.length + " RECORDS";
  $("#emptyCatalog").hidden = list.length > 0;
  $("#profile").hidden = list.length === 0;
  if (list.length && !list.includes(currentId)) selectCharacter(list[0], false);
}
function updateCardSelection() {
  $$("[data-character-id]").forEach((b) => {
    const active = b.dataset.characterId === currentId;
    b.setAttribute("aria-pressed", active);
    $(".selected-mark", b).hidden = !active;
  });
}
function updatePortrait() {
  const c = characters[currentId];
  setPortrait($("#portrait"), meta(currentId), c.koreanName, {
    personal: customPortrait,
  });
  $("#customPortraitEnabled").checked = customPortrait;
  $(".portrait-tools>span").textContent =
    customPortrait && storage.get("aeterna_fixed_portrait_v2_" + currentId)
      ? "개인 초상화 적용 중"
      : "공식 초상화";
}
function selectCharacter(id, animate = true) {
  if (!characters[id]) return;
  currentId = id;
  tabIndex = 0;
  const c = characters[id],
    m = meta(id),
    root = document.documentElement;
  root.dataset.character = id;
  root.style.setProperty("--accent", m.color);
  root.style.setProperty("--accent-soft", m.color + "26");
  root.style.setProperty("--secondary", m.secondary);
  $("#englishName").textContent = c.englishName;
  $("#koreanName").textContent = c.koreanName;
  $("#subtitle").textContent = c.subtitle;
  $("#quote").textContent = c.quote;
  $("#portraitSubject").textContent = m.subject || m.affiliation;
  $("#portraitMark").textContent = symbols[m.symbol] || "✧";
  $("#specs").innerHTML = c.specs
    .map((s) => `<div><dt>${e(s.label)}</dt><dd>${e(s.value)}</dd></div>`)
    .join("");
  updatePortrait();
  updateCardSelection();
  simulators.renderRelic(m.relic);
  renderTabs();
  renderDetail();
  particles.setTheme(m);
  if (animate) {
    effects.transition(m.motif);
    audio.play("select");
  }
  updateHash();
}
function renderTabs() {
  const c = characters[currentId];
  $("#detailTabs").innerHTML = c.subTabs
    .map(
      (t, i) =>
        `<button role="tab" id="detailTab-${i}" aria-controls="detailContent" aria-selected="${tabIndex === i}" tabindex="${tabIndex === i ? 0 : -1}" data-tab="${i}">${e(t)}</button>`,
    )
    .join("");
  $("#detailContent").setAttribute("aria-labelledby", "detailTab-" + tabIndex);
}
function lockedRecord() {
  return `<section class="locked-record"><span class="wax-seal" aria-hidden="true">A</span><h3>심층 기밀 기록 · 봉인됨</h3><div class="redacted" aria-hidden="true"><i></i><i></i><i></i></div><p>교원의 사적인 속마음과 이면 기록은 기밀 등급으로 봉인되어 있습니다.</p><button data-unlock class="outline-button">심층 기밀 봉인 해제하기</button><p class="source-note">세계관 몰입을 위한 연출용 봉인입니다.</p></section>`;
}
function renderDetail() {
  const c = characters[currentId],
    m = meta(currentId),
    container = $("#detailContent");
  let content = "";
  if (tabIndex === 0) {
    content = `<section class="record-section"><h3>교원 기록 요약</h3><p>${e(c.overview.summary)}</p></section><section class="record-section"><h3>경력과 업적</h3><ul class="career-list">${c.careers.map((t) => `<li>${e(t)}</li>`).join("")}</ul></section><section class="record-section"><h3>마법 역량 및 수업 지표</h3>${c.overview.stats.map((s) => `<div class="stat-row"><div class="stat-header"><span>${e(s.name)}</span><span>${s.value} / 100</span></div><div class="stat-track" role="meter" aria-label="${e(s.name)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${s.value}"><span style="width:${s.value}%"></span></div><div class="stat-note">${e(s.note)}</div></div>`).join("")}</section><section class="record-section"><h3>수업 관련 기록</h3>${c.overview.classEval.map((v) => `<div class="class-entry"><h4>${e(v.title)}</h4><p>${e(v.detail)}</p></div>`).join("")}</section>${unlocked ? `<section class="secret-record record-section reveal"><h3>심층 학적 코멘트</h3><p>${e(c.overview.secretNote)}</p></section>` : lockedRecord()}`;
  } else if (tabIndex === 1) {
    content = simulators.render(m.simulator);
  } else if (tabIndex === 2) {
    content = `<section class="record-section"><h3>대외적 성격 및 화법 특징</h3><ul class="trait-list">${c.personality.publicTraits.map((t) => `<li>${e(t)}</li>`).join("")}</ul></section>${unlocked ? `<section class="secret-record record-section reveal"><h3>심층 기밀 · 숨겨진 본심과 이면</h3><ul class="trait-list">${c.personality.confidentialTraits.map((t, i) => `<li style="--i:${i}">${e(t)}</li>`).join("")}</ul></section>` : lockedRecord()}${m.features?.includes("assistant") ? simulators.assistant() : ""}`;
  } else if (tabIndex === 3) {
    content = dialogues.render(c);
  }
  container.innerHTML = content;
  container.classList.remove("reveal");
  void container.offsetWidth;
  container.classList.add("reveal");
  bindPortraits(container, characters, catalog);
  simulators.updateSolar();
  readTabs[currentId] ??= new Set();
  readTabs[currentId].add(tabIndex);
  if (readTabs[currentId].size >= c.subTabs.length)
    discover(
      "read-" + currentId,
      c.koreanName + "의 모든 상세 기록을 대조했습니다.",
    );
  updateDiscoveries();
}
function setTab(index, { focus = false } = {}) {
  const max = characters[currentId].subTabs.length;
  if (index < 0 || index >= max) return;
  tabIndex = index;
  $$("[data-tab]").forEach((b) => {
    const active = Number(b.dataset.tab) === index;
    b.setAttribute("aria-selected", active);
    b.tabIndex = active ? 0 : -1;
  });
  $("#detailContent").setAttribute("aria-labelledby", "detailTab-" + index);
  renderDetail();
  audio.play("page");
  if (focus) {
    const tab = $(`[data-tab="${index}"]`);
    tab.focus({ preventScroll: true });
    tab.scrollIntoView({
      block: "nearest",
      inline: "nearest",
      behavior: effects.enabled ? "smooth" : "instant",
    });
  }
}
function toggleClearance() {
  unlocked = !unlocked;
  document.body.classList.toggle("confidential", unlocked);
  $("#clearanceLabel").textContent = unlocked
    ? "심층 기밀 해제됨"
    : "공식 교원 기록";
  $("#clearanceButton small").textContent = unlocked
    ? "다시 봉인"
    : "봉인 해제";
  $("#recordStamp").textContent = unlocked ? "심층 기밀 기록" : "교원 기록";
  $("#clearanceButton").setAttribute("aria-pressed", unlocked);
  $("#clearanceButton").classList.remove("seal-breaking");
  void $("#clearanceButton").offsetWidth;
  $("#clearanceButton").classList.add("seal-breaking");
  renderDetail();
  audio.play("seal");
  particles.burst(20);
  toast(
    unlocked
      ? "교원 심층 기밀 및 이면 기록이 해제되었습니다."
      : "공식 교원 열람 등급으로 복귀했습니다.",
  );
}
function switchView(view) {
  if (!["faculty", "relationships", "documents"].includes(view)) return;
  currentView = view;
  for (const v of ["faculty", "relationships", "documents"])
    $("#" + v + "View").hidden = v !== view;
  $$("[data-view]").forEach((b) => {
    if (b.dataset.view === view) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  });
  updateHash();
  audio.play("page");
}
function updateHash() {
  const hash = currentView === "faculty" ? "faculty/" + currentId : currentView;
  history.replaceState(null, "", "#" + hash);
}
function discover(key, message) {
  if (explored[key]) return;
  explored[key] = true;
  storage.set("aeterna_exploration", JSON.stringify(explored));
  toast("숨겨진 열람 표식 발견 · " + message);
  audio.play("seal");
  particles.burst();
}
function updateDiscoveries() {
  $("#discoveryCount").textContent =
    "발견한 표식 " +
    Object.keys(explored).filter((k) => k === "rune" || k.startsWith("read-"))
      .length +
    " / " +
    (ids.length + 1);
}
function showHiddenRecord() {
  discover("rune", "여백의 룬이 응답했습니다.");
  updateDiscoveries();
  let dialog = $("#hiddenRecordsDialog");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "hiddenRecordsDialog";
    dialog.setAttribute("aria-label", "숨겨진 기록의 여백");
    dialog.className = "ornate-dialog";
    dialog.innerHTML =
      '<button class="dialog-close" aria-label="숨겨진 기록 닫기">×</button><p class="eyebrow">MARGINALIA · DISCOVERED</p><h2>기록의 여백</h2><p>여백의 룬과 각 인물의 네 상세 탭에서 열람 표식을 발견할 수 있습니다.</p><div id="discoveredRecords"></div><p class="source-note">추가 사건 및 금기 마법 기록: 미등록. 설정 자료가 제공되면 이 자리에 연결됩니다.</p>';
    document.body.append(dialog);
    dialog.querySelector("button").onclick = () => dialog.close();
    dialog.addEventListener("close", () =>
      document.body.classList.remove("dialog-open"),
    );
  }
  $("#discoveredRecords").innerHTML =
    ids
      .filter((id) => explored["read-" + id])
      .map(
        (id) =>
          `<div class="dialogue-entry"><small>${e(characters[id].koreanName)} · 기록 대조 완료</small><p>${e(characters[id].quote)}</p></div>`,
      )
      .join("") ||
    '<p class="muted">아직 대조가 완료된 교원 기록이 없습니다.</p>';
  openDialog(dialog);
}

$("#characterCards").addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-character-id]");
  if (b) selectCharacter(b.dataset.characterId);
});
$("#typeFilter").addEventListener("change", (ev) => {
  type = ev.target.value;
  renderCards();
});
$("#affiliationFilter").addEventListener("change", (ev) => {
  affiliation = ev.target.value;
  renderCards();
});
$("#characterSearch").addEventListener("input", (ev) => {
  query = ev.target.value.trim();
  renderCards();
});
$("#resetFilters").addEventListener("click", () => {
  type = affiliation = "all";
  query = "";
  $("#typeFilter").value = "all";
  $("#affiliationFilter").value = "all";
  $("#characterSearch").value = "";
  renderCards();
});
$("#detailTabs").addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-tab]");
  if (b) setTab(Number(b.dataset.tab));
});
$("#detailTabs").addEventListener("keydown", (ev) => {
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(ev.key)) return;
  ev.preventDefault();
  const n = characters[currentId].subTabs.length;
  setTab(
    ev.key === "Home"
      ? 0
      : ev.key === "End"
        ? n - 1
        : (tabIndex + (ev.key === "ArrowRight" ? 1 : -1) + n) % n,
    { focus: true },
  );
});
document.addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-action]");
  if (b) {
    const action = b.dataset.action,
      index = Number(b.dataset.index),
      wasRelic = $("#relicWidget").contains(b);
    if (simulators.handleAction(action, index)) {
      if (wasRelic) {
        simulators.renderRelic(meta(currentId).relic);
        $("#relicWidget").classList.remove("pulse");
        void $("#relicWidget").offsetWidth;
        $("#relicWidget").classList.add("pulse");
        $('[data-action="' + action + '"]', $("#relicWidget"))?.focus({
          preventScroll: true,
        });
        if (action === "ward")
          $("#portraitZoom").style.boxShadow =
            "0 0 40px " +
            ["#38bdf840", "#fbbf2440", "#f43f5e40"][simulators.state.guardian];
      } else {
        renderDetail();
        $('#detailContent [data-action="' + action + '"]')?.focus({
          preventScroll: true,
        });
      }
    }
  }
  if (ev.target.closest("[data-unlock]")) toggleClearance();
  const choice = ev.target.closest("[data-dialogue]");
  if (choice) {
    dialogues.choose(
      characters[currentId],
      Number(choice.dataset.dialogue),
      $("#detailContent"),
    );
    audio.play("page");
  }
  const view = ev.target.closest("[data-view]");
  if (view) switchView(view.dataset.view);
});
let lastSolarSound = 0;
document.addEventListener("input", (ev) => {
  if (ev.target.matches("[data-solar]")) {
    simulators.updateSolar(ev.target.value);
    if (performance.now() - lastSolarSound > 180) {
      audio.play("cast");
      lastSolarSound = performance.now();
    }
  }
});
$("#clearanceButton").addEventListener("click", toggleClearance);
$("#hiddenRune").addEventListener("click", showHiddenRecord);
$(".brand").addEventListener("click", (ev) => {
  ev.preventDefault();
  switchView("faculty");
});
for (const id of ["settingsButton", "footerSettings"])
  $("#" + id).addEventListener("click", () => openDialog($("#settingsDialog")));
async function updateAudio() {
  const ok = await audio.enable({
    effects: $("#soundEnabled").checked,
    music: $("#musicEnabled").checked,
  });
  if (!ok) {
    $("#soundEnabled").checked = $("#musicEnabled").checked = false;
    toast("이 환경에서 오디오를 활성화하지 못했습니다.");
  }
  $("#audioIcon").textContent = audio.effects || audio.music ? "♫" : "♩";
  $("#settingsButton").setAttribute(
    "aria-label",
    "열람 환경 설정 · 소리 " + (audio.effects || audio.music ? "켜짐" : "꺼짐"),
  );
  $("#settingsButton").classList.toggle(
    "audio-on",
    audio.effects || audio.music,
  );
  audio.play("select");
}
$("#soundEnabled").addEventListener("change", updateAudio);
$("#musicEnabled").addEventListener("change", updateAudio);
$("#volume").addEventListener("input", (ev) => {
  audio.setVolume(Number(ev.target.value) / 100);
  $("#volumeValue").textContent = ev.target.value + "%";
});
$("#motionEnabled").addEventListener("change", (ev) =>
  effects.setMotion(ev.target.checked),
);
$("#portraitZoom").addEventListener("click", () => {
  $("#zoomImage").src = $("#portrait").currentSrc;
  $("#zoomImage").alt = characters[currentId].koreanName + " 전체 초상화";
  $("#zoomCaption").textContent =
    characters[currentId].koreanName + " · 원본 이미지 전체 보기";
  openDialog($("#portraitDialog"));
});
$("#portraitSettings").addEventListener("click", () => {
  $("#portraitStatus").textContent = storage.get(
    "aeterna_fixed_portrait_v2_" + currentId,
  )
    ? "현재 캐릭터의 저장된 초상화가 있습니다."
    : "현재 캐릭터의 개인 초상화가 없습니다.";
  openDialog($("#customPortraitDialog"));
});
$("#customPortraitEnabled").addEventListener("change", (ev) => {
  customPortrait = ev.target.checked;
  storage.set("aeterna_custom_portrait", customPortrait ? "on" : "off");
  updatePortrait();
});
$("#portraitFile").addEventListener("change", async (ev) => {
  const file = ev.target.files[0],
    id = currentId;
  ev.target.value = "";
  if (!file) return;
  if (
    !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
    file.size > 4 * 1024 * 1024
  ) {
    $("#portraitStatus").textContent =
      "PNG, JPEG, WebP 형식의 4MB 이하 파일을 선택해 주세요.";
    return;
  }
  try {
    const result = await new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = reject;
      r.readAsDataURL(file);
    });
    const img = new Image();
    img.src = result;
    await img.decode();
    if (!storage.set("aeterna_fixed_portrait_v2_" + id, result))
      throw new Error("quota");
    customPortrait = true;
    storage.set("aeterna_custom_portrait", "on");
    updatePortrait();
    $("#portraitStatus").textContent =
      "선택한 이미지가 이 브라우저에 저장되었습니다. 원본은 변경되지 않았습니다.";
  } catch {
    $("#portraitStatus").textContent =
      "이미지를 읽거나 저장하지 못했습니다. 더 작은 파일을 선택해 주세요.";
  }
});
$("#resetPortrait").addEventListener("click", () => {
  storage.remove("aeterna_fixed_portrait_v2_" + currentId);
  updatePortrait();
  $("#portraitStatus").textContent =
    "개인 초상화를 삭제하고 공식 원본으로 복구했습니다.";
});
initRelationships($("#relationships"), characters, catalog, (id) => {
  type = affiliation = "all";
  query = "";
  $("#typeFilter").value = $("#affiliationFilter").value = "all";
  $("#characterSearch").value = "";
  renderCards();
  selectCharacter(id);
  switchView("faculty");
  $("#profile").scrollIntoView({
    behavior: effects.enabled ? "smooth" : "instant",
  });
});
initDocuments($("#documents"));
const initialHash = location.hash.slice(1),
  [initialView, initialId] = initialHash.split("/");
renderCards();
selectCharacter(characters[initialId] ? initialId : ids[0], false);
switchView(
  ["relationships", "documents"].includes(initialView)
    ? initialView
    : "faculty",
);
updateDiscoveries();
effects.initBook();
window.addEventListener("hashchange", () => {
  const [v, id] = location.hash.slice(1).split("/");
  if (v === "faculty" && characters[id] && id !== currentId)
    selectCharacter(id);
  if (["faculty", "relationships", "documents"].includes(v)) switchView(v);
});
// 개발용 검증에서 읽을 수 있는 제한된 상태. 개인정보나 외부 API를 사용하지 않습니다.
window.Aeterna = {
  getState: () => ({
    character: currentId,
    tab: tabIndex,
    view: currentView,
    unlocked,
    motion: effects.enabled,
    audio: {
      effects: audio.effects,
      music: audio.music,
      context: audio.context?.state || "uninitialized",
    },
    simulation: { ...simulators.state },
  }),
};
