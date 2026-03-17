// ===== Shared Data Layer =====
const DB = {
  getProperties() { return JSON.parse(localStorage.getItem("sekisan_properties") || "[]"); },
  saveProperties(list) { localStorage.setItem("sekisan_properties", JSON.stringify(list)); },
  getProperty(id) { return this.getProperties().find(p => p.id === id) || null; },
  saveProperty(prop) { const list = this.getProperties(); const idx = list.findIndex(p => p.id === prop.id); if (idx >= 0) list[idx] = prop; else list.push(prop); this.saveProperties(list); return prop; },
  deleteProperty(id) { this.saveProperties(this.getProperties().filter(p => p.id !== id)); this.deleteEstimation(id); },
  getEstimations() { return JSON.parse(localStorage.getItem("sekisan_estimations") || "[]"); },
  saveEstimations(list) { localStorage.setItem("sekisan_estimations", JSON.stringify(list)); },
  getEstimation(propertyId) { return this.getEstimations().find(e => e.propertyId === propertyId) || null; },
  saveEstimation(est) { const list = this.getEstimations(); const idx = list.findIndex(e => e.propertyId === est.propertyId); if (idx >= 0) list[idx] = est; else list.push(est); this.saveEstimations(list); return est; },
  deleteEstimation(propertyId) { this.saveEstimations(this.getEstimations().filter(e => e.propertyId !== propertyId)); },
  newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); },
  today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; },
  todayJP() { const d = new Date(); return `${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日`; },
};

const STATUS = { SURVEY_DRAFT: "調査入力中", SURVEY_DONE: "調査完了", ESTIMATING: "積算中", ESTIMATED: "積算完了", QUOTED: "見積済" };
const STATUS_COLORS = { [STATUS.SURVEY_DRAFT]: "#95a5a6", [STATUS.SURVEY_DONE]: "#2980b9", [STATUS.ESTIMATING]: "#e67e22", [STATUS.ESTIMATED]: "#27ae60", [STATUS.QUOTED]: "#8e44ad" };

const n = (v) => parseFloat(v) || 0;
const fmt = (v) => Math.round(v).toLocaleString("ja-JP");
const fmtYen = (v) => "¥" + fmt(v);
const round2 = (v) => Math.round(v * 100) / 100;

// ===== Survey Template =====
// Defines all items that appear on a survey form, organized by work category.
// Each item has: id, name, supplement, description, unit, hasBreakdown, breakdownLabels, enabled(default)
// The survey stores the filled-in values per item.

