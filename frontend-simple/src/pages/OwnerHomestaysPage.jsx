import React, { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { useNavigate, Link } from 'react-router-dom';
import OwnerLayout from '../components/OwnerLayout';
import { toast } from 'react-hot-toast';
import EditHomestayModal from '../components/EditHomestayModal';
import CreateHomestayModal from '../components/CreateHomestayModal';
import { PlusCircle, Edit, Trash2, Eye, RefreshCw, Clock3, RotateCcw, ArrowLeft } from 'lucide-react';
import '../App.css';

const API_URL = 'http://localhost:3000/api/owner/me/homestays';
const REQUESTS_API_URL = 'http://localhost:3000/api/owner/me/homestay-requests';
const HOMESTAY_API_URL = 'http://localhost:3000/api/homestays';

const getImageUrl = (imagePath) => {
  if (!imagePath) return 'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=500&q=80';
  if (imagePath.startsWith('http')) return imagePath;
  return `http://localhost:3000/${imagePath}`;
};

const statusLabel = {
  ChoDuyet: 'Chờ duyệt',
  DaDuyet: 'Đã duyệt',
  TuChoi: 'Từ chối',
};

export default function OwnerHomestaysPage() {
  const [myHomestays, setMyHomestays] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const token = localStorage.getItem('ownerAuthToken');
  const [editingHomestay, setEditingHomestay] = useState(null);
  const [requestToResubmit, setRequestToResubmit] = useState(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [deletingRequestId, setDeletingRequestId] = useState(null);
  const [activeView, setActiveView] = useState('managed');

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [homestaysResponse, requestsResponse] = await Promise.all([
        axios.get(API_URL, { headers }),
        axios.get(REQUESTS_API_URL, { headers }),
      ]);
      setMyHomestays(homestaysResponse.data.data || []);
      setRequests(requestsResponse.data.data || []);
    } catch {
      toast.error('Không thể tải danh sách khách sạn và yêu cầu kiểm duyệt.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!token) {
      toast.error('Bạn cần đăng nhập kênh Chủ nhà.');
      navigate('/owner/login');
      return;
    }
    fetchData();
  }, [token, navigate, fetchData]);

  const pendingHomeIds = useMemo(() => new Set(
    requests.filter((request) => request.TrangThai === 'ChoDuyet' && request.MaHomestay)
      .map((request) => request.MaHomestay)
  ), [requests]);
  const actionableRequests = useMemo(
    () => requests.filter((request) => ['ChoDuyet', 'TuChoi'].includes(request.TrangThai)),
    [requests]
  );

  const handleDeleteHomestay = async (homestayId) => {
    if (!window.confirm('Bạn có chắc chắn muốn lưu trữ khách sạn này?')) return;
    try {
      await axios.delete(`${HOMESTAY_API_URL}/${homestayId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      toast.success('Đã lưu trữ khách sạn.');
      await fetchData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Lưu trữ khách sạn thất bại.');
    }
  };

  const handleDeleteRejectedRequest = async (request) => {
    const keepsPublishedHome = request.HOMESTAY?.TrangThaiDuyet === 'DaDuyet';
    const confirmation = keepsPublishedHome
      ? 'Xóa bản đề xuất bị từ chối? Khách sạn đã duyệt và đang hiển thị với khách sẽ được giữ nguyên.'
      : 'Xóa khách sạn đã bị từ chối khỏi danh sách của bạn?';
    if (!window.confirm(confirmation)) return;

    setDeletingRequestId(request.MaYeuCau);
    try {
      const response = await axios.delete(`${REQUESTS_API_URL}/${request.MaYeuCau}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      toast.success(response.data.message || 'Đã xóa mục bị từ chối.');
      await fetchData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Không thể xóa mục bị từ chối.');
    } finally {
      setDeletingRequestId(null);
    }
  };

  const handleModalComplete = () => {
    setEditingHomestay(null);
    setRequestToResubmit(null);
    setIsCreateModalOpen(false);
    fetchData();
  };

  const renderImageStrip = (images = []) => (
    <div style={{ display: 'flex', gap: '0.65rem', overflowX: 'auto', padding: '0.25rem 0 0.5rem' }}>
      {images.length ? images.map((image, index) => {
        const path = typeof image === 'string' ? image : image.HinhAnh;
        return <img key={`${path}-${index}`} src={getImageUrl(path)} alt={`Ảnh khách sạn ${index + 1}`} style={{ width: 110, height: 78, objectFit: 'cover', borderRadius: 8, flexShrink: 0, border: '1px solid #E8E2D7' }} />;
      }) : <span style={{ color: '#8F9D95', fontStyle: 'italic', fontSize: '0.85rem' }}>Chưa có ảnh.</span>}
    </div>
  );

  return (
    <OwnerLayout
      title="Khách sạn Của Tôi"
      subtitle={activeView === 'managed'
        ? 'Danh sách khách sạn đã được duyệt và đang quản lý'
        : 'Theo dõi các khách sạn đang chờ duyệt hoặc cần chỉnh sửa sau khi bị từ chối'}
      actions={
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <button className="button-primary" onClick={() => setIsCreateModalOpen(true)} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <PlusCircle size={16} /> Thêm Khách sạn Mới
          </button>
          <button
            onClick={() => setActiveView((view) => view === 'requests' ? 'managed' : 'requests')}
            className="button-secondary"
            aria-pressed={activeView === 'requests'}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', borderColor: activeView === 'requests' ? '#0284C7' : undefined }}
          >
            {activeView === 'requests' ? (
              <><ArrowLeft size={15} /> Quay lại</>
            ) : (
              <><Clock3 size={15} /> Yêu cầu kiểm duyệt ({actionableRequests.length})</>
            )}
          </button>
          <button onClick={fetchData} className="button-secondary" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <RefreshCw size={15} /> <span>Làm mới</span>
          </button>
        </div>
      }
    >
      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: '#5C6861' }}>Đang tải dữ liệu khách sạn...</div>
      ) : (
        <>
          {activeView === 'requests' && (
          <section style={{ marginBottom: '2rem' }}>
            <h2 style={{ color: '#0284C7', fontSize: '1.15rem', marginBottom: '1rem' }}>Yêu cầu kiểm duyệt ({actionableRequests.length})</h2>
            {actionableRequests.length === 0 ? (
              <div className="data-table-card" style={{ padding: '1.5rem', color: '#5C6861' }}>Hiện không có khách sạn nào chờ duyệt hoặc cần xử lý lại.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {actionableRequests.map((request) => {
                  const data = request.DuLieuDeXuat || {};
                  const isPending = request.TrangThai === 'ChoDuyet';
                  const isRejected = request.TrangThai === 'TuChoi';
                  return (
                    <article key={request.MaYeuCau} style={{ background: '#FFF', border: '1px solid #E8E2D7', borderRadius: 14, padding: '1.2rem 1.4rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                            <h3 style={{ margin: 0, color: '#0284C7' }}>{data.tenHomestay || 'Khách sạn'}</h3>
                            <span className={`status-pill ${isPending ? 'warning' : isRejected ? 'danger' : 'success'}`}>{statusLabel[request.TrangThai] || request.TrangThai}</span>
                            <span style={{ color: '#64748B', fontSize: '0.85rem' }}>{request.LoaiYeuCau === 'TaoMoi' ? 'Tạo mới' : 'Cập nhật'} · Yêu cầu #{request.MaYeuCau}</span>
                          </div>
                          <div style={{ color: '#5C6861', marginTop: '0.4rem' }}>
                            📍 {data.diaDiem} · {Number(data.soKhachToiDa || 0)} khách · {Number(data.gia || 0).toLocaleString('vi-VN')} đ/đêm
                          </div>
                        </div>
                        {isRejected && (
                          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <button className="button-primary" onClick={() => setRequestToResubmit(request)} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                              <RotateCcw size={15} /> Chỉnh sửa và gửi lại
                            </button>
                            <button className="button-danger" onClick={() => handleDeleteRejectedRequest(request)} disabled={deletingRequestId === request.MaYeuCau} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                              <Trash2 size={15} /> {deletingRequestId === request.MaYeuCau ? 'Đang xóa...' : request.HOMESTAY?.TrangThaiDuyet === 'DaDuyet' ? 'Xóa yêu cầu' : 'Xóa khách sạn'}
                            </button>
                          </div>
                        )}
                      </div>
                      {isPending && <p style={{ margin: '0.65rem 0', color: '#8A5B13', display: 'flex', alignItems: 'center', gap: '0.4rem' }}><Clock3 size={15} /> Đang chờ quản trị viên xem nội dung và ảnh. Bản cũ vẫn hiển thị cho khách (nếu đã có).</p>}
                      {isRejected && <p style={{ margin: '0.65rem 0', color: '#9F2D2D' }}><strong>Lý do từ chối:</strong> {request.LyDoTuChoi || 'Quản trị viên chưa ghi lý do.'}</p>}
                      <div style={{ fontSize: '0.88rem', color: '#5C6861', marginTop: '0.6rem' }}>
                        <strong>Tiện ích:</strong> {data.tienIch || 'Chưa cung cấp'} · <strong>Ảnh đề xuất:</strong> {Array.isArray(request.HinhAnhDeXuat) ? request.HinhAnhDeXuat.length : 0} · <strong>Chế độ:</strong> {request.CheDoAnh === 'ThayThe' ? 'Thay toàn bộ' : request.CheDoAnh === 'Them' ? 'Thêm ảnh' : 'Giữ ảnh hiện tại'}
                      </div>
                      <div style={{ color: '#5C6861', fontSize: '0.88rem', marginTop: '0.45rem' }}>{data.moTa || 'Chưa có mô tả.'}</div>
                      {renderImageStrip(Array.isArray(request.HinhAnhDeXuat) ? request.HinhAnhDeXuat : [])}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
          )}

          {activeView === 'managed' && (
          <section>
            <h2 style={{ color: '#0284C7', fontSize: '1.15rem', marginBottom: '1rem' }}>Khách sạn đang quản lý ({myHomestays.length})</h2>
            {myHomestays.length === 0 ? (
              <div className="data-table-card" style={{ padding: '2rem', textAlign: 'center' }}>
                <h3 style={{ color: '#0284C7', marginBottom: '0.5rem' }}>Chưa có khách sạn được duyệt</h3>
                <p style={{ color: '#5C6861', marginBottom: '1.5rem' }}>Khách sạn mới sẽ xuất hiện trong mục Yêu cầu kiểm duyệt sau khi gửi.</p>
                <button className="button-primary" onClick={() => setIsCreateModalOpen(true)}><PlusCircle size={16} /> Đăng Khách sạn Ngay</button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                {myHomestays.map((homestay) => {
                  const hasPendingRequest = pendingHomeIds.has(homestay.MaHomestay);
                  return (
                    <article key={homestay.MaHomestay} style={{ background: '#FFF', border: '1px solid #E8E2D7', borderRadius: 16, padding: '1.5rem', boxShadow: '0 2px 10px rgba(2, 132, 199, 0.04)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
                        <div>
                          <h3 style={{ margin: 0, color: '#0284C7', fontSize: '1.2rem' }}>{homestay.TenHomestay}</h3>
                          <div style={{ color: '#5C6861', marginTop: '0.35rem' }}>
                            📍 {homestay.DiaDiem} · {homestay.SoKhachToiDa} khách · <strong style={{ color: '#15803D' }}>{Number(homestay.Gia).toLocaleString('vi-VN')} đ/đêm</strong>
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <Link to={`/homestays/${homestay.MaHomestay}`} target="_blank" rel="noreferrer" className="button-secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', textDecoration: 'none' }}><Eye size={14} /> Xem trên Web</Link>
                          <button className="button-primary" onClick={() => setEditingHomestay(homestay)} disabled={hasPendingRequest} title={hasPendingRequest ? 'Đang có yêu cầu chờ duyệt' : 'Gửi bản cập nhật'} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}><Edit size={14} /> {hasPendingRequest ? 'Đang chờ duyệt' : 'Sửa / ảnh'}</button>
                          <button className="button-danger" onClick={() => handleDeleteHomestay(homestay.MaHomestay)} disabled={hasPendingRequest} title={hasPendingRequest ? 'Không thể lưu trữ khi đang có yêu cầu chờ duyệt' : 'Lưu trữ'} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}><Trash2 size={14} /> Lưu trữ</button>
                        </div>
                      </div>
                      <div style={{ marginTop: '1rem', paddingTop: '0.85rem', borderTop: '1px solid #F0ECE4' }}>
                        <strong style={{ color: '#0284C7', fontSize: '0.88rem' }}>Ảnh đang công khai ({homestay.HINH_ANH?.length || 0})</strong>
                        {renderImageStrip(homestay.HINH_ANH || [])}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
          )}
        </>
      )}

      {editingHomestay && <EditHomestayModal homestay={editingHomestay} onClose={() => setEditingHomestay(null)} onHomestayUpdated={handleModalComplete} />}
      {requestToResubmit && <EditHomestayModal homestay={requestToResubmit.MaHomestay ? myHomestays.find((item) => item.MaHomestay === requestToResubmit.MaHomestay) : null} requestToResubmit={requestToResubmit} onClose={() => setRequestToResubmit(null)} onHomestayUpdated={handleModalComplete} />}
      <CreateHomestayModal show={isCreateModalOpen} onClose={() => setIsCreateModalOpen(false)} onHomestayCreated={handleModalComplete} />
    </OwnerLayout>
  );
}
