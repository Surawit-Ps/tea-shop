package sqlite

import (
	"context"
	"math/rand"
	"strings"
	"time"

	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

// SeedDemoData fills an empty database with a demo tea shop. It returns false if data exists.
func SeedDemoData(ctx context.Context, db *DB) (bool, error) {
	var n int64
	if err := db.RW.WithContext(ctx).Model(&productModel{}).Count(&n).Error; err != nil {
		return false, err
	}
	if n > 0 {
		return false, nil
	}
	hash, err := bcrypt.GenerateFromPassword([]byte("password123"), bcrypt.DefaultCost)
	if err != nil {
		return false, err
	}
	now := time.Now().UTC().Truncate(time.Second)
	daysAgo := func(d int) time.Time { return now.AddDate(0, 0, -d) }

	return true, db.RW.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		cats := []categoryModel{
			{Name: "ชาใบ", Description: "ใบชาคุณภาพจากแหล่งปลูกในไทยและต่างประเทศ"},
			{Name: "ชาพร้อมดื่ม", Description: "เครื่องดื่มชาบรรจุขวด พร้อมดื่มทันที"},
			{Name: "อุปกรณ์ชงชา", Description: "กาน้ำชา ถ้วย และอุปกรณ์สำหรับชงชา"},
			{Name: "ขนมทานคู่ชา", Description: "ขนมและของว่างที่เข้ากับชา"},
			{Name: "ชุดของขวัญ", Description: "ชุดชาและอุปกรณ์จัดกล่องสวยงาม สำหรับมอบเป็นของขวัญ"},
		}
		if err := tx.Create(&cats).Error; err != nil {
			return err
		}
		// Every product has a bundled illustration at /static/products/<sku>.svg (see assets/).
		p := func(sku, name, desc string, cat int, price, cost float64, stock int) productModel {
			return productModel{SKU: sku, Name: name, Description: desc, CategoryID: cats[cat].ID, Price: price,
				CostPrice: cost, Stock: stock, IsActive: true, CreatedAt: daysAgo(90), UpdatedAt: daysAgo(90),
				ImageURL: "/static/products/" + strings.ToLower(sku) + ".svg"}
		}
		// The first 13 keep their ids (1..13); tests rely on them.
		prods := []productModel{
			p("TEA-001", "ชาอู่หลงดอยแม่สลอง 100g", "ชาอู่หลงเบอร์ 12 จากดอยแม่สลอง เชียงราย กลิ่นหอมดอกไม้ รสชาตินุ่ม ชงได้ 5-6 รอบ เหมาะกับผู้เริ่มดื่มชาจีน", 0, 350, 180, 40),
			p("TEA-002", "ชาเขียวมัทฉะ เกรดพิธีชงชา 30g", "มัทฉะจากอุจิ เกียวโต ญี่ปุ่น สีเขียวสด รสอูมามิ ขมน้อย เหมาะสำหรับชงแบบดั้งเดิมหรือทำลาเต้", 0, 590, 320, 8),
			p("TEA-003", "ชาไทยสูตรโบราณ 500g", "ใบชาไทยสูตรดั้งเดิม สีส้มสวย กลิ่นหอมวานิลลา สำหรับทำชาเย็นหรือชานม", 0, 180, 70, 120),
			p("TEA-004", "ชาดำอัสสัม 200g", "ชาดำอัสสัมจากอินเดีย รสเข้มข้น เหมาะสำหรับชานมและชายามเช้า", 0, 260, 120, 5),
			p("TEA-005", "ชาดอกคาโมมายล์ 50g", "ดอกคาโมมายล์อบแห้ง ไม่มีคาเฟอีน ช่วยผ่อนคลาย เหมาะดื่มก่อนนอน", 0, 220, 90, 35),
			p("TEA-006", "ชาขาวไป๋หมู่ตาน 50g", "ชาขาวจากฝูเจี้ยน รสหวานละมุน คาเฟอีนต่ำ อุดมด้วยสารต้านอนุมูลอิสระ", 0, 480, 260, 15),
			p("RTD-001", "ชาเขียวน้ำผึ้งมะนาว พร้อมดื่ม 350ml", "ชาเขียวพร้อมดื่ม ผสมน้ำผึ้งแท้และมะนาว หวานน้อย", 1, 35, 15, 200),
			p("RTD-002", "ชาอู่หลงไม่มีน้ำตาล พร้อมดื่ม 450ml", "ชาอู่หลงสกัดเย็น 0% น้ำตาล 0 แคลอรี่", 1, 40, 18, 150),
			p("EQP-001", "กาน้ำชาดินเผาอี๋ซิง 200ml", "กาน้ำชาดินเผาแท้จากอี๋ซิง เก็บความร้อนได้ดี เหมาะกับชาอู่หลงและผูเอ๋อร์", 2, 1290, 650, 6),
			p("EQP-002", "ชุดถ้วยชาเซรามิก 4 ใบ", "ถ้วยชาเซรามิกเคลือบสีเซลาดอน ขนาด 60ml จำนวน 4 ใบ", 2, 450, 200, 25),
			p("EQP-003", "แปรงตีมัทฉะไม้ไผ่ (Chasen)", "แปรงไม้ไผ่ 100 ซี่ สำหรับตีมัทฉะให้เกิดฟองละเอียด", 2, 390, 150, 3),
			p("SNK-001", "คุกกี้ชาเขียว 120g", "คุกกี้เนยสดผสมมัทฉะ อบใหม่ทุกสัปดาห์", 3, 129, 55, 60),
			p("SNK-002", "ขนมเปี๊ยะไส้ถั่วงา", "ขนมเปี๊ยะสูตรแต้จิ๋ว ไส้ถั่วกวนผสมงาดำ ทานคู่ชาจีน", 3, 89, 35, 0),

			p("TEA-007", "ชาผูเอ๋อร์ดิบ แผ่น 357g (ปี 2018)", "ชาผูเอ๋อร์ดิบ (Sheng) อัดแผ่นจากยูนนาน บ่มมา 6 ปี รสชุ่มคอ มีความหวานกลับ ยิ่งเก็บยิ่งหอม เหมาะสำหรับนักสะสม", 0, 1450, 780, 9),
			p("TEA-008", "ชาเขียวเซนฉะ 100g", "เซนฉะจากชิซูโอกะ ญี่ปุ่น กลิ่นหญ้าสด รสสดชื่น ชงด้วยน้ำ 70-80°C", 0, 320, 160, 45),
			p("TEA-009", "ชาดาร์จีลิ่ง First Flush 100g", "ชาดำดาร์จีลิ่งเก็บรอบแรกของปี กลิ่นมัสแคต รสเบา เหมาะดื่มแบบไม่ใส่นม", 0, 520, 290, 18),
			p("TEA-010", "ชาเอิร์ลเกรย์ 100g", "ชาดำผสมน้ำมันเบอร์กามอตธรรมชาติ หอมสดชื่นแบบส้ม เหมาะกับชายามบ่ายและชานม", 0, 280, 120, 50),
			p("TEA-011", "ชาตะไคร้ใบเตย 30 ซอง", "ชาสมุนไพรไทย ตะไคร้และใบเตยอบแห้ง ไม่มีคาเฟอีน แบบซองชงง่าย ดื่มได้ทั้งร้อนและเย็น", 0, 150, 55, 80),
			p("TEA-012", "ชาดอกอัญชันมะนาว 50g", "ดอกอัญชันอบแห้ง น้ำชาสีน้ำเงิน เติมมะนาวแล้วเปลี่ยนเป็นสีม่วง ไม่มีคาเฟอีน", 0, 160, 60, 7),
			p("RTD-003", "ชาไทยพร้อมดื่ม 250ml", "ชาไทยสูตรเข้มข้น ผสมนมสด หวานมัน แช่เย็นอร่อยที่สุด", 1, 30, 13, 180),
			p("RTD-004", "ชามะลิสกัดเย็น พร้อมดื่ม 450ml", "ชาเขียวกลิ่นมะลิสกัดเย็น หวานน้อย หอมดอกไม้", 1, 45, 20, 90),
			p("RTD-005", "คอมบุชาชาเขียว 330ml", "คอมบุชาหมักจากชาเขียว มีโพรไบโอติก ซ่าสดชื่น รสเปรี้ยวอมหวาน", 1, 89, 40, 4),
			p("EQP-004", "กาแก้วชงชาทนความร้อน 600ml", "กาแก้วบอโรซิลิเกต ทนความร้อนสูง มีที่กรองสแตนเลสในตัว มองเห็นสีน้ำชาสวยงาม", 2, 590, 260, 14),
			p("EQP-005", "ที่กรองชาสแตนเลสทรงบอล", "ที่กรองชาสแตนเลส 304 ทรงบอลพร้อมโซ่ ตาข่ายละเอียด ใช้กับแก้วหรือกาก็ได้", 2, 120, 40, 65),
			p("EQP-006", "กระปุกเก็บใบชาสุญญากาศ 500ml", "กระปุกเก็บใบชาฝาสุญญากาศ กันแสงและความชื้น ช่วยให้ชาหอมนานขึ้น", 2, 350, 140, 22),
			p("SNK-003", "ทองม้วนชาไทย 150g", "ทองม้วนกรอบบางผสมชาไทยแท้ หอมมัน กรอบนาน", 3, 99, 40, 40),
			p("SNK-004", "มาการองเอิร์ลเกรย์ 6 ชิ้น", "มาการองไส้กานาชชาเอิร์ลเกรย์ อบสดใหม่ ควรทานภายใน 5 วัน", 3, 240, 110, 12),
			p("SNK-005", "อัลมอนด์อบน้ำผึ้ง 100g", "อัลมอนด์อบกรอบเคลือบน้ำผึ้งป่า ของว่างทานเล่นคู่ชาดำและชาอู่หลง", 3, 135, 65, 33),
			p("GFT-001", "ชุดของขวัญอู่หลง + กาอี๋ซิง", "ชาอู่หลงดอยแม่สลอง 100g คู่กับกาน้ำชาดินเผาอี๋ซิง 200ml ในกล่องผ้าไหม พร้อมการ์ดอวยพร", 4, 1590, 860, 10),
			p("GFT-002", "กล่องชาสะสม 6 รส", "ชาใบ 6 รส รสละ 20g อู่หลง มัทฉะ เซนฉะ เอิร์ลเกรย์ คาโมมายล์ และชาขาว เหมาะสำหรับลองดื่ม", 4, 690, 330, 25),
			p("GFT-003", "ชุดเริ่มต้นมัทฉะ", "มัทฉะเกรดพิธีชงชา 30g แปรงไม้ไผ่ ที่วางแปรง และถ้วยชาวัน ครบชุดสำหรับมือใหม่", 4, 1290, 640, 5),
		}
		retired := p("TEA-099", "ชาอู่หลงก้านอ่อน 100g (เลิกจำหน่าย)", "ชาอู่หลงก้านอ่อน รุ่นเก่า เลิกจำหน่ายแล้ว", 0, 250, 120, 4)
		retired.IsActive = false
		prods = append(prods, retired)
		if err := tx.Create(&prods).Error; err != nil {
			return err
		}
		addrs := []string{
			"99 ถ.สุขุมวิท แขวงคลองเตย กรุงเทพฯ 10110",
			"12 ถ.นิมมานเหมินท์ อ.เมือง เชียงใหม่ 50200",
			"45 Moo 3, Kathu, Phuket 83120",
			"7 ถ.มิตรภาพ อ.เมือง ขอนแก่น 40000",
			"88/8 ถ.พระราม 9 แขวงห้วยขวาง กรุงเทพฯ 10310",
			"21 ถ.ราชดำเนิน อ.เมือง นครศรีธรรมราช 80000",
			"300 ถ.เพชรเกษม อ.หัวหิน ประจวบคีรีขันธ์ 77110",
			"5 ซ.อารีย์ 4 แขวงพญาไท กรุงเทพฯ 10400",
		}
		custs := []customerModel{
			{Name: "สมชาย ใจดี", Email: "somchai@example.com", Phone: "0811111111", PasswordHash: string(hash), CreatedAt: daysAgo(80)},
			{Name: "สุดา รักชา", Email: "suda@example.com", Phone: "0822222222", PasswordHash: string(hash), CreatedAt: daysAgo(70)},
			{Name: "John Smith", Email: "john@example.com", Phone: "0833333333", PasswordHash: string(hash), CreatedAt: daysAgo(60)},
			{Name: "วิภา มีสุข", Email: "wipa@example.com", Phone: "0844444444", PasswordHash: string(hash), CreatedAt: daysAgo(50)},
			{Name: "ธนา พาณิชย์", Email: "thana@example.com", Phone: "0855555555", PasswordHash: string(hash), CreatedAt: daysAgo(45)},
			{Name: "กมลวรรณ ศรีสุข", Email: "kamonwan@example.com", Phone: "0866666666", PasswordHash: string(hash), CreatedAt: daysAgo(35)},
			{Name: "Emily Chen", Email: "emily@example.com", Phone: "0877777777", PasswordHash: string(hash), CreatedAt: daysAgo(20)},
			{Name: "ปิยะ ชาญชัย", Email: "piya@example.com", Phone: "0888888888", PasswordHash: string(hash), CreatedAt: daysAgo(10)},
		}
		if err := tx.Create(&custs).Error; err != nil {
			return err
		}

		rng := rand.New(rand.NewSource(42))
		statuses := []string{"completed", "completed", "completed", "shipped", "paid", "pending", "cancelled"}
		const numOrders = 120
		orders := make([]orderModel, 0, numOrders)
		for i := 0; i < numOrders; i++ {
			ci := rng.Intn(len(custs))
			// Orders fall between the customer's sign-up and now (at most 60 days back).
			span := min(int(now.Sub(custs[ci].CreatedAt).Hours()), 60*24)
			created := now.Add(-time.Duration(rng.Intn(span)) * time.Hour)
			status := statuses[rng.Intn(len(statuses))]
			if now.Sub(created) > 7*24*time.Hour && (status == "pending" || status == "paid") {
				status = "completed"
			}
			o := orderModel{CustomerID: custs[ci].ID, Status: status, ShippingAddress: addrs[ci], CreatedAt: created, UpdatedAt: created}
			picked := map[int]bool{}
			for nItems := 1 + rng.Intn(3); len(o.Items) < nItems; {
				pi := rng.Intn(len(prods))
				if picked[pi] {
					continue
				}
				picked[pi] = true
				qty := 1 + rng.Intn(3)
				o.Items = append(o.Items, orderItemModel{ProductID: prods[pi].ID, ProductName: prods[pi].Name, Quantity: qty, UnitPrice: prods[pi].Price})
				o.Total += prods[pi].Price * float64(qty)
			}
			orders = append(orders, o)
		}
		return tx.Create(&orders).Error
	})
}
