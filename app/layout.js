import './globals.css';

export const metadata = {
  title: 'ISRAEL2GEORGIA-TOURS | המדריך והמפה',
  description: 'המדריך האישי והמפה האינטראקטיבית שלכם בגאורגיה',
};

export default function RootLayout({ children }) {
  return (
    <html lang="he" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
