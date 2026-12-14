// =====================================================
// 入力画面（create.html）の処理
// =====================================================

// 画面の部品
const employeeNameHeading = document.getElementById("employeeName");
const backForm = document.getElementById("backForm");
const saveButton = document.getElementById("saveButton");
const payslipButton = document.getElementById("payslipButton");
const addRowButton = document.getElementById("addRowButton");
const workTimeTableBody = document.getElementById("workTimeTableBody");
const workTimeRowTemplate = document.getElementById("workTimeRowTemplate");
const hoursDropdown = document.getElementById("hoursDropdown");

// URLの ?id=... から対象の社員を探す
const employeeId = new URLSearchParams(location.search).get("id");
const currentEmployee = findEmployee(loadEmployees(), employeeId);

// 保存していない変更があるか
let isDirty = false;

function markDirty() {
  isDirty = true;
}

// -----------------------------------------------------
// 行の作成・追加・削除
// -----------------------------------------------------

// ひな形から1行作る
function createRow(record) {
  const row = workTimeRowTemplate.content.firstElementChild.cloneNode(true);
  const yearMonthInput = row.querySelector('[name="yearMonth"]');
  yearMonthInput.value = record.yearMonth;
  yearMonthInput.dataset.previousValue = record.yearMonth;

  hourFieldNames.forEach((fieldName) => {
    const value = record[fieldName];
    row.querySelector('[name="' + fieldName + '"]').value = value === null || value === undefined ? "" : String(value);
  });
  return row;
}

// 行追加：一番上の行の年月 + 1か月 を自動入力して、一番上に追加する
addRowButton.addEventListener("click", () => {
  const topYearMonthInput = workTimeTableBody.querySelector('[name="yearMonth"]');
  const newYearMonth = topYearMonthInput && isValidYearMonth(topYearMonthInput.value)
    ? addMonths(topYearMonthInput.value, 1)
    : getCurrentYearMonth();

  const row = createRow({ yearMonth: newYearMonth });
  row.classList.add("justAdded");
  workTimeTableBody.prepend(row);
  markDirty();
  row.querySelector(".hoursInput").focus();
});

// ゴミ箱ボタン：その行を削除する
workTimeTableBody.addEventListener("click", (event) => {
  const deleteRowButton = event.target.closest(".deleteRowButton");
  if (!deleteRowButton) {
    return;
  }
  const row = deleteRowButton.closest("tr");
  const yearMonth = row.querySelector('[name="yearMonth"]').value;
  closeHoursDropdown();
  row.remove();
  markDirty();
  showMessage((formatYearMonth(yearMonth) || "年月未入力") + " の行を削除しました（保存ボタンで確定します）");
});

// 入力内容が変わったら「未保存」にする
workTimeTableBody.addEventListener("input", markDirty);

// -----------------------------------------------------
// 年月の入力欄（クリックでカレンダー表示・空欄禁止）
// -----------------------------------------------------

// クリックしたらカレンダーを開く
workTimeTableBody.addEventListener("click", (event) => {
  const input = event.target.closest('input[name="yearMonth"]');
  if (input && typeof input.showPicker === "function") {
    try {
      input.showPicker();
    } catch (error) {
      // すでに開いている場合などは何もしない
    }
  }
});

// 空欄にされたら元の年月に戻す
workTimeTableBody.addEventListener("change", (event) => {
  const input = event.target.closest('input[name="yearMonth"]');
  if (!input) {
    return;
  }
  if (isValidYearMonth(input.value)) {
    input.dataset.previousValue = input.value;
    markDirty();
  } else {
    input.value = input.dataset.previousValue || getCurrentYearMonth();
    showMessage("年月は空欄にできません", "error");
  }
});

// -----------------------------------------------------
// 時間の入力欄（クリックで0.25刻みの一覧を表示・手入力も可）
// -----------------------------------------------------

// 一覧を表示している入力欄
let activeHoursInput = null;
// 値 → 一覧の項目 の対応表
const hoursOptionMap = new Map();

// 選択肢（0, 0.25, 0.5, …）を作る
function buildHoursOptions() {
  const { step, max } = appConfig.hoursOption;
  const optionCount = Math.round(max / step);
  const fragment = document.createDocumentFragment();
  for (let i = 0; i <= optionCount; i++) {
    const valueText = String(i * step);
    const item = document.createElement("li");
    item.setAttribute("role", "option");
    item.dataset.value = valueText;
    item.textContent = valueText;
    hoursOptionMap.set(valueText, item);
    fragment.appendChild(item);
  }
  hoursDropdown.appendChild(fragment);
}

