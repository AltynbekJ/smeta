const rows = document.querySelector("#item-rows");
const itemTemplate = document.querySelector("#item-template");
const addButton = document.querySelector("#add-item");
const total = document.querySelector("#total");
const dateInput = document.querySelector("#estimate-date");
const priceHeading = document.querySelector("#price-heading");
const discountRate = document.querySelector("#discount-rate");
const discountMode = document.querySelector("#discount-mode");
const fixedDiscountOption = discountMode.querySelector('[value="fixed"]');
const vatRate = document.querySelector("#vat-rate");
const currency = document.querySelector("#currency");
const conversionCurrency = document.querySelector("#conversion-currency");
const convertedTotal = document.querySelector("#converted-total");
const rateDialog = document.querySelector("#rate-dialog");
const rateInputs = [...rateDialog.querySelectorAll("[data-rate-currency]")];
const rateDisplays = document.querySelectorAll("[data-rate-display]");
const subtotal = document.querySelector("#subtotal");
const discountAmount = document.querySelector("#discount-amount");
const discountedSubtotal = document.querySelector("#discounted-subtotal");
const vatAmount = document.querySelector("#vat-amount");
const estimateNumber = document.querySelector("#estimate-number");
const sender = document.querySelector("#sender");
const estimate = document.querySelector(".estimate");
const draftStatus = document.querySelector("#draft-status");
const copyStatus = document.querySelector("#copy-status");
const copyFallback = document.querySelector("#copy-fallback");
const copyText = document.querySelector("#copy-text");
const draftKey = "smeta-draft";
const numericValues = new WeakMap();
for (const option of currency.options) {
  conversionCurrency.append(option.cloneNode(true));
}
const draftFields = [
  sender, document.querySelector("#recipient"), estimateNumber, dateInput,
  discountRate, discountMode, vatRate, currency, conversionCurrency, document.querySelector("#comment"),
];
const itemFields = {
  name: ".item-name",
  quantity: ".quantity",
  unit: "select",
  price: ".price",
};
const moneyFormatter = new Intl.NumberFormat("ru-RU", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const unitFormatter = new Intl.NumberFormat("ru-RU", {
  maximumFractionDigits: 2,
});
let exchangeRates = {};
let totalHundredths = 0;
let copyTimer;
let copyRequest = 0;
let itemId = 0;

function currentDate() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}

const defaultFields = Object.fromEntries(draftFields.map(field => [field.id, field.value]));
defaultFields[dateInput.id] = currentDate();

function readHundredths(input) {
  if (input.validity.patternMismatch) {
    return 0;
  }
  return roundHundredths(Number(input.value.replace(",", ".")) * 100);
}

function showNumberError(input, rejected) {
  const error = input.parentElement.querySelector(".field-error");
  const description = input.inputMode === "decimal"
    ? "Введите число с точностью до двух знаков после запятой"
    : "Можно вводить только цифры";
  const message = rejected ? description : "";

  if (error.textContent !== message) {
    error.textContent = message;
  }
}

function matchesNumberPattern(input, value) {
  return new RegExp(`^(?:${input.pattern})$`).test(value) && !/[\r\n]/.test(value);
}

function formatMoney(hundredths, symbol = currency.value) {
  return `${moneyFormatter.format((hundredths || 0) / 100)} ${symbol}`;
}

function roundHundredths(amount) {
  return Number.isFinite(amount) ? Math.sign(amount) * Math.round(Math.abs(amount)) : 0;
}

function rateInTenge(symbol) {
  if (symbol === "₸") {
    return 100;
  }
  const value = exchangeRates[symbol];
  return Number.isInteger(value) && value > 0 ? value : 0;
}

function updateConversion() {
  const target = conversionCurrency.value;
  if (!target) {
    convertedTotal.textContent = "";
    return;
  }

  const source = currency.value;
  const missing = [source, target].filter(symbol => !rateInTenge(symbol));
  if (missing.length) {
    convertedTotal.textContent = `Укажите курс для ${missing.join(" и ")}.`;
    return;
  }

  const converted = roundHundredths(totalHundredths * rateInTenge(source) / rateInTenge(target));
  convertedTotal.textContent = formatMoney(converted, target);
}

function updateRateDisplays() {
  for (const display of rateDisplays) {
    const rate = rateInTenge(display.dataset.rateDisplay);
    display.textContent = rate ? `= ${formatMoney(rate, "₸")}` : "· курс не задан";
  }
}

