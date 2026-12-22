// src/pages/AdminHomestaysPage.jsx
import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import AdminLayout from '../components/AdminLayout';
import { Search, Check, X, Trash2, RefreshCw, Eye } from 'lucide-react';
import { toast } from 'react-hot-toast';

const ADMIN_API_URL = 'http://localhost:3000/api/admin';
const PLACEHOLDER_IMAGE = 'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=200&q=80';

const getImageUrl = (imagePath) => {
  if (!imagePath) return PLACEHOLDER_IMAGE;
  if (imagePath.startsWith('http')) return imagePath;
  return `http://localhost:3000/${imagePath}`;
};

export default function AdminHomestaysPage() {
  const [homestays, setHomestays] = useState([]);
  const [reviewRequests, setReviewRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [rejectingRequest, setRejectingRequest] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [processingRequestId, setProcessingRequestId] = useState(null);
  const token = localStorage.getItem('ownerAuthToken');

  const fetchHomestays = useCallback(async () => {
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [homestayResponse, requestResponse] = await Promise.all([
        axios.get(`${ADMIN_API_URL}/homestays`, { headers }),
        axios.get(`${ADMIN_API_URL}/homestay-review-requests?status=ChoDuyet`, { headers }),
      ]);
      setHomestays(homestayResponse.data.data || []);
      setReviewRequests(requestResponse.data.data || []);
    } catch (err) {
      console.error(err);
      toast.error('Không thể tải danh sách Khách sạn.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchHomestays();
  }, [fetchHomestays]);

  const handleApproveRequest = async (requestId) => {
    if (!window.confirm(`Duyệt yêu cầu #${requestId}? Nội dung và ảnh đề xuất sẽ được áp dụng cho bản khách sạn công khai.`)) return;
    setProcessingRequestId(requestId);
    try {
      await axios.put(`${ADMIN_API_URL}/homestay-review-requests/${requestId}/approve`, {}, {
        headers: { Authorization: `Bearer ${token}` },
      });
      toast.success('Đã duyệt bản nội dung và ảnh đề xuất.');
      await fetchHomestays();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Duyệt yêu cầu thất bại.');
    } finally {
      setProcessingRequestId(null);
    }
  };

  const handleRejectRequest = async (event) => {
    event.preventDefault();
    if (!rejectingRequest) return;
    setProcessingRequestId(rejectingRequest.MaYeuCau);
    try {
      await axios.put(`${ADMIN_API_URL}/homestay-review-requests/${rejectingRequest.MaYeuCau}/reject`, {
        lyDoTuChoi: rejectionReason,
      }, { headers: { Authorization: `Bearer ${token}` } });
      toast.success('Đã từ chối yêu cầu và lưu lý do.');
      setRejectingRequest(null);
      setRejectionReason('');
      await fetchHomestays();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Từ chối yêu cầu thất bại.');
    } finally {
      setProcessingRequestId(null);
    }
  };

  const handleDeleteHomestay = async (homestayId) => {
    if (!window.confirm(`CẢNH BÁO: Bạn có chắc chắn muốn xóa vĩnh viễn Khách sạn #${homestayId}? Hành động này không thể hoàn tác.`)) {
      return;
    }

    try {
      await axios.delete(`${ADMIN_API_URL}/homestays/${homestayId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Đã xóa khách sạn thành công.');
      setHomestays((prev) => prev.filter((h) => h.MaHomestay !== homestayId));
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Xóa khách sạn thất bại.');
    }
  };

  const filteredHomestays = homestays.filter((h) => {
    const term = searchTerm.toLowerCase();
    const matchSearch =
      h.TenHomestay?.toLowerCase().includes(term) ||
      h.DiaDiem?.toLowerCase().includes(term) ||
      h.CHU_HOMESTAY?.HoTen?.toLowerCase().includes(term);

    const matchFilter =
      filterStatus === 'ALL' || (h.TrangThaiDuyet || 'ChoDuyet') === filterStatus;

    return matchSearch && matchFilter;
  });

  return (
    <AdminLayout
      title="Duyệt & Quản Lý Khách sạn"
      subtitle="Duyệt bản nội dung và ảnh đề xuất trước khi thay đổi khách sạn khách đang xem"
      actions={
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            style={{
              padding: '0.45rem 0.75rem',
              borderRadius: '8px',
              border: '1px solid #E2E8F0',
              background: '#FFFFFF',
              fontSize: '0.88rem',
              fontWeight: 600
            }}
          >
            <option value="ALL">Tất cả trạng thái duyệt</option>
            <option value="ChoDuyet">⏳ Chờ duyệt</option>
            <option value="DaDuyet">✅ Đã duyệt</option>
            <option value="TuChoi">❌ Từ chối</option>
          </select>

          <div className="search-input-box">
            <Search size={16} color="#94A3B8" />
            <input
              type="text"
              placeholder="Tìm tên, địa điểm, chủ nhà..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <button onClick={fetchHomestays} className="button-secondary" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <RefreshCw size={15} />
            <span>Làm mới</span>
          </button>
        </div>
      }
    >
      <section style={{ marginBottom: '1.5rem' }}>
        <div className="data-table-card">
          <div className="data-table-header">
            <h3 className="data-table-title">Yêu cầu đang chờ kiểm duyệt ({reviewRequests.length})</h3>
          </div>
          {loading ? (
            <div style={{ padding: '1.5rem', textAlign: 'center', color: '#64748B' }}>Đang tải yêu cầu...</div>
          ) : reviewRequests.length === 0 ? (
            <div style={{ padding: '1.5rem', color: '#64748B' }}>Không có yêu cầu nào đang chờ duyệt.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', padding: '0 1rem 1rem' }}>
              {reviewRequests.map((request) => {
                const data = request.DuLieuDeXuat || {};
                const proposedImages = Array.isArray(request.HinhAnhDeXuat) ? request.HinhAnhDeXuat : [];
                const currentImages = request.HOMESTAY?.HINH_ANH || [];
                return (
                  <article key={request.MaYeuCau} style={{ border: '1px solid #E2E8F0', borderRadius: 12, padding: '1rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                          <h4 style={{ margin: 0, color: '#0F172A', fontSize: '1.05rem' }}>{data.tenHomestay || 'Khách sạn mới'}</h4>
                          <span className="status-pill warning">Chờ duyệt</span>
                          <span style={{ color: '#64748B', fontSize: '0.82rem' }}>#{request.MaYeuCau} · {request.LoaiYeuCau === 'TaoMoi' ? 'Tạo mới' : `Cập nhật khách sạn #${request.MaHomestay}`}</span>
                        </div>
                        <div style={{ marginTop: '0.35rem', color: '#475569', fontSize: '0.9rem' }}>
                          Chủ nhà: <strong>{request.CHU_GUI?.HoTen || 'Không rõ'}</strong> ({request.CHU_GUI?.Email || '—'})
                        </div>
                        <div style={{ color: '#475569', fontSize: '0.9rem', marginTop: '0.3rem' }}>
                          {data.diaDiem} · {Number(data.soKhachToiDa || 0)} khách · {Number(data.gia || 0).toLocaleString('vi-VN')} đ/đêm
                        </div>
                        <div style={{ color: '#64748B', fontSize: '0.85rem', marginTop: '0.3rem' }}>
                          <strong>Tiện ích:</strong> {data.tienIch || '—'} · <strong>Chế độ ảnh:</strong> {request.CheDoAnh === 'ThayThe' ? 'Thay toàn bộ' : request.CheDoAnh === 'Them' ? 'Thêm ảnh' : 'Giữ nguyên'} · <strong>Ảnh gửi:</strong> {proposedImages.length}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button className="button-primary" disabled={processingRequestId === request.MaYeuCau} onClick={() => handleApproveRequest(request.MaYeuCau)} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                          <Check size={14} /> Duyệt
                        </button>
                        <button className="button-danger" disabled={processingRequestId === request.MaYeuCau} onClick={() => { setRejectingRequest(request); setRejectionReason(''); }} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                          <X size={14} /> Từ chối
                        </button>
                      </div>
                    </div>
                    {request.LoaiYeuCau === 'CapNhat' && request.HOMESTAY && (
                      <div style={{ marginTop: '0.8rem', padding: '0.7rem', background: '#F8FAFC', borderRadius: 8, color: '#475569', fontSize: '0.85rem' }}>
                        <strong>Bản khách đang xem:</strong> {request.HOMESTAY.TenHomestay} · {request.HOMESTAY.DiaDiem} · {Number(request.HOMESTAY.Gia).toLocaleString('vi-VN')} đ/đêm. Bản này sẽ được giữ nguyên nếu yêu cầu bị từ chối.
                      </div>
                    )}
                    {data.moTa && <p style={{ color: '#475569', fontSize: '0.88rem', margin: '0.7rem 0' }}>{data.moTa}</p>}
                    <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap', marginTop: '0.75rem' }}>
                      <div>
                        <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>Ảnh đề xuất ({proposedImages.length})</div>
                        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                          {proposedImages.length ? proposedImages.map((image, index) => <img key={`${image}-${index}`} src={getImageUrl(image)} alt={`Ảnh đề xuất ${index + 1}`} style={{ width: 82, height: 62, objectFit: 'cover', borderRadius: 6, border: '1px solid #CBD5E1' }} />) : <span style={{ color: '#94A3B8', fontSize: '0.82rem' }}>Không gửi ảnh mới.</span>}
                        </div>
                      </div>
                      {currentImages.length > 0 && (
                        <div>
                          <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>Ảnh hiện đang công khai ({currentImages.length})</div>
                          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                            {currentImages.map((image, index) => <img key={`${image.HinhAnh}-${index}`} src={getImageUrl(image.HinhAnh)} alt={`Ảnh công khai ${index + 1}`} style={{ width: 82, height: 62, objectFit: 'cover', borderRadius: 6, border: '1px solid #CBD5E1' }} />)}
                          </div>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <div className="data-table-card">
        <div className="data-table-header">
          <h3 className="data-table-title">Quản lý khách sạn đã tạo · Hiển thị {filteredHomestays.length} / {homestays.length}</h3>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="modern-table">
            <thead>
              <tr>
                <th>Ảnh</th>
                <th>Tên Khách sạn</th>
                <th>Địa điểm</th>
                <th>Giá / đêm</th>
                <th>Sức chứa</th>
                <th>Chủ nhà</th>
                <th>Trạng thái duyệt</th>
                <th>Hành động</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: '2rem', color: '#94A3B8' }}>
                    Đang tải danh sách khách sạn...
                  </td>
                </tr>
              ) : filteredHomestays.length > 0 ? (
                filteredHomestays.map((h) => {
                  const status = h.TrangThaiDuyet || 'ChoDuyet';
                  const mainImage = h.HINH_ANH?.[0]?.HinhAnh;

                  return (
                    <tr key={h.MaHomestay}>
                      <td>
                        <img
                          src={getImageUrl(mainImage)}
                          alt={h.TenHomestay}
                          style={{
                            width: '56px',
                            height: '56px',
                            borderRadius: '8px',
                            objectFit: 'cover',
                            border: '1px solid #E2E8F0'
                          }}
                        />
                      </td>
                      <td>
                        <div style={{ fontWeight: 700, color: '#0F172A' }}>{h.TenHomestay}</div>
                        <Link
                          to={`/homestays/${h.MaHomestay}`}
                          target="_blank"
                          rel="noreferrer"
                          style={{ fontSize: '0.78rem', color: '#2563EB', display: 'inline-flex', alignItems: 'center', gap: '0.2rem', marginTop: '0.2rem' }}
                        >
                          <Eye size={12} /> Xem trang công khai
                        </Link>
                      </td>
                      <td style={{ maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {h.DiaDiem}
                      </td>
                      <td style={{ fontWeight: 700, color: '#15803D' }}>
                        {parseFloat(h.Gia).toLocaleString('vi-VN')} đ
                      </td>
                      <td>{h.SoKhachToiDa} khách</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{h.CHU_HOMESTAY?.HoTen || 'N/A'}</div>
                        <div style={{ fontSize: '0.75rem', color: '#64748B' }}>{h.CHU_HOMESTAY?.Email}</div>
                      </td>
                      <td>
                        <span className={`status-pill ${
                          status === 'DaDuyet' ? 'success' :
                          status === 'TuChoi' ? 'danger' : 'warning'
                        }`}>
                          {status === 'DaDuyet' ? 'Đã duyệt' : status === 'TuChoi' ? 'Từ chối' : 'Chờ duyệt'}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                          <button
                            onClick={() => handleDeleteHomestay(h.MaHomestay)}
                            className="status-pill danger"
                            style={{ border: 'none', cursor: 'pointer', padding: '0.35rem 0.6rem' }}
                            title="Xóa vĩnh viễn"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: '2rem', color: '#94A3B8' }}>
                    Không có khách sạn nào phù hợp với bộ lọc.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      {rejectingRequest && (
        <div className="modal-overlay" onClick={() => setRejectingRequest(null)}>
          <div className="modal-content" onClick={(event) => event.stopPropagation()}>
            <h2>Từ chối yêu cầu #{rejectingRequest.MaYeuCau}</h2>
            <p style={{ color: '#475569' }}>Ghi rõ lý do để chủ nhà biết cần chỉnh sửa điểm nào. Lý do phải có ít nhất 5 ký tự.</p>
            <form onSubmit={handleRejectRequest}>
              <div className="form-group">
                <label htmlFor="reject-reason">Lý do từ chối</label>
                <textarea id="reject-reason" value={rejectionReason} onChange={(event) => setRejectionReason(event.target.value)} rows="4" minLength={5} maxLength={2000} required autoFocus />
              </div>
              <div className="modal-actions">
                <button type="button" className="button-secondary" onClick={() => setRejectingRequest(null)} disabled={processingRequestId === rejectingRequest.MaYeuCau}>Hủy</button>
                <button type="submit" className="button-danger" disabled={processingRequestId === rejectingRequest.MaYeuCau || rejectionReason.trim().length < 5}>
                  {processingRequestId === rejectingRequest.MaYeuCau ? 'Đang lưu...' : 'Xác nhận từ chối'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