// 入力中の値に合う項目を強調して見える位置までスクロールする
function highlightHoursOption() {
  const previous = hoursDropdown.querySelector(".isSelected");
  if (previous) {
    previous.classList.remove("isSelected");
    previous.removeAttribute("aria-selected");
  }

  const value = Number(activeHoursInput.value.trim());
  const isEmpty = activeHoursInput.value.trim() === "";
  const item = !isEmpty && Number.isFinite(value) ? hoursOptionMap.get(String(value)) : null;
  if (item) {
    item.classList.add("isSelected");
    item.setAttribute("aria-selected", "true");
    hoursDropdown.scrollTop = item.offsetTop - hoursDropdown.clientHeight / 2 + item.offsetHeight / 2;
  } else if (isEmpty) {
    hoursDropdown.scrollTop = 0;
  }
}

// 一覧を入力欄の真下に表示する
function openHoursDropdown(input) {
  activeHoursInput = input;
  const rect = input.getBoundingClientRect();
  hoursDropdown.style.top = (rect.bottom + window.scrollY + 2) + "px";
  hoursDropdown.style.left = (rect.left + window.scrollX) + "px";
  hoursDropdown.style.width = Math.max(rect.width, 120) + "px";
  hoursDropdown.hidden = false;
  input.setAttribute("aria-expanded", "true");
  highlightHoursOption();
}

function closeHoursDropdown() {
  if (activeHoursInput) {
    activeHoursInput.setAttribute("aria-expanded", "false");
  }
  activeHoursInput = null;
  hoursDropdown.hidden = true;
}

// 時間の入力欄をクリックしたら一覧を開く
workTimeTableBody.addEventListener("click", (event) => {
  const input = event.target.closest(".hoursInput");
  if (input) {
    openHoursDropdown(input);
  }
});

// 手入力中は、合う項目を強調する
workTimeTableBody.addEventListener("input", (event) => {
  if (event.target === activeHoursInput) {
    highlightHoursOption();
  }
});

// 入力欄から離れたら一覧を閉じる
workTimeTableBody.addEventListener("focusout", (event) => {
  if (event.target === activeHoursInput) {
    closeHoursDropdown();
  }
});

// Escキーで一覧を閉じる
workTimeTableBody.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && activeHoursInput) {
    closeHoursDropdown();
  }
});

// 一覧を押しても入力欄からフォーカスを外さない
hoursDropdown.addEventListener("mousedown", (event) => {
  event.preventDefault();
});

// 一覧の項目を選んだら入力欄に入れる
hoursDropdown.addEventListener("click", (event) => {
  const item = event.target.closest("li");
  if (!item || !activeHoursInput) {
    return;
  }
  activeHoursInput.value = item.dataset.value;
  activeHoursInput.classList.remove("inputError");
  markDirty();
  closeHoursDropdown();
});

// 画面の大きさが変わったり、表がスクロールしたら一覧を閉じる
window.addEventListener("resize", closeHoursDropdown);
document.addEventListener("scroll", (event) => {
  if (event.target !== hoursDropdown) {
    closeHoursDropdown();
  }
}, true);

// -----------------------------------------------------
// 入力内容の確認と取り出し
// -----------------------------------------------------

// 全角の数字・小数点を半角にする
function toHalfWidth(text) {
  return text.replace(/[０-９．]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0xfee0));
}

// 入力欄をエラー表示にする
function markInputError(input) {
  input.classList.add("inputError");
  input.setAttribute("aria-invalid", "true");
}

// 表の内容を確認し、保存用のデータに変換する
function collectRecords() {
  const records = [];
  const errors = [];
  const usedYearMonths = new Set();

  // 前回のエラー表示を消す
  workTimeTableBody.querySelectorAll(".inputError").forEach((input) => {
    input.classList.remove("inputError");
    input.removeAttribute("aria-invalid");
  });

  Array.from(workTimeTableBody.rows).forEach((row, index) => {
    const rowLabel = (index + 1) + "行目";
    const yearMonthInput = row.querySelector('[name="yearMonth"]');
    const yearMonth = yearMonthInput.value;

    // 年月：空欄禁止・重複禁止
    if (!isValidYearMonth(yearMonth)) {
      markInputError(yearMonthInput);
      errors.push({ input: yearMonthInput, text: rowLabel + "：年月を入力してください" });
    } else if (usedYearMonths.has(yearMonth)) {
      markInputError(yearMonthInput);
      errors.push({ input: yearMonthInput, text: formatYearMonth(yearMonth) + " が重複しています" });
    } else {
      usedYearMonths.add(yearMonth);
    }

    // 時間：空欄は null、それ以外は 0〜744（31日×24時間）の数値
    const record = { yearMonth: yearMonth };
    hourFieldNames.forEach((fieldName) => {
      const input = row.querySelector('[name="' + fieldName + '"]');
      const text = toHalfWidth(input.value.trim());
      if (text === "") {
        record[fieldName] = null;
        return;
      }
      const value = Number(text);
      if (!Number.isFinite(value) || value < 0 || value > 744) {
        markInputError(input);
        errors.push({ input: input, text: rowLabel + "：" + input.getAttribute("aria-label") + "は 0〜744 の数値で入力してください" });
        record[fieldName] = null;
        return;
      }
      input.value = String(value);
      record[fieldName] = value;
    });

    // 内訳の時間が合計勤務時間を超えていないか
    const totalHours = record.totalWorkHours || 0;
    const overtimeAndHoliday = (record.overtimeHours || 0) + (record.holidayWorkHours || 0);
    if (overtimeAndHoliday > totalHours || (record.lateNightHours || 0) > totalHours) {
      const totalInput = row.querySelector('[name="totalWorkHours"]');
      markInputError(totalInput);
      errors.push({ input: totalInput, text: rowLabel + "：残業・休日・深夜の時間が合計勤務時間を超えています" });
    }

    records.push(record);
  });

  return { records: records, errors: errors };
}

