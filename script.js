// =====================================================
// トップ画面（index.html）の処理
// =====================================================

// 画面の部品
const createEmployeeForm = document.getElementById("createEmployeeForm");
const newEmployeeNameInput = document.getElementById("newEmployeeName");
const deleteButton = document.getElementById("deleteButton");
const payslipButton = document.getElementById("payslipButton");
const settingsButton = document.getElementById("settingsButton");
const employeeTableBody = document.getElementById("employeeWageTableBody");

// 削除確認のサブウィンドウ
const deleteConfirmDialog = document.getElementById("deleteConfirmDialog");
const deleteTargetList = document.getElementById("deleteTargetList");
const deleteYesButton = document.getElementById("deleteYesButton");
const deleteNoButton = document.getElementById("deleteNoButton");

// PDF保存先設定のサブウィンドウ
const settingsDialog = document.getElementById("settingsDialog");
const pdfFolderNameText = document.getElementById("pdfFolderName");
const pdfFolderNote = document.getElementById("pdfFolderNote");
const chooseFolderButton = document.getElementById("chooseFolderButton");
const clearFolderButton = document.getElementById("clearFolderButton");
const closeSettingsButton = document.getElementById("closeSettingsButton");

// 削除確認中の社員ID
let pendingDeleteIds = [];

// -----------------------------------------------------
// 一覧の表示
// -----------------------------------------------------

// 保存データから一覧を作り直す（highlightId の行は追加直後として強調する）
function renderEmployeeList(highlightId) {
  const employees = loadEmployees();
  employeeTableBody.replaceChildren();

  // データがないときは案内を表示する
  if (employees.length === 0) {
    const row = document.createElement("tr");
    row.className = "emptyRow";
    const cell = document.createElement("td");
    cell.colSpan = 4;
    cell.textContent = "作成済みの社員賃金はありません。社員名を入力して「新規作成」を押してください。";
    row.appendChild(cell);
    employeeTableBody.appendChild(row);
    return;
  }

  employees.forEach((employee) => {
    const row = document.createElement("tr");
    if (employee.id === highlightId) {
      row.classList.add("justAdded");
    }

    // チェックボックス
    const checkCell = document.createElement("td");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.name = "selectedEmployee";
    checkbox.value = employee.id;
    checkbox.setAttribute("aria-label", employee.name + "を選択");
    checkCell.appendChild(checkbox);

    // 社員名（入力画面へのリンク）
    const nameCell = document.createElement("td");
    const link = document.createElement("a");
    link.href = "create.html?id=" + encodeURIComponent(employee.id);
    link.textContent = employee.name;
    nameCell.appendChild(link);

    // 入力済みの最新年月
    const latestCell = document.createElement("td");
    const latestRecord = getLatestRecord(employee.records);
    latestCell.textContent = latestRecord ? formatYearMonth(latestRecord.yearMonth) : "未入力";
    if (!latestRecord) {
      latestCell.classList.add("mutedText");
    }

    // 最終更新日
    const updatedCell = document.createElement("td");
    updatedCell.textContent = formatDate(employee.updatedAt);

    row.append(checkCell, nameCell, latestCell, updatedCell);
    employeeTableBody.appendChild(row);
  });
}

// チェック済みの社員IDを一覧の並び順で返す
function getCheckedEmployeeIds() {
  const checkedBoxes = employeeTableBody.querySelectorAll('input[name="selectedEmployee"]:checked');
  return Array.from(checkedBoxes, (checkbox) => checkbox.value);
}

// -----------------------------------------------------
// 新規作成
// -----------------------------------------------------

createEmployeeForm.addEventListener("submit", (event) => {
  // 画面遷移はせず、一覧に行を追加する
  event.preventDefault();

  const employeeName = newEmployeeNameInput.value.trim();
  if (!employeeName) {
    showMessage("社員名を入力してください", "error");
    newEmployeeNameInput.focus();
    return;
  }

  const employees = loadEmployees();
  // PDFのファイル名が重ならないよう、同じ名前は登録しない
  if (employees.some((employee) => employee.name === employeeName)) {
    showMessage("「" + employeeName + "」はすでに登録されています", "error");
    newEmployeeNameInput.focus();
    return;
  }

  const newEmployee = {
    id: createEmployeeId(),
    name: employeeName,
    records: [],
    updatedAt: new Date().toISOString()
  };
  // 一覧の一番上に追加する
  employees.unshift(newEmployee);
  saveEmployees(employees);

  renderEmployeeList(newEmployee.id);
  newEmployeeNameInput.value = "";
  showMessage("「" + employeeName + "」を追加しました", "success");
});

// -----------------------------------------------------
// 削除
// -----------------------------------------------------

