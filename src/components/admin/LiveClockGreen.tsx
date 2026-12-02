"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";

export default function LiveClockGreen() {
  const [time, setTime] = useState<Date | null>(null);

  useEffect(() => {
    setTime(new Date());
    const interval = setInterval(() => {
      setTime(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  if (!time) {
    return (
      <div className="text-[#0b5d38] font-bold text-lg font-mono tracking-tight">
        --.--.--
      </div>
    );
  }

  // Format jam dengan titik sesuai referensi: 21.16.35
  const formatted = format(time, "HH.mm.ss");

  return (
    <div className="text-[#0b5d38] font-black text-xl font-mono tracking-tight select-none">
      {formatted}
    </div>
  );
}