const SURVEY_CATEGORIES = [
  {
    key: "temporary", label: "仮設工事", color: "#95a5a6",
    items: [
      { id: "scaffold", name: "足場", desc: "足場の数量を入力", unit: "㎡", hasBreakdown: true, breakdownLabels: ["東面","西面","南面","北面"], defaultEnabled: true },
      { id: "antenna", name: "BS・CSSアンテナ移設復旧", unit: "式", defaultEnabled: false },
      { id: "power_protect", name: "電力保護管取付", unit: "式", defaultEnabled: false },
      { id: "road_permit", name: "道路使用占有許可", unit: "式", defaultEnabled: false },
      { id: "traffic_guard", name: "交通誘導員", supplement: "組立時/解体時", unit: "人日", defaultEnabled: false },
      { id: "signage", name: "営業中幕", unit: "式", defaultEnabled: false },
      { id: "parking_move", name: "駐車場移動", unit: "式", defaultEnabled: false },
      { id: "neighbor", name: "越境・近隣対策", unit: "式", defaultEnabled: false },
    ]
  },
  {
    key: "waterproof", label: "防水工事", color: "#e84393",
    items: [
      { id: "wp_roof", name: "屋根", unit: "㎡", hasBreakdown: true, breakdownLabels: ["階段庇","バルコニー庇","廊下庇"], defaultEnabled: true },
      { id: "wp_balcony", name: "バルコニー", unit: "㎡", defaultEnabled: true },
      { id: "wp_corridor", name: "廊下", unit: "㎡", defaultEnabled: true },
      { id: "wp_corridor_gutter", name: "廊下側溝", unit: "㎡", defaultEnabled: false },
      { id: "wp_drain", name: "ドレン", unit: "箇所", hasBreakdown: true, breakdownLabels: ["屋根","廊下","バルコニー"], defaultEnabled: true },
    ]
  },
  {
    key: "paint", label: "塗装工事", color: "#e67e22",
    items: [
      { id: "pt_wall", name: "外壁", unit: "㎡", hasBreakdown: true, breakdownLabels: ["東面","西面","南面","北面"], defaultEnabled: true },
      { id: "pt_balcony_rail_ext", name: "バルコニー手摺外壁見付", unit: "㎡", defaultEnabled: true },
      { id: "pt_stair_corridor_wall", name: "階段・廊下外壁", unit: "㎡", defaultEnabled: true },
      { id: "pt_stair_corridor_rail", name: "階段・廊下手摺外壁見付", unit: "㎡", hasBreakdown: true, breakdownLabels: ["東面","北面"], defaultEnabled: true },
      { id: "pt_corridor_wall", name: "廊下外壁", unit: "㎡", defaultEnabled: true },
      { id: "pt_corridor_rail_inner", name: "廊下手摺内壁", unit: "㎡", defaultEnabled: true },
      { id: "pt_balcony_wall", name: "バルコニー外壁", unit: "㎡", defaultEnabled: true },
      { id: "pt_balcony_rail_inner", name: "バルコニー手摺内壁", unit: "㎡", defaultEnabled: true },
      { id: "pt_roof", name: "屋根", unit: "㎡", defaultEnabled: false },
      { id: "pt_corridor_soffit", name: "廊下上裏", unit: "㎡", defaultEnabled: true },
      { id: "pt_balcony_soffit", name: "バルコニー上裏", unit: "㎡", defaultEnabled: true },
    ]
  },
  {
    key: "paint_iron", label: "鉄部塗装", color: "#7f8c8d",
    items: [
      { id: "ir_ridge", name: "棟板金", unit: "m", defaultEnabled: false },
      { id: "ir_roof_cap", name: "屋根笠木", unit: "m", defaultEnabled: false },
      { id: "ir_ac_bracket", name: "室外機架台", unit: "箇所", defaultEnabled: false },
      { id: "ir_door_frame", name: "玄関ドア枠", unit: "㎡", defaultEnabled: true },
      { id: "ir_bay_window", name: "出窓庇", unit: "箇所", hasBreakdown: true, breakdownLabels: ["東面","西面"], defaultEnabled: false },
      { id: "ir_stair", name: "階段", unit: "㎡", defaultEnabled: false },
      { id: "ir_bicycle", name: "駐輪場", unit: "㎡", defaultEnabled: false },
    ]
  },
  {
    key: "paint_accessory", label: "付帯部塗装", color: "#d35400",
    items: [
      { id: "ac_clothesline", name: "物干し金物", unit: "箇所", defaultEnabled: false },
      { id: "ac_louver_100", name: "丸型フード付きガラリ φ100", unit: "箇所", defaultEnabled: false },
      { id: "ac_louver_150f", name: "丸型フード付きガラリ φ150", unit: "箇所", defaultEnabled: false },
      { id: "ac_louver_150", name: "丸型ガラリ φ150", unit: "箇所", defaultEnabled: false },
      { id: "ac_louver_200", name: "丸型ガラリ φ200", unit: "箇所", defaultEnabled: false },
      { id: "ac_window_guard", name: "窓格子", unit: "箇所", defaultEnabled: false },
      { id: "ac_partition", name: "隔壁板", unit: "枚", defaultEnabled: false },
      { id: "ac_gutter", name: "雨樋", unit: "m", hasBreakdown: true, breakdownLabels: ["南面","北面"], defaultEnabled: false },
      { id: "ac_elec_box", name: "電気ボックス", unit: "箇所", defaultEnabled: false },
    ]
  },
  {
    key: "sealing", label: "シーリング工事", color: "#2980b9",
    items: [
      { id: "sl_rc_joint", name: "打継（伸縮）目地", supplement: "RC造系", unit: "m", defaultEnabled: false },
      { id: "sl_wood_joint", name: "目地", supplement: "木造系", unit: "m", defaultEnabled: false },
      { id: "sl_alc_joint_tile", name: "目地（タイル面）", supplement: "ALC系", unit: "m", hasBreakdown: true, breakdownLabels: ["東面","西面","南面","北面"], defaultEnabled: true },
      { id: "sl_alc_joint_alc", name: "目地（ALC面）", supplement: "ALC系", unit: "m", hasBreakdown: true, breakdownLabels: ["南面","北面"], defaultEnabled: true },
      { id: "sl_fitting", name: "建具廻り", unit: "m", defaultEnabled: true },
      { id: "sl_fitting_ps", name: "建具廻り：PS扉", unit: "m", defaultEnabled: false },
      { id: "sl_fitting_door", name: "建具廻り：玄関ドア", unit: "m", defaultEnabled: true },
      { id: "sl_sash", name: "サッシ廻り", unit: "m", hasBreakdown: true, breakdownLabels: ["東面","西面","南面","北面"], defaultEnabled: true },
      { id: "sl_stair_end", name: "階段端末", unit: "m", defaultEnabled: false },
      { id: "sl_louver", name: "ガラリ廻り", unit: "m", hasBreakdown: true, breakdownLabels: ["丸型フード付φ100","丸型フード付φ150","丸型φ150","丸型φ200"], defaultEnabled: false },
      { id: "sl_misc", name: "雑シーリング", unit: "式", defaultEnabled: true, fixedQty: 1 },
    ]
  },
  {
    key: "hardware", label: "金物等交換工事", color: "#16a085",
    items: [
      { id: "hw_nameplate", name: "室名札", unit: "枚", defaultEnabled: false },
      { id: "hw_floor_sign", name: "階数表示板", unit: "枚", defaultEnabled: false },
      { id: "hw_mailbox", name: "集合ポスト", unit: "式", defaultEnabled: false },
      { id: "hw_noticeboard", name: "掲示板", unit: "枚", defaultEnabled: false },
      { id: "hw_extinguisher_box", name: "消火器ボックス", unit: "箇所", defaultEnabled: false },
      { id: "hw_extinguisher_plate", name: "消火器プレート", unit: "枚", defaultEnabled: false },
    ]
  },
  {
    key: "repair", label: "修繕工事", color: "#c0392b",
    items: [
      { id: "rp_drain", name: "ドレン", unit: "箇所", defaultEnabled: false },
      { id: "rp_foundation", name: "基礎", unit: "式", defaultEnabled: false },
      { id: "rp_slate", name: "スレート", unit: "式", defaultEnabled: false },
      { id: "rp_soffit_replace", name: "軒天貼替工事", unit: "㎡", hasBreakdown: true, breakdownLabels: ["バルコニー","廊下"], defaultEnabled: false, requiresEstimate: true },
    ]
  },
  {
    key: "base_repair", label: "下地補修工事", color: "#8e44ad",
    items: [
      { id: "br_survey_tile", name: "調査・マーキング（タイル面）", unit: "㎡", defaultEnabled: true },
      { id: "br_survey_alc", name: "調査・マーキング（ALC面）", unit: "㎡", defaultEnabled: true },
      { id: "br_crack_s_tile", name: "ひび割れ 0.3mm未満（タイル面）", unit: "m", defaultEnabled: true },
      { id: "br_crack_m_tile", name: "ひび割れ 0.3mm以上（タイル面）", unit: "m", defaultEnabled: true },
      { id: "br_crack_l_tile", name: "ひび割れ 1mm以上（タイル面）", unit: "m", defaultEnabled: false },
      { id: "br_float_tile", name: "浮き（タイル面）", unit: "㎡", defaultEnabled: true },
      { id: "br_replace_tile", name: "浮き・欠損部張替え（タイル面）", unit: "㎡", defaultEnabled: false },
      { id: "br_crack_s_alc", name: "ひび割れ 0.3mm未満（ALC面）", unit: "m", defaultEnabled: true },
      { id: "br_crack_m_alc", name: "ひび割れ 0.3mm以上（ALC面）", unit: "m", defaultEnabled: true },
      { id: "br_crack_l_alc", name: "ひび割れ 1mm以上（ALC面）", unit: "m", defaultEnabled: false },
      { id: "br_float_alc", name: "浮き（ALC面）", unit: "㎡", defaultEnabled: false },
      { id: "br_burst_s_alc", name: "欠損・爆裂 50×50（ALC面）", unit: "箇所", defaultEnabled: false },
      { id: "br_burst_l_alc", name: "欠損・爆裂 50×100（ALC面）", unit: "箇所", defaultEnabled: false },
      { id: "br_replace_alc", name: "浮き・欠損部張替え（ALC面）", unit: "㎡", defaultEnabled: false },
    ]
  },
];