function updateTotals() {
  let itemSum = 0;

  for (const row of rows.rows) {
    const quantity = readHundredths(row.querySelector(".quantity"));
    const price = readHundredths(row.querySelector(".price"));
    const lineAmount = roundHundredths(quantity * price / 100);

    row.querySelector(".line-total").textContent = formatMoney(lineAmount);
    itemSum += lineAmount;
  }

  const base = roundHundredths(itemSum);
  const discountValue = readHundredths(discountRate);
  const fixedDiscount = discountMode.value === "fixed";
  const discount = fixedDiscount ? discountValue : roundHundredths(base * discountValue / 10000);
  const afterDiscount = roundHundredths(base - discount);
  const vat = roundHundredths(afterDiscount * readHundredths(vatRate) / 10000);

  subtotal.textContent = formatMoney(base);
  discountAmount.textContent = formatMoney(-discount);
  discountAmount.parentElement.hidden = discount === 0;
  discountedSubtotal.textContent = formatMoney(afterDiscount);
  discountedSubtotal.parentElement.hidden = discount === 0 || afterDiscount === 0;
  vatAmount.textContent = formatMoney(vat);
  vatAmount.parentElement.hidden = vat === 0;
  totalHundredths = roundHundredths(afterDiscount + vat);
  total.textContent = formatMoney(totalHundredths);
  updateConversion();
}

function setFieldValue(field, value, legacy = false) {
  if (typeof value === "string" &&
      (!field.options || Array.from(field.options).some(option => option.value === value))) {
    if (!field.matches("input[pattern]")) {
      field.value = value;
      return;
    }

    if (legacy) {
      const trimmed = value.trim();
      if (/^(?:[0-9]+|[0-9]{1,3}(?:[ \u00a0\u202f][0-9]{3})+)$/.test(trimmed)) {
        value = trimmed.replace(/[ \u00a0\u202f]/g, "");
      }
    }
    field.value = matchesNumberPattern(field, value) ? value : "";
  }
}

function addItem(item = {}, legacy = false) {
  const row = itemTemplate.content.firstElementChild.cloneNode(true);
  itemId++;
  for (const [key, selector] of Object.entries(itemFields)) {
    const field = row.querySelector(selector);
    setFieldValue(field, item?.[key], legacy);
    if (field.matches("input[pattern]")) {
      const error = field.parentElement.querySelector(".field-error");
      error.id = `item-${itemId}-${key}-error`;
      field.setAttribute("aria-describedby", error.id);
      numericValues.set(field, field.value);
    }
  }
  row.querySelector(".price-label").textContent = priceHeading.textContent;
  row.querySelector(".line-total").textContent = formatMoney(0);
  rows.append(row);
  return row;
}

function addPosition() {
  addItem().querySelector(".item-name").focus();
  saveDraft();
}

function saveDraft() {
  const fields = Object.fromEntries(draftFields.map(field => [field.id, field.value]));
  const items = Array.from(rows.rows, row => Object.fromEntries(
    Object.entries(itemFields).map(([key, selector]) => [key, row.querySelector(selector).value]),
  ));

  try {
    localStorage.setItem(draftKey, JSON.stringify({ version: 2, fields, items, exchangeRates }));
    draftStatus.textContent = "";
  } catch {
    draftStatus.textContent = "Браузер не смог сохранить черновик.";
  }
}

function readDraft() {
  try {
    const draft = JSON.parse(localStorage.getItem(draftKey));
    return Array.isArray(draft?.items) ? draft : null;
  } catch {
    return null;
  }
}

function updateCurrency() {
  for (const option of conversionCurrency.options) {
    option.disabled = option.value === currency.value;
  }
  if (conversionCurrency.value === currency.value) {
    conversionCurrency.value = "";
  }
  fixedDiscountOption.textContent = currency.value;
  priceHeading.textContent = `Цена, ${currency.value}`;
  for (const row of rows.rows) {
    row.querySelector(".price-label").textContent = priceHeading.textContent;
  }
  updateTotals();
}

function loadDraft(draft) {
  const legacy = Array.isArray(draft?.items) && draft.version === undefined;
  for (const field of draftFields) {
    setFieldValue(field, defaultFields[field.id]);
    setFieldValue(field, draft?.fields?.[field.id], legacy);
    if (field.matches("input[pattern]")) {
      numericValues.set(field, field.value);
      showNumberError(field, false);
    }
  }
  rows.replaceChildren();
  for (const item of draft?.items ?? [{}]) {
    addItem(item, legacy);
  }
  updateCurrency();
}

function estimateTitle() {
  const number = estimateNumber.validity.patternMismatch ? "" : estimateNumber.value;
  const date = dateInput.value.split("-").reverse().join(".");
  return `Смета № ${number || "___"} от ${date || "___"}`;
}

function preparePrint() {
  document.querySelector("#print-title").textContent = estimateTitle();

  for (const printValue of document.querySelectorAll(".print-value")) {
    const field = printValue.previousElementSibling;
    printValue.textContent = field.validity.patternMismatch ? "0" : field.value;
  }
}

