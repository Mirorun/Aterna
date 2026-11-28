import { $, $$, storage, toast } from "./utils.js";
export class ArchiveEffects {
  constructor(audio) {
    this.audio = audio;
    this.system = matchMedia("(prefers-reduced-motion: reduce)");
    this.preference = storage.get("aeterna_motion", "on") === "on";
    this.enabled = this.preference && !this.system.matches;
    this.update();
    this.system.addEventListener("change", () => this.update());
    document.addEventListener("visibilitychange", () =>
      document.body.classList.toggle("tab-inactive", document.hidden),
    );
    let queued = false;
    window.addEventListener(
      "pointermove",
      (e) => {
        if (
          !this.enabled ||
          e.pointerType !== "mouse" ||
          innerWidth < 900 ||
          queued
        )
          return;
        queued = true;
        requestAnimationFrame(() => {
          document.documentElement.style.setProperty(
            "--px",
            (e.clientX / innerWidth - 0.5) * -12 + "px",
          );
          document.documentElement.style.setProperty(
            "--py",
            (e.clientY / innerHeight - 0.5) * -8 + "px",
          );
          queued = false;
        });
      },
      { passive: true },
    );
  }
  update() {
    this.enabled = this.preference && !this.system.matches;
    document.body.classList.toggle("motion-off", !this.enabled);
    $("#motionEnabled").checked = this.preference;
    $("#motionNotice").textContent = this.system.matches
      ? "시스템에서 동작 줄이기를 요청하여 시각 효과가 중지되었습니다."
      : "";
    document.dispatchEvent(
      new CustomEvent("archive-motion", { detail: this.enabled }),
    );
  }
  setMotion(value) {
    this.preference = value;
    storage.set("aeterna_motion", value ? "on" : "off");
    this.update();
  }
  transition(motif) {
    if (!this.enabled) return;
    const veil = $("#transitionVeil");
    veil.removeAttribute("data-effect");
    void veil.offsetWidth;
    veil.dataset.effect = motif === "hexagon" ? "ward" : motif;
    clearTimeout(this.veilTimer);
    this.veilTimer = setTimeout(() => veil.removeAttribute("data-effect"), 750);
  }
  initBook() {
    const overlay = $("#grimoire"),
      stage = $("#openBook"),
      archive = $("#archive");
    let token = 0;
    const hide = () => {
      overlay.classList.add("is-open");
      overlay.setAttribute("aria-hidden", "true");
      overlay.inert = true;
      archive.inert = false;
      $("#main").focus({ preventScroll: true });
    };
    const open = (skip = false) => {
      if (!skip && stage.classList.contains("unsealing")) return;
      const id = ++token;
      if ($("#skipNext").checked) storage.set("aeterna_skip_intro", "yes");
      if (skip || !this.enabled) {
        hide();
        return;
      }
      stage.classList.add("unsealing");
      this.audio.play("seal");
      setTimeout(() => {
        if (id !== token) return;
        stage.classList.add("opening");
        this.audio.play("open");
      }, 220);
      setTimeout(() => {
        if (id !== token) return;
        hide();
      }, 1450);
    };
    stage.addEventListener("click", () => open());
    $("#skipIntro").addEventListener("click", () => open(true));
    $("#skipNext").checked = storage.get("aeterna_skip_intro") === "yes";
    $("#skipNext").addEventListener("change", (e) =>
      storage.set("aeterna_skip_intro", e.target.checked ? "yes" : "no"),
    );
    $("#closeBook").addEventListener("click", () => {
      token++;
      this.audio.play("close");
      archive.inert = true;
      overlay.inert = false;
      overlay.classList.remove("is-open");
      overlay.removeAttribute("aria-hidden");
      stage.classList.remove("opening", "unsealing");
      stage.focus({ preventScroll: true });
    });
    overlay.addEventListener("keydown", (e) => {
      if (e.key !== "Tab") return;
      const items = $$("button,input", overlay).filter((el) => !el.disabled);
      const first = items[0],
        last = items.at(-1);
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });
    if (storage.get("aeterna_skip_intro") === "yes") hide();
    else stage.focus({ preventScroll: true });
  }
}