// Generate empty survey data from template
function createEmptySurveyData() {
  const basic = { buildingName: "", address: "", buildingAge: "", environment: "一般", desiredLifespan: "", budgetPref: "特に指定なし", existingPaint: "アクリル", chalking: "なし", notes: "" };
  const items = {};
  SURVEY_CATEGORIES.forEach(cat => {
    cat.items.forEach(item => {
      items[item.id] = {
        enabled: item.defaultEnabled,
        supplement: item.supplement || "",
        qty: item.fixedQty || "",
        breakdown: item.hasBreakdown ? item.breakdownLabels.map(l => ({ label: l, qty: "" })) : null,
        note: "",
      };
    });
  });
  return { basic, items };
}

// Sample data matching the PDF
function createSampleSurveyData() {
  const data = createEmptySurveyData();
  data.basic = { buildingName: "せせらぎ B棟", address: "福岡県飯塚市潤野942-8", buildingAge: "25", environment: "一般", desiredLifespan: "15", budgetPref: "標準", existingPaint: "アクリル", chalking: "中度", notes: "" };
  const s = (id, enabled, qty, breakdownQtys, note) => {
    data.items[id].enabled = enabled;
    if (qty !== undefined) data.items[id].qty = qty;
    if (breakdownQtys && data.items[id].breakdown) {
      breakdownQtys.forEach((q, i) => { if (data.items[id].breakdown[i]) data.items[id].breakdown[i].qty = q; });
    }
    if (note) data.items[id].note = note;
  };
  // 仮設
  s("scaffold", true, 503.1, [108.3, 97.8, 150, 147]);
  // 防水
  s("wp_roof", true, 52.2, [10.5, 22.8, 18.9]);
  s("wp_balcony", true, 20.3);
  s("wp_corridor", true, 33.2);
  s("wp_corridor_gutter", true, 20.5);
  s("wp_drain", true, 14, [7, 4, 3]);
  // 塗装
  s("pt_wall", true, 184.3, [50.1, 69.4, 28.5, 36.3]); data.items["pt_wall"].supplement = "45二丁掛タイル";
  s("pt_balcony_rail_ext", true, 28.9); data.items["pt_balcony_rail_ext"].supplement = "45二丁掛タイル";
  s("pt_stair_corridor_wall", true, 27.4); data.items["pt_stair_corridor_wall"].supplement = "45二丁掛タイル";
  s("pt_stair_corridor_rail", true, 39.1, [8.5, 30.6]); data.items["pt_stair_corridor_rail"].supplement = "45二丁掛タイル";
  s("pt_corridor_wall", true, 62.2); data.items["pt_corridor_wall"].supplement = "ALC";
  s("pt_corridor_rail_inner", true, 35.7); data.items["pt_corridor_rail_inner"].supplement = "ALC";
  s("pt_balcony_wall", true, 40.4); data.items["pt_balcony_wall"].supplement = "ALC";
  s("pt_balcony_rail_inner", true, 22.1); data.items["pt_balcony_rail_inner"].supplement = "ALC";
  s("pt_roof", true, 171); data.items["pt_roof"].supplement = "スレート";
  s("pt_corridor_soffit", true, 72.3);
  s("pt_balcony_soffit", true, 40.7);
  // 鉄部
  s("ir_ridge", true, 23);
  s("ir_roof_cap", true, 65.4);
  s("ir_ac_bracket", true, 6);
  s("ir_door_frame", true, 28.8); data.items["ir_door_frame"].supplement = "1970×880";
  s("ir_bay_window", true, 4, [2, 2]); data.items["ir_bay_window"].supplement = "150×1300";
  s("ir_stair", true, 1.2);
  s("ir_bicycle", true, 41.2);
  // 付帯部
  s("ac_clothesline", true, 6);
  s("ac_louver_100", true, 6);
  s("ac_louver_150f", true, 12);
  s("ac_louver_150", true, 6);
  s("ac_louver_200", true, 6);
  s("ac_window_guard", true, 6); data.items["ac_window_guard"].supplement = "1000×1700";
  s("ac_partition", true, 4);
  s("ac_gutter", true, 30.9, [15.3, 15.6]);
  s("ac_elec_box", true, 4); data.items["ac_elec_box"].supplement = "樹脂製品";
  // シーリング
  s("sl_alc_joint_tile", true, 736, [158.8, 114.6, 260.6, 202]);
  s("sl_alc_joint_alc", true, 558.6, [203.6, 355]);
  s("sl_fitting", true, 65.2);
  s("sl_fitting_door", true, 34.2); data.items["sl_fitting_door"].supplement = "1970×880";
  s("sl_fitting_ps", true, 31); data.items["sl_fitting_ps"].supplement = "1970×620";
  s("sl_sash", true, 189.6, [11.8, 11.8, 109.2, 56.8]);
  s("sl_stair_end", true, 34.6);
  s("sl_louver", true, 30, [6, 12, 6, 6]);
  s("sl_misc", true, 1);
  // 金物
  s("hw_nameplate", true, 6);
  s("hw_noticeboard", true, 1); data.items["hw_noticeboard"].supplement = "600×900";
  s("hw_extinguisher_plate", true, 2);
  // 修繕
  s("rp_drain", true, 4); data.items["rp_drain"].note = "廊下";
  s("rp_foundation", true, 1);
  s("rp_slate", true, 1);
  s("rp_soffit_replace", true, 18, [2, 16]);
  // 下地補修
  s("br_survey_tile", true, 279.7);
  s("br_survey_alc", true, 160.4);
  s("br_crack_s_tile", true, 41.9);
  s("br_crack_m_tile", true, 22.3);
  s("br_crack_l_tile", true, 2.7);
  s("br_float_tile", true, 5.5);
  s("br_replace_tile", true, 1.3);
  s("br_crack_s_alc", true, 32);
  s("br_crack_m_alc", true, 24);
  s("br_crack_l_alc", true, 4.8);
  s("br_float_alc", true, 3.2);
  s("br_burst_s_alc", true, 16);
  s("br_burst_l_alc", true, 8);
  s("br_replace_alc", true, 4.8);
  return data;
}

