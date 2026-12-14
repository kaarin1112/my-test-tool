// =====================================================
// 共通処理（トップ画面・入力画面の両方で使う）
// =====================================================

// 時間を入力する項目の一覧
const hourFieldNames = ["totalWorkHours", "overtimeHours", "lateNightHours", "holidayWorkHours"];

// -----------------------------------------------------
// データの読み書き（JSON形式で保存する）
// -----------------------------------------------------

// 保存済みの社員一覧を読み込む
function loadEmployees() {
  const json = localStorage.getItem(appConfig.storage.key);
  if (!json) {
    return [];
  }
  try {
    const data = JSON.parse(json);
    return Array.isArray(data.employees) ? data.employees : [];
  } catch (error) {
    console.error("保存データの読み込みに失敗しました", error);
    return [];
  }
}

// 社員一覧をJSON形式で保存する
function saveEmployees(employees) {
  const data = {
    version: 1,
    savedAt: new Date().toISOString(),
    employees: employees
  };
  localStorage.setItem(appConfig.storage.key, JSON.stringify(data, null, 2));
}

// IDで社員を探す
function findEmployee(employees, employeeId) {
  return employees.find((employee) => employee.id === employeeId) || null;
}

// 社員ごとの一意なIDを作る
function createEmployeeId() {
  return "emp_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// 入力済みのうち、最も新しい年月のデータを返す
function getLatestRecord(records) {
  if (!Array.isArray(records) || records.length === 0) {
    return null;
  }
  // "YYYY-MM" 形式は文字列のまま比較すれば新旧が分かる
  return records.reduce((latest, record) => {
    return !latest || record.yearMonth > latest.yearMonth ? record : latest;
  }, null);
}

// -----------------------------------------------------
// 年月・日付・数値の表示
// -----------------------------------------------------

// 当月を "YYYY-MM" 形式で返す
function getCurrentYearMonth() {
  const today = new Date();
  return toYearMonthText(today.getFullYear(), today.getMonth() + 1);
}

// "YYYY-MM" に月数を足す（例：2026-12 に 1 を足すと 2027-01）
function addMonths(yearMonth, monthCount) {
  const [year, month] = yearMonth.split("-").map(Number);
  const date = new Date(year, month - 1 + monthCount, 1);
  return toYearMonthText(date.getFullYear(), date.getMonth() + 1);
}

// 年と月から "YYYY-MM" を作る
function toYearMonthText(year, month) {
  return year + "-" + String(month).padStart(2, "0");
}

// "YYYY-MM" が正しい形式か調べる
function isValidYearMonth(yearMonth) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(yearMonth || "");
}

// "YYYY-MM" を "YYYY年M月" にする
function formatYearMonth(yearMonth) {
  if (!isValidYearMonth(yearMonth)) {
    return "";
  }
  const [year, month] = yearMonth.split("-").map(Number);
  return year + "年" + month + "月";
}

// 日時を "YYYY-MM-DD" にする
function formatDate(dateText) {
  const date = new Date(dateText);
  if (isNaN(date.getTime())) {
    return "";
  }
  return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
}

// 金額を "¥1,234" にする
function formatYen(amount) {
  return "¥" + amount.toLocaleString("ja-JP");
}

// 時間を "8.25時間" にする
function formatHours(hours) {
  return (hours || 0).toLocaleString("ja-JP", { maximumFractionDigits: 2 }) + "時間";
}

// HTMLに埋め込む文字を無害化する
function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// -----------------------------------------------------
// 画面右下のお知らせ表示
// -----------------------------------------------------

// type は "info" / "success" / "warning" / "error"
function showMessage(text, type = "info") {
  let container = document.getElementById("toastContainer");
  if (!container) {
    container = document.createElement("div");
    container.id = "toastContainer";
    container.className = "toastContainer";
    document.body.appendChild(container);
  }

  const toast = document.createElement("div");
  toast.className = "toast " + type;
  // エラーは読み上げソフトにすぐ伝える
  toast.setAttribute("role", type === "error" ? "alert" : "status");
  toast.textContent = text;
  container.appendChild(toast);

  // エラーは長めに表示してから消す
  const displayTime = type === "error" || type === "warning" ? 7000 : 4000;
  setTimeout(() => toast.remove(), displayTime);
}

