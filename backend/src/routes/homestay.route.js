// src/routes/homestay.route.js
import express from 'express';
import * as homestayController from '../controllers/homestay.controller.js';
import { protect } from '../middlewares/auth.middleware.js';
import { protectOwner } from '../middlewares/owner.middleware.js';

const router = express.Router();

// --- Public Routes ---
router.get('/', homestayController.getAllHomestays);
router.get('/:id/availability', homestayController.getHomestayAvailability);
router.get('/:id', homestayController.getHomestayById);

// --- Owner Routes (nội dung mới/chỉnh sửa phải đi qua hàng chờ duyệt) ---
router.delete('/:id', protectOwner, homestayController.deleteHomestay);

// --- User Routes (Dành cho NGUOI_DUNG) ---
// Thêm homestay vào yêu thích (yêu cầu đăng nhập)
router.post('/:id/favorite', protect, homestayController.addFavorite);

// Xóa homestay khỏi yêu thích (yêu cầu đăng nhập)
router.delete('/:id/favorite', protect, homestayController.removeFavorite);

// Gửi đánh giá cho một homestay (yêu cầu đăng nhập)
router.post('/:id/reviews', protect, homestayController.createReview);
router.get('/:id/can-review', protect, homestayController.checkCanReview);

// Đặt phòng (yêu cầu đăng nhập)
router.post('/:id/book', protect, homestayController.bookHomestay);



export default router;
