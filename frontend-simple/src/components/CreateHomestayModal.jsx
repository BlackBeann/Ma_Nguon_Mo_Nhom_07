import { useState } from 'react';
import axios from 'axios';
import { toast } from 'react-hot-toast';

const REVIEW_API_URL = 'http://localhost:3000/api/owner/me/homestay-requests';

const emptyForm = {
  tenHomestay: '',
  diaDiem: '',
  gia: '',
  soKhachToiDa: '',
  tienIch: '',
  moTa: '',
};

function CreateHomestayModal({ show, onClose, onHomestayCreated }) {
  const [formData, setFormData] = useState(emptyForm);
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(false);
  const token = localStorage.getItem('ownerAuthToken');

  if (!show) return null;

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((current) => ({ ...current, [name]: value }));
  };

  const handleClose = () => {
    if (loading) return;
    setFormData(emptyForm);
    setImages([]);
    onClose();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    const payload = new FormData();
    Object.entries(formData).forEach(([key, value]) => payload.append(key, value));
    payload.append('cheDoAnh', images.length ? 'ThayThe' : 'GiuNguyen');
    images.forEach((image) => payload.append('images', image));

    try {
      await axios.post(REVIEW_API_URL, payload, {
        headers: { Authorization: `Bearer ${token}` },
      });
      toast.success('Đã gửi khách sạn và ảnh để quản trị viên kiểm duyệt.');
      setFormData(emptyForm);
      setImages([]);
      onHomestayCreated();
      onClose();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Gửi yêu cầu kiểm duyệt thất bại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={handleClose}>
      <div className="modal-content" onClick={(event) => event.stopPropagation()}>
        <h2>Gửi khách sạn mới để kiểm duyệt</h2>
        <p style={{ color: '#5C6861', marginTop: '-0.5rem' }}>
          Khách sạn và ảnh sẽ chỉ hiển thị với khách sau khi quản trị viên duyệt.
        </p>
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-group full-span">
              <label htmlFor="tenHomestay">Tên Khách sạn</label>
              <input type="text" id="tenHomestay" name="tenHomestay" value={formData.tenHomestay} onChange={handleChange} required maxLength={255} />
            </div>
            <div className="form-group">
              <label htmlFor="diaDiem">Địa điểm</label>
              <input type="text" id="diaDiem" name="diaDiem" value={formData.diaDiem} onChange={handleChange} required maxLength={255} />
            </div>
            <div className="form-group">
              <label htmlFor="gia">Giá (VNĐ / đêm)</label>
              <input type="number" id="gia" name="gia" value={formData.gia} onChange={handleChange} required min="0" step="1" />
            </div>
            <div className="form-group">
              <label htmlFor="soKhachToiDa">Số khách tối đa</label>
              <input type="number" id="soKhachToiDa" name="soKhachToiDa" value={formData.soKhachToiDa} onChange={handleChange} required min="1" step="1" />
            </div>
            <div className="form-group">
              <label htmlFor="tienIch">Tiện ích (phân cách bởi dấu phẩy)</label>
              <input type="text" id="tienIch" name="tienIch" value={formData.tienIch} onChange={handleChange} />
            </div>
            <div className="form-group full-span">
              <label htmlFor="moTa">Mô tả chi tiết</label>
              <textarea id="moTa" name="moTa" value={formData.moTa} onChange={handleChange} rows="4" />
            </div>
            <div className="form-group full-span">
              <label htmlFor="images">Ảnh đề xuất (tối đa 10 ảnh)</label>
              <input type="file" id="images" name="images" onChange={(event) => setImages(Array.from(event.target.files || []))} multiple accept="image/png,image/jpeg" />
              <small>{images.length ? `Đã chọn ${images.length} ảnh.` : 'Có thể gửi nội dung trước rồi bổ sung ảnh sau bằng một yêu cầu cập nhật.'}</small>
            </div>
          </div>
          <div className="modal-actions">
            <button type="button" className="button-secondary" onClick={handleClose} disabled={loading}>Hủy</button>
            <button type="submit" className="button-primary" disabled={loading}>
              {loading ? 'Đang gửi...' : 'Gửi chờ duyệt'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CreateHomestayModal;
