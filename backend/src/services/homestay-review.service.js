import path from 'path';
import prisma from '../config/prisma.js';

const IMAGE_MODES = ['GiuNguyen', 'Them', 'ThayThe'];
const REQUEST_TYPES = ['TaoMoi', 'CapNhat'];

const serviceError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const parseHomestayId = (value) => {
  if (value === undefined || value === null || value === '') return null;
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw serviceError('Mã homestay không hợp lệ.');
  }
  return id;
};

const normalizeListingData = (body = {}) => {
  const tenHomestay = String(body.tenHomestay || '').trim();
  const diaDiem = String(body.diaDiem || '').trim();
  const giaText = String(body.gia ?? '').trim();
  const capacityText = String(body.soKhachToiDa ?? '').trim();
  const gia = Number(giaText);
  const soKhachToiDa = Number(capacityText);

  if (!tenHomestay || tenHomestay.length > 255) {
    throw serviceError('Tên homestay là bắt buộc và không được vượt quá 255 ký tự.');
  }
  if (!diaDiem || diaDiem.length > 255) {
    throw serviceError('Địa điểm là bắt buộc và không được vượt quá 255 ký tự.');
  }
  if (!giaText || !Number.isFinite(gia) || gia < 0) {
    throw serviceError('Giá homestay phải là số không âm.');
  }
  if (!capacityText || !Number.isInteger(soKhachToiDa) || soKhachToiDa < 1) {
    throw serviceError('Sức chứa phải là số nguyên lớn hơn 0.');
  }

  return {
    tenHomestay,
    diaDiem,
    gia,
    soKhachToiDa,
    tienIch: String(body.tienIch || '').trim(),
    moTa: String(body.moTa || '').trim(),
  };
};

const imagePathsFromFiles = (files = []) =>
  files.map((file) => `uploads/${path.basename(file.path)}`);

const parsePreviousRequestId = (value) => {
  if (value === undefined || value === null || value === '') return null;
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw serviceError('Mã yêu cầu trước đó không hợp lệ.');
  }
  return id;
};

export const createOwnerHomestayRequest = async (body, files, ownerId) => {
  const data = normalizeListingData(body);
  const submittedHomestayId = parseHomestayId(body.maHomestay);
  const previousRequestId = parsePreviousRequestId(body.maYeuCauTruoc);
  const newImagePaths = imagePathsFromFiles(files);

  let previousRequest = null;
  if (previousRequestId) {
    previousRequest = await prisma.hOMESTAY_YEU_CAU_DUYET.findUnique({
      where: { MaYeuCau: previousRequestId },
    });
    if (!previousRequest || previousRequest.MaChu !== ownerId) {
      throw serviceError('Không tìm thấy yêu cầu trước đó của bạn.', 404);
    }
    if (previousRequest.TrangThai !== 'TuChoi') {
      throw serviceError('Chỉ có thể gửi lại yêu cầu đã bị từ chối.', 409);
    }
    if (submittedHomestayId !== null && submittedHomestayId !== previousRequest.MaHomestay) {
      throw serviceError('Yêu cầu gửi lại phải liên kết với cùng homestay trước đó.');
    }
  }

  const homestayId = previousRequest ? previousRequest.MaHomestay : submittedHomestayId;
  const requestType = previousRequest
    ? previousRequest.LoaiYeuCau
    : homestayId === null ? 'TaoMoi' : 'CapNhat';
  if (!REQUEST_TYPES.includes(requestType)) {
    throw serviceError('Loại yêu cầu kiểm duyệt không hợp lệ.');
  }

  if (requestType === 'CapNhat') {
    const homestay = await prisma.hOMESTAY.findUnique({
      where: { MaHomestay: homestayId },
      select: { MaHomestay: true, MaChu: true, isActive: true },
    });
    if (!homestay) throw serviceError('Không tìm thấy homestay.', 404);
    if (homestay.MaChu !== ownerId) throw serviceError('Bạn không có quyền sửa homestay này.', 403);
    if (!homestay.isActive) throw serviceError('Homestay đã được lưu trữ và không thể gửi chỉnh sửa.', 409);

    const pending = await prisma.hOMESTAY_YEU_CAU_DUYET.findFirst({
      where: { MaHomestay: homestayId, TrangThai: 'ChoDuyet' },
      select: { MaYeuCau: true },
    });
    if (pending) {
      throw serviceError('Homestay này đã có một yêu cầu đang chờ duyệt.', 409);
    }
  }

  let imageMode = body.cheDoAnh || (newImagePaths.length ? 'Them' : 'GiuNguyen');
  if (!IMAGE_MODES.includes(imageMode)) {
    throw serviceError('Chế độ xử lý ảnh không hợp lệ.');
  }
  if (requestType === 'TaoMoi' && newImagePaths.length && imageMode === 'GiuNguyen') {
    imageMode = 'ThayThe';
  }

  let images = newImagePaths;
  if (newImagePaths.length && imageMode === 'GiuNguyen') {
    throw serviceError('Đã chọn ảnh mới nhưng chưa chọn cách xử lý ảnh.');
  }
  if (!newImagePaths.length && imageMode !== 'GiuNguyen') {
    const previousImages = previousRequest?.HinhAnhDeXuat;
    const previousMode = previousRequest?.CheDoAnh;
    if (previousImages && Array.isArray(previousImages) && previousImages.length && previousMode === imageMode) {
      images = previousImages.filter((image) => typeof image === 'string');
    } else {
      throw serviceError('Hãy chọn ảnh cho chế độ thêm hoặc thay thế.');
    }
  }

  try {
    return await prisma.hOMESTAY_YEU_CAU_DUYET.create({
      data: {
        MaHomestay: homestayId,
        MaChu: ownerId,
        LoaiYeuCau: requestType,
        DuLieuDeXuat: data,
        HinhAnhDeXuat: images,
        CheDoAnh: imageMode,
      },
      include: {
        HOMESTAY: { include: { HINH_ANH: true } },
      },
    });
  } catch (error) {
    if (error.code === 'P2002') {
      throw serviceError('Homestay này đã có một yêu cầu đang chờ duyệt.', 409);
    }
    throw error;
  }
};

