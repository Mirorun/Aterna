import { $, escapeHTML as e, bindPortraits } from "./utils.js";
// 원문 careers에 세 인물 모두 에테르나 교수로 명시됨. 개인 친밀도 및 사건은 미등록.
export const relationships = [
  {
    id: "noe-luciano",
    from: "noe",
    to: "luciano",
    type: "colleague",
    label: "동료 교원",
    description:
      "에테르나에서 각각 방어 마법술과 비행·마법약을 가르치는 교원입니다.",
    source: "노에·루치아노 careers[0]",
    personal: null,
  },
  {
    id: "luciano-eris",
    from: "luciano",
    to: "eris",
    type: "colleague",
    label: "동료 교원",
    description:
      "에테르나에서 각각 비행·마법약과 빛 마법을 가르치는 교원입니다.",
    source: "루치아노·에리스 careers[0]",
    personal: null,
  },
  {
    id: "eris-noe",
    from: "eris",
    to: "noe",
    type: "colleague",
    label: "동료 교원",
    description:
      "에테르나에서 각각 빛 마법과 방어 마법술을 가르치는 교원입니다.",
    source: "에리스·노에 careers[0]",
    personal: null,
  },
];
export function initRelationships(root, characters, catalog, onOpen) {
  let filter = "all";
  const ids = Object.keys(characters);
  const points = Object.fromEntries(
    ids.map((id, i) => {
      const a = -Math.PI / 2 + (Math.PI * 2 * i) / ids.length;
      return [id, { x: 50 + Math.cos(a) * 32, y: 51 + Math.sin(a) * 30 }];
    }),
  );
  root.innerHTML = `<div class="relations-toolbar"><label>인물별 연결 <select id="relationFilter"><option value="all">전체 인물</option>${ids.map((id) => `<option value="${e(id)}">${e(characters[id].koreanName)}</option>`).join("")}</select></label><p class="source-note">노드와 관계 이름을 눌러 열람 · 개인 관계는 미등록</p></div><div class="relation-layout"><div class="constellation" aria-label="교원 관계 천체도"><svg class="relation-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${relationships
    .map((r) => {
      const a = points[r.from],
        b = points[r.to];
      return `<line data-edge="${r.id}" class="relation-line" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`;
    })
    .join(
      "",
    )}</svg>${ids.map((id) => `<button class="relation-node" data-node="${e(id)}" style="left:${points[id].x}%;top:${points[id].y}%" aria-pressed="false"><img data-portrait="${e(id)}" alt=""><strong>${e(characters[id].koreanName)}</strong></button>`).join("")}${relationships
    .map((r) => {
      const a = points[r.from],
        b = points[r.to];
      return `<button class="relation-edge-button" data-relation="${r.id}" style="left:${(a.x + b.x) / 2}%;top:${(a.y + b.y) / 2}%" aria-label="${e(characters[r.from].koreanName)} · ${e(characters[r.to].koreanName)} 관계">${e(r.label)}</button>`;
    })
    .join(
      "",
    )}</div><aside class="relation-detail panel" id="relationDetail" aria-live="polite"><p class="eyebrow">VERIFIED CONNECTIONS</p><h3>기록을 연결하는 별자리</h3><p>초상화로 인물의 기본 기록을, 연결선 위의 이름으로 관계 설명을 열람하세요.</p><p>현재 확인된 관계 유형은 같은 학교의 동료 교원입니다. 친밀도·연애·갈등·과거사는 미등록 상태입니다.</p></aside></div>`;
  bindPortraits(root, characters, catalog);
  root.addEventListener("click", (ev) => {
    const node = ev.target.closest("[data-node]"),
      edge = ev.target.closest("[data-relation]"),
      open = ev.target.closest("[data-open-character]");
    if (open) {
      onOpen(open.dataset.openCharacter);
      return;
    }
    if (node) {
      const id = node.dataset.node,
        c = characters[id];
      root
        .querySelectorAll("[data-node]")
        .forEach((b) => b.setAttribute("aria-pressed", b === node));
      $("#relationDetail", root).innerHTML =
        `<img data-portrait="${e(id)}" alt=""><p class="eyebrow">${e(c.englishName)}</p><h3>${e(c.koreanName)}</h3><p>${e(c.subtitle)}</p><p>${e(c.overview.summary)}</p><button class="gold-button" data-open-character="${e(id)}">상세 기록 열람</button>`;
      bindPortraits($("#relationDetail", root), characters, catalog);
    }
    if (edge) {
      const r = relationships.find((x) => x.id === edge.dataset.relation);
      $("#relationDetail", root).innerHTML =
        `<p class="eyebrow">VERIFIED · ${e(r.type)}</p><h3>${e(characters[r.from].koreanName)}<br>◇ ${e(characters[r.to].koreanName)}</h3><p>${e(r.description)}</p><p>개인적인 친밀도와 상세 사연: 미등록</p><p class="source-note">근거: 원본 교원 경력 기록 · ${e(r.source)}</p>`;
    }
  });
  $("#relationFilter", root).addEventListener("change", (ev) => {
    filter = ev.target.value;
    root
      .querySelectorAll("[data-node]")
      .forEach((n) =>
        n.classList.toggle(
          "dim",
          filter !== "all" && n.dataset.node !== filter,
        ),
      );
    for (const r of relationships) {
      const visible = filter === "all" || [r.from, r.to].includes(filter);
      root.querySelector(`[data-relation="${r.id}"]`).hidden = !visible;
      root.querySelector(`[data-edge="${r.id}"]`).style.opacity = visible
        ? ".5"
        : ".08";
    }
  });
}
