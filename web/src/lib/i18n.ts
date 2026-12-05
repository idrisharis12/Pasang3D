import type { ActionIconType, LanguageCode } from "../types/repair";

export type StudioIntent = "repair" | "assembly";

export interface UiCopy {
  tagline: string;
  billyQuickLaunch: string;
  apuTestStart: string;
  apuTestStop: string;
  liveBackend: string;
  instantCache: string;
  intentPrompt: string;
  intentRepairTitle: string;
  intentRepairDesc: string;
  intentAssemblyTitle: string;
  intentAssemblyDesc: string;
  scannerHeading: string;
  scannerSubtitle: string;
  queryPlaceholder: string;
  codePlaceholder: string;
  openCameraCta: string;
  uploadPhoto: string;
  cameraModalTitle: string;
  cameraModalHint: string;
  cameraSnapBtn: string;
  cameraRetakeBtn: string;
  cameraUseAndSendBtn: string;
  cameraUnavailableFallback: string;
  removePhotoAria: string;
  analyzing: string;
  identifyCta: string;
  verifiedCasesHeading: string;
  showAllCasesBtn: string;
  stepsHeading: string;
  stepManualStripLabel: string;
  undoStepBtn: string;
  doStepBtn: string;
  backToScanBtn: string;
  startPageQrTitle: string;
  startPageQrDesc: string;
  canvasClickHint: string;
  stepWord: string;
  explodeWord: string;
  completedWord: string;
  markStepDoneAria: string;
  prevStepAria: string;
  nextStepAria: string;
  keyboardHint: string;
  badgePartsOnDemand: string;
  savePrefix: string;
  printCostLabel: string;
  oemReplaceLabel: string;
  slicerSpecLabel: string;
  downloadStlCta: string;
  mobileQrCta: string;
  savingsModalCta: string;
  savingsModalTitle: string;
  savingsModalSubtitle: string;
  diyFilamentRow: string;
  makerspacePickupRow: string;
  oemAssemblyRow: string;
  netSavingsLabel: string;
  ewasteAvoidedLabel: string;
  turnaroundLabel: string;
  turnaroundValue: string;
  slicerProfileHeading: string;
  materialLabel: string;
  infillLabel: string;
  slicerCompatLabel: string;
  qrModalTitle: string;
  qrModalDescPrefix: string;
  qrModalDescSuffix: string;
  viewerGhostOthers: string;
  viewerIsolate: string;
  viewerSpin: string;
  viewerReset: string;
  viewerBuildMode: string;
  viewerFullMode: string;
  viewerLayersBtn: string;
  viewerLayersTitle: string;
  viewerLayersHint: string;
  viewerShowAllLayers: string;
  viewerExpandLabel: string;
  camIso: string;
  camFront: string;
  camBack: string;
  camSide: string;
  camTop: string;
  actionLabels: Record<ActionIconType, string>;

  // ── Combined features (manual PDF / scan / video, from Idris' branch) ──
  manualFlowTab: string;
  repairFlowTab: string;
  uploadManualLabel: string;
  uploadManualHint: string;
  manualExtracting: string;
  manualReady: string;
  manualProductLabel: string;
  manualArticleLabel: string;
  manualHardwareLabel: string;
  manualStepPagesLabel: string;
  manualUseInViewer: string;
  playManualCta: string;
  pauseManualCta: string;
  recordStart: string;
  recordStop: string;
  recordingBadge: string;
  videoExported: string;
  videoUnsupported: string;
  scanPagesLabel: string;
  scanPagesHint: string;
  scanPagesCta: string;
  scanPagesClear: string;
  scanAnalyzing: string;
}

