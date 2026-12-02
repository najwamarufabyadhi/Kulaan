export interface ChecklistItem {
  id: string;
  label: string;
  checked: boolean;
  category?: string;
}

export const DEFAULT_OPENING_CHECKLIST: ChecklistItem[] = [
  {
    id: "open_1",
    label: "Kalibrasi Grinder & Espresso (Cek dose 18-20g, yield 36-40g, waktu 25-30s)",
    checked: false,
    category: "Espresso Bar",
  },
  {
    id: "open_2",
    label: "Purge & Sanitasi Steam Wand serta lap microfiber bersih",
    checked: false,
    category: "Espresso Bar",
  },
  {
    id: "open_3",
    label: "Cek Ketersediaan Biji Kopi (Beans Hopper) & Fresh Milk dingin di Chiller",
    checked: false,
    category: "Bahan Baku",
  },
  {
    id: "open_4",
    label: "Nyalakan Mesin Kasir / POS & Hitung Uang Kembalian (Petty Cash)",
    checked: false,
    category: "Kasir / POS",
  },
  {
    id: "open_5",
    label: "Pastikan Area Bar, Meja Pelanggan & Tempat Sampah Bersih & Higienis",
    checked: false,
    category: "Kebersihan",
  },
];

export const DEFAULT_CLOSING_CHECKLIST: ChecklistItem[] = [
  {
    id: "close_1",
    label: "Backflush Mesin Espresso dengan Blind Filter & Espresso Machine Cleaner",
    checked: false,
    category: "Espresso Bar",
  },
  {
    id: "close_2",
    label: "Kosongkan & Cuci Bersih Knockbox (Puck Kopi) serta Drip Tray",
    checked: false,
    category: "Espresso Bar",
  },
  {
    id: "close_3",
    label: "Lap Kering, Sanitasi Seluruh Meja Bar & Rendam Steam Wand Tip",
    checked: false,
    category: "Kebersihan",
  },
  {
    id: "close_4",
    label: "Matikan Grinder, Mesin Espresso, Lampu Bar & Amankan Sisa Susu/Bahan",
    checked: false,
    category: "Peralatan",
  },
  {
    id: "close_5",
    label: "Cetak Settlement Closing POS Kasir, Setor Uang Tunai & Kunci Pintu Kedai",
    checked: false,
    category: "Kasir / Keamanan",
  },
];

