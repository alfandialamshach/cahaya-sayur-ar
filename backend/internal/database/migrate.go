package database

import (
	"fmt"
	"log"
	"time"

	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/phone"

	"gorm.io/gorm"
)

// migration adalah satu langkah skema yang dijalankan tepat sekali, berurutan, dan dicatat di schema_migrations.
// Aturan: JANGAN ubah migrasi yang sudah dirilis; tambahkan migrasi baru di akhir daftar (SQL eksplisit
// lewat tx.Exec). Hanya maju: untuk mundur, pulihkan dari backup database.
type migration struct {
	ID string
	Up func(tx *gorm.DB) error
}

var migrations = []migration{
	{
		// Baseline: skema awal yang sebelumnya dibuat AutoMigrate. Aman dijalankan di database lama
		// (hanya menambah yang belum ada). Jangan tambah model baru ke sini; buat migrasi baru.
		ID: "0001_baseline",
		Up: func(tx *gorm.DB) error {
			return tx.AutoMigrate(
				&model.User{},
				&model.Category{},
				&model.Product{},
				&model.ProductVariant{},
				&model.Order{},
				&model.OrderItem{},
				&model.HajatanOrder{},
				&model.PromoCode{},
				&model.Partner{},
				&model.StoreSettings{},
			)
		},
	},
	{
		// Pencabutan sesi: logout menaikkan token_version. IF NOT EXISTS karena baseline di database baru sudah memuatnya.
		ID: "0002_user_token_version",
		Up: func(tx *gorm.DB) error {
			return tx.Exec("ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version integer NOT NULL DEFAULT 0").Error
		},
	},
	{
		// Gambar seed Cabai Merah Keriting sudah 404 di Unsplash; ganti di database yang sudah berisi data.
		ID: "0003_fix_dead_chili_image",
		Up: func(tx *gorm.DB) error {
			return tx.Exec("UPDATE products SET image = ? WHERE image LIKE ?",
				"https://images.unsplash.com/photo-1526346698789-22fd84314424?auto=format&fit=crop&w=800&q=80",
				"%photo-1588252303782-7ee9653f7c3e%").Error
		},
	},
	{
		// Riwayat pesanan per akun: pesanan yang dibuat saat masuk dikaitkan ke user_id.
		ID: "0004_orders_user_id",
		Up: func(tx *gorm.DB) error {
			for _, stmt := range []string{
				"ALTER TABLE orders ADD COLUMN IF NOT EXISTS user_id bigint",
				"ALTER TABLE hajatan_orders ADD COLUMN IF NOT EXISTS user_id bigint",
				"CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders (user_id)",
				"CREATE INDEX IF NOT EXISTS idx_hajatan_orders_user_id ON hajatan_orders (user_id)",
			} {
				if err := tx.Exec(stmt).Error; err != nil {
					return err
				}
			}
			return nil
		},
	},
	{
		// Catatan audit aksi tulis admin (siapa, apa, terhadap apa, dari IP mana, hasilnya).
		ID: "0005_admin_audit_logs",
		Up: func(tx *gorm.DB) error {
			for _, stmt := range []string{
				`CREATE TABLE IF NOT EXISTS admin_audit_logs (
					id         bigserial PRIMARY KEY,
					created_at timestamptz NOT NULL DEFAULT now(),
					actor      varchar(100) NOT NULL DEFAULT '',
					action     varchar(200) NOT NULL,
					target     varchar(100) NOT NULL DEFAULT '',
					detail     varchar(200) NOT NULL DEFAULT '',
					ip         varchar(64)  NOT NULL DEFAULT '',
					status     integer      NOT NULL
				)`,
				"CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created_at ON admin_audit_logs (created_at)",
			} {
				if err := tx.Exec(stmt).Error; err != nil {
					return err
				}
			}
			return nil
		},
	},
	{
		// Buang data karangan dari seed lama: ulasan/rating palsu (belum ada fitur ulasan) dan 4 mitra contoh.
		ID: "0006_remove_dummy_seed_data",
		Up: func(tx *gorm.DB) error {
			if err := tx.Exec("UPDATE products SET rating = 0, reviews_count = 0").Error; err != nil {
				return err
			}
			return tx.Exec("DELETE FROM partners WHERE name IN (?)", []string{
				"Warung Makan Bu Yanti", "Katering Berkah Kalipetung",
				"Kelompok Tani Kalipetung", "Resto Sambal Desa Wangon",
			}).Error
		},
	},
	{
		// Nomor HP pembeli dulu teks bebas dan tidak unik, padahal dipakai sebagai alternatif login. Seragamkan ke
		// 62xxxxxxxx, kosongkan yang bukan nomor, dan kosongkan duplikat (id terkecil dipertahankan).
		ID: "0007_normalize_user_phones",
		Up: func(tx *gorm.DB) error { return normalizeUserPhones(tx) },
	},
	{
		// Pembayaran online DOKU: status bayar dan sesi pembayaran per pesanan.
		ID: "0008_orders_payment",
		Up: func(tx *gorm.DB) error {
			for _, stmt := range []string{
				"ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_status varchar(20) NOT NULL DEFAULT 'UNPAID'",
				"ALTER TABLE orders ADD COLUMN IF NOT EXISTS paid_at timestamptz",
				"ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_url text",
				"ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_expires_at timestamptz",
			} {
				if err := tx.Exec(stmt).Error; err != nil {
					return err
				}
			}
			return nil
		},
	}, {
		// Permintaan "kabari saya saat stok ada". Indeks unik parsial: satu permintaan aktif per nomor per produk
		// (ON CONFLICT DO NOTHING di repository); baris yang sudah dikabari tidak menghalangi permintaan baru.
		ID: "0009_stock_alerts",
		Up: func(tx *gorm.DB) error {
			for _, stmt := range []string{
				`CREATE TABLE IF NOT EXISTS stock_alerts (
					id bigserial PRIMARY KEY,
					product_id bigint NOT NULL REFERENCES products(id) ON DELETE CASCADE,
					whats_app varchar(20) NOT NULL,
					created_at timestamptz NOT NULL,
					notified_at timestamptz
				)`,
				"CREATE UNIQUE INDEX IF NOT EXISTS idx_stock_alerts_pending ON stock_alerts (product_id, whats_app) WHERE notified_at IS NULL",
			} {
				if err := tx.Exec(stmt).Error; err != nil {
					return err
				}
			}
			return nil
		},
	},
	{
		// Pengingat belanja mingguan per akun. Pesanan sumber atau akun dihapus = langganannya ikut hilang.
		ID: "0010_subscriptions",
		Up: func(tx *gorm.DB) error {
			for _, stmt := range []string{
				`CREATE TABLE IF NOT EXISTS subscriptions (
					id bigserial PRIMARY KEY,
					user_id bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
					order_id varchar(50) NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
					weekday smallint NOT NULL CHECK (weekday BETWEEN 0 AND 6),
					active boolean NOT NULL DEFAULT true,
					last_reminded_at timestamptz,
					created_at timestamptz NOT NULL
				)`,
				"CREATE INDEX IF NOT EXISTS idx_subscriptions_user ON subscriptions (user_id)",
				"CREATE INDEX IF NOT EXISTS idx_subscriptions_due ON subscriptions (weekday) WHERE active",
			} {
				if err := tx.Exec(stmt).Error; err != nil {
					return err
				}
			}
			return nil
		},
	},
	{
		// Tanggal antar: batas jam pesan per slot dan tanggal yang dijanjikan ke pembeli.
		ID: "0011_delivery_date",
		Up: func(tx *gorm.DB) error {
			for _, stmt := range []string{
				"ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS delivery_cutoffs text",
				"ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_date varchar(10) NOT NULL DEFAULT ''",
			} {
				if err := tx.Exec(stmt).Error; err != nil {
					return err
				}
			}
			return nil
		},
	},
}