export const getOwnerHomestayRequests = async (ownerId) =>
  prisma.hOMESTAY_YEU_CAU_DUYET.findMany({
    where: { MaChu: ownerId },
    include: {
      HOMESTAY: { include: { HINH_ANH: true } },
      QUAN_TRI_VIEN: { select: { HoTen: true } },
    },
    orderBy: { created_at: 'desc' },
  });

export const getAdminHomestayRequests = async (status = 'ChoDuyet') => {
  const where = status === 'ALL' ? {} : { TrangThai: status };
  return prisma.hOMESTAY_YEU_CAU_DUYET.findMany({
    where,
    include: {
      CHU_GUI: { select: { HoTen: true, Email: true } },
      HOMESTAY: { include: { HINH_ANH: true } },
    },
    orderBy: { created_at: 'asc' },
  });
};

const applyImageChanges = async (tx, homestayId, request) => {
  const images = Array.isArray(request.HinhAnhDeXuat)
    ? request.HinhAnhDeXuat.filter((image) => typeof image === 'string')
    : [];

  if (request.CheDoAnh === 'ThayThe') {
    await tx.hINH_ANH.deleteMany({ where: { MaHomestay: homestayId } });
  }
  if (request.CheDoAnh === 'Them' || request.CheDoAnh === 'ThayThe') {
    if (images.length) {
      await tx.hINH_ANH.createMany({
        data: images.map((HinhAnh) => ({ MaHomestay: homestayId, HinhAnh })),
      });
    }
  }
};

const getPublishedData = (request) => {
  const data = request.DuLieuDeXuat;
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw serviceError('Dữ liệu đề xuất không hợp lệ.');
  }
  return {
    TenHomestay: data.tenHomestay,
    DiaDiem: data.diaDiem,
    Gia: Number(data.gia),
    SoKhachToiDa: Number(data.soKhachToiDa),
    TienIch: data.tienIch || null,
    MoTa: data.moTa || null,
  };
};

