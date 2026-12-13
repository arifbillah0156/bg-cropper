import "react-image-crop/dist/ReactCrop.css";
import "./globals.css";

export const metadata = { title: "ছবি কাটুন, ব্যাকগ্রাউন্ড সরান" };

export default function RootLayout({ children }) {
  return (
    <html lang="bn">
      <body>{children}</body>
    </html>
  );
}
