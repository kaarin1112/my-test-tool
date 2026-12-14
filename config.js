// =====================================================
// 設定ファイル
// 保存先や給与計算の条件をここでまとめて管理する
// =====================================================
const appConfig = {
  // 入力内容（JSON）の保存先
  storage: {
    type: "localStorage",        // ブラウザ内の保存領域に保存する
    key: "wageCalc.employees"    // 保存に使うキー名
  },

  // 歯車ボタンで設定したPDF保存先フォルダを記憶する場所（IndexedDB）
  settingsDb: {
    name: "wageCalcSettings",
    storeName: "settings"
  },

  // 給料明細に表示する会社名
  companyName: "株式会社サンプル",

  // 支給の計算条件（※仮の値。実際の条件に合わせて変更する）
  pay: {
    hourlyWage: 1200,            // 時給（円）
    overtimeRate: 1.25,          // 残業の割増率
    holidayRate: 1.35,           // 休日勤務の割増率
    lateNightPremiumRate: 0.25,  // 深夜勤務の割増分（時給に上乗せする率）
    commuteAllowance: 10000      // 通勤手当（円・毎月固定）
  },

  // 控除の計算条件（※簡易的な仮の率。実際の料率・税額表とは異なる）
  deduction: {
    healthInsuranceRate: 0.05,      // 健康保険料率
    pensionRate: 0.0915,            // 厚生年金保険料率
    employmentInsuranceRate: 0.006, // 雇用保険料率
    incomeTaxRate: 0.03,            // 所得税率（簡易計算）
    residentTax: 8000               // 住民税（円・毎月固定）
  },

  // 時間入力欄の選択肢（0.25刻み）
  hoursOption: {
    step: 0.25,
    max: 300
  }
};
