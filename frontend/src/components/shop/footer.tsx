import Link from "next/link";
import { LeafMark } from "./logo";

export function Footer() {
  return (
    <footer className="mt-24 bg-leaf-900 text-leaf-100">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 md:grid-cols-4 lg:px-8">
        <div className="md:col-span-2">
          <div className="flex items-center gap-3">
            <LeafMark className="h-10 w-10" />
            <p className="font-display text-2xl text-cream-50">ใบเตย Tea House</p>
          </div>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-leaf-200/80">
            คัดสรรใบชาจากดอยสูงของไทยและแหล่งปลูกชั้นดีทั่วเอเชีย พร้อมอุปกรณ์ชงชาและขนมทานคู่ชา ส่งตรงถึงบ้านคุณ
          </p>
        </div>
        <div>
          <p className="mb-3 font-semibold text-cream-50">ช้อปปิ้ง</p>
          <ul className="space-y-2 text-sm">
            <li><Link className="hover:text-white" href="/products">สินค้าทั้งหมด</Link></li>
            <li><Link className="hover:text-white" href="/orders">คำสั่งซื้อของฉัน</Link></li>
            <li><Link className="hover:text-white" href="/admin">ระบบหลังร้าน</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-3 font-semibold text-cream-50">ติดต่อเรา</p>
          <ul className="space-y-2 text-sm text-leaf-200/80">
            <li>ซอยอารีย์ 1 กรุงเทพฯ</li>
            <li>เปิดทุกวัน 10:00–19:00 น.</li>
            <li>โทร 02-123-4567 · LINE @baitoeytea</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-leaf-200/60">© 2026 ใบเตย Tea House · Demo storefront</div>
    </footer>
  );
}
