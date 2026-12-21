// src/controllers/owner.controller.js
import * as ownerService from '../services/owner.service.js';
import * as homestayReviewService from '../services/homestay-review.service.js';
import { unlink } from 'node:fs/promises';

const removeUploadedFiles = async (files = []) => {
  await Promise.all(files.map((file) => unlink(file.path).catch(() => {})));
};

/**
 * Controller để đăng ký Chủ Homestay
 */
export const register = async (req, res) => {
  try {
    const ownerData = req.body; // Lấy dữ liệu từ body
    const owner = await ownerService.registerOwner(ownerData);

    res.status(201).json({ 
        message: 'Đăng ký tài khoản chủ homestay thành công!',
        data: owner
    });
  } catch (error) {
    // Bắt lỗi trùng lặp
    if (error.message === 'Email đã tồn tại' || error.message === 'Số CCCD đã tồn tại') {
      res.status(409).json({ message: error.message }); // 409 Conflict
    } else {
      res.status(500).json({ message: 'Lỗi máy chủ.' });
    }
  }
};

/**
 * Controller để đăng nhập Chủ Homestay
 */
export const login = async (req, res) => {
  try {
    const ownerData = req.body; // Lấy { email, password } từ body
    
    // Service sẽ trả về { owner, token }
    const data = await ownerService.loginOwner(ownerData); 

    res.status(200).json({ 
        message: 'Đăng nhập thành công!',
        data: data
    });
  } catch (error) {
    if (error.message === 'Email không tồn tại' || error.message === 'Mật khẩu không chính xác') {
      res.status(401).json({ message: error.message }); // 401 Unauthorized
    } 
    else if (error.message === 'Tài khoản của bạn đã bị khóa') {
      res.status(403).json({ message: error.message }); // 403 Forbidden
    }
    
    else {
      res.status(500).json({ message: 'Lỗi máy chủ' });
    }
  }
};
/**
 * Controller cho yêu cầu quên mật khẩu (Chủ Homestay)
 */
export const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    const resetToken = await ownerService.requestPasswordReset(email);

    res.status(200).json({
      message: 'Yêu cầu thành công. (Đã mô phỏng gửi token)',
      resetToken: resetToken,
    });
  } catch (error) {
    if (error.message === 'Email không tồn tại') {
      res.status(404).json({ message: error.message });
    } else {
      res.status(500).json({ message: 'Lỗi máy chủ.' });
    }
  }
};

/**
 * Controller cho việc đặt lại mật khẩu (Chủ Homestay)
 */
export const resetPassword = async (req, res) => {
  try {
    const { token, newPassword } = req.body;
    await ownerService.resetPassword(token, newPassword);

    res.status(200).json({ message: 'Đổi mật khẩu thành công!' });
  } catch (error) {
    if (error.message === 'Token không hợp lệ hoặc đã hết hạn') {
      res.status(400).json({ message: error.message });
    } else {
      res.status(500).json({ message: 'Lỗi máy chủ.' });
    }
  }
};

/**
 * Controller để lấy danh sách homestay của tôi
 */
export const getMyHomestays = async (req, res) => {
  try {
    // 1. Lấy ID chủ homestay từ middleware
    const ownerId = req.owner.MaChu;

    const homestays = await ownerService.getMyHomestays(ownerId);

    res.status(200).json({
      message: 'Lấy danh sách homestay của bạn thành công!',
      data: homestays,
    });
  } catch (error) {
    res.status(500).json({ message: 'Lỗi máy chủ.' });
  }
};

/** Danh sách các phiên bản homestay chủ nhà đã gửi để duyệt. */
export const getMyHomestayRequests = async (req, res) => {
  try {
    const requests = await homestayReviewService.getOwnerHomestayRequests(req.owner.MaChu);
    res.status(200).json({
      message: 'Lấy danh sách yêu cầu duyệt homestay thành công.',
      data: requests,
    });
  } catch (error) {
    console.error('getMyHomestayRequests error:', error);
    res.status(500).json({ message: 'Không thể tải yêu cầu duyệt homestay.' });
  }
};

