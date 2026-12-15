/* Housing → Me versus my parents. Keep answers in this tab only.
 * Use the same debt-to-income comparison as "2000 against now".
 */
(function () {
  "use strict";
  const data = Dash.HOUSING_PARENTS_DATA;
  const assumptions = Dash.HOUSING_DATA.assumptions;
  const depositPct = assumptions.udbetaling.min_pct.value;
  const factor = assumptions.gaeldsfaktor.max.value;
  const quarter = data.latest.replace(/(\d+)Q(\d)/, "Q$2 $1");
  const kr = x => Math.round(x).toLocaleString("en-US") + " kr";
  const reasons = [
    ["house", "Their first home"],
    ["family", "A growing family"],
    ["briefcase", "A new job"],
    ["leaf", "More space"],
    ["wallet", "An investment"],
    ["users", "Other or unsure"],
  ];

  // Accept both Danish and English thousands separators, but never silently
  // turn a decimal, negative price or partial group into a larger purchase.
  function parsePrice(value) {
    const s = value.trim().replace(/[\u00a0\u202f]/g, " ");
    if (!/^(?:\d+|\d{1,3}([., ])\d{3}(?:\1\d{3})*)$/.test(s)) return null;
    const price = Number(s.replace(/[., ]/g, ""));
    return price > 0 && Number.isSafeInteger(price) ? price : null;
  }

  function estimate(price, incomeYear) {
    const row = data.families[incomeYear - data.first];
    const intervals = data.bands.map((fra, i) => ({
      fra, til: data.bands[i + 1] ?? null, antal: row[i],
      gns: i === data.bands.length - 1 ? row.at(-1) : null,
    }));
    const distribution = { intervaller: intervals, i_alt: intervals.reduce((sum, b) => sum + b.antal, 0) };
    const deposit = price * depositPct / 100;
    const income = (price - deposit) / factor;
    const rank = Dash.housingModel.percentil(income, assumptions, distribution);
    return { price, deposit, income, rank };
  }

  function compare(type, area, year, price) {
    const series = data.series[type]?.[area];
    const level = series?.index?.[year - data.first];
    if (!level || !Number.isSafeInteger(price) || price <= 0) return null;
    const now = price * series.now / level;
    if (!Number.isSafeInteger(Math.round(now))) return null;
    return { then: estimate(price, year), now: estimate(now, data.last) };
  }

  function rankText(p) {
    if (p < 1) return "Below the 1st percentile";
    if (p > 99) return "Above the 99th percentile";
    const n = Math.round(p);
    const suffix = n >= 11 && n <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th");
    return n + suffix + " percentile";
  }

  function column(title, label, values, today) {
    const { price, deposit, income, rank } = values;
    return `
      <section class="hp-column ${today ? "hp-today" : ""}">
        <h3>${title}</h3>
        <div class="hp-label">${label}</div>
        <strong class="hp-price">${kr(price)}</strong>
        <div class="hp-row"><span>Down payment · ${depositPct}%</span><b>${kr(deposit)}</b></div>
        <div class="hp-row"><span>Income needed</span><b>${kr(income)} / year</b></div>
        <div class="hp-month">${kr(income / 12)} / month</div>
        <div class="hp-label">Family income rank</div>
        <strong class="hp-rank">${rankText(rank)}</strong>
        <div class="hp-track" aria-hidden="true"><div style="width:${rank}%"></div></div>
        <div class="hp-scale" aria-hidden="true"><span>0</span><span>50</span><span>100</span></div>
      </section>`;
  }

  function resultHtml(type, area, year, reason, { then, now }) {
    const local = data.municipalities.includes(area);
    const share = rank => rank > 99 ? "under 1%" : rank < 1 ? "over 99%" : "about " + Math.round(100 - rank) + "%";
    const source = local
      ? '<a href="https://rkr.statistikbank.dk/statbank5a/SelectVarVal/Define.asp?MainTable=BM010">Finans Danmark BM010</a> sale prices per m²'
      : '<a href="https://www.statbank.dk/EJ56">Statistics Denmark EJ56</a> property price indices';
    return `
      <div class="hp-heading">
        <h2 tabindex="-1">In ${year}, ${share(then.rank)} of families met the income threshold. Today, ${share(now.rank)} do.</h2>
        <p>${type === "house" ? "House" : "Apartment"} · ${area} · ${reasons[reason][1]}</p>
      </div>
      <div class="hp-columns">
        ${column("Your parents · " + year, "Purchase price", then, false)}
        ${column("You · " + quarter, "Estimated price today", now, true)}
      </div>
      <p class="hp-note">We assume both generations borrow up to ${factor} times their annual income before tax.
        The percentile shows the share of Danish families below each income threshold. We use ${year} incomes for your parents and ${data.last} incomes for you, the latest available.
        ${year < 1992 ? "Before 1992, we use national price growth for all home types and areas." : ""}</p>
      <details>
        <summary>How we calculated this</summary>
        <p>We scaled the original price by the ratio of ${quarter} to the ${year} average, using ${source} for this home type and area.
          ${year < 1992 ? 'The <a href="https://fred.stlouisfed.org/series/QDKN628BIS">BIS Danish residential property index</a> covers the years up to 1992.' : ""}
          Renovations and the condition of the home can change its individual value. All amounts are in the kroner of their time.</p>
        <p>Both families put down ${depositPct}% and borrow the rest. We divide the loan by ${factor} to estimate the combined annual income before tax.
          This comparison holds borrowing assumptions constant across years. Actual bank decisions and historical rules vary.
          It excludes fees, interest, other debts and living expenses.</p>
        <p>We use <a href="https://www.statbank.dk/INDKF122">Statistics Denmark INDKF122</a> for all Danish families, including single people.
          We estimate ranks within income bands by linear interpolation. Above 1 million kr, we fit a Pareto distribution to the top band’s average income.</p>
      </details>
      <div class="hp-actions">
        <button type="button" data-edit>← Edit answers</button>
        <button type="button" data-reset>Start over</button>
      </div>`;
  }

  // A small elevation drawing on the questionnaire, with a different façade
  // for an apartment building. All colours follow the dashboard palette.
  function drawing(flat) {
    const windows = (xs, y) => xs.map(x => `<g transform="translate(${x} ${y})">
      <rect width="14" height="19"/><path d="M7 0v19M0 7h14M-2 21h18"/></g>`).join("");
    return `<svg viewBox="0 0 300 150" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">
      <defs><pattern id="hp-tiles" width="5" height="5" patternUnits="userSpaceOnUse">
        <path d="M0 5 5 0" opacity=".45"/></pattern></defs>
      <circle cx="221" cy="33" r="20" fill="currentColor" opacity=".12"/>
      <path d="M8 133h284M46 138h56m56 0h77M57 30h34M32 36h41m165 10h45" opacity=".6"/>
      <path d="M40 133v-32l-7-8m7 19 9-11m-9 3V82m216 51V87l8-12m-8 26-9-13m9 2V66"/>
      <ellipse cx="40" cy="90" rx="15" ry="28"/><ellipse cx="256" cy="79" rx="17" ry="36"/>
      ${flat ? `<path d="M81 133V35h138v98M76 35h148v-6H76zM81 67h138M81 99h138"/>
        ${[40, 72].map(y => windows([91, 115, 143, 171, 195], y)).join("")}
        ${windows([91, 115, 171, 195], 105)}` :
        `<path d="M70 133V80l44-47 44 47v53M158 80h69v53M190 32V20h13v23"/>
        <path d="M61 81l53-56h76l46 56h-78l-44-48-44 48Z" fill="url(#hp-tiles)"/>
        <path d="M114 25l50 56m-6 4h69"/>${windows([107], 56)}${windows([84, 110, 178, 202], 96)}`}
      <path d="M136 133v-30h16v30m-12-11h3M24 133v-8h36v8m174 0v-8h40v8"/>
    </svg>`;
  }

  function render(container) {
    if (container.firstElementChild) return;
    container.innerHTML = `
      <section class="hp card">
        <ol class="hp-steps" aria-label="Comparison steps">
          ${["Reason", "Home", "Purchase", "Comparison"].map((label, i) =>
            `<li><span>0${i + 1}</span> ${label}</li>`).join("")}
        </ol>
        <div class="hp-questions">
          <form autocomplete="off">
            <fieldset aria-labelledby="hp-why">
              <h2 tabindex="-1" id="hp-why">Why did your parents buy their home?</h2>
              <p>Pick the closest reason. This won’t change the calculation.</p>
              <div class="hp-options">
                ${reasons.map(([icon, text], i) => `<label>${Dash.icon(icon)}${text}
                  <input type="radio" name="reason" value="${i}" required></label>`).join("")}
              </div>
            </fieldset>
            <fieldset aria-labelledby="hp-where">
              <h2 tabindex="-1" id="hp-where">What kind of home did they buy?</h2>
              <p>We’ll follow sale prices for similar homes in the area.</p>
              <div class="hp-options">
                <label>House<input type="radio" name="kind" value="house" required checked></label>
                <label>Apartment<input type="radio" name="kind" value="apartment" required></label>
              </div>
              <label class="hp-field">Where in Denmark?
                <select name="area" required></select>
              </label>
              <p>Choose All Denmark if you’re unsure.</p>
            </fieldset>
            <fieldset aria-labelledby="hp-when">
              <h2 tabindex="-1" id="hp-when">When did they buy it and what did they pay?</h2>
              <p>Use the full purchase price in kroner at the time.</p>
              <div class="hp-fields">
                <label class="hp-field">Purchase year<select name="year" required></select></label>
                <label class="hp-field">Purchase price (kr)
                  <input name="price" type="text" inputmode="numeric" placeholder="e.g. 1,500,000" required>
                </label>
              </div>
              <p data-years></p>
            </fieldset>
            <div class="hp-actions">
              <button type="button" data-back>← Back</button>
              <button type="submit" class="hp-next"></button>
            </div>
          </form>
          <aside>
            <div data-drawing></div>
            <h3></h3>
            <p></p>
          </aside>
        </div>
        <div class="hp-result" hidden></div>
      </section>`;
    const find = selector => container.querySelector(selector);
    const form = find("form");
    const { reason, kind, area, year, price } = form.elements;
    const steps = container.querySelectorAll(".hp-steps li");
    const fields = form.querySelectorAll("fieldset");
    const result = find(".hp-result");
    let step = 0;

    function updateYears() {
      const previous = year.value;
      const index = data.series[kind.value][area.value].index;
      const years = index.flatMap((level, i) => level ? [data.first + i] : []);
      year.replaceChildren(new Option("Select year", ""), ...years.map(y => new Option(y, y)));
      if (years.includes(+previous)) year.value = previous;
      find("[data-years]").textContent = "Available years for this area and home type are " + years[0] + "–" + years.at(-1) + ".";
    }

    function updateAreas() {
      const previous = area.value;
      const areas = Object.keys(data.series[kind.value]);
      const municipalities = data.municipalities.filter(name => areas.includes(name));
      const group = (name, choices) => {
        const optgroup = document.createElement("optgroup");
        optgroup.label = name;
        const labels = { "Østjylland": "Østjylland (incl. Aarhus)", "Nordjylland": "Nordjylland (incl. Aalborg)" };
        optgroup.append(...choices.map(value => new Option(labels[value] || value, value)));
        area.append(optgroup);
      };
      area.replaceChildren(new Option("All Denmark", "All Denmark"));
      if (municipalities.length) group("Municipalities", municipalities);
      group("Provinces", areas.filter(name => name !== "All Denmark" && !municipalities.includes(name)));
      if (areas.includes(previous)) area.value = previous;
      updateYears();
      find("[data-drawing]").innerHTML = drawing(kind.value === "apartment");
    }

    function show(i, focus = true) {
      step = i;
      steps.forEach((item, j) => {
        if (j === i) item.setAttribute("aria-current", "step");
        else item.removeAttribute("aria-current");
        item.classList.toggle("hp-done", j < i);
      });
      fields.forEach((field, j) => { field.hidden = field.disabled = j !== i; });
      find(".hp-questions").hidden = i === 3;
      result.hidden = i !== 3;
      if (i !== 3) {
        find("[data-back]").hidden = i === 0;
        find(".hp-next").innerHTML = (i === 2 ? "Compare generations" : "Continue") + Dash.icon("arrowRight");
        const summary = [
          ["The same home, two generations", "See what the home might cost today and where each generation’s income would need to rank in Denmark."],
          [reasons[reason.value]?.[1], "We’ll use the home type and location to estimate how much its price has changed."],
          [(kind.value === "house" ? "House" : "Apartment") + " · " + area.value,
            "We’ll compare the down payment and income needed then and now, using the same borrowing assumptions."],
        ][i];
        find("aside h3").textContent = summary[0];
        find("aside p").textContent = summary[1];
      }
      if (focus) (i === 3 ? result : fields[i]).querySelector("h2").focus();
    }

    form.addEventListener("change", e => {
      if (e.target.name === "kind") updateAreas();
      if (e.target === area) updateYears();
    });
    price.addEventListener("input", () => price.setCustomValidity(""));
    price.addEventListener("blur", () => {
      const amount = parsePrice(price.value);
      if (amount) price.value = amount.toLocaleString("en-US");
    });
    form.addEventListener("submit", e => {
      e.preventDefault();
      if (step < 2) return show(step + 1);
      const values = compare(kind.value, area.value, +year.value, parsePrice(price.value));
      if (!values) {
        price.setCustomValidity("Enter a positive price in whole kroner, for example 1,500,000.");
        price.reportValidity();
        return;
      }
      result.innerHTML = resultHtml(kind.value, area.value, +year.value, reason.value, values);
      show(3);
    });
    find("[data-back]").onclick = () => show(step - 1);
    result.addEventListener("click", e => {
      if (e.target.matches("[data-edit]")) show(2);
      if (e.target.matches("[data-reset]")) {
        form.reset();
        result.replaceChildren();
        updateAreas();
        show(0);
      }
    });
    updateAreas();
    show(0, false);
  }

  Dash.housingParents = { render, compare, parsePrice };
})();
