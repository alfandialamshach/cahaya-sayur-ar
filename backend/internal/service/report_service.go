package service

import (
	"fmt"
	"log"
	"sort"
	"strings"
	"time"

	"cahaya-sayur-backend/internal/model"

	"gorm.io/gorm"
)

const (
	lowStockLimit      = 10 // stok sampai sebanyak ini dianggap menipis
	activeOrdersListed = 8  // jumlah pesanan aktif yang dirinci di laporan
)

type ReportService interface {
	GetDailySummary(targetDate time.Time) (*model.DailySummary, error)
	BuildWhatsAppSummaryMessage(summary *model.DailySummary) string
}

type reportService struct {
	db *gorm.DB
}

func NewReportService(db *gorm.DB) ReportService {
	return &reportService{db: db}
}

func (s *reportService) GetDailySummary(targetDate time.Time) (*model.DailySummary, error) {
	loc, err := time.LoadLocation("Asia/Jakarta")
	if err != nil {
		loc = time.Local
	}

	startOfDay := time.Date(targetDate.Year(), targetDate.Month(), targetDate.Day(), 0, 0, 0, 0, loc)
	endOfDay := startOfDay.Add(24 * time.Hour)

	var orders []model.Order
	err = s.db.Preload("Items").
		Where("created_at >= ? AND created_at < ? AND status <> ?", startOfDay, endOfDay, model.StatusDibatalkan).
		Find(&orders).Error
	if err != nil {
		return nil, fmt.Errorf("gagal query orders harian: %w", err)
	}

	var hajatanOrders []model.HajatanOrder
	if err := s.db.Where("created_at >= ? AND created_at < ?", startOfDay, endOfDay).
		Find(&hajatanOrders).Error; err != nil {
		log.Printf("[Report] gagal query hajatan harian: %v", err)
	}

	var totalRevenue float64 = 0
	var cashPayment float64 = 0
	var digitalPayment float64 = 0
	pendingCount := 0
	processedCount := 0
	completedCount := 0

	productSalesMap := make(map[string]*model.TopProductStat)

	for _, o := range orders {
		totalRevenue += o.GrandTotal
		switch strings.ToUpper(o.PaymentMethod) {
		case "COD":
			cashPayment += o.GrandTotal
		default:
			digitalPayment += o.GrandTotal
		}

		switch o.Status {
		case model.StatusPending:
			pendingCount++
		case model.StatusDiproses:
			processedCount++
		case model.StatusSelesai:
			completedCount++
		}

		for _, item := range o.Items {
			if existing, ok := productSalesMap[item.ProductName]; ok {
				existing.Quantity += item.Quantity
				existing.Total += item.Subtotal
			} else {
				productSalesMap[item.ProductName] = &model.TopProductStat{
					Name:     item.ProductName,
					Quantity: item.Quantity,
					Unit:     item.Unit,
					Total:    item.Subtotal,
				}
			}
		}
	}

	// Top products
	var topProducts []model.TopProductStat
	for _, stat := range productSalesMap {
		topProducts = append(topProducts, *stat)
	}
	// Map tidak berurutan: urutkan menurut omzet (nama sebagai pemecah seri agar hasil stabil).
	sort.Slice(topProducts, func(i, j int) bool {
		if topProducts[i].Total != topProducts[j].Total {
			return topProducts[i].Total > topProducts[j].Total
		}
		return topProducts[i].Name < topProducts[j].Name
	})

	// Stok menipis (<= 10). Produk bervarian dijual per varian (stok produknya tidak ikut berkurang),
	// jadi produk yang punya varian dilewati dan yang dilaporkan adalah varian-variannya.
	var lowStockProducts []model.LowStockStat
	var prods []model.Product
	if err := s.db.Where("stock <= ? AND NOT EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = products.id)", lowStockLimit).
		Order("stock ASC").Limit(10).Find(&prods).Error; err != nil {
		log.Printf("[Report] gagal query stok menipis: %v", err)
	}
	for _, p := range prods {
		lowStockProducts = append(lowStockProducts, model.LowStockStat{Name: p.Name, Stock: p.Stock, Unit: p.Unit})
	}
	var lowVariants []struct {
		ProductName string
		VariantName string
		Unit        string
		Stock       int
	}
	if err := s.db.Table("product_variants").
		Select("products.name AS product_name, product_variants.name AS variant_name, product_variants.unit AS unit, product_variants.stock AS stock").
		Joins("JOIN products ON products.id = product_variants.product_id").
		Where("product_variants.stock <= ?", lowStockLimit).Order("product_variants.stock ASC").Limit(10).
		Scan(&lowVariants).Error; err != nil {
		log.Printf("[Report] gagal query stok varian menipis: %v", err)
	}
	for _, v := range lowVariants {
		unit := v.Unit
		if unit == "" {
			unit = v.VariantName
		}
		lowStockProducts = append(lowStockProducts, model.LowStockStat{Name: v.ProductName + " (" + v.VariantName + ")", Stock: v.Stock, Unit: unit})
	}
	sort.SliceStable(lowStockProducts, func(i, j int) bool { return lowStockProducts[i].Stock < lowStockProducts[j].Stock })
	if len(lowStockProducts) > 10 {
		lowStockProducts = lowStockProducts[:10]
	}

	// Pesanan yang belum selesai: 8 terlama (diantar lebih dulu) dan jumlah seluruhnya.
	var activeOrders []model.DeliveryNoticeStat
	var activeTotal int64
	activeStatuses := []string{"PENDING", "DIPROSES"}
	if err := s.db.Model(&model.Order{}).Where("status IN ?", activeStatuses).Count(&activeTotal).Error; err != nil {
		log.Printf("[Report] gagal menghitung pesanan aktif: %v", err)
	}
	var activeRows []model.Order
	if err := s.db.Where("status IN ?", activeStatuses).Order("created_at ASC").Limit(activeOrdersListed).Find(&activeRows).Error; err != nil {
		log.Printf("[Report] gagal query pesanan aktif: %v", err)
	}
	for _, ao := range activeRows {
		activeOrders = append(activeOrders, model.DeliveryNoticeStat{
			OrderID:      ao.ID,
			CustomerName: ao.FullName,
			Address:      ao.Address,
			Slot:         ao.DeliveryTime,
			Payment:      ao.PaymentMethod,
		})
	}

	// Format tanggal Indonesia
	indonesianDays := map[time.Weekday]string{
		time.Sunday: "Minggu", time.Monday: "Senin", time.Tuesday: "Selasa",
		time.Wednesday: "Rabu", time.Thursday: "Kamis", time.Friday: "Jumat", time.Saturday: "Sabtu",
	}
	indonesianMonths := map[time.Month]string{
		time.January: "Januari", time.February: "Februari", time.March: "Maret",
		time.April: "April", time.May: "Mei", time.June: "Juni",
		time.July: "Juli", time.August: "Agustus", time.September: "September",
		time.October: "Oktober", time.November: "November", time.December: "Desember",
	}

	dayName := indonesianDays[targetDate.Weekday()]
	monthName := indonesianMonths[targetDate.Month()]
	formattedDate := fmt.Sprintf("%s, %d %s %d", dayName, targetDate.Day(), monthName, targetDate.Year())

	summary := &model.DailySummary{
		Date:              formattedDate,
		TotalOrders:       len(orders),
		TotalHajatan:      len(hajatanOrders),
		TotalRevenue:      totalRevenue,
		CashPayment:       cashPayment,
		DigitalPayment:    digitalPayment,
		PendingCount:      pendingCount,
		ProcessedCount:    processedCount,
		CompletedCount:    completedCount,
		TopProducts:       topProducts,
		LowStockProducts:  lowStockProducts,
		ActiveOrders:      activeOrders,
		ActiveOrdersTotal: int(activeTotal),
	}

	summary.FormattedWAMessage = s.BuildWhatsAppSummaryMessage(summary)
	return summary, nil
}