/** Gửi homestay mới hoặc bản chỉnh sửa/ảnh mới vào hàng chờ kiểm duyệt. */
export const submitHomestayForReview = async (req, res) => {
  try {
    const request = await homestayReviewService.createOwnerHomestayRequest(
      req.body,
      req.files || [],
      req.owner.MaChu
    );
    res.status(201).json({
      message: 'Đã gửi homestay đến quản trị viên để kiểm duyệt.',
      data: request,
    });
  } catch (error) {
    await removeUploadedFiles(req.files || []);
    const status = error.statusCode || 500;
    if (status === 500) console.error('submitHomestayForReview error:', error);
    res.status(status).json({ message: error.message || 'Không thể gửi yêu cầu kiểm duyệt.' });
  }
};

/** Xóa yêu cầu bị từ chối của chủ nhà; homestay đã duyệt vẫn được giữ nguyên. */
export const deleteRejectedHomestayRequest = async (req, res) => {
  try {
    const requestId = Number(req.params.id);
    if (!Number.isInteger(requestId) || requestId <= 0) {
      return res.status(400).json({ message: 'Mã yêu cầu duyệt không hợp lệ.' });
    }

    const result = await homestayReviewService.deleteRejectedHomestayRequest(
      requestId,
      req.owner.MaChu
    );
    res.status(200).json({
      message: result.archivedHomestay
        ? 'Đã xóa homestay bị từ chối.'
        : 'Đã xóa yêu cầu bị từ chối.',
      data: result,
    });
  } catch (error) {
    const status = error.statusCode || 500;
    if (status === 500) console.error('deleteRejectedHomestayRequest error:', error);
    res.status(status).json({ message: error.message || 'Không thể xóa yêu cầu bị từ chối.' });
  }
};

/**
 * Controller để lấy danh sách đơn đặt phòng
 */
export const getMyBookings = async (req, res) => {
  try {
    const ownerId = req.owner.MaChu;
    const bookings = await ownerService.getMyBookings(ownerId);

    res.status(200).json({
      message: 'Lấy danh sách đơn đặt phòng thành công!',
      data: bookings,
    });
  } catch (error) {
    console.error(error); // In lỗi ra để debug
    res.status(500).json({ message: 'Lỗi máy chủ.' });
  }
};

/**
 * Controller để lấy danh sách khiếu nại
 */
export const getMyComplaints = async (req, res) => {
  try {
    const ownerId = req.owner.MaChu;
    const complaints = await ownerService.getMyComplaints(ownerId);

    res.status(200).json({
      message: 'Lấy danh sách khiếu nại thành công!',
      data: complaints,
    });
  } catch (error) {
    console.error(error); // In lỗi ra để debug
    res.status(500).json({ message: 'Lỗi máy chủ.' });
  }
};
/**
 * Controller để lấy số liệu dashboard
 */
export const getDashboardStats = async (req, res) => {
  try {
    const ownerId = req.owner.MaChu;
    const stats = await ownerService.getDashboardStats(ownerId);

    res.status(200).json({
      message: 'Lấy số liệu thống kê thành công!',
      data: stats,
    });
  } catch (error) {
    console.error(error); // In lỗi ra để debug
    res.status(500).json({ message: 'Lỗi máy chủ.' });
  }
};

/**
 * Controller lấy lịch sử giao dịch liên quan đến homestay của chủ nhà
 */
export const getMyTransactions = async (req, res) => {
  try {
    const ownerId = req.owner.MaChu;
    const transactions = await ownerService.getMyTransactions(ownerId);

    res.status(200).json({
      message: 'Lấy lịch sử giao dịch thành công!',
      data: transactions,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi máy chủ khi lấy lịch sử giao dịch.' });
  }
};

/**
 * Controller lấy thông tin tài khoản chủ nhà
 */
export const getOwnerProfile = async (req, res) => {
  try {
    const ownerId = req.owner.MaChu;
    const profile = await ownerService.getOwnerProfile(ownerId);

    res.status(200).json({
      message: 'Lấy thông tin tài khoản thành công!',
      data: profile,
    });
  } catch (error) {
    console.error(error);
    if (error.message.includes('Không tìm thấy')) {
      res.status(404).json({ message: error.message });
    } else {
      res.status(500).json({ message: 'Lỗi máy chủ.' });
    }
  }
};

/**
 * Controller cập nhật thông tin tài khoản chủ nhà
 */
export const updateOwnerProfile = async (req, res) => {
  try {
    const ownerId = req.owner.MaChu;
    const updated = await ownerService.updateOwnerProfile(ownerId, req.body);

    res.status(200).json({
      message: 'Cập nhật thông tin tài khoản thành công!',
      data: updated,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi máy chủ khi cập nhật thông tin.' });
  }
};