// Second sample: smaller building
function createSampleSurveyData2() {
  const data = createEmptySurveyData();
  data.basic = { buildingName: "グリーンハイツ C棟", address: "福岡県飯塚市菰田東1-12-5", buildingAge: "18", environment: "一般", desiredLifespan: "12", budgetPref: "できるだけ安く", existingPaint: "ウレタン", chalking: "軽度", notes: "" };
  const s = (id, enabled, qty, breakdownQtys) => {
    data.items[id].enabled = enabled;
    if (qty !== undefined) data.items[id].qty = qty;
    if (breakdownQtys && data.items[id].breakdown) breakdownQtys.forEach((q, i) => { if (data.items[id].breakdown[i]) data.items[id].breakdown[i].qty = q; });
  };
  s("scaffold", true, 320.5, [85.2, 78.3, 80.0, 77.0]);
  s("wp_roof", true, 38.5, [8.0, 16.5, 14.0]);
  s("wp_balcony", true, 15.6);
  s("wp_corridor", true, 22.0);
  s("wp_drain", true, 8, [3, 3, 2]);
  s("pt_wall", true, 128.0, [35.0, 42.0, 24.0, 27.0]); data.items["pt_wall"].supplement = "モルタル";
  s("pt_corridor_wall", true, 45.0); data.items["pt_corridor_wall"].supplement = "モルタル";
  s("pt_balcony_wall", true, 30.2); data.items["pt_balcony_wall"].supplement = "モルタル";
  s("pt_corridor_soffit", true, 48.0);
  s("pt_balcony_soffit", true, 28.5);
  s("ir_door_frame", true, 18.0); data.items["ir_door_frame"].supplement = "1970×880";
  s("ir_stair", true, 2.5);
  s("ac_gutter", true, 24.0, [12.0, 12.0]);
  s("sl_alc_joint_tile", false, 0);
  s("sl_alc_joint_alc", false, 0);
  s("sl_sash", true, 95.0, [8.0, 8.0, 48.0, 31.0]);
  s("sl_fitting", true, 42.0);
  s("sl_fitting_door", true, 22.0);
  s("sl_misc", true, 1);
  s("br_survey_tile", false, 0);
  s("br_survey_alc", true, 203.2);
  s("br_crack_s_tile", false, 0);
  s("br_crack_s_alc", true, 18.5);
  s("br_crack_m_alc", true, 8.2);
  s("br_float_alc", true, 2.0);
  s("br_burst_s_alc", true, 6);
  return data;
}

// Third sample: draft (incomplete)
function createSampleSurveyData3() {
  const data = createEmptySurveyData();
  data.basic = { buildingName: "リバーサイドコート", address: "福岡県飯塚市堀池386-2", buildingAge: "30", environment: "一般", desiredLifespan: "", budgetPref: "特に指定なし", existingPaint: "アクリル", chalking: "重度", notes: "" };
  const s = (id, enabled, qty) => { data.items[id].enabled = enabled; if (qty !== undefined) data.items[id].qty = qty; };
  s("scaffold", true, 680);
  s("wp_roof", true, 95);
  s("wp_balcony", true, 42);
  s("pt_wall", true, 310); data.items["pt_wall"].supplement = "45二丁掛タイル";
  return data;
}

// Seed demo data on first visit
function seedDemoData() {
  if (DB.getProperties().length > 0) return false; // Already has data

  // Property 1: survey complete + estimation done
  const sd1 = createSampleSurveyData();
  const prop1 = { id: "demo_001", surveyData: sd1, survey: surveyToLegacyFlat(sd1), status: STATUS.ESTIMATED, createdAt: "2026-03-10", updatedAt: "2026-03-15", photos: [] };
  DB.saveProperty(prop1);
  const est1Items = buildWorkItems(prop1.survey, sd1);
  const dc1 = est1Items.reduce((s,i) => i.enabled ? s + getItemQty(i) * (i.prices[i.selectedSpec]||0) : s, 0);
  const ea1 = (dc1 * 1.10) / (1 - 0.15);
  DB.saveEstimation({ propertyId: "demo_001", items: est1Items, overheadRate: 10, profitRate: 15, estimateAmount: ea1, updatedAt: "2026-03-15" });

  // Property 2: survey complete, no estimation yet
  const sd2 = createSampleSurveyData2();
  const prop2 = { id: "demo_002", surveyData: sd2, survey: surveyToLegacyFlat(sd2), status: STATUS.SURVEY_DONE, createdAt: "2026-03-14", updatedAt: "2026-03-16", photos: [] };
  DB.saveProperty(prop2);

  // Property 3: survey in progress (draft)
  const sd3 = createSampleSurveyData3();
  const prop3 = { id: "demo_003", surveyData: sd3, survey: surveyToLegacyFlat(sd3), status: STATUS.SURVEY_DRAFT, createdAt: "2026-03-17", updatedAt: "2026-03-17", photos: [] };
  DB.saveProperty(prop3);

  return true;
}