export const approveHomestayRequest = async (requestId, adminId) =>
  prisma.$transaction(async (tx) => {
    const request = await tx.hOMESTAY_YEU_CAU_DUYET.findUnique({
      where: { MaYeuCau: requestId },
    });
    if (!request) throw serviceError('Không tìm thấy yêu cầu duyệt.', 404);
    if (request.TrangThai !== 'ChoDuyet') throw serviceError('Yêu cầu này đã được xử lý.', 409);

    const claimed = await tx.hOMESTAY_YEU_CAU_DUYET.updateMany({
      where: { MaYeuCau: requestId, TrangThai: 'ChoDuyet' },
      data: { TrangThai: 'DaDuyet', MaAdmin: adminId, reviewed_at: new Date(), LyDoTuChoi: null },
    });
    if (claimed.count !== 1) throw serviceError('Yêu cầu này vừa được xử lý bởi người khác.', 409);

    const publishedData = getPublishedData(request);
    let homestay;
    if (request.LoaiYeuCau === 'TaoMoi') {
      if (request.MaHomestay !== null) throw serviceError('Yêu cầu tạo mới có liên kết homestay không hợp lệ.');
      homestay = await tx.hOMESTAY.create({
        data: {
          ...publishedData,
          MaChu: request.MaChu,
          TrangThaiDuyet: 'DaDuyet',
          isActive: true,
        },
      });
    } else {
      if (request.MaHomestay === null) throw serviceError('Không tìm thấy homestay cần cập nhật.', 404);
      const current = await tx.hOMESTAY.findUnique({ where: { MaHomestay: request.MaHomestay } });
      if (!current) throw serviceError('Không tìm thấy homestay cần cập nhật.', 404);
      if (current.MaChu !== request.MaChu) throw serviceError('Chủ sở hữu homestay đã thay đổi.', 409);
      if (!current.isActive) throw serviceError('Homestay đã được lưu trữ, không thể áp dụng bản cập nhật.', 409);
      homestay = await tx.hOMESTAY.update({
        where: { MaHomestay: request.MaHomestay },
        data: { ...publishedData, TrangThaiDuyet: 'DaDuyet' },
      });
    }

    await applyImageChanges(tx, homestay.MaHomestay, request);
    const updatedRequest = await tx.hOMESTAY_YEU_CAU_DUYET.update({
      where: { MaYeuCau: requestId },
      data: { MaHomestay: homestay.MaHomestay },
    });
    return { request: updatedRequest, homestay };
  });

export const rejectHomestayRequest = async (requestId, adminId, reason) => {
  const normalizedReason = String(reason || '').trim();
  if (normalizedReason.length < 5) {
    throw serviceError('Lý do từ chối cần có ít nhất 5 ký tự.');
  }

  const result = await prisma.hOMESTAY_YEU_CAU_DUYET.updateMany({
    where: { MaYeuCau: requestId, TrangThai: 'ChoDuyet' },
    data: {
      TrangThai: 'TuChoi',
      LyDoTuChoi: normalizedReason,
      MaAdmin: adminId,
      reviewed_at: new Date(),
    },
  });
  if (result.count !== 1) {
    const exists = await prisma.hOMESTAY_YEU_CAU_DUYET.findUnique({
      where: { MaYeuCau: requestId },
      select: { MaYeuCau: true },
    });
    if (!exists) throw serviceError('Không tìm thấy yêu cầu duyệt.', 404);
    throw serviceError('Yêu cầu này đã được xử lý.', 409);
  }

  return prisma.hOMESTAY_YEU_CAU_DUYET.findUnique({
    where: { MaYeuCau: requestId },
    include: { HOMESTAY: true, QUAN_TRI_VIEN: { select: { HoTen: true } } },
  });
};

/** Chủ nhà chỉ được xóa yêu cầu đã từ chối; bản công khai đã duyệt được giữ nguyên. */
export const deleteRejectedHomestayRequest = async (requestId, ownerId) =>
  prisma.$transaction(async (tx) => {
    const request = await tx.hOMESTAY_YEU_CAU_DUYET.findUnique({
      where: { MaYeuCau: requestId },
    });
    if (!request || request.MaChu !== ownerId) {
      throw serviceError('Không tìm thấy yêu cầu từ chối của bạn.', 404);
    }
    if (request.TrangThai !== 'TuChoi') {
      throw serviceError('Chỉ có thể xóa yêu cầu đã bị từ chối.', 409);
    }

    let archivedHomestay = false;
    if (request.MaHomestay !== null) {
      const homestay = await tx.hOMESTAY.findUnique({
        where: { MaHomestay: request.MaHomestay },
      });
      if (homestay && homestay.MaChu !== ownerId) {
        throw serviceError('Bạn không có quyền xóa homestay này.', 403);
      }

      const hasPendingRequest = await tx.hOMESTAY_YEU_CAU_DUYET.findFirst({
        where: { MaHomestay: request.MaHomestay, TrangThai: 'ChoDuyet' },
        select: { MaYeuCau: true },
      });
      if (homestay && !hasPendingRequest && homestay.TrangThaiDuyet !== 'DaDuyet') {
        await tx.hOMESTAY.update({
          where: { MaHomestay: request.MaHomestay },
          data: { isActive: false },
        });
        await tx.hOMESTAY_YEU_CAU_DUYET.deleteMany({
          where: {
            MaHomestay: request.MaHomestay,
            MaChu: ownerId,
            TrangThai: 'TuChoi',
          },
        });
        archivedHomestay = true;
      }
    }

    if (!archivedHomestay) {
      await tx.hOMESTAY_YEU_CAU_DUYET.delete({
        where: { MaYeuCau: requestId },
      });
    }

    return { archivedHomestay };
  });