function whatsappText() {
  const lines = [estimateTitle()];

  for (const [index, row] of Array.from(rows.rows).entries()) {
    const name = row.querySelector(".item-name").value.trim();
    const quantityInput = row.querySelector(".quantity");
    const priceInput = row.querySelector(".price");
    if (!name && !quantityInput.value.trim() && !priceInput.value.trim()) {
      continue;
    }

    const quantity = unitFormatter.format(readHundredths(quantityInput) / 100);
    const unit = row.querySelector("select").value;
    const price = formatMoney(readHundredths(priceInput));
    const amount = row.querySelector(".line-total").textContent;
    lines.push(`• ${name || `Позиция ${index + 1}`} — ${quantity} ${unit} × ${price} = ${amount}`);
  }

  if (!discountAmount.parentElement.hidden) {
    lines.push(`Скидка: ${discountAmount.textContent}`);
  }
  if (!vatAmount.parentElement.hidden) {
    lines.push(`НДС: ${vatAmount.textContent}`);
  }
  lines.push(`Итого к оплате: ${total.textContent}`);
  return lines.join("\n").replace(/[\u00a0\u202f]/g, " ");
}

function clearCopyFeedback() {
  clearTimeout(copyTimer);
  copyStatus.textContent = "";
  copyFallback.hidden = true;
  copyText.value = "";
  return ++copyRequest;
}

async function copyEstimate() {
  const request = clearCopyFeedback();
  const text = whatsappText();
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    if (request === copyRequest) {
      copyText.value = text;
      copyFallback.hidden = false;
      copyText.focus();
      copyText.select();
    }
    return;
  }

  if (request === copyRequest) {
    copyStatus.textContent = "Сохранено";
    copyTimer = setTimeout(() => {
      copyStatus.textContent = "";
    }, 2000);
  }
}

function newEstimate() {
  if (!window.confirm("Создать новую смету? Текущий черновик будет заменён.")) {
    return;
  }

  const number = estimateNumber.value;
  const nextNumber = number
    ? String(BigInt(number) + 1n).padStart(number.length, "0")
    : "1";
  clearCopyFeedback();
  loadDraft({ fields: { [estimateNumber.id]: nextNumber, [dateInput.id]: currentDate() } });
  saveDraft();
  sender.focus();
}

document.querySelector("#print-estimate").addEventListener("click", () => window.print());
document.querySelector("#copy-estimate").addEventListener("click", copyEstimate);
document.querySelector("#new-estimate").addEventListener("click", newEstimate);
window.addEventListener("beforeprint", preparePrint);
addButton.addEventListener("click", addPosition);
discountRate.addEventListener("input", updateTotals);
discountMode.addEventListener("change", updateTotals);
vatRate.addEventListener("input", updateTotals);
currency.addEventListener("change", updateCurrency);
conversionCurrency.addEventListener("change", updateConversion);

document.querySelector("#edit-rates").addEventListener("click", () => {
  for (const input of rateInputs) {
    const rate = rateInTenge(input.dataset.rateCurrency);
    input.value = rate ? String(rate / 100).replace(".", ",") : "";
    numericValues.set(input, input.value);
    showNumberError(input, false);
  }
  rateDialog.showModal();
});
document.querySelector("#cancel-rates").addEventListener("click", () => rateDialog.close());
document.querySelector("#rate-form").addEventListener("submit", (event) => {
  event.preventDefault();
  exchangeRates = Object.fromEntries(rateInputs.map(input => [
    input.dataset.rateCurrency, readHundredths(input),
  ]));
  updateRateDisplays();
  updateConversion();
  saveDraft();
  rateDialog.close();
});

function blockInvalidNumberInput(event) {
  const field = event.target;
  if (!numericValues.has(field) || !event.cancelable) {
    return;
  }

  const text = event.data ?? event.dataTransfer?.getData("text/plain") ??
    event.clipboardData?.getData("text/plain") ?? "";
  const proposed = field.value.slice(0, field.selectionStart) +
    text + field.value.slice(field.selectionEnd);
  if (text && !matchesNumberPattern(field, proposed)) {
    event.preventDefault();
    showNumberError(field, true);
  }
}

estimate.addEventListener("beforeinput", blockInvalidNumberInput);
estimate.addEventListener("paste", blockInvalidNumberInput);
// Restore the value before totals and autosave see a non-cancelable edit.
estimate.addEventListener("input", (event) => {
  const field = event.target;
  if (!numericValues.has(field)) {
    return;
  }

  const rejected = field.validity.patternMismatch;
  if (rejected) {
    field.value = numericValues.get(field);
  } else {
    numericValues.set(field, field.value);
  }
  showNumberError(field, rejected);
}, true);

estimate.addEventListener("input", (event) => {
  if (draftFields.includes(event.target) || rows.contains(event.target)) {
    saveDraft();
  }
});
estimate.addEventListener("change", (event) => {
  if (event.target.matches("select")) {
    saveDraft();
  }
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
    addPosition();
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
  saveDraft();

  const nextControl = adjacentRow?.querySelector(".item-name") || addButton;
  nextControl.focus();
});

const savedDraft = readDraft();
exchangeRates = savedDraft?.exchangeRates ?? {};
updateRateDisplays();
loadDraft(savedDraft);