// エラーをお知らせし、最初のエラーの入力欄へ移動する
function showInputErrors(errors) {
  const moreText = errors.length > 1 ? "（ほか" + (errors.length - 1) + "件）" : "";
  showMessage(errors[0].text + moreText, "error");
  errors[0].input.focus();
}

// -----------------------------------------------------
// 保存（JSON形式で保存先へ書き込む）
// -----------------------------------------------------

saveButton.addEventListener("click", () => {
  closeHoursDropdown();
  const { records, errors } = collectRecords();
  if (errors.length > 0) {
    showInputErrors(errors);
    return;
  }

  // ほかの画面で変更されている可能性があるため、保存直前に読み直す
  const employees = loadEmployees();
  const employee = findEmployee(employees, employeeId);
  if (!employee) {
    showMessage("この社員のデータが見つかりません。トップ画面で削除された可能性があります", "error");
    return;
  }

  employee.records = records;
  employee.updatedAt = new Date().toISOString();
  saveEmployees(employees);
  isDirty = false;
  showMessage("保存しました", "success");
});

// -----------------------------------------------------
// 給料明細作成（最も新しい年月のPDFを作る）
// -----------------------------------------------------

payslipButton.addEventListener("click", async () => {
  closeHoursDropdown();
  const { records, errors } = collectRecords();
  if (errors.length > 0) {
    showInputErrors(errors);
    return;
  }

  const latestRecord = getLatestRecord(records);
  if (!latestRecord) {
    showMessage("入力済みの年月がないため、給料明細を作成できません", "error");
    return;
  }

  setButtonBusy(payslipButton, true, "作成中…");
  try {
    const result = await outputPayslips([{ name: currentEmployee.name, record: latestRecord }]);
    showPayslipResult(result);
    if (isDirty) {
      showMessage("画面の入力内容で作成しました。内容はまだ保存されていません", "warning");
    }
  } catch (error) {
    console.error(error);
    showMessage("給料明細の作成に失敗しました：" + error.message, "error");
  } finally {
    setButtonBusy(payslipButton, false);
  }
});

// -----------------------------------------------------
// 戻る・画面を閉じるときの確認
// -----------------------------------------------------

backForm.addEventListener("submit", (event) => {
  if (isDirty && !confirm("保存していない変更があります。保存せずにトップ画面へ戻りますか？")) {
    event.preventDefault();
    return;
  }
  // 確認済みなので、ページ移動時の確認は出さない
  isDirty = false;
});

window.addEventListener("beforeunload", (event) => {
  if (isDirty) {
    event.preventDefault();
    event.returnValue = "";
  }
});

// -----------------------------------------------------
// 初期表示
// -----------------------------------------------------

function initialize() {
  if (!currentEmployee) {
    employeeNameHeading.textContent = "社員が見つかりません";
    saveButton.disabled = true;
    payslipButton.disabled = true;
    addRowButton.disabled = true;
    showMessage("社員のデータが見つかりません。トップ画面から社員名を選んでください", "error");
    return;
  }

  // 見出しとタブの名前に社員名を表示する
  employeeNameHeading.textContent = currentEmployee.name;
  document.title = currentEmployee.name + " - 給与明細作成ツール";

  buildHoursOptions();

  const records = Array.isArray(currentEmployee.records) ? currentEmployee.records : [];
  if (records.length === 0) {
    // 新規作成時は当月の行を1行用意する
    workTimeTableBody.appendChild(createRow({ yearMonth: getCurrentYearMonth() }));
  } else {
    records.forEach((record) => workTimeTableBody.appendChild(createRow(record)));
  }
}

initialize();