// Get total qty for a survey item (sum of breakdown or direct qty)
function getSurveyItemQty(itemData) {
  if (!itemData || !itemData.enabled) return 0;
  return n(itemData.qty);
}

// Get all enabled items with quantities as flat list
function getSurveyItemsList(surveyData) {
  if (!surveyData || !surveyData.items) return [];
  const result = [];
  SURVEY_CATEGORIES.forEach(cat => {
    cat.items.forEach(tmpl => {
      const d = surveyData.items[tmpl.id];
      if (d && d.enabled) {
        result.push({ ...tmpl, ...d, category: cat.key, categoryLabel: cat.label, categoryColor: cat.color });
      }
    });
  });
  return result;
}

// ===== Legacy estimation support =====
// Convert new survey data to the flat format the estimation app expects
function surveyToLegacyFlat(surveyData) {
  if (!surveyData || !surveyData.items) return {};
  const items = surveyData.items;
  return {
    buildingName: surveyData.basic?.buildingName || "",
    address: surveyData.basic?.address || "",
    buildingAge: surveyData.basic?.buildingAge || "",
    environment: surveyData.basic?.environment || "一般",
    desiredLifespan: surveyData.basic?.desiredLifespan || "",
    budgetPref: surveyData.basic?.budgetPref || "特に指定なし",
    existingPaint: surveyData.basic?.existingPaint || "アクリル",
    chalking: surveyData.basic?.chalking || "なし",
    // Derived values for estimation
    scaffoldArea: n(items.scaffold?.qty),
    wallArea: n(items.pt_wall?.qty) + n(items.pt_corridor_wall?.qty) + n(items.pt_balcony_wall?.qty),
    sealingLength: n(items.sl_alc_joint_tile?.qty) + n(items.sl_alc_joint_alc?.qty) + n(items.sl_sash?.qty) + n(items.sl_fitting?.qty),
    crackSmall: n(items.br_crack_s_tile?.qty) + n(items.br_crack_s_alc?.qty),
    crackMedium: n(items.br_crack_m_tile?.qty) + n(items.br_crack_m_alc?.qty),
    crackLarge: n(items.br_crack_l_tile?.qty) + n(items.br_crack_l_alc?.qty),
    tileFloatArea: n(items.br_float_tile?.qty),
    balconyArea: n(items.wp_balcony?.qty),
    roofArea: n(items.wp_roof?.qty),
    corridorArea: n(items.wp_corridor?.qty),
  };
}

// ===== Estimation Engine =====
// Estimation categories (for grouping/display in estimation table)
const EST_CATEGORY_INFO = {
  temporary:   { label: "仮設工事", color: "#95a5a6" },
  waterproof:  { label: "防水工事", color: "#e84393" },
  paint:       { label: "塗装工事", color: "#e67e22" },
  paint_iron:  { label: "鉄部塗装", color: "#7f8c8d" },
  paint_acc:   { label: "付帯部", color: "#d35400" },
  sealing:     { label: "シーリング工事", color: "#2980b9" },
  base_repair: { label: "下地補修工事", color: "#8e44ad" },
  hardware:    { label: "金物等交換", color: "#16a085" },
  repair:      { label: "修繕工事", color: "#c0392b" },
  other:       { label: "その他", color: "#7f8c8d" },
};
const EST_CATEGORY_ORDER = ["temporary","waterproof","paint","paint_iron","paint_acc","sealing","base_repair","hardware","repair","other"];

// For row styling
const EST_CATEGORY_CLASS = {};
EST_CATEGORY_ORDER.forEach(k => { EST_CATEGORY_CLASS[k] = "row-" + k; });

// Kept for backward compat with estimation.html references
const CATEGORY_INFO = EST_CATEGORY_INFO;
const CATEGORY_ORDER = EST_CATEGORY_ORDER;
const CATEGORY_CLASS = EST_CATEGORY_CLASS;
const PAINT_IDS = []; // No longer used for scaffold lock logic
const SCAFFOLD_IDS = [];

function getItemQty(item) { return n(item.basisFields?.[0]?.value) || 0; }
function getBasisLayout(calcType) { return [{type:"field",key:"qty"}]; }