deleteButton.addEventListener("click", () => {
  const checkedIds = getCheckedEmployeeIds();
  if (checkedIds.length === 0) {
    showMessage("削除する行にチェックを入れてください", "error");
    return;
  }

  // 削除対象の名前を一覧表示して確認する
  const employees = loadEmployees();
  deleteTargetList.replaceChildren();
  checkedIds.forEach((employeeId) => {
    const employee = findEmployee(employees, employeeId);
    if (employee) {
      const item = document.createElement("li");
      item.textContent = employee.name;
      deleteTargetList.appendChild(item);
    }
  });

  pendingDeleteIds = checkedIds;
  deleteConfirmDialog.showModal();
  // 誤操作を防ぐため、最初は「いいえ」を選んだ状態にする
  deleteNoButton.focus();
});

// 「はい」：削除する
deleteYesButton.addEventListener("click", () => {
  const employees = loadEmployees();
  const remainingEmployees = employees.filter((employee) => !pendingDeleteIds.includes(employee.id));
  const deletedCount = employees.length - remainingEmployees.length;

  saveEmployees(remainingEmployees);
  pendingDeleteIds = [];
  deleteConfirmDialog.close();
  renderEmployeeList();
  showMessage(deletedCount + "件を削除しました", "success");
});

// 「いいえ」：何もせず閉じる
deleteNoButton.addEventListener("click", () => {
  deleteConfirmDialog.close();
});

// Escキーなどで閉じたときも削除対象を忘れる
deleteConfirmDialog.addEventListener("close", () => {
  pendingDeleteIds = [];
});

// -----------------------------------------------------
// 給料明細作成
// -----------------------------------------------------

payslipButton.addEventListener("click", async () => {
  const checkedIds = getCheckedEmployeeIds();
  if (checkedIds.length === 0) {
    showMessage("給料明細を作成する行にチェックを入れてください", "error");
    return;
  }

  // チェック済みの社員ごとに、最も新しい年月のデータを集める
  const employees = loadEmployees();
  const targets = [];
  const skippedNames = [];
  checkedIds.forEach((employeeId) => {
    const employee = findEmployee(employees, employeeId);
    if (!employee) {
      return;
    }
    const latestRecord = getLatestRecord(employee.records);
    if (latestRecord) {
      targets.push({ name: employee.name, record: latestRecord });
    } else {
      skippedNames.push(employee.name);
    }
  });

  if (skippedNames.length > 0) {
    showMessage(skippedNames.join("、") + " は入力済みの年月がないため、給料明細を作成できません", "warning");
  }
  if (targets.length === 0) {
    return;
  }

  setButtonBusy(payslipButton, true, "作成中…");
  try {
    const result = await outputPayslips(targets);
    showPayslipResult(result);
  } catch (error) {
    console.error(error);
    showMessage("給料明細の作成に失敗しました：" + error.message, "error");
  } finally {
    setButtonBusy(payslipButton, false);
  }
});

// -----------------------------------------------------
// 歯車ボタン：PDF保存先の設定
// -----------------------------------------------------

// サブウィンドウの表示内容を今の設定に合わせる
async function updateSettingsDialog() {
  if (!isFolderPickerSupported()) {
    pdfFolderNameText.textContent = "ダウンロードフォルダ";
    pdfFolderNote.textContent = "このブラウザはフォルダの指定に対応していません。保存先を指定するには Chrome または Edge を使ってください。";
    chooseFolderButton.disabled = true;
    clearFolderButton.disabled = true;
    return;
  }

  pdfFolderNameText.textContent = "読み込み中…";
  pdfFolderNote.textContent = "";
  const folderHandle = await getPdfFolder();
  if (folderHandle) {
    pdfFolderNameText.textContent = folderHandle.name;
    pdfFolderNote.textContent = "ブラウザの仕組み上、フォルダ名のみ表示されます。";
    clearFolderButton.disabled = false;
  } else {
    pdfFolderNameText.textContent = "未設定";
    pdfFolderNote.textContent = "未設定の場合は、ブラウザのダウンロードフォルダに保存されます。";
    clearFolderButton.disabled = true;
  }
}

settingsButton.addEventListener("click", () => {
  // 先にサブウィンドウを開き、保存先の表示はあとから更新する
  settingsDialog.showModal();
  updateSettingsDialog();
});

// フォルダを選ぶ
chooseFolderButton.addEventListener("click", async () => {
  try {
    const folderHandle = await choosePdfFolder();
    await updateSettingsDialog();
    showMessage("PDFの保存先を「" + folderHandle.name + "」に設定しました", "success");
  } catch (error) {
    // フォルダ選択をキャンセルしたときは何もしない
    if (error.name === "AbortError") {
      return;
    }
    console.error(error);
    showMessage("保存先を設定できませんでした：" + error.message, "error");
  }
});

// 設定を解除する
clearFolderButton.addEventListener("click", async () => {
  try {
    await clearPdfFolder();
    await updateSettingsDialog();
    showMessage("PDFの保存先の設定を解除しました", "success");
  } catch (error) {
    console.error(error);
    showMessage("設定を解除できませんでした：" + error.message, "error");
  }
});

closeSettingsButton.addEventListener("click", () => {
  settingsDialog.close();
});

// -----------------------------------------------------
// 初期表示
// -----------------------------------------------------
renderEmployeeList();
