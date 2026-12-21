CREATE TYPE "HOMESTAY_YEU_CAU_LOAI" AS ENUM ('TaoMoi', 'CapNhat');

CREATE TYPE "HOMESTAY_YEU_CAU_CHE_DO_ANH" AS ENUM ('GiuNguyen', 'Them', 'ThayThe');

CREATE TYPE "HOMESTAY_YEU_CAU_TRANG_THAI" AS ENUM ('ChoDuyet', 'DaDuyet', 'TuChoi');

CREATE TABLE "HOMESTAY_YEU_CAU_DUYET" (
    "MaYeuCau" SERIAL NOT NULL,
    "MaHomestay" INTEGER,
    "MaChu" INTEGER NOT NULL,
    "MaAdmin" INTEGER,
    "LoaiYeuCau" "HOMESTAY_YEU_CAU_LOAI" NOT NULL DEFAULT 'TaoMoi',
    "DuLieuDeXuat" JSONB NOT NULL,
    "HinhAnhDeXuat" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "CheDoAnh" "HOMESTAY_YEU_CAU_CHE_DO_ANH" NOT NULL DEFAULT 'GiuNguyen',
    "TrangThai" "HOMESTAY_YEU_CAU_TRANG_THAI" NOT NULL DEFAULT 'ChoDuyet',
    "LyDoTuChoi" TEXT,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_at" TIMESTAMP(0),

    CONSTRAINT "HOMESTAY_YEU_CAU_DUYET_pkey" PRIMARY KEY ("MaYeuCau")
);

CREATE INDEX "HOMESTAY_YEU_CAU_DUYET_MaChu_created_at_idx"
ON "HOMESTAY_YEU_CAU_DUYET"("MaChu", "created_at");

CREATE INDEX "HOMESTAY_YEU_CAU_DUYET_MaHomestay_TrangThai_idx"
ON "HOMESTAY_YEU_CAU_DUYET"("MaHomestay", "TrangThai");

CREATE INDEX "HOMESTAY_YEU_CAU_DUYET_TrangThai_created_at_idx"
ON "HOMESTAY_YEU_CAU_DUYET"("TrangThai", "created_at");

CREATE UNIQUE INDEX "HOMESTAY_YEU_CAU_DUYET_one_pending_per_home_idx"
ON "HOMESTAY_YEU_CAU_DUYET"("MaHomestay")
WHERE "MaHomestay" IS NOT NULL AND "TrangThai" = 'ChoDuyet';

ALTER TABLE "HOMESTAY_YEU_CAU_DUYET"
ADD CONSTRAINT "HOMESTAY_YEU_CAU_DUYET_MaHomestay_fkey"
FOREIGN KEY ("MaHomestay") REFERENCES "HOMESTAY"("MaHomestay")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "HOMESTAY_YEU_CAU_DUYET"
ADD CONSTRAINT "HOMESTAY_YEU_CAU_DUYET_MaChu_fkey"
FOREIGN KEY ("MaChu") REFERENCES "CHU_HOMESTAY"("MaChu")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "HOMESTAY_YEU_CAU_DUYET"
ADD CONSTRAINT "HOMESTAY_YEU_CAU_DUYET_MaAdmin_fkey"
FOREIGN KEY ("MaAdmin") REFERENCES "CHU_HOMESTAY"("MaChu")
ON DELETE SET NULL ON UPDATE CASCADE;

-- Move existing listings that have not been approved into the review queue.
-- Their current HOMESTAY records remain hidden from customers until approved.
INSERT INTO "HOMESTAY_YEU_CAU_DUYET" (
    "MaHomestay",
    "MaChu",
    "LoaiYeuCau",
    "DuLieuDeXuat",
    "HinhAnhDeXuat",
    "CheDoAnh",
    "TrangThai",
    "created_at"
)
SELECT
    h."MaHomestay",
    h."MaChu",
    'CapNhat',
    jsonb_build_object(
        'tenHomestay', h."TenHomestay",
        'diaDiem', h."DiaDiem",
        'gia', h."Gia",
        'soKhachToiDa', h."SoKhachToiDa",
        'tienIch', h."TienIch",
        'moTa', h."MoTa"
    ),
    COALESCE(
        (
            SELECT jsonb_agg(ha."HinhAnh" ORDER BY ha."MaAnh")
            FROM "HINH_ANH" ha
            WHERE ha."MaHomestay" = h."MaHomestay"
        ),
        '[]'::jsonb
    ),
    'GiuNguyen',
    CASE
        WHEN h."TrangThaiDuyet" = 'TuChoi'::"HOMESTAY_TrangThaiDuyet"
            THEN 'TuChoi'::"HOMESTAY_YEU_CAU_TRANG_THAI"
        ELSE 'ChoDuyet'::"HOMESTAY_YEU_CAU_TRANG_THAI"
    END,
    COALESCE(h."created_at", CURRENT_TIMESTAMP)
FROM "HOMESTAY" h
WHERE h."TrangThaiDuyet" IS DISTINCT FROM 'DaDuyet'::"HOMESTAY_TrangThaiDuyet";
