package model

type DailySummary struct {
	Date               string               `json:"date"`
	TotalOrders        int                  `json:"totalOrders"`
	TotalHajatan       int                  `json:"totalHajatan"`
	TotalRevenue       float64              `json:"totalRevenue"`
	CashPayment        float64              `json:"cashPayment"`
	DigitalPayment     float64              `json:"digitalPayment"`
	PendingCount       int                  `json:"pendingCount"`
	ProcessedCount     int                  `json:"processedCount"`
	CompletedCount     int                  `json:"completedCount"`
	TopProducts        []TopProductStat     `json:"topProducts"`
	LowStockProducts   []LowStockStat       `json:"lowStockProducts"`
	ActiveOrders       []DeliveryNoticeStat `json:"activeOrders"`      // pesanan PENDING/DIPROSES tertua (maks. 8)
	ActiveOrdersTotal  int                  `json:"activeOrdersTotal"` // jumlah semua pesanan aktif
	FormattedWAMessage string               `json:"formattedWaMessage"`
}

type TopProductStat struct {
	Name     string  `json:"name"`
	Quantity int     `json:"quantity"`
	Unit     string  `json:"unit"`
	Total    float64 `json:"total"`
}

type LowStockStat struct {
	Name  string `json:"name"`
	Stock int    `json:"stock"`
	Unit  string `json:"unit"`
}

type DeliveryNoticeStat struct {
	OrderID      string `json:"orderId"`
	CustomerName string `json:"customerName"`
	Address      string `json:"address"`
	Slot         string `json:"slot"`
	Payment      string `json:"payment"`
}
