import { themeStyle } from "@/lib/themes";

/** 診断のデザインで包む */
export function Themed({ theme, children, className = "" }: { theme?: string; children: React.ReactNode; className?: string }) {
  return (
    <div style={themeStyle(theme)} className={`bg-paper text-ink ${className}`}>
      {children}
    </div>
  );
}
