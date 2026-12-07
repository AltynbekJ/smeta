const rows = document.querySelector("#item-rows");
const itemTemplate = document.querySelector("#item-template");
const addButton = document.querySelector("#add-item");
const total = document.querySelector("#total");
const dateInput = document.querySelector("#estimate-date");
const moneyFormatter = new Intl.NumberFormat("ru-RU", {
  maximumFractionDigits: 2,
});

const today = new Date();
const month = String(today.getMonth() + 1).padStart(2, "0");
const day = String(today.getDate()).padStart(2, "0");
dateInput.value = `${today.getFullYear()}-${month}-${day}`;

function readNumber(input) {
  const value = input.value.trim();
  const decimalNumber = /^[+-]?(?:(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:[.,]\d*)?|[.,]\d+)$/;
  if (!decimalNumber.test(value)) {
    return 0;
  }

  const number = Number(value.replace(/[ \u00a0\u202f]/g, "").replace(",", "."));
  return Number.isFinite(number) ? number : 0;
}

function formatMoney(hundredths) {
  return `${moneyFormatter.format(hundredths / 100)} ₸`;
}

function toHundredths(amount) {
  if (!Number.isFinite(amount)) {
    return 0;
  }

  const [digits, exponent] = Math.abs(amount).toExponential().split("e");
  const hundredths = Math.round(Number(`${digits}e${Number(exponent) + 2}`));
  return hundredths && Number.isFinite(hundredths) ? Math.sign(amount) * hundredths : 0;
}

function updateTotals() {
  let totalHundredths = 0;

  for (const row of rows.rows) {
    const quantity = readNumber(row.querySelector(".quantity"));
    const price = readNumber(row.querySelector(".price"));
    const lineHundredths = toHundredths(quantity * price);

    row.querySelector(".line-total").textContent = formatMoney(lineHundredths);
    totalHundredths += lineHundredths;
  }

  total.textContent = formatMoney(Number.isFinite(totalHundredths) ? totalHundredths : 0);
}

function addItem(focusName = true) {
  const row = itemTemplate.content.firstElementChild.cloneNode(true);
  rows.append(row);

  if (focusName) {
    row.querySelector(".item-name").focus();
  }
}

addButton.addEventListener("click", () => addItem());

rows.addEventListener("input", (event) => {
  if (event.target.matches(".quantity, .price")) {
    updateTotals();
  }
});

rows.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.isComposing && !event.repeat &&
      event.target.matches("input, select") &&
      event.target.closest("tr") === rows.lastElementChild) {
    event.preventDefault();
    addItem();
  }
});

rows.addEventListener("click", (event) => {
  const button = event.target.closest(".remove-button");
  if (!button) {
    return;
  }

  const row = button.closest("tr");
  const adjacentRow = row.nextElementSibling || row.previousElementSibling;
  row.remove();
  updateTotals();

  const nextControl = adjacentRow?.querySelector(".item-name") || addButton;
  nextControl.focus();
});

addItem(false);
