import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import '../App.css';

const REVIEW_API_URL = 'http://localhost:3000/api/owner/me/homestay-requests';

function EditHomestayModal({ homestay, requestToResubmit, onClose, onHomestayUpdated }) {
  const source = requestToResubmit?.DuLieuDeXuat || null;
  const currentImages = useMemo(() => {
    if (requestToResubmit && Array.isArray(requestToResubmit.HinhAnhDeXuat)) {
      if (requestToResubmit.CheDoAnh === 'GiuNguyen') {
        return homestay?.HINH_ANH?.map((image) => image.HinhAnh).filter(Boolean)
          || requestToResubmit.HinhAnhDeXuat;
      }
      return requestToResubmit.HinhAnhDeXuat;
    }
    return homestay?.HINH_ANH?.map((image) => image.HinhAnh).filter(Boolean) || [];
  }, [homestay, requestToResubmit]);
  const [form, setForm] = useState({
    tenHomestay: '', diaDiem: '', gia: '', soKhachToiDa: '', moTa: '', tienIch: '',
  });
  const [images, setImages] = useState([]);
  const [imageMode, setImageMode] = useState('GiuNguyen');
  const [loading, setLoading] = useState(false);
  const token = localStorage.getItem('ownerAuthToken');

  useEffect(() => {
    const data = source || {
      tenHomestay: homestay?.TenHomestay,
      diaDiem: homestay?.DiaDiem,
      gia: homestay?.Gia,
      soKhachToiDa: homestay?.SoKhachToiDa,
      moTa: homestay?.MoTa,
      tienIch: homestay?.TienIch,
    };
    setForm({
      tenHomestay: data?.tenHomestay || '',
      diaDiem: data?.diaDiem || '',
      gia: data?.gia ?? '',
      soKhachToiDa: data?.soKhachToiDa ?? '',
      moTa: data?.moTa || '',
      tienIch: data?.tienIch || '',
    });
    setImages([]);
    setImageMode(requestToResubmit?.CheDoAnh || 'GiuNguyen');
  }, [homestay, source, requestToResubmit]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    const payload = new FormData();
    Object.entries(form).forEach(([key, value]) => payload.append(key, value));
    payload.append('maHomestay', requestToResubmit?.MaHomestay || homestay?.MaHomestay || '');
    if (requestToResubmit?.MaYeuCau) payload.append('maYeuCauTruoc', requestToResubmit.MaYeuCau);
    const selectedMode = images.length && imageMode === 'GiuNguyen' ? 'Them' : imageMode;
    payload.append('cheDoAnh', selectedMode);
    images.forEach((image) => payload.append('images', image));

    try {
      await axios.post(REVIEW_API_URL, payload, {
        headers: { Authorization: `Bearer ${token}` },
      });
      toast.success('Đã gửi bản cập nhật và ảnh để quản trị viên kiểm duyệt.');
      onHomestayUpdated();
      onClose();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Gửi yêu cầu kiểm duyệt thất bại.');
    } finally {
      setLoading(false);
    }
  };

  if (!homestay && !requestToResubmit) return null;
  const title = requestToResubmit?.LoaiYeuCau === 'TaoMoi'
    ? 'Gửi lại khách sạn bị từ chối'
    : `Gửi bản cập nhật: ${homestay?.TenHomestay || source?.tenHomestay || 'Khách sạn'}`;

  return (
    <div className="modal-overlay" onClick={() => !loading && onClose()}>
      <div className="modal-content" onClick={(event) => event.stopPropagation()}>
        <h2>{title}</h2>
        <p style={{ color: '#5C6861', marginTop: '-0.5rem' }}>
          Bản đang được khách xem vẫn giữ nguyên cho đến khi quản trị viên duyệt yêu cầu này.
        </p>
        {currentImages.length > 0 && (
          <div style={{ marginBottom: '1rem' }}>
            <strong>Ảnh hiện có trong bản đề xuất ({currentImages.length})</strong>
            <div style={{ display: 'flex', gap: '0.5rem', overflowX: 'auto', marginTop: '0.5rem' }}>
              {currentImages.map((path, index) => (
                <img key={`${path}-${index}`} src={path.startsWith('http') ? path : `http://localhost:3000/${path}`} alt={`Ảnh đề xuất ${index + 1}`} style={{ width: 86, height: 64, objectFit: 'cover', borderRadius: 6 }} />
              ))}
            </div>
          </div>
        )}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="edit-ten">Tên Khách sạn</label>
            <input id="edit-ten" name="tenHomestay" value={form.tenHomestay} onChange={handleChange} required maxLength={255} />
          </div>
          <div className="form-group">
            <label htmlFor="edit-diadiem">Địa điểm</label>
            <input id="edit-diadiem" name="diaDiem" value={form.diaDiem} onChange={handleChange} required maxLength={255} />
          </div>
          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="edit-gia">Giá (VNĐ/đêm)</label>
              <input id="edit-gia" name="gia" type="number" min="0" step="1" value={form.gia} onChange={handleChange} required />
            </div>
            <div className="form-group">
              <label htmlFor="edit-khach">Số khách tối đa</label>
              <input id="edit-khach" name="soKhachToiDa" type="number" min="1" step="1" value={form.soKhachToiDa} onChange={handleChange} required />
            </div>
          </div>
          <div className="form-group">
            <label htmlFor="edit-mota">Mô tả</label>
            <textarea id="edit-mota" name="moTa" rows="3" value={form.moTa} onChange={handleChange} />
          </div>
          <div className="form-group">
            <label htmlFor="edit-tienich">Tiện ích</label>
            <input id="edit-tienich" name="tienIch" value={form.tienIch} onChange={handleChange} />
          </div>
          <div className="form-group">
            <label htmlFor="image-mode">Xử lý ảnh</label>
            <select id="image-mode" value={imageMode} onChange={(event) => setImageMode(event.target.value)}>
              <option value="GiuNguyen">Giữ nguyên ảnh hiện tại</option>
              <option value="Them">Thêm ảnh mới</option>
              <option value="ThayThe">Thay thế toàn bộ ảnh</option>
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="edit-images">Chọn ảnh mới (tối đa 10 ảnh)</label>
            <input id="edit-images" type="file" multiple accept="image/png,image/jpeg" onChange={(event) => setImages(Array.from(event.target.files || []))} />
            <small>{images.length ? `Đã chọn ${images.length} ảnh mới.` : 'Ảnh mới cũng phải được quản trị viên duyệt.'}</small>
          </div>
          <div className="modal-actions">
            <button type="button" className="button-secondary" onClick={onClose} disabled={loading}>Hủy</button>
            <button type="submit" className="button-primary" disabled={loading}>
              {loading ? 'Đang gửi...' : 'Gửi chờ duyệt'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default EditHomestayModal;