// ===== Build estimation work items directly from surveyData =====
// Each survey item that is enabled becomes an estimation row.
// Estimation adds: specs (仕様選択肢), prices, recommended spec.
function buildWorkItems(legacySurvey, surveyData) {
  if (!surveyData || !surveyData.items) return [];
  const items = surveyData.items;
  const basic = surveyData.basic || {};
  const lifespan = n(basic.desiredLifespan);
  let paintGrade = "シリコン";
  if (lifespan > 15) paintGrade = "無機";
  else if (lifespan > 10) paintGrade = "フッ素";

  // Estimation spec/price definitions per survey item ID
  const SPEC_DEFS = {
    // 仮設
    scaffold:        { specs: ["くさび式","枠組式"], def: "くさび式", prices: {"くさび式":1200,"枠組式":1500} },
    antenna:         { specs: ["一式"], def: "一式", prices: {"一式":50000} },
    power_protect:   { specs: ["一式"], def: "一式", prices: {"一式":30000} },
    road_permit:     { specs: ["一式"], def: "一式", prices: {"一式":80000} },
    traffic_guard:   { specs: ["一式"], def: "一式", prices: {"一式":25000} },
    signage:         { specs: ["一式"], def: "一式", prices: {"一式":15000} },
    parking_move:    { specs: ["一式"], def: "一式", prices: {"一式":50000} },
    neighbor:        { specs: ["一式"], def: "一式", prices: {"一式":30000} },
    // 防水
    wp_roof:            { specs: ["ゴムシート防水","ウレタン防水（通気緩衝）","シート防水"], def: "ゴムシート防水", prices: {"ゴムシート防水":5500,"ウレタン防水（通気緩衝）":6500,"シート防水":5500} },
    wp_balcony:         { specs: ["ウレタン防水（通気緩衝）","ウレタン防水（密着）","FRP防水"], def: "ウレタン防水（通気緩衝）", prices: {"ウレタン防水（通気緩衝）":6500,"ウレタン防水（密着）":4500,"FRP防水":8000} },
    wp_corridor:        { specs: ["ウレタン防水（通気緩衝）","ウレタン防水（密着）"], def: "ウレタン防水（密着）", prices: {"ウレタン防水（通気緩衝）":6500,"ウレタン防水（密着）":4500} },
    wp_corridor_gutter: { specs: ["ウレタン防水（密着）"], def: "ウレタン防水（密着）", prices: {"ウレタン防水（密着）":4500} },
    wp_drain:           { specs: ["金属ドレン交換"], def: "金属ドレン交換", prices: {"金属ドレン交換":8000} },
    // 塗装
    pt_wall:                { specs: ["シリコン","フッ素","無機"], def: paintGrade, prices: {"シリコン":2800,"フッ素":3600,"無機":4800} },
    pt_balcony_rail_ext:    { specs: ["シリコン","フッ素","無機"], def: paintGrade, prices: {"シリコン":2800,"フッ素":3600,"無機":4800} },
    pt_stair_corridor_wall: { specs: ["シリコン","フッ素","無機"], def: paintGrade, prices: {"シリコン":2800,"フッ素":3600,"無機":4800} },
    pt_stair_corridor_rail: { specs: ["シリコン","フッ素","無機"], def: paintGrade, prices: {"シリコン":2800,"フッ素":3600,"無機":4800} },
    pt_corridor_wall:       { specs: ["シリコン","フッ素","無機"], def: paintGrade, prices: {"シリコン":2800,"フッ素":3600,"無機":4800} },
    pt_corridor_rail_inner: { specs: ["シリコン","フッ素","無機"], def: paintGrade, prices: {"シリコン":2800,"フッ素":3600,"無機":4800} },
    pt_balcony_wall:        { specs: ["シリコン","フッ素","無機"], def: paintGrade, prices: {"シリコン":2800,"フッ素":3600,"無機":4800} },
    pt_balcony_rail_inner:  { specs: ["シリコン","フッ素","無機"], def: paintGrade, prices: {"シリコン":2800,"フッ素":3600,"無機":4800} },
    pt_roof:                { specs: ["シリコン","フッ素","遮熱塗料"], def: "シリコン", prices: {"シリコン":2500,"フッ素":3200,"遮熱塗料":3800} },
    pt_corridor_soffit:     { specs: ["EP塗り","NAD塗り"], def: "EP塗り", prices: {"EP塗り":1500,"NAD塗り":2000} },
    pt_balcony_soffit:      { specs: ["EP塗り","NAD塗り"], def: "EP塗り", prices: {"EP塗り":1500,"NAD塗り":2000} },
    // 鉄部
    ir_ridge:      { specs: ["ウレタン塗装","フッ素塗装"], def: "ウレタン塗装", prices: {"ウレタン塗装":2500,"フッ素塗装":3500} },
    ir_roof_cap:   { specs: ["ウレタン塗装","フッ素塗装"], def: "ウレタン塗装", prices: {"ウレタン塗装":2500,"フッ素塗装":3500} },
    ir_ac_bracket: { specs: ["ウレタン塗装","フッ素塗装"], def: "ウレタン塗装", prices: {"ウレタン塗装":3000,"フッ素塗装":4500} },
    ir_door_frame: { specs: ["ウレタン塗装","フッ素塗装"], def: "ウレタン塗装", prices: {"ウレタン塗装":2500,"フッ素塗装":3500} },
    ir_bay_window: { specs: ["ウレタン塗装","フッ素塗装"], def: "ウレタン塗装", prices: {"ウレタン塗装":3000,"フッ素塗装":4500} },
    ir_stair:      { specs: ["ウレタン塗装","フッ素塗装"], def: "ウレタン塗装", prices: {"ウレタン塗装":2500,"フッ素塗装":3500} },
    ir_bicycle:    { specs: ["ウレタン塗装","フッ素塗装"], def: "ウレタン塗装", prices: {"ウレタン塗装":2500,"フッ素塗装":3500} },
    // 付帯部
    ac_clothesline:  { specs: ["洗浄のみ","塗装"], def: "洗浄のみ", prices: {"洗浄のみ":500,"塗装":1500} },
    ac_louver_100:   { specs: ["シーリング処理"], def: "シーリング処理", prices: {"シーリング処理":1200} },
    ac_louver_150f:  { specs: ["シーリング処理"], def: "シーリング処理", prices: {"シーリング処理":1500} },
    ac_louver_150:   { specs: ["シーリング処理"], def: "シーリング処理", prices: {"シーリング処理":1200} },
    ac_louver_200:   { specs: ["シーリング処理"], def: "シーリング処理", prices: {"シーリング処理":1500} },
    ac_window_guard: { specs: ["ウレタン塗装","フッ素塗装"], def: "ウレタン塗装", prices: {"ウレタン塗装":3500,"フッ素塗装":5000} },
    ac_partition:    { specs: ["交換"], def: "交換", prices: {"交換":8000} },
    ac_gutter:       { specs: ["交換","塗装"], def: "交換", prices: {"交換":3500,"塗装":1200} },
    ac_elec_box:     { specs: ["塗装","交換"], def: "塗装", prices: {"塗装":2000,"交換":8000} },
    // シーリング
    sl_rc_joint:       { specs: ["打ち替え（変成シリコン）","打ち替え（ウレタン）","増し打ち"], def: "打ち替え（変成シリコン）", prices: {"打ち替え（変成シリコン）":1200,"打ち替え（ウレタン）":1000,"増し打ち":600} },
    sl_wood_joint:     { specs: ["打ち替え（変成シリコン）","打ち替え（ウレタン）","増し打ち"], def: "打ち替え（変成シリコン）", prices: {"打ち替え（変成シリコン）":1200,"打ち替え（ウレタン）":1000,"増し打ち":600} },
    sl_alc_joint_tile: { specs: ["打ち替え（変成シリコン）","打ち替え（ウレタン）","増し打ち"], def: "打ち替え（変成シリコン）", prices: {"打ち替え（変成シリコン）":1200,"打ち替え（ウレタン）":1000,"増し打ち":600} },
    sl_alc_joint_alc:  { specs: ["打ち替え（変成シリコン）","打ち替え（ウレタン）","増し打ち"], def: "打ち替え（変成シリコン）", prices: {"打ち替え（変成シリコン）":1200,"打ち替え（ウレタン）":1000,"増し打ち":600} },
    sl_fitting:        { specs: ["打ち替え（変成シリコン）","増し打ち"], def: "打ち替え（変成シリコン）", prices: {"打ち替え（変成シリコン）":1200,"増し打ち":600} },
    sl_fitting_ps:     { specs: ["打ち替え（変成シリコン）","増し打ち"], def: "打ち替え（変成シリコン）", prices: {"打ち替え（変成シリコン）":1200,"増し打ち":600} },
    sl_fitting_door:   { specs: ["打ち替え（変成シリコン）","増し打ち"], def: "打ち替え（変成シリコン）", prices: {"打ち替え（変成シリコン）":1200,"増し打ち":600} },
    sl_sash:           { specs: ["打ち替え（変成シリコン）","増し打ち"], def: "打ち替え（変成シリコン）", prices: {"打ち替え（変成シリコン）":1000,"増し打ち":500} },
    sl_stair_end:      { specs: ["打ち替え（変成シリコン）"], def: "打ち替え（変成シリコン）", prices: {"打ち替え（変成シリコン）":1200} },
    sl_louver:         { specs: ["打ち替え"], def: "打ち替え", prices: {"打ち替え":1200} },
    sl_misc:           { specs: ["一式"], def: "一式", prices: {"一式":30000} },
    // 金物等交換
    hw_nameplate:          { specs: ["交換"], def: "交換", prices: {"交換":3000} },
    hw_floor_sign:         { specs: ["交換"], def: "交換", prices: {"交換":5000} },
    hw_mailbox:            { specs: ["交換"], def: "交換", prices: {"交換":80000} },
    hw_noticeboard:        { specs: ["交換"], def: "交換", prices: {"交換":25000} },
    hw_extinguisher_box:   { specs: ["交換"], def: "交換", prices: {"交換":15000} },
    hw_extinguisher_plate: { specs: ["交換"], def: "交換", prices: {"交換":3000} },
    // 修繕
    rp_drain:          { specs: ["交換"], def: "交換", prices: {"交換":8000} },
    rp_foundation:     { specs: ["補修一式"], def: "補修一式", prices: {"補修一式":50000} },
    rp_slate:          { specs: ["補修一式"], def: "補修一式", prices: {"補修一式":30000} },
    rp_soffit_replace: { specs: ["ケイカル板貼替"], def: "ケイカル板貼替", prices: {"ケイカル板貼替":8000} },
    // 下地補修
    br_survey_tile:  { specs: ["打診調査"], def: "打診調査", prices: {"打診調査":400} },
    br_survey_alc:   { specs: ["打診調査"], def: "打診調査", prices: {"打診調査":400} },
    br_crack_s_tile: { specs: ["シール充填","フィラー刷り込み"], def: "シール充填", prices: {"シール充填":800,"フィラー刷り込み":600} },
    br_crack_m_tile: { specs: ["Uカット工法","Vカット工法"], def: "Uカット工法", prices: {"Uカット工法":1800,"Vカット工法":1500} },
    br_crack_l_tile: { specs: ["Uカット工法","低圧注入"], def: "Uカット工法", prices: {"Uカット工法":2500,"低圧注入":3500} },
    br_float_tile:   { specs: ["ピンニング工法","アンカーピン"], def: "ピンニング工法", prices: {"ピンニング工法":8000,"アンカーピン":6000} },
    br_replace_tile: { specs: ["張替え"], def: "張替え", prices: {"張替え":15000} },
    br_crack_s_alc:  { specs: ["シール充填","フィラー刷り込み"], def: "シール充填", prices: {"シール充填":800,"フィラー刷り込み":600} },
    br_crack_m_alc:  { specs: ["Uカット工法","Vカット工法"], def: "Uカット工法", prices: {"Uカット工法":1800,"Vカット工法":1500} },
    br_crack_l_alc:  { specs: ["Uカット工法","低圧注入"], def: "Uカット工法", prices: {"Uカット工法":2500,"低圧注入":3500} },
    br_float_alc:    { specs: ["ピンニング工法"], def: "ピンニング工法", prices: {"ピンニング工法":6000} },
    br_burst_s_alc:  { specs: ["樹脂モルタル充填"], def: "樹脂モルタル充填", prices: {"樹脂モルタル充填":5000} },
    br_burst_l_alc:  { specs: ["樹脂モルタル充填"], def: "樹脂モルタル充填", prices: {"樹脂モルタル充填":8000} },
    br_replace_alc:  { specs: ["脆弱塗膜除去・張替え"], def: "脆弱塗膜除去・張替え", prices: {"脆弱塗膜除去・張替え":12000} },
  };

  // Map survey category key → estimation category key
  const CAT_MAP = {
    temporary: "temporary", waterproof: "waterproof",
    paint: "paint", paint_iron: "paint_iron", paint_accessory: "paint_acc",
    sealing: "sealing", hardware: "hardware", repair: "repair", base_repair: "base_repair",
  };

  const result = [];
  let idCounter = 1;

  SURVEY_CATEGORIES.forEach(survCat => {
    survCat.items.forEach(tmpl => {
      const d = items[tmpl.id];
      if (!d) return;
      const qty = n(d.qty);
      const specDef = SPEC_DEFS[tmpl.id];
      if (!specDef) return;

      const estCat = CAT_MAP[survCat.key] || "other";
      const supplement = d.supplement || tmpl.supplement || "";
      const displayName = tmpl.name + (supplement ? ` (${supplement})` : "");

      result.push({
        id: idCounter++,
        surveyItemId: tmpl.id,
        name: displayName,
        category: estCat,
        specs: specDef.specs,
        defaultSpec: specDef.def,
        selectedSpec: specDef.def,
        unit: tmpl.unit,
        prices: specDef.prices,
        enabled: d.enabled,
        recommended: specDef.def,
        calcType: "direct",
        basisFields: [{ key: "qty", label: tmpl.name, unit: tmpl.unit, value: qty, original: qty }],
        basisNote: `調査値: ${qty} ${tmpl.unit}`,
        memo: d.note || "",
      });
    });
  });

  // Add fixed items: メッシュシート (same as scaffold), 高圧洗浄, 産廃
  const scaffoldQty = n(items.scaffold?.qty);
  if (scaffoldQty > 0) {
    result.splice(1, 0, {
      id: 9000, surveyItemId: "_mesh", name: "メッシュシート", category: "temporary",
      specs: ["標準"], defaultSpec: "標準", selectedSpec: "標準", unit: "㎡",
      prices: {"標準":200}, enabled: true, recommended: "標準", calcType: "direct",
      basisFields: [{key:"qty",label:"足場面積",unit:"㎡",value:scaffoldQty,original:scaffoldQty}],
      basisNote: "足場と同面積", memo: "",
    });
  }

  // 産廃処理
  result.push({
    id: 9999, surveyItemId: "_waste", name: "産廃処理", category: "other",
    specs: ["一式"], defaultSpec: "一式", selectedSpec: "一式", unit: "式",
    prices: {"一式":150000}, enabled: true, recommended: "一式", calcType: "direct",
    basisFields: [{key:"qty",label:"数量",unit:"式",value:1,original:1}],
    basisNote: "一式計上", memo: "",
  });

  // Re-number IDs sequentially
  result.forEach((item, i) => { item.id = i + 1; });

  return result;
}

