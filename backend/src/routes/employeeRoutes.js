const router = require('express').Router();
const multer = require('multer');
const {
  listEmployees,
  getEmployee,
  createEmployee,
  updateEmployee,
  deleteEmployee,
  assignManager,
  getReportees,
  getDepartments,
  importCSV,
} = require('../controllers/employeeController');
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  createEmployeeRules,
  updateEmployeeRules,
  assignManagerRules,
} = require('../validators/employeeValidators');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'text/csv' || file.originalname.toLowerCase().endsWith('.csv')) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are allowed'));
    }
  },
});

router.use(protect);

router.get('/', authorize('SUPER_ADMIN', 'HR_MANAGER'), listEmployees);
router.post('/', authorize('SUPER_ADMIN', 'HR_MANAGER'), createEmployeeRules, validate, createEmployee);
router.post('/import', authorize('SUPER_ADMIN', 'HR_MANAGER'), upload.single('file'), importCSV);
router.get('/meta/departments', authorize('SUPER_ADMIN', 'HR_MANAGER'), getDepartments);

router.get('/:id', getEmployee);
router.put('/:id', updateEmployeeRules, validate, updateEmployee);
router.delete('/:id', authorize('SUPER_ADMIN'), deleteEmployee);
router.patch('/:id/manager', authorize('SUPER_ADMIN'), assignManagerRules, validate, assignManager);
router.get('/:id/reportees', getReportees);

module.exports = router;
