const rows = document.querySelector("#item-rows");
const itemTemplate = document.querySelector("#item-template");
const addButton = document.querySelector("#add-item");
const total = document.querySelector("#total");
const dateInput = document.querySelector("#estimate-date");
const priceHeading = document.querySelector("#price-heading");
const discountRate = document.querySelector("#discount-rate");
const vatRate = document.querySelector("#vat-rate");
const currency = document.querySelector("#currency");
const subtotal = document.querySelector("#subtotal");
const discountAmount = document.querySelector("#discount-amount");
const discountedSubtotal = document.querySelector("#discounted-subtotal");
const vatAmount = document.querySelector("#vat-amount");
const moneyFormatter = new Intl.NumberFormat("ru-RU", {
  maximumFractionDigits: 0,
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

function formatMoney(amount) {
  return `${moneyFormatter.format(amount || 0)} ${currency.value}`;
}

function roundMoney(amount) {
  return Number.isFinite(amount) ? Math.sign(amount) * Math.round(Math.abs(amount)) : 0;
}

function updateTotals() {
  let itemSum = 0;

  for (const row of rows.rows) {
    const quantity = readNumber(row.querySelector(".quantity"));
    const price = readNumber(row.querySelector(".price"));
    const lineAmount = roundMoney(quantity * price);

    row.querySelector(".line-total").textContent = formatMoney(lineAmount);
    itemSum += lineAmount;
  }

  const base = roundMoney(itemSum);
  const discount = roundMoney(base * readNumber(discountRate) / 100);
  const afterDiscount = roundMoney(base - discount);
  const vat = roundMoney(afterDiscount * readNumber(vatRate) / 100);

  subtotal.textContent = formatMoney(base);
  discountAmount.textContent = formatMoney(-discount);
  discountAmount.parentElement.hidden = discount === 0;
  discountedSubtotal.textContent = formatMoney(afterDiscount);
  discountedSubtotal.parentElement.hidden = discount === 0 || afterDiscount === 0;
  vatAmount.textContent = formatMoney(vat);
  vatAmount.parentElement.hidden = vat === 0;
  total.textContent = formatMoney(roundMoney(afterDiscount + vat));
}

function addItem(focusName = true) {
  const row = itemTemplate.content.firstElementChild.cloneNode(true);
  row.querySelector(".price-label").textContent = priceHeading.textContent;
  row.querySelector(".line-total").textContent = formatMoney(0);
  rows.append(row);

  if (focusName) {
    row.querySelector(".item-name").focus();
  }
}

function preparePrint() {
  const estimateNumber = document.querySelector("#estimate-number").value.trim();
  const date = dateInput.value.split("-").reverse().join(".");
  document.querySelector("#print-title").textContent = `Смета № ${estimateNumber || "___"} от ${date || "___"}`;

  for (const printValue of document.querySelectorAll(".print-value")) {
    printValue.textContent = printValue.previousElementSibling.value;
  }
}

document.querySelector("#print-estimate").addEventListener("click", () => window.print());
window.addEventListener("beforeprint", preparePrint);
addButton.addEventListener("click", () => addItem());
discountRate.addEventListener("input", updateTotals);
vatRate.addEventListener("input", updateTotals);
currency.addEventListener("change", () => {
  priceHeading.textContent = `Цена, ${currency.value}`;
  for (const row of rows.rows) {
    row.querySelector(".price-label").textContent = priceHeading.textContent;
  }
  updateTotals();
});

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
