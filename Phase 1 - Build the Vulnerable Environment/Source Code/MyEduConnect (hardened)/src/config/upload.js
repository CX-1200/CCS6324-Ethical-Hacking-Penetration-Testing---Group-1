// 职责：统一配置文件上传规则（multer）
// 提供两个 uploader：一个给 materials，一个给 submissions

const multer = require('multer');
const path   = require('path');
const fs = require('fs');
const crypto = require('crypto');

// ─── 文件名生成 helper ─────────────────────────────────────────────────────
// 生成唯一的存储文件名：timestamp + 8字节随机 + 原始扩展名
// 例如：1720000000000-a3f9c2e1d0b74512.pdf
const generateFilename = (originalname) => {
  const ext = path.extname(originalname).toLowerCase();
  const rand = crypto.randomBytes(8).toString('hex');
  return `${Date.now()}-${rand}${ext}`;
};

// ─── Storage: materials ────────────────────────────────────────────────────
const materialsStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../../uploads/materials'));
  },
  filename: (req, file, cb) => {
    cb(null, generateFilename(file.originalname));
  }
});

// ─── Storage: submissions ─────────────────────────────────────────────────
const submissionsStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../../uploads/submissions'));
  },
  filename: (req, file, cb) => {
    cb(null, generateFilename(file.originalname));
  }
});

// ─── 允许的 MIME types ─────────────────────────────────────────────────────
// VULN NOTE: 这个列表故意比较宽松，没有二次验证文件内容
// ✅ 真实做法：用 file-type 或 magic bytes 验证实际文件内容，不只靠 MIME header
const ALLOWED_TYPES = [
 'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'image/jpeg',
  'image/png',
  'text/plain',
  'text/csv',                            // ← 新加：CSV
  'application/vnd.ms-excel',             // ← 新加：Excel（.xls）
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'  // ← 新加：Excel（.xlsx）
];

const fileFilter = (req, file, cb) => {
  if (ALLOWED_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(`File type not allowed: ${file.mimetype}`), false);
  }
};

// ─── Export 两个 uploader ──────────────────────────────────────────────────
const uploadMaterial = multer({
  storage:   materialsStorage,
  fileFilter: fileFilter,
  limits:    { fileSize: 10 * 1024 * 1024 }  // 10 MB max
});

const uploadSubmission = multer({
  storage:    submissionsStorage,
  fileFilter: fileFilter,
  limits:     { fileSize: 20 * 1024 * 1024 }  // 20 MB max
});

// CSV uploader：用 memoryStorage（不写入磁盘，直接在内存处理）
const uploadCsv = multer({
  storage: multer.memoryStorage(),
  fileFilter: (req, file, cb) => {
    const isCsv = file.mimetype === 'text/csv'
               || file.mimetype === 'application/vnd.ms-excel'
               || file.originalname.toLowerCase().endsWith('.csv');
    isCsv ? cb(null, true) : cb(new Error('Only CSV files allowed'), false);
  },
  limits: { fileSize: 5 * 1024 * 1024 }   // 5 MB
});

// Receipt uploader for bank transfer payment
const receiptStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '../../uploads/receipts');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => { cb(null, generateFilename(file.originalname)); }
});

const uploadReceipt = multer({
  storage:    receiptStorage,
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'application/pdf'];
    allowed.includes(file.mimetype) ? cb(null, true) : cb(new Error('Only JPG, PNG or PDF receipts allowed'));
  },
  limits: { fileSize: 5 * 1024 * 1024 }  // 5 MB
});

// 更新 module.exports，加入 uploadCsv
module.exports = { uploadMaterial, uploadSubmission, uploadCsv, uploadReceipt};