// ===== Shared CSS =====
const SHARED_CSS = `
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: "Segoe UI","Hiragino Sans","Meiryo",sans-serif; background: #f0f0ea; color: #333; line-height: 1.6; font-size: 14px; }
.app-header { background: linear-gradient(135deg, #1a2a3a 0%, #2c3e50 100%); color: #fff; padding: 14px 24px; display: flex; align-items: center; justify-content: space-between; box-shadow: 0 2px 8px rgba(0,0,0,0.15); }
.app-header h1 { font-size: 1.15rem; font-weight: 700; }
.app-header-right { display: flex; gap: 8px; align-items: center; }
.header-btn { background: rgba(255,255,255,0.12); border: 1px solid rgba(255,255,255,0.25); color: #fff; padding: 5px 14px; border-radius: 4px; font-size: 0.78rem; cursor: pointer; text-decoration: none; transition: all 0.2s; }
.header-btn:hover { background: rgba(255,255,255,0.22); }
.app-footer { background: #e8e8e2; color: #999; text-align: center; padding: 14px; font-size: 0.75rem; border-top: 1px solid #ddd; margin-top: 40px; }
.container { max-width: 1320px; margin: 0 auto; padding: 20px; }
.card { background: #fff; border-radius: 10px; box-shadow: 0 1px 4px rgba(0,0,0,0.07); padding: 22px; margin-bottom: 18px; border: 1px solid #e8e8e2; }
.card h2 { font-size: 1.05rem; margin-bottom: 16px; padding-bottom: 8px; border-bottom: 2px solid #e67e22; color: #2c3e50; display: flex; align-items: center; gap: 8px; }
.card h2 .h2-sub { font-size: 0.75rem; color: #999; font-weight: 400; }
.form-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 14px; }
.form-group { display: flex; flex-direction: column; gap: 4px; }
.form-group label { font-size: 0.8rem; font-weight: 600; color: #666; }
.form-group input, .form-group select, .form-group textarea { padding: 8px 10px; border: 1px solid #d0d0ca; border-radius: 5px; font-size: 0.92rem; background: #fafaf8; transition: border-color 0.2s; font-family: inherit; }
.form-group input:focus, .form-group select:focus, .form-group textarea:focus { outline: none; border-color: #2c3e50; box-shadow: 0 0 0 3px rgba(44,62,80,0.1); background: #fff; }
.btn { padding: 10px 24px; border: none; border-radius: 6px; font-size: 0.9rem; cursor: pointer; font-weight: 600; transition: all 0.2s; display: inline-flex; align-items: center; gap: 6px; text-decoration: none; }
.btn:active { transform: scale(0.97); }
.btn-primary { background: #2c3e50; color: #fff; }
.btn-primary:hover { background: #3d5269; }
.btn-secondary { background: #95a5a6; color: #fff; }
.btn-secondary:hover { background: #7f8c8d; }
.btn-danger { background: #c0392b; color: #fff; }
.btn-danger:hover { background: #a93226; }
.btn-sample { background: linear-gradient(135deg, #e67e22, #d35400); color: #fff; }
.btn-sample:hover { background: linear-gradient(135deg, #f39c12, #e67e22); }
.btn-sm { padding: 5px 12px; font-size: 0.78rem; }
.btn-outline { background: transparent; border: 1px solid #ccc; color: #666; }
.btn-outline:hover { background: #f5f5f0; border-color: #999; }
.btn-group { display: flex; gap: 10px; margin-top: 18px; flex-wrap: wrap; align-items: center; }
.badge { display: inline-block; font-size: 0.65rem; padding: 2px 8px; border-radius: 10px; font-weight: 700; vertical-align: middle; }
.status-badge { font-size: 0.72rem; padding: 3px 10px; border-radius: 12px; color: #fff; font-weight: 600; }
@keyframes fadeIn { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: translateY(0); } }
.fade-in { animation: fadeIn 0.25s ease; }
@media (max-width: 768px) { .form-grid { grid-template-columns: 1fr; } .container { padding: 10px; } }
`;