// normalizeUserPhones: idempoten; hanya mengubah kolom phone (updated_at tidak disentuh).
func normalizeUserPhones(tx *gorm.DB) error {
	var users []model.User
	if err := tx.Select("id", "phone").Where("phone <> ''").Order("id").Find(&users).Error; err != nil {
		return err
	}
	seen := map[string]bool{}
	for _, u := range users {
		n := phone.Normalize(u.Phone)
		if len(n) < 9 || len(n) > 15 || seen[n] {
			n = ""
		} else {
			seen[n] = true
		}
		if n != u.Phone {
			if err := tx.Model(&model.User{}).Where("id = ?", u.ID).UpdateColumn("phone", n).Error; err != nil {
				return err
			}
		}
	}
	return nil
}

type schemaMigration struct {
	ID        string `gorm:"primaryKey;size:100"`
	AppliedAt time.Time
}

func (schemaMigration) TableName() string { return "schema_migrations" }

// migrationLockKey: kunci advisory Postgres agar dua instance yang start bersamaan tidak migrasi berbarengan.
const migrationLockKey = 727274

// Migrate menjalankan migrasi yang belum tercatat. Tiap migrasi berjalan dalam satu transaksi
// (DDL Postgres transaksional), sehingga gagal di tengah tidak meninggalkan skema setengah jadi.
func Migrate(db *gorm.DB) error {
	return db.Connection(func(conn *gorm.DB) error {
		// Session baru: tanpa ini Model/Where/Exec pertama menempel di statement bersama dan merusak query berikutnya.
		conn = conn.Session(&gorm.Session{NewDB: true})
		if err := conn.Exec("SELECT pg_advisory_lock(?)", migrationLockKey).Error; err != nil {
			return fmt.Errorf("gagal mengunci migrasi: %w", err)
		}
		defer conn.Exec("SELECT pg_advisory_unlock(?)", migrationLockKey)

		if err := conn.AutoMigrate(&schemaMigration{}); err != nil {
			return fmt.Errorf("gagal menyiapkan schema_migrations: %w", err)
		}
		for _, m := range migrations {
			var n int64
			if err := conn.Model(&schemaMigration{}).Where("id = ?", m.ID).Count(&n).Error; err != nil {
				return err
			}
			if n > 0 {
				continue
			}
			err := conn.Transaction(func(tx *gorm.DB) error {
				if err := m.Up(tx); err != nil {
					return err
				}
				return tx.Create(&schemaMigration{ID: m.ID, AppliedAt: time.Now()}).Error
			})
			if err != nil {
				return fmt.Errorf("migrasi %s gagal: %w", m.ID, err)
			}
			log.Printf("[Migrate] %s diterapkan", m.ID)
		}
		return nil
	})
}