export const UI_COPY: Record<LanguageCode, UiCopy> = {
  en: {
    manualFlowTab: "Manual → 3D Video",
    repairFlowTab: "Scan → Print Part",
    uploadManualLabel: "Upload Assembly Manual (PDF)",
    uploadManualHint: "We extract real parts & quantities, then play a 3D step-by-step video.",
    manualExtracting: "Extracting parts from PDF…",
    manualReady: "Manual extracted",
    manualProductLabel: "Product",
    manualArticleLabel: "Article",
    manualHardwareLabel: "Hardware parts",
    manualStepPagesLabel: "Step pages",
    manualUseInViewer: "Open 3D Manual",
    playManualCta: "▶ Play 3D Manual",
    pauseManualCta: "⏸ Pause",
    recordStart: "● Record Video",
    recordStop: "■ Stop & Save .webm",
    recordingBadge: "REC",
    videoExported: "3D manual video saved (.webm)",
    videoUnsupported: "Video recording is not supported in this browser",
    scanPagesLabel: "Or scan the paper manual with your camera",
    scanPagesHint: "Photograph the manual pages (max 12); AI reads parts, hardware and steps, then builds the 3D guide.",
    scanPagesCta: "Scan → Build 3D Guide",
    scanPagesClear: "Clear pages",
    scanAnalyzing: "Reading manual pages…",
    tagline: "See the part. Understand the step.",
    billyQuickLaunch: "IKEA BILLY 14-Step Manual",
    apuTestStart: "APU Test",
    apuTestStop: "Stop",
    liveBackend: "Live Backend API",
    instantCache: "Instant Verified Cache",
    intentPrompt: "Step 1 · What would you like to do?",
    intentRepairTitle: "Fix Something Broken",
    intentRepairDesc: "Snap a broken clip, fan, or appliance & print the spare part",
    intentAssemblyTitle: "Assembly Manual",
    intentAssemblyDesc: "Follow a 3D Step 1, 2, 3... furniture build manual",
    scannerHeading: "Step 2 · Snap Photo or Send Manual",
    scannerSubtitle: "Use your camera to snap a broken part or paper manual, or upload a photo/PDF",
    queryPlaceholder: "e.g. Panasonic fridge clip, Khind fan...",
    codePlaceholder: "Code (E-CLIP / SF-TILT)",
    openCameraCta: "Snap with Camera",
    uploadPhoto: "Upload photo / manual",
    cameraModalTitle: "Snap Part or Paper Manual",
    cameraModalHint: "Point your camera at the broken part, furniture box, or IKEA manual page.",
    cameraSnapBtn: "Take Photo",
    cameraRetakeBtn: "Retake",
    cameraUseAndSendBtn: "Send to 3D Manual",
    cameraUnavailableFallback: "Camera access is unavailable or blocked. Use 'Upload photo / manual' to pick a picture from your device.",
    removePhotoAria: "Remove uploaded photo",
    analyzing: "Analyzing...",
    identifyCta: "Identify & Explode 3D",
    verifiedCasesHeading: "Quick-Start Verified Guides",
    showAllCasesBtn: "All Guides",
    stepsHeading: "3D Step-by-Step Manual",
    stepManualStripLabel: "Tap a Step Number",
    undoStepBtn: "Undo Step",
    doStepBtn: "Do Step",
    backToScanBtn: "Scan / Switch Guide",
    startPageQrTitle: "Open on Phone (QR)",
    startPageQrDesc: "Scan with your phone camera to snap parts or view this 3D manual on mobile.",
    canvasClickHint: "Tap ← Undo / Do → or Right-Click (Undo) · Left-Click (Do)",
    stepWord: "Step",
    explodeWord: "Explode",
    completedWord: "done",
    markStepDoneAria: "Toggle step completed",
    prevStepAria: "Previous step",
    nextStepAria: "Next step",
    keyboardHint: "Tip: Tap 1–N above, press ← / →, or click any 3D part",
    badgePartsOnDemand: "Printable Spare Part",
    savePrefix: "Save",
    printCostLabel: "3D Print Cost",
    oemReplaceLabel: "OEM Replace",
    slicerSpecLabel: "Slicer Spec",
    downloadStlCta: "Download Watertight .STL",
    mobileQrCta: "Mobile QR",
    savingsModalCta: "RM Savings & Print Breakdown",
    savingsModalTitle: "RM Savings & Circular Print Breakdown",
    savingsModalSubtitle: "Right-to-Repair economics for Malaysian households (Klang Valley benchmark)",
    diyFilamentRow: "DIY Filament Cost (PLA+ / PETG)",
    makerspacePickupRow: "Local MY Makerspace / Print Farm Pickup",
    oemAssemblyRow: "OEM Full Assembly Replacement (Shopee / Service Center)",
    netSavingsLabel: "Net Household Savings",
    ewasteAvoidedLabel: "E-Waste & Plastic Diverted",
    turnaroundLabel: "Fix Turnaround",
    turnaroundValue: "Same day vs 7–14 days OEM",
    slicerProfileHeading: "Verified Slicer Profile (Watertight Binary STL)",
    materialLabel: "Material",
    infillLabel: "Recommended",
    slicerCompatLabel: "Slicers",
    qrModalTitle: "Inspect Part on Mobile",
    qrModalDescPrefix: "Scan to open",
    qrModalDescSuffix: "on phone for table inspection or slicer handoff.",
    viewerGhostOthers: "Ghost Others",
    viewerIsolate: "Isolate",
    viewerSpin: "Spin",
    viewerReset: "Reset",
    viewerBuildMode: "Step-by-Step",
    viewerFullMode: "All Parts",
    viewerLayersBtn: "Parts & Layers",
    viewerLayersTitle: "Parts & Layers",
    viewerLayersHint: "Tap part to inspect · Eye icon to show/hide",
    viewerShowAllLayers: "Show All",
    viewerExpandLabel: "Separate Parts",
    camIso: "Iso",
    camFront: "Front",
    camBack: "Back",
    camSide: "Side",
    camTop: "Top",
    actionLabels: {
      unscrew: "UNSCREW",
      pull: "PULL",
      align: "ALIGN",
      "snap-in": "SNAP IN",
      "print-part": "PRINT PART",
    },
  },
  ms: {
    manualFlowTab: "Manual → Video 3D",
    repairFlowTab: "Imbas → Cetak Bahagian",
    uploadManualLabel: "Muat Naik Manual Pemasangan (PDF)",
    uploadManualHint: "Kami ekstrak bahagian & kuantiti sebenar, kemudian mainkan video 3D langkah demi langkah.",
    manualExtracting: "Mengekstrak bahagian dari PDF…",
    manualReady: "Manual diekstrak",
    manualProductLabel: "Produk",
    manualArticleLabel: "Artikel",
    manualHardwareLabel: "Bahagian perkakasan",
    manualStepPagesLabel: "Halaman langkah",
    manualUseInViewer: "Buka Manual 3D",
    playManualCta: "▶ Main Manual 3D",
    pauseManualCta: "⏸ Jeda",
    recordStart: "● Rakam Video",
    recordStop: "■ Berhenti & Simpan .webm",
    recordingBadge: "RAKAM",
    videoExported: "Video manual 3D disimpan (.webm)",
    videoUnsupported: "Rakaman video tidak disokong pelayar ini",
    scanPagesLabel: "Atau imbas manual kertas dengan kamera",
    scanPagesHint: "Ambil gambar halaman manual (maks 12); AI baca bahagian, perkakasan dan langkah, lalu bina panduan 3D.",
    scanPagesCta: "Imbas → Bina Panduan 3D",
    scanPagesClear: "Kosongkan halaman",
    scanAnalyzing: "Membaca halaman manual…",
    tagline: "Lihat bahagiannya. Fahami langkahnya.",
    billyQuickLaunch: "Manual 14 Langkah BILLY",
    apuTestStart: "Ujian APU",
    apuTestStop: "Henti",
    liveBackend: "API Pelayan Langsung",
    instantCache: "Cache Disahkan Segera",
    intentPrompt: "Langkah 1 · Apa yang anda ingin lakukan?",
    intentRepairTitle: "Baiki Barang Rosak",
    intentRepairDesc: "Tangkap foto klip, kipas atau perkakas rosak & cetak alat ganti",
    intentAssemblyTitle: "Manual Pemasangan",
    intentAssemblyDesc: "Ikut manual pemasangan perabot 3D Langkah 1, 2, 3...",
    scannerHeading: "Langkah 2 · Tangkap Foto atau Hantar Manual",
    scannerSubtitle: "Guna kamera untuk tangkap bahagian rosak atau halaman manual, atau muat naik foto/PDF",
    queryPlaceholder: "cth. Rak buku BILLY, klip peti sejuk, kipas Khind...",
    codePlaceholder: "Kod (BILLY-14 / E-CLIP)",
    openCameraCta: "Tangkap Guna Kamera",
    uploadPhoto: "Muat naik foto / manual",
    cameraModalTitle: "Tangkap Bahagian atau Manual Kertas",
    cameraModalHint: "Halakan kamera ke bahagian rosak, kotak perabot atau halaman manual IKEA.",
    cameraSnapBtn: "Ambil Foto",
    cameraRetakeBtn: "Ambil Semula",
    cameraUseAndSendBtn: "Hantar ke Manual 3D",
    cameraUnavailableFallback: "Akses kamera tidak tersedia atau disekat. Guna 'Muat naik foto / manual' untuk pilih gambar.",
    removePhotoAria: "Buang foto dimuat naik",
    analyzing: "Menganalisis...",
    identifyCta: "Kenal Pasti & Letupkan 3D",
    verifiedCasesHeading: "Panduan Disahkan Pantas",
    showAllCasesBtn: "Semua Panduan",
    stepsHeading: "Manual 3D Langkah demi Langkah",
    stepManualStripLabel: "Tekan Nombor Langkah",
    undoStepBtn: "Undur Langkah",
    doStepBtn: "Buat Langkah",
    backToScanBtn: "Imbas / Tukar Panduan",
    startPageQrTitle: "Buka di Telefon (QR)",
    startPageQrDesc: "Imbas dengan kamera telefon untuk tangkap foto atau lihat manual 3D di telefon.",
    canvasClickHint: "Tekan ← Undur / Buat → atau Klik Kanan (Undur) · Klik Kiri (Buat)",
    stepWord: "Langkah",
    explodeWord: "Renggang",
    completedWord: "selesai",
    markStepDoneAria: "Tanda langkah selesai",
    prevStepAria: "Langkah sebelumnya",
    nextStepAria: "Langkah seterusnya",
    keyboardHint: "Tip: Tekan 1–N di atas, kekunci ← / →, atau klik bahagian 3D",
    badgePartsOnDemand: "Alat Ganti Cetak 3D",
    savePrefix: "Jimat",
    printCostLabel: "Kos Cetak 3D",
    oemReplaceLabel: "Ganti OEM",
    slicerSpecLabel: "Spek Slicer",
    downloadStlCta: "Muat Turun .STL Kedap Air",
    mobileQrCta: "QR Telefon",
    savingsModalCta: "Pecahan Penjimatan RM & Cetak",
    savingsModalTitle: "Pecahan Penjimatan RM & Impak Kitar Semula",
    savingsModalSubtitle: "Ekonomi Hak Membaiki untuk isi rumah Malaysia (andaian Lembah Klang)",
    diyFilamentRow: "Kos Filamen DIY (PLA+ / PETG)",
    makerspacePickupRow: "Cetak & Ambil di Makerspace Tempatan MY",
    oemAssemblyRow: "Gantian Penuh OEM (Shopee / Pusat Servis)",
    netSavingsLabel: "Penjimatan Bersih Isi Rumah",
    ewasteAvoidedLabel: "E-Sisa & Plastik Dielakkan",
    turnaroundLabel: "Masa Baik Pulih",
    turnaroundValue: "Hari sama vs 7–14 hari OEM",
    slicerProfileHeading: "Profil Slicer Disahkan (Binary STL Kedap Air)",
    materialLabel: "Bahan",
    infillLabel: "Disyorkan",
    slicerCompatLabel: "Perisian",
    qrModalTitle: "Semak Bahagian di Telefon",
    qrModalDescPrefix: "Imbas untuk buka",
    qrModalDescSuffix: "di telefon untuk semakan meja atau hantar ke slicer.",
    viewerGhostOthers: "Bayangkan Lain",
    viewerIsolate: "Asingkan 3D",
    viewerSpin: "Putar",
    viewerReset: "Set Semula",
    viewerBuildMode: "Ikut Langkah",
    viewerFullMode: "Semua Bahagian",
    viewerLayersBtn: "Sistem & Paparan",
    viewerLayersTitle: "Bahagian & Lapisan",
    viewerLayersHint: "Klik bahagian untuk semak · Mata: hidup/matikan lapisan",
    viewerShowAllLayers: "Papar Semua",
    viewerExpandLabel: "Renggangkan Bahagian",
    camIso: "Iso",
    camFront: "Depan",
    camBack: "Belakang",
    camSide: "Sisi",
    camTop: "Atas",
    actionLabels: {
      unscrew: "SKRU / KUNCI",
      pull: "LUNCUR / TARIK",
      align: "JAJARKAN",
      "snap-in": "KLIP MASUK",
      "print-part": "CETAK 3D",
    },
  },
  zh: {
    manualFlowTab: "说明书 → 3D 视频",
    repairFlowTab: "扫描 → 打印零件",
    uploadManualLabel: "上传安装说明书 (PDF)",
    uploadManualHint: "我们提取真实零件与数量，然后播放逐步 3D 视频。",
    manualExtracting: "正在从 PDF 提取零件…",
    manualReady: "说明书已提取",
    manualProductLabel: "产品",
    manualArticleLabel: "货号",
    manualHardwareLabel: "五金件",
    manualStepPagesLabel: "步骤页数",
    manualUseInViewer: "打开 3D 说明书",
    playManualCta: "▶ 播放 3D 说明书",
    pauseManualCta: "⏸ 暂停",
    recordStart: "● 录制视频",
    recordStop: "■ 停止并保存 .webm",
    recordingBadge: "录制中",
    videoExported: "3D 说明书视频已保存（.webm）",
    videoUnsupported: "此浏览器不支持视频录制",
    scanPagesLabel: "或用相机扫描纸质说明书",
    scanPagesHint: "拍摄说明书页面（最多 12 页）；AI 读取零件、五金与步骤，然后生成 3D 指南。",
    scanPagesCta: "扫描 → 生成 3D 指南",
    scanPagesClear: "清除页面",
    scanAnalyzing: "正在读取说明书页面…",
    tagline: "看清部件结构，轻松理解每一步。",
    billyQuickLaunch: "BILLY 书柜 14 步说明书",
    apuTestStart: "APU 测试",
    apuTestStop: "停止",
    liveBackend: "实时后端 API",
    instantCache: "已验证即时缓存",
    intentPrompt: "第 1 步 · 请选择您需要的功能",
    intentRepairTitle: "维修损坏部件",
    intentRepairDesc: "拍摄损坏卡扣、风扇或家电，一键生成 3D 打印替换件",
    intentAssemblyTitle: "家具组装说明书",
    intentAssemblyDesc: "跟随 3D 步骤 1、2、3… 逐层完成家具组装",
    scannerHeading: "第 2 步 · 拍照或上传说明书",
    scannerSubtitle: "打开相机拍摄损坏部件或纸质说明书，或直接上传照片/PDF",
    queryPlaceholder: "例如：BILLY 书柜、Panasonic 冰箱卡扣、Khind 风扇...",
    codePlaceholder: "代码 (BILLY-14 / E-CLIP)",
    openCameraCta: "打开相机拍照",
    uploadPhoto: "上传照片 / 说明书",
    cameraModalTitle: "拍摄损坏部件或纸质说明书",
    cameraModalHint: "将摄像头对准损坏零件、家具包装盒或宜家说明书页面。",
    cameraSnapBtn: "拍摄照片",
    cameraRetakeBtn: "重拍",
    cameraUseAndSendBtn: "发送并生成 3D 指南",
    cameraUnavailableFallback: "无法访问摄像头或权限被拒绝，请点击“上传照片 / 说明书”从本地选择图片。",
    removePhotoAria: "移除已上传照片",
    analyzing: "分析中...",
    identifyCta: "识别并生成 3D 爆炸图",
    verifiedCasesHeading: "已验证快速示范指南",
    showAllCasesBtn: "全部指南",
    stepsHeading: "3D 分步组装与维修说明书",
    stepManualStripLabel: "点击步骤编号",
    undoStepBtn: "撤销上一步",
    doStepBtn: "执行下一步",
    backToScanBtn: "返回扫描 / 切换",
    startPageQrTitle: "手机扫码打开 (QR)",
    startPageQrDesc: "使用手机相机扫码，随时在手机端拍照或查看 3D 组装说明书。",
    canvasClickHint: "点击 ← 撤销 / 执行 →，或右键撤销 · 左键执行下一步",
    stepWord: "步骤",
    explodeWord: "展开",
    completedWord: "已完成",
    markStepDoneAria: "切换步骤完成状态",
    prevStepAria: "上一步",
    nextStepAria: "下一步",
    keyboardHint: "提示：点击上方 1–N 按钮、按 ← / → 键，或直接点击 3D 部件",
    badgePartsOnDemand: "可 3D 打印替换件",
    savePrefix: "节省",
    printCostLabel: "3D 打印成本",
    oemReplaceLabel: "原厂整件替换",
    slicerSpecLabel: "切片参数",
    downloadStlCta: "下载水密 .STL 文件",
    mobileQrCta: "手机二维码",
    savingsModalCta: "RM 成本节省与打印详情",
    savingsModalTitle: "RM 节省明细与循环打印对比",
    savingsModalSubtitle: "马来西亚家庭自主维修成本对比（巴生谷参考价）",
    diyFilamentRow: "DIY 耗材成本 (PLA+ / PETG)",
    makerspacePickupRow: "本地创客空间 / 3D 打印农场代打自取",
    oemAssemblyRow: "原厂整套组件替换（Shopee / 维修中心）",
    netSavingsLabel: "家庭净节省金额",
    ewasteAvoidedLabel: "减少电子垃圾与废弃塑料",
    turnaroundLabel: "修复周期",
    turnaroundValue: "当天修复 vs 原厂 7–14 天",
    slicerProfileHeading: "已验证切片配置（水密二进制 STL）",
    materialLabel: "材料",
    infillLabel: "建议参数",
    slicerCompatLabel: "兼容切片",
    qrModalTitle: "手机端查看 3D 部件",
    qrModalDescPrefix: "扫码在手机打开",
    qrModalDescSuffix: "进行桌面查验或发送至切片软件。",
    viewerGhostOthers: "半透明其余",
    viewerIsolate: "单独隔离",
    viewerSpin: "自动旋转",
    viewerReset: "重置视角",
    viewerBuildMode: "分步组装",
    viewerFullMode: "全部部件",
    viewerLayersBtn: "部件与图层",
    viewerLayersTitle: "部件与图层控制",
    viewerLayersHint: "点击部件查看 · 眼睛图标显示或隐藏图层",
    viewerShowAllLayers: "显示全部",
    viewerExpandLabel: "展开部件距离",
    camIso: "等轴",
    camFront: "正面",
    camBack: "背面",
    camSide: "侧面",
    camTop: "俯视",
    actionLabels: {
      unscrew: "拧紧 / 拆卸",
      pull: "滑入 / 拔出",
      align: "对齐定位",
      "snap-in": "卡扣安装",
      "print-part": "3D 打印",
    },
  },
};
