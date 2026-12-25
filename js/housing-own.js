/*
 * housing-own.js — "Your own house": the small calculator at the 3D landscape
 * of the experimental "Housing appreciation" page (Erik, Dec 2026). Type in
 * when you bought and sold, the prices and when you refinanced; the landscape
 * then draws your house as a line next to the typical one bought that year.
 *
 *   const own = Dash.housingOwn.create({ card, state, view, areas, onShow, onRemove, onToggle });
 *   own.pair()  -> { own, typical } (two families from the model) or null
 *
 * The prices stay in the page (view.mine, view.draft): never in the link,
 * never saved. Sums: js/housing-appreciation-model.js. Drawing: js/housing-surface.js.
 */
window.Dash = window.Dash || {};

(function () {
  const M = () => Dash.housingAppreciationModel;
  const D = () => Dash.HOUSING_APPRECIATION_DATA;
  const FIRST = 1970;
  const MIN_OWNED = 5; // the landscape starts here
  const MAX_LOANS = 6;

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const num = (n, d = 0) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const kr = (v) => {
    const a = Math.abs(v);
    return (v < 0 ? "−" : "") + (a >= 1e6 ? num(a / 1e6, 2) + "M" : num(Math.round(a / 1000)) + "k") + " kr";
  };
  const short = (v) => kr(v).replace(" kr", ""); // in the table, which says kroner under it
  const pct = (v, d = 1) => (v < 0 ? "−" : "") + num(Math.abs(v * 100), d) + "%";
  const rateIn = (y) => D().rate[y - D().first];

  // "2,500,000", "2.500.000 kr", "2500000,00" and "2.5 mio" all mean the same.
  function readKr(text) {
    const t = String(text).trim().toLowerCase();
    if (/\d\s*m/.test(t)) return Math.round(parseFloat(t.replace(",", ".")) * 1e6);
    const digits = t.replace(/[.,]\d{1,2}(\D*)$/, "$1").replace(/\D/g, "");
    return digits ? Number(digits) : null;
  }
  // "5,5 %" -> 5.5; empty -> null; anything else -> NaN
  function readPct(text) {
    const t = String(text).trim().replace("%", "").trim().replace(",", ".");
    return t === "" ? null : /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
  }

  const blank = (state) => ({ bought: state.pick, price: "", sold: D().last, sellPrice: "", still: false, down: "20", rate: "", loans: [] });

  // What was typed -> the numbers for the model, or { error, field }.
  function check(d) {
    const fail = (field, error) => ({ field, error });
    const price = readKr(d.price);
    const sellPrice = readKr(d.sellPrice);
    const sold = d.still ? D().last : d.sold;
    if (!(price >= 10000)) return fail("price", "Write the whole price you paid, for example 2,500,000.");
    if (sold <= d.bought) return fail("sold", "The year you sold must be after the year you bought.");
    if (!(sellPrice >= 10000)) return fail("sellPrice", d.still ? "Write what the house is worth now, for example 4,000,000." : "Write the whole price you sold for, for example 4,000,000.");
    const down = readPct(d.down);
    if (down == null || !(down >= 0 && down <= 100)) return fail("down", "Your own money must be between 0 and 100%.");
    const rate = readPct(d.rate);
    if (rate != null && !(rate >= 0 && rate <= 30)) return fail("rate", "The interest rate must be between 0 and 30%.");
    const refinances = [];
    for (let i = 0; i < d.loans.length; i++) {
      const l = d.loans[i];
      const r = readPct(l.rate);
      if (l.year <= d.bought || l.year >= sold) return fail("loan" + i, "You can only refinance after you bought and before you sold.");
      if (refinances.some((x) => x.year === l.year)) return fail("loan" + i, "You have two new loans in " + l.year + ".");
      if (r != null && !(r >= 0 && r <= 30)) return fail("loan" + i, "The interest rate must be between 0 and 30%.");
      refinances.push({ year: l.year, rate: r });
    }
    return { mine: { bought: d.bought, sold, still: d.still, price, sellPrice, loanShare: 1 - down / 100, rate, refinances } };
  }

  // Your house and the typical one in the area, over the same years.
  function pair(mine, state) {
    if (!mine) return null;
    const o = { area: state.area, buyAge: state.buyAge, basis: state.basis, until: mine.sold };
    return {
      own: M().cohort(mine.bought, { ...o, loanShare: mine.loanShare, own: { price: mine.price, sellPrice: mine.sellPrice, rate: mine.rate, refinances: mine.refinances } }),
      typical: M().cohort(mine.bought, { ...o, refinance: state.refinance }),
    };
  }

  const icon =
    '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="1.5" width="10" height="13" rx="1"/><path d="M5.5 4.5h5M5.5 7.5h1M9.5 7.5h1M5.5 10h1M9.5 10h1M5.5 12.5h1M9.5 12.5h1"/></svg>';
  const button = () =>
    '<div class="segmented"><button type="button" class="hs3-own-btn" aria-expanded="false" aria-controls="hs3-own" aria-label="Compare with your own house" title="Compare with your own house">' + icon + "</button></div>";
  const html = () => '<section class="hs3-own" id="hs3-own" aria-label="Your own house" hidden></section>';

  function create({ card, state, view, areas, onShow, onRemove, onToggle }) {
    const s = view;
    const box = card.querySelector(".hs3-own");
    const btn = card.querySelector(".hs3-own-btn");
    s.draft = s.draft || null;
    let editing = !s.mine; // the form, or the answer
    const areaName = () => areas.find((a) => a.value === state.area).label;
    const inArea = () => (state.area === "dk" ? "Denmark" : "the " + areaName()).replace(/^the (?!Cop|City)/, "");
    const nominal = () => state.basis === "nominal";

    const years = (from, to, current) => {
      let out = "";
      for (let y = to; y >= from; y--) out += "<option" + (y === current ? " selected" : "") + ">" + y + "</option>";
      return out;
    };
    const field = (label, control, extra) => '<label class="hs3-own-field"' + (extra || "") + "><span>" + label + "</span>" + control + "</label>";
    const text = (name, value, hint, unit) =>
      '<span class="hs3-own-input"><input type="text" inputmode="decimal" autocomplete="off" name="' + name + '" value="' + esc(value) + '" placeholder="' + esc(hint) + '">' + "<i>" + unit + "</i></span>";

    // What the area's average house cost, as a grey example in the empty boxes.
    function hints(d) {
      const area = D().areas[state.area];
      const paid = area.price[d.bought - D().first];
      const end = d.still ? D().last : d.sold;
      const at = (y) => area.index[y - D().first];
      const start = readKr(d.price) || paid;
      return { price: num(paid), sellPrice: num(Math.round((start * at(end)) / at(d.bought) / 1000) * 1000) };
    }

    function formHtml() {
      const d = s.draft;
      const h = hints(d);
      const last = D().last;
      return `
        <form novalidate>
          ${field("Where is it?", '<select name="area">' + areas.map((a) => '<option value="' + a.value + '"' + (a.value === state.area ? " selected" : "") + ">" + esc(a.label) + "</option>").join("") + "</select>")}
          <div class="hs3-own-row">
            ${field("Bought", '<select name="bought">' + years(FIRST, last - 1, d.bought) + "</select>")}
            ${field("Price then", text("price", d.price, h.price, "kr"))}
          </div>
          <div class="hs3-own-row">
            ${field("Sold", '<select name="sold"' + (d.still ? " disabled" : "") + ">" + years(FIRST + 1, last, d.still ? last : d.sold) + "</select>")}
            ${field(d.still ? "Worth in " + last : "Sold for", text("sellPrice", d.sellPrice, h.sellPrice, "kr"))}
          </div>
          <label class="hs3-own-check"><input type="checkbox" name="still"${d.still ? " checked" : ""}> I still own it</label>
          <div class="hs3-own-loans">
            ${d.loans.map((l, i) => `
              <div class="hs3-own-row is-loan">
                ${field("Refinanced", '<select name="loanYear' + i + '">' + years(FIRST + 1, last - 1, l.year) + "</select>")}
                ${field("New rate", text("loanRate" + i, l.rate, num(rateIn(l.year), 1), "%"))}
                <button type="button" class="hs3-own-drop" data-own-drop="${i}" aria-label="Remove this refinancing">×</button>
              </div>`).join("")}
            ${d.loans.length < MAX_LOANS ? '<button type="button" class="hs3-own-link" data-own-add>+ I refinanced</button>' : ""}
          </div>
          <div class="hs3-own-row">
            ${field("Own money", text("down", d.down, "20", "%"))}
            ${field("First loan's rate", text("rate", d.rate, num(rateIn(d.bought), 1), "%"))}
          </div>
          <p class="hs3-own-error" role="alert"></p>
          <button type="submit" class="hs3-own-go">Show my house</button>
          <p class="hs3-own-note">Grey numbers are typical for the area and year. An empty rate uses the grey one. Your prices are never saved or sent.</p>
        </form>`;
    }

    function answerHtml() {
      const m = s.mine;
      const { own, typical } = pair(m, state);
      const diff = own.totalReturn - typical.totalReturn;
      const n = m.sold - m.bought;
      const perYear = (c) => Math.pow(c.value / c.price, 1 / n) - 1;
      const i = (y) => D().areas[state.area].index[y - D().first];
      const followed = (m.price * i(m.sold)) / i(m.bought);
      const ratio = m.sellPrice / followed;
      const row = (label, a, b, kind) => "<tr" + (kind ? ' class="' + kind + '"' : "") + '><th scope="row">' + label + "</th><td>" + a + "</td><td>" + b + "</td></tr>";
      // Why the line is missing or stops early.
      const retire = m.bought - state.buyAge + M().pensionAge(m.bought - state.buyAge);
      const notes = [];
      if (n < MIN_OWNED || m.bought > D().last - MIN_OWNED) notes.push("The 3D graph starts after " + MIN_OWNED + " years of owning, so your house has no line there.");
      else if (m.sold > retire) notes.push("The line stops in " + retire + ", when the typical family reaches pension age. The numbers here go on to " + m.sold + ".");
      if (ratio > 4 || ratio < 0.25) notes.push("Your price is far from the area's. Check that no zero is missing or extra.");
      return `
        <p class="hs3-own-verdict"><b class="${diff < 0 ? "is-down" : "is-up"}">${kr(Math.abs(diff))} ${diff < 0 ? "less" : "more"}</b> than the typical house in ${esc(inArea())}, after taxes and mortgage.</p>
        <table>
          <thead><tr><th scope="col">${m.bought}–${m.sold}</th><th scope="col"><i class="is-own"></i>Yours</th><th scope="col"><i></i>Typical</th></tr></thead>
          <tbody>
            ${row("Bought for", short(own.price), short(typical.price))}
            ${row(m.still ? "Worth" : "Sold for", short(own.value), short(typical.value))}
            ${row("Rise a year", pct(perYear(own)), pct(perYear(typical)))}
            ${row("Home taxes", short(-own.propertyTax), short(-typical.propertyTax))}
            ${row(nominal() ? "Interest" : "Mortgage", short(-own.mortgageCost), short(-typical.mortgageCost))}
            ${row("Earned", short(own.totalReturn), short(typical.totalReturn), "is-total")}
          </tbody>
        </table>
        <p class="hs3-own-text">With the area's price rise your house would ${m.still ? "be worth" : "have sold for"} <b>${kr(followed)}</b>${m.still ? "" : " in " + m.sold}. You ${m.still ? "say" : "got"} <b>${kr(m.sellPrice)}</b>.</p>
        ${notes.map((t) => '<p class="hs3-own-text">' + t + "</p>").join("")}
        <p class="hs3-own-note">${nominal() ? "In the kroner of each year. The interest is after the tax deduction." : "The table is in " + D().last + " kroner, and the mortgage is its cost after inflation and the tax deduction."} Between the two prices your line follows the area's prices. Income is the typical family's. Improvements you paid for are not counted.</p>
        <div class="hs3-own-actions"><button type="button" class="hs3-own-link" data-own-edit>Change numbers</button><button type="button" class="hs3-own-link" data-own-remove>Remove my house</button></div>`;
    }

    function write() {
      if (!s.draft) s.draft = blank(state);
      const answer = !editing && s.mine;
      box.innerHTML =
        '<div class="hs3-own-head"><h3>' + (answer ? "Yours vs the typical one" : "Your own house") + '</h3><button type="button" data-own-close aria-label="Close">×</button></div>' + (answer ? answerHtml() : formHtml());
    }

    // The boxes -> the draft.
    function read() {
      const f = box.querySelector("form");
      if (!f) return;
      const v = (name) => f.elements[name].value;
      const d = s.draft;
      Object.assign(d, { bought: Number(v("bought")), price: v("price"), sellPrice: v("sellPrice"), down: v("down"), rate: v("rate"), still: f.elements.still.checked });
      if (!f.elements.sold.disabled) d.sold = Number(v("sold"));
      d.loans = d.loans.map((l, i) => ({ year: Number(v("loanYear" + i)), rate: v("loanRate" + i) }));
    }
    // Draw the form again and keep the cursor where it was.
    function rewrite(focus) {
      write();
      const el = focus && box.querySelector(focus);
      if (el) el.focus();
    }

    function toggle(open) {
      s.ownOpen = open;
      if (open) write();
      box.hidden = !open;
      btn.setAttribute("aria-expanded", String(open));
      onToggle(open);
    }

    btn.addEventListener("click", () => {
      toggle(box.hidden);
      if (!box.hidden) box.querySelector("select, button").focus({ preventScroll: true });
    });
    box.addEventListener("input", (e) => {
      read();
      if (e.target.matches("input[type=text]")) box.querySelector(".hs3-own-error").textContent = "";
    });
    box.addEventListener("change", (e) => {
      read();
      const name = e.target.name;
      if (["price", "sellPrice"].includes(name)) {
        const v = readKr(e.target.value);
        if (v) s.draft[name] = e.target.value = num(v);
        const h = hints(s.draft);
        box.querySelector("[name=sellPrice]").placeholder = h.sellPrice;
      } else if (name === "area") {
        onShow(null, e.target.value); // the landscape shows your area at once
        rewrite("[name=area]");
      } else if (e.target.matches("select, [type=checkbox]")) rewrite('[name="' + name + '"]');
    });
    box.addEventListener("submit", (e) => {
      e.preventDefault();
      read();
      const r = check(s.draft);
      if (r.error) {
        box.querySelector(".hs3-own-error").textContent = r.error;
        const i = r.field.startsWith("loan") ? r.field.slice(4) : null;
        const el = box.querySelector('[name="' + (i != null ? "loanYear" + i : r.field) + '"]');
        el.setAttribute("aria-invalid", "true");
        el.focus();
        return;
      }
      s.mine = r.mine;
      editing = false;
      onShow(s.mine);
      write();
      box.scrollTop = 0;
      box.querySelector("[data-own-close]").focus({ preventScroll: true });
    });
    box.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.matches("[data-own-close]")) {
        toggle(false);
        btn.focus({ preventScroll: true });
      } else if (b.matches("[data-own-add]")) {
        read();
        const d = s.draft;
        const end = d.still ? D().last : d.sold;
        const after = d.loans.length ? Math.max(...d.loans.map((l) => l.year)) : d.bought;
        d.loans.push({ year: Math.max(d.bought + 1, Math.min(end - 1, after + 5)), rate: "" });
        rewrite('[name="loanYear' + (d.loans.length - 1) + '"]');
      } else if (b.matches("[data-own-drop]")) {
        read();
        s.draft.loans.splice(Number(b.dataset.ownDrop), 1);
        rewrite("[data-own-add]");
      } else if (b.matches("[data-own-edit]")) {
        editing = true;
        rewrite("[name=price]");
      } else if (b.matches("[data-own-remove]")) {
        s.mine = null;
        editing = true;
        onRemove();
        rewrite("[name=price]");
      }
    });
    box.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      e.stopPropagation(); // only this box, not the full screen
      toggle(false);
      btn.focus({ preventScroll: true });
    });

    return {
      pair: () => pair(s.mine, state),
      // The area, the age or the kroner changed somewhere else on the page.
      refresh: () => {
        if (box.hidden) return;
        read();
        write();
      },
      open: () => s.ownOpen && toggle(true),
      width: () => (box.hidden ? 0 : box.offsetWidth),
    };
  }

  Dash.housingOwn = { create, button, html, check, pair, readKr, readPct };
})();
