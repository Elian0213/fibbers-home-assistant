/* eslint-disable max-classes-per-file -- one stub element per HA tag */
/* HA-provided globals the cards assume, stubbed for Storybook (no Home Assistant),
 * then the real shipped bundle is loaded so every fibbers-* element registers and
 * the global CSS injector runs — the stories demo exactly what users install. */

(function () {
  class HaIconStub extends HTMLElement {
    static get observedAttributes() {
      return ["icon"];
    }
    connectedCallback() {
      this._render();
    }
    attributeChangedCallback() {
      this._render();
    }
    _render() {
      // fib-icon renders Solar SVGs inline; ha-icon is only the mdi:/hass: fallback.
      this.textContent = "●";
      this.style.cssText =
        "display:inline-flex;align-items:center;justify-content:center;line-height:1";
      requestAnimationFrame(() => {
        this.style.fontSize = Math.round((this.clientWidth || 16) * 0.9) + "px";
      });
    }
  }
  if (!customElements.get("ha-icon"))
    customElements.define("ha-icon", HaIconStub);
})();

// A stand-in for HA's <ha-form>: lists each field with its label and selector
// kind, nesting expandable sections, so the Editors story shows what the GUI
// editor of every card offers. The real ha-form renders the actual widgets.
(function () {
  class HaFormStub extends HTMLElement {
    set schema(v) {
      this._schema = v;
      this._render();
    }
    set data(v) {
      this._data = v;
      this._render();
    }
    set computeLabel(fn) {
      this._label = fn;
    }
    set hass(v) {
      this._hass = v;
    }
    _rows(schema, depth) {
      return schema
        .map((row) => {
          if (row.type === "expandable")
            return `<div style="margin:6px 0 2px;font-weight:600">${row.title || ""}</div>` +
              this._rows(row.schema || [], depth + 1);
          const kind = Object.keys(row.selector || {})[0] || "?";
          const label = this._label ? this._label(row) : row.name;
          const value = this._data && this._data[row.name];
          const shown = value == null ? "" : ` = ${JSON.stringify(value).slice(0, 60)}`;
          return `<div style="padding:2px 0 2px ${depth * 12}px">${label}<span style="opacity:.6"> · ${kind}${row.required ? " · required" : ""}${shown}</span></div>`;
        })
        .join("");
    }
    _render() {
      if (!this._schema) return;
      this.style.cssText = "display:block;font:12px ui-sans-serif,system-ui";
      this.innerHTML = this._rows(this._schema, 0);
    }
  }
  if (!customElements.get("ha-form")) customElements.define("ha-form", HaFormStub);
})();

window.loadCardHelpers =
  window.loadCardHelpers ||
  (async () => ({
    createCardElement: (cfg) => {
      const tag = ((cfg && cfg.type) || "").replace(/^custom:/, "");
      if (tag.startsWith("fibbers-") && customElements.get(tag)) {
        const el = document.createElement(tag);
        try {
          el.setConfig(cfg);
        } catch (e) {
          el.textContent = "config error: " + e.message;
        }
        return el;
      }
      const el = document.createElement("div");
      el.style.cssText =
        "color:#8b999c;font:12px ui-monospace,Menlo,monospace;padding:8px";
      el.textContent = "[stub card: " + ((cfg && cfg.type) || "") + "]";
      return el;
    },
  }));

// the real plugin — registers fibbers-* + fib-icon and injects the global theme
import "../../dist/fibbers.js";