// ボタンを処理中の状態にする／戻す
function setButtonBusy(button, isBusy, busyLabel) {
  if (isBusy) {
    button.dataset.originalLabel = button.textContent;
    button.textContent = busyLabel;
    button.disabled = true;
  } else {
    button.textContent = button.dataset.originalLabel || button.textContent;
    button.disabled = false;
  }
}

// -----------------------------------------------------
// 設定の保存（IndexedDB）
// フォルダの情報はJSONにできないため、IndexedDBに保存する
// -----------------------------------------------------

const pdfFolderSettingKey = "pdfFolderHandle";

// 設定用データベースを開く（応答がないときは3秒であきらめる）
function openSettingsDb() {
  return new Promise((resolve, reject) => {
    setTimeout(() => reject(new Error("設定の読み込みがタイムアウトしました")), 3000);
    const request = indexedDB.open(appConfig.settingsDb.name, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(appConfig.settingsDb.storeName);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// 設定の読み書きを行う共通処理
async function runSettingsRequest(mode, action) {
  const db = await openSettingsDb();
  try {
    return await new Promise((resolve, reject) => {
      const store = db.transaction(appConfig.settingsDb.storeName, mode).objectStore(appConfig.settingsDb.storeName);
      const request = action(store);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

function getSetting(key) {
  return runSettingsRequest("readonly", (store) => store.get(key));
}

function setSetting(key, value) {
  return runSettingsRequest("readwrite", (store) => store.put(value, key));
}

function deleteSetting(key) {
  return runSettingsRequest("readwrite", (store) => store.delete(key));
}

// -----------------------------------------------------
// PDFの保存先フォルダ
// -----------------------------------------------------

// フォルダ指定に対応したブラウザか（Chrome / Edge など）
function isFolderPickerSupported() {
  return "showDirectoryPicker" in window;
}

// 保存先フォルダを選んで記憶する
async function choosePdfFolder() {
  const folderHandle = await window.showDirectoryPicker({ id: "wageCalcPdf", mode: "readwrite" });
  await setSetting(pdfFolderSettingKey, folderHandle);
  return folderHandle;
}

// 記憶している保存先フォルダを取り出す（未設定なら null）
async function getPdfFolder() {
  if (!isFolderPickerSupported()) {
    return null;
  }
  try {
    return (await getSetting(pdfFolderSettingKey)) || null;
  } catch (error) {
    console.error("保存先フォルダの読み込みに失敗しました", error);
    return null;
  }
}

// 保存先フォルダの設定を解除する
function clearPdfFolder() {
  return deleteSetting(pdfFolderSettingKey);
}

// フォルダへの書き込み許可を確認し、必要なら許可を求める
async function ensureFolderPermission(folderHandle) {
  const options = { mode: "readwrite" };
  if ((await folderHandle.queryPermission(options)) === "granted") {
    return true;
  }
  return (await folderHandle.requestPermission(options)) === "granted";
}

// -----------------------------------------------------
// 給与の計算
// -----------------------------------------------------

function calculatePay(record) {
  const pay = appConfig.pay;
  const deduction = appConfig.deduction;

  // 空欄の時間は 0 として扱う
  const totalHours = record.totalWorkHours || 0;
  const overtimeHours = record.overtimeHours || 0;
  const lateNightHours = record.lateNightHours || 0;
  const holidayHours = record.holidayWorkHours || 0;

  // 通常勤務時間 = 合計勤務時間 - 残業時間 - 休日勤務時間
  const regularHours = Math.max(totalHours - overtimeHours - holidayHours, 0);

  // 支給（1円未満は切り捨て）
  const basePay = Math.floor(pay.hourlyWage * regularHours);
  const overtimePay = Math.floor(pay.hourlyWage * pay.overtimeRate * overtimeHours);
  const lateNightPay = Math.floor(pay.hourlyWage * pay.lateNightPremiumRate * lateNightHours);
  const holidayPay = Math.floor(pay.hourlyWage * pay.holidayRate * holidayHours);
  const commuteAllowance = pay.commuteAllowance;
  const grossPay = basePay + overtimePay + lateNightPay + holidayPay + commuteAllowance;

  // 控除（社会保険料は通勤手当を除いた額にかける簡易計算）
  const insuranceBase = grossPay - commuteAllowance;
  const healthInsurance = Math.floor(insuranceBase * deduction.healthInsuranceRate);
  const pension = Math.floor(insuranceBase * deduction.pensionRate);
  const employmentInsurance = Math.floor(grossPay * deduction.employmentInsuranceRate);
  const taxableAmount = Math.max(insuranceBase - healthInsurance - pension - employmentInsurance, 0);
  const incomeTax = Math.floor(taxableAmount * deduction.incomeTaxRate);
  const residentTax = deduction.residentTax;
  const totalDeduction = healthInsurance + pension + employmentInsurance + incomeTax + residentTax;

  return {
    totalHours, regularHours, overtimeHours, lateNightHours, holidayHours,
    basePay, overtimePay, lateNightPay, holidayPay, commuteAllowance, grossPay,
    healthInsurance, pension, employmentInsurance, incomeTax, residentTax, totalDeduction,
    netPay: grossPay - totalDeduction
  };
}

// -----------------------------------------------------
// 給料明細（PDF）の作成
// -----------------------------------------------------

// PDFのファイル名を作る（行名_YYYYMM.pdf）
function makePayslipFileName(employeeName, yearMonth) {
  // ファイル名に使えない文字は "_" に置き換える
  const safeName = employeeName.replace(/[\\/:*?"<>|]/g, "_").trim();
  return safeName + "_" + yearMonth.replace("-", "") + ".pdf";
}

// 給料明細の見た目（HTML）を作る
function buildPayslipElement(employeeName, record) {
  const result = calculatePay(record);
  const today = new Date();
  const issueDate = today.getFullYear() + "年" + (today.getMonth() + 1) + "月" + today.getDate() + "日";

  // 金額の行を作る
  const amountRow = (label, amount) => "<tr><th>" + label + "</th><td class=\"amount\">" + formatYen(amount) + "</td></tr>";
  const totalRow = (label, amount) => "<tr class=\"totalRow\"><th>" + label + "</th><td class=\"amount\">" + formatYen(amount) + "</td></tr>";

  const sheet = document.createElement("div");
  sheet.className = "payslipSheet";
  sheet.innerHTML =
    "<h1 class=\"payslipTitle\">給与明細書</h1>" +
    "<p class=\"payslipPeriod\">" + formatYearMonth(record.yearMonth) + "分</p>" +
    "<div class=\"payslipHeader\">" +
      "<div><span class=\"payslipName\">" + escapeHtml(employeeName) + "</span> 様</div>" +
      "<div class=\"payslipCompany\">" + escapeHtml(appConfig.companyName) + "<br>発行日：" + issueDate + "</div>" +
    "</div>" +

    // 勤怠
    "<section class=\"payslipSection\">" +
      "<h3>勤怠</h3>" +
      "<table class=\"payslipTable\">" +
        "<thead><tr><th>合計勤務時間</th><th>通常勤務時間</th><th>残業時間</th><th>深夜勤務時間</th><th>休日勤務時間</th></tr></thead>" +
        "<tbody><tr>" +
          "<td class=\"amount\">" + formatHours(result.totalHours) + "</td>" +
          "<td class=\"amount\">" + formatHours(result.regularHours) + "</td>" +
          "<td class=\"amount\">" + formatHours(result.overtimeHours) + "</td>" +
          "<td class=\"amount\">" + formatHours(result.lateNightHours) + "</td>" +
          "<td class=\"amount\">" + formatHours(result.holidayHours) + "</td>" +
        "</tr></tbody>" +
      "</table>" +
    "</section>" +

    // 支給と控除を横に並べる
    "<div class=\"payslipColumns\">" +
      "<section class=\"payslipSection\">" +
        "<h3>支給</h3>" +
        "<table class=\"payslipTable\"><tbody>" +
          amountRow("基本給", result.basePay) +
          amountRow("残業手当", result.overtimePay) +
          amountRow("深夜手当", result.lateNightPay) +
          amountRow("休日手当", result.holidayPay) +
          amountRow("通勤手当", result.commuteAllowance) +
          totalRow("支給合計", result.grossPay) +
        "</tbody></table>" +
      "</section>" +
      "<section class=\"payslipSection\">" +
        "<h3>控除</h3>" +
        "<table class=\"payslipTable\"><tbody>" +
          amountRow("健康保険料", result.healthInsurance) +
          amountRow("厚生年金保険料", result.pension) +
          amountRow("雇用保険料", result.employmentInsurance) +
          amountRow("所得税", result.incomeTax) +
          amountRow("住民税", result.residentTax) +
          totalRow("控除合計", result.totalDeduction) +
        "</tbody></table>" +
      "</section>" +
    "</div>" +

    // 差引支給額
    "<div class=\"payslipNet\">" +
      "<span class=\"payslipNetLabel\">差引支給額</span>" +
      "<span class=\"payslipNetValue\">" + formatYen(result.netPay) + "</span>" +
    "</div>" +
    "<p class=\"payslipFooter\">時給 " + formatYen(appConfig.pay.hourlyWage) + "　/　残業 ×" + appConfig.pay.overtimeRate +
      "　/　休日 ×" + appConfig.pay.holidayRate + "　/　深夜割増 ＋" + appConfig.pay.lateNightPremiumRate + "</p>";

  return sheet;
}

// 給料明細の見た目からPDFデータ（Blob）を作る
function createPayslipPdfBlob(sheetElement) {
  const options = {
    margin: 10,
    image: { type: "jpeg", quality: 0.98 },
    html2canvas: { scale: 2, backgroundColor: "#ffffff" },
    jsPDF: { unit: "mm", format: "a4", orientation: "portrait" }
  };
  return html2pdf().set(options).from(sheetElement).outputPdf("blob");
}

// Blobをダウンロードとして保存する
function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // ダウンロード開始を待ってから後片付けする
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// 給料明細PDFをまとめて作成し、保存する
// targets は { name: 社員名, record: その月のデータ } の配列
async function outputPayslips(targets) {
  if (typeof html2pdf === "undefined") {
    throw new Error("PDF作成用のライブラリ（lib/html2pdf.bundle.min.js）を読み込めませんでした");
  }

  // 書き込み許可は、ボタンを押した直後に確認する必要があるため最初に行う
  let folderHandle = await getPdfFolder();
  if (folderHandle) {
    let isGranted = false;
    try {
      isGranted = await ensureFolderPermission(folderHandle);
    } catch (error) {
      console.error(error);
    }
    if (!isGranted) {
      showMessage("保存先フォルダへの書き込みが許可されなかったため、ダウンロードフォルダに保存します", "warning");
      folderHandle = null;
    }
  }

  const fileNames = [];
  for (const target of targets) {
    const fileName = makePayslipFileName(target.name, target.record.yearMonth);
    const pdfBlob = await createPayslipPdfBlob(buildPayslipElement(target.name, target.record));

    if (folderHandle) {
      // 設定したフォルダに書き込む（同じ名前のファイルは上書き）
      const fileHandle = await folderHandle.getFileHandle(fileName, { create: true });
      const writable = await fileHandle.createWritable();
      await writable.write(pdfBlob);
      await writable.close();
    } else {
      downloadBlob(pdfBlob, fileName);
    }
    fileNames.push(fileName);
  }

  return {
    fileNames: fileNames,
    folderName: folderHandle ? folderHandle.name : null
  };
}

// 作成結果をお知らせ表示する
function showPayslipResult(result) {
  const place = result.folderName ? "保存先：" + result.folderName : "ダウンロードフォルダに保存";
  showMessage("給料明細を作成しました（" + place + "）：" + result.fileNames.join("、"), "success");
}