func (s *reportService) BuildWhatsAppSummaryMessage(summary *model.DailySummary) string {
	var sb strings.Builder

	sb.WriteString("🌿 *LAPORAN REKAPITULASI HARIAN — CAHAYA SAYUR AR* 🌿\n")
	sb.WriteString(fmt.Sprintf("📅 Tanggal: %s\n", summary.Date))
	sb.WriteString("⏰ Waktu: 00:00 WIB (Tutup Buku Otomatis)\n")
	sb.WriteString("========================================\n\n")

	sb.WriteString("📊 *RINGKASAN PENJUALAN HARI INI:*\n")
	sb.WriteString(fmt.Sprintf("• Total Transaksi: %d Pesanan\n", summary.TotalOrders+summary.TotalHajatan))
	sb.WriteString(fmt.Sprintf("  - Belanja Sayur Harian: %d Pesanan\n", summary.TotalOrders))
	sb.WriteString(fmt.Sprintf("  - Request Pesanan Hajatan: %d Permintaan\n", summary.TotalHajatan))
	sb.WriteString(fmt.Sprintf("• Total Omset Toko: *%s*\n", formatIDR(summary.TotalRevenue)))
	sb.WriteString("• Rincian Metode Bayar:\n")
	sb.WriteString(fmt.Sprintf("  - QRIS / Transfer Bank: %s\n", formatIDR(summary.DigitalPayment)))
	sb.WriteString(fmt.Sprintf("  - COD (Bayar di Tempat): %s\n\n", formatIDR(summary.CashPayment)))

	if len(summary.TopProducts) > 0 {
		sb.WriteString("🥦 *KOMODITAS TERLARIS HARI INI:*\n")
		limit := 5
		if len(summary.TopProducts) < limit {
			limit = len(summary.TopProducts)
		}
		for i := 0; i < limit; i++ {
			p := summary.TopProducts[i]
			sb.WriteString(fmt.Sprintf("%d. %s: %d %s (~%s)\n", i+1, p.Name, p.Quantity, p.Unit, formatIDR(p.Total)))
		}
		sb.WriteString("\n")
	}

	if len(summary.LowStockProducts) > 0 {
		sb.WriteString("⚠️ *PERINGATAN STOK SAYUR MENIPIS:*\n")
		for _, lp := range summary.LowStockProducts {
			sb.WriteString(fmt.Sprintf("• %s: Sisa %d %s (Perlu kulak pagi)\n", lp.Name, lp.Stock, lp.Unit))
		}
		sb.WriteString("\n")
	}

	if len(summary.ActiveOrders) > 0 {
		sb.WriteString(fmt.Sprintf("🚚 *PESANAN BELUM SELESAI (%d TERLAMA DARI %d, SIAP PACKING):*\n", len(summary.ActiveOrders), summary.ActiveOrdersTotal))
		for i, d := range summary.ActiveOrders {
			sb.WriteString(fmt.Sprintf("%d. [%s] %s (%s) — Bayar: %s\n", i+1, d.OrderID, d.CustomerName, d.Address, strings.ToUpper(d.Payment)))
		}
		if more := summary.ActiveOrdersTotal - len(summary.ActiveOrders); more > 0 {
			sb.WriteString(fmt.Sprintf("...dan %d pesanan lain (lihat panel admin)\n", more))
		}
		sb.WriteString("\n")
	}

	sb.WriteString("========================================\n")
	sb.WriteString("_Laporan otomatis dari Sistem Backend Cahaya Sayur AR Wangon_")

	return sb.String()
}

func formatIDR(amount float64) string {
	val := int64(amount)
	sign := ""
	if val < 0 {
		sign = "-"
		val = -val
	}

	str := fmt.Sprintf("%d", val)
	n := len(str)
	if n <= 3 {
		return fmt.Sprintf("%sRp %s", sign, str)
	}

	var parts []string
	remainder := n % 3
	if remainder > 0 {
		parts = append(parts, str[:remainder])
	}
	for i := remainder; i < n; i += 3 {
		parts = append(parts, str[i:i+3])
	}

	return fmt.Sprintf("%sRp %s", sign, strings.Join(parts, "."))
